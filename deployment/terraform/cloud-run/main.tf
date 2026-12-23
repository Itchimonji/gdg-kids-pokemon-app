locals {
  use_ghcr_remote = var.container_image == "" && var.create_artifact_registry_remote

  effective_image = var.container_image != "" ? var.container_image : (
    "${var.region}-docker.pkg.dev/${var.project_id}/${var.artifact_registry_repository_id}/${var.ghcr_repository}:${var.image_tag}"
  )

  base_apis = [
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "iam.googleapis.com",
    "logging.googleapis.com",
  ]

  mode_apis = var.gemini_auth_mode == "vertexai" ? ["aiplatform.googleapis.com"] : (
    var.gemini_auth_mode == "api-key" ? ["secretmanager.googleapis.com"] : []
  )

  required_apis = var.enable_apis ? toset(concat(local.base_apis, local.mode_apis)) : toset([])

  api_key_secret_name = var.gemini_auth_mode == "api-key" ? (
    var.create_gemini_api_key_secret ? google_secret_manager_secret.gemini_api_key[0].secret_id : var.gemini_api_key_secret_id
  ) : ""

  use_direct_vpc = var.vpc_network != "" && var.vpc_subnetwork != ""
}

resource "google_project_service" "apis" {
  for_each           = local.required_apis
  project            = var.project_id
  service            = each.value
  disable_on_destroy = false
}

# Cloud Run cannot pull directly from ghcr.io; an Artifact Registry remote repository caches GHCR transparently.
resource "google_artifact_registry_repository" "ghcr_remote" {
  count         = local.use_ghcr_remote ? 1 : 0
  project       = var.project_id
  location      = var.region
  repository_id = var.artifact_registry_repository_id
  description   = "Remote Docker repository proxying GitHub Container Registry (ghcr.io) for Cloud Run."
  format        = "DOCKER"
  mode          = "REMOTE_REPOSITORY"

  remote_repository_config {
    description = "Upstream GitHub Container Registry"
    docker_repository {
      custom_repository {
        uri = "https://ghcr.io"
      }
    }
  }

  depends_on = [google_project_service.apis]
}

resource "google_service_account" "runtime" {
  project      = var.project_id
  account_id   = "${var.service_name}-run-sa"
  display_name = "PokéBuddy Cloud Run runtime service account"

  depends_on = [google_project_service.apis]
}

resource "google_project_iam_member" "logging_writer" {
  project = var.project_id
  role    = "roles/logging.logWriter"
  member  = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_project_iam_member" "vertex_user" {
  count   = var.gemini_auth_mode == "vertexai" ? 1 : 0
  project = var.project_id
  role    = "roles/aiplatform.user"
  member  = "serviceAccount:${google_service_account.runtime.email}"

  depends_on = [google_project_service.apis]
}

# Creates only the secret container. Populate the key out-of-band so it never enters Terraform state:
#   printf '%s' "$GEMINI_API_KEY" | gcloud secrets versions add pokebuddy-gemini-api-key --data-file=-
resource "google_secret_manager_secret" "gemini_api_key" {
  count     = var.gemini_auth_mode == "api-key" && var.create_gemini_api_key_secret ? 1 : 0
  project   = var.project_id
  secret_id = var.gemini_api_key_secret_id

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_iam_member" "gemini_api_key_accessor" {
  count     = var.gemini_auth_mode == "api-key" ? 1 : 0
  project   = var.project_id
  secret_id = local.api_key_secret_name
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.runtime.email}"

  depends_on = [google_secret_manager_secret.gemini_api_key]
}

resource "google_cloud_run_v2_service" "pokebuddy" {
  name                = var.service_name
  project             = var.project_id
  location            = var.region
  ingress             = var.ingress
  deletion_protection = var.deletion_protection

  template {
    service_account                  = google_service_account.runtime.email
    timeout                          = var.timeout
    max_instance_request_concurrency = var.max_concurrency

    scaling {
      min_instance_count = var.min_instances
      max_instance_count = var.max_instances
    }

    dynamic "vpc_access" {
      for_each = local.use_direct_vpc ? [1] : []
      content {
        egress = var.vpc_egress
        network_interfaces {
          network    = var.vpc_network
          subnetwork = var.vpc_subnetwork
        }
      }
    }

    containers {
      image = local.effective_image

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = var.cpu
          memory = var.memory
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "LOG_FORMAT"
        value = "json"
      }

      env {
        name  = "GEMINI_MODEL"
        value = var.gemini_model
      }

      env {
        name  = "MAX_IMAGE_BODY_BYTES"
        value = tostring(var.max_image_body_bytes)
      }

      env {
        name  = "GEMINI_TIMEOUT_MS"
        value = tostring(var.gemini_timeout_ms)
      }

      dynamic "env" {
        for_each = var.gemini_auth_mode == "vertexai" ? {
          GOOGLE_GENAI_USE_VERTEXAI = "true"
          GOOGLE_CLOUD_PROJECT      = var.project_id
          GOOGLE_CLOUD_LOCATION     = var.vertex_location
        } : {}
        content {
          name  = env.key
          value = env.value
        }
      }

      dynamic "env" {
        for_each = var.gemini_auth_mode == "api-key" ? [1] : []
        content {
          name = "GEMINI_API_KEY"
          value_source {
            secret_key_ref {
              secret  = local.api_key_secret_name
              version = "latest"
            }
          }
        }
      }

      startup_probe {
        initial_delay_seconds = 2
        timeout_seconds       = 3
        period_seconds        = 5
        failure_threshold     = 12
        http_get {
          path = "/api/health"
          port = 8080
        }
      }

      liveness_probe {
        initial_delay_seconds = 10
        timeout_seconds       = 3
        period_seconds        = 20
        failure_threshold     = 3
        http_get {
          path = "/api/health"
          port = 8080
        }
      }
    }
  }

  depends_on = [
    google_project_service.apis,
    google_artifact_registry_repository.ghcr_remote,
    google_project_iam_member.logging_writer,
    google_project_iam_member.vertex_user,
    google_secret_manager_secret_iam_member.gemini_api_key_accessor,
  ]
}

resource "google_cloud_run_v2_service_iam_member" "invokers" {
  for_each = toset(var.invoker_members)
  project  = google_cloud_run_v2_service.pokebuddy.project
  location = google_cloud_run_v2_service.pokebuddy.location
  name     = google_cloud_run_v2_service.pokebuddy.name
  role     = "roles/run.invoker"
  member   = each.value
}
