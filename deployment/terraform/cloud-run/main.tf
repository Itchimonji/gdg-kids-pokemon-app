data "google_client_openid_userinfo" "me" {
  count = var.allow_deployer_invoker ? 1 : 0
}

data "google_project" "current" {
  count      = var.access_mode == "iap" ? 1 : 0
  project_id = var.project_id
}

locals {
  use_ghcr_remote = var.container_image == "" && var.create_artifact_registry_remote

  effective_image = var.container_image != "" ? var.container_image : (
    "${var.region}-docker.pkg.dev/${var.project_id}/${var.artifact_registry_repository_id}/${var.ghcr_repository}:${var.image_tag}"
  )

  effective_ingress = var.ingress_override != "" ? var.ingress_override : (
    var.access_mode == "private-vpn" ? "INGRESS_TRAFFIC_INTERNAL_ONLY" : "INGRESS_TRAFFIC_ALL"
  )

  iap_enabled = var.access_mode == "iap"

  base_apis = [
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "iam.googleapis.com",
    "logging.googleapis.com",
  ]

  mode_apis = var.gemini_auth_mode == "vertexai" ? ["aiplatform.googleapis.com"] : (
    var.gemini_auth_mode == "api-key" ? ["secretmanager.googleapis.com"] : []
  )

  iap_apis = local.iap_enabled ? ["iap.googleapis.com"] : []

  required_apis = var.enable_apis ? toset(concat(local.base_apis, local.mode_apis, local.iap_apis)) : toset([])

  api_key_secret_name = var.gemini_auth_mode == "api-key" ? (
    var.create_gemini_api_key_secret ? google_secret_manager_secret.gemini_api_key[0].secret_id : var.gemini_api_key_secret_id
  ) : ""

  use_direct_vpc = var.vpc_network != "" && var.vpc_subnetwork != ""

  deployer_member = var.allow_deployer_invoker ? (
    endswith(data.google_client_openid_userinfo.me[0].email, ".gserviceaccount.com")
    ? "serviceAccount:${data.google_client_openid_userinfo.me[0].email}"
    : "user:${data.google_client_openid_userinfo.me[0].email}"
  ) : null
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
  name                 = var.service_name
  project              = var.project_id
  location             = var.region
  ingress              = local.effective_ingress
  iap_enabled          = local.iap_enabled
  invoker_iam_disabled = false
  deletion_protection  = var.deletion_protection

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

# --- Access mode: personal / private-vpn (Cloud Run IAM auth) ---

resource "google_cloud_run_v2_service_iam_member" "deployer_invoker" {
  count    = var.access_mode != "iap" && var.allow_deployer_invoker ? 1 : 0
  project  = google_cloud_run_v2_service.pokebuddy.project
  location = google_cloud_run_v2_service.pokebuddy.location
  name     = google_cloud_run_v2_service.pokebuddy.name
  role     = "roles/run.invoker"
  member   = local.deployer_member
}

resource "google_cloud_run_v2_service_iam_member" "invokers" {
  for_each = var.access_mode != "iap" ? toset(var.invoker_members) : toset([])
  project  = google_cloud_run_v2_service.pokebuddy.project
  location = google_cloud_run_v2_service.pokebuddy.location
  name     = google_cloud_run_v2_service.pokebuddy.name
  role     = "roles/run.invoker"
  member   = each.value
}

# --- Access mode: iap (Cloud Run built-in Identity-Aware Proxy, requires GCP Organization) ---

resource "google_cloud_run_v2_service_iam_member" "iap_service_agent" {
  count    = local.iap_enabled ? 1 : 0
  project  = google_cloud_run_v2_service.pokebuddy.project
  location = google_cloud_run_v2_service.pokebuddy.location
  name     = google_cloud_run_v2_service.pokebuddy.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:service-${data.google_project.current[0].number}@gcp-sa-iap.iam.gserviceaccount.com"
}

resource "google_iap_web_cloud_run_service_iam_member" "deployer_iap_accessor" {
  count                  = local.iap_enabled && var.allow_deployer_invoker ? 1 : 0
  project                = google_cloud_run_v2_service.pokebuddy.project
  location               = google_cloud_run_v2_service.pokebuddy.location
  cloud_run_service_name = google_cloud_run_v2_service.pokebuddy.name
  role                   = "roles/iap.httpsResourceAccessor"
  member                 = local.deployer_member
}

resource "google_iap_web_cloud_run_service_iam_member" "iap_accessors" {
  for_each               = local.iap_enabled ? toset(var.invoker_members) : toset([])
  project                = google_cloud_run_v2_service.pokebuddy.project
  location               = google_cloud_run_v2_service.pokebuddy.location
  cloud_run_service_name = google_cloud_run_v2_service.pokebuddy.name
  role                   = "roles/iap.httpsResourceAccessor"
  member                 = each.value
}
