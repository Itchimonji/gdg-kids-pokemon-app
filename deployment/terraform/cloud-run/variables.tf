variable "project_id" {
  description = "GCP project ID where Cloud Run and supporting resources are deployed."
  type        = string
}

variable "region" {
  description = "GCP region for Cloud Run and Artifact Registry."
  type        = string
  default     = "europe-west3"
}

variable "service_name" {
  description = "Name of the Cloud Run service (also used to derive the runtime service account ID)."
  type        = string
  default     = "pokebuddy"
}

variable "image_tag" {
  description = "Tag to pull from GHCR (use an immutable release tag like 1.2.0 or sha-<commit>)."
  type        = string
  default     = "1.2.0"
}

variable "ghcr_repository" {
  description = "GitHub Container Registry repository path without registry prefix."
  type        = string
  default     = "itchimonji/gdg-kids-pokemon-app"
}

variable "container_image" {
  description = "Optional full container image URI override (e.g., if mirroring to an existing Artifact Registry repo). When set, no remote repository is created."
  type        = string
  default     = ""
}

variable "create_artifact_registry_remote" {
  description = "Create an Artifact Registry REMOTE_REPOSITORY proxying https://ghcr.io so Cloud Run can pull GHCR images natively."
  type        = bool
  default     = true
}

variable "artifact_registry_repository_id" {
  description = "Repository ID for the Artifact Registry GHCR remote repository."
  type        = string
  default     = "ghcr-remote"
}

variable "enable_apis" {
  description = "Enable required GCP APIs automatically."
  type        = bool
  default     = true
}

variable "access_mode" {
  description = <<-EOT
    Authentication and network access mode (all modes forbid unauthenticated traffic):
    - personal:    No VPN needed; works on personal @gmail.com GCP accounts at $0 extra cost.
                   Uses INGRESS_TRAFFIC_ALL with strict IAM auth, accessed via `gcloud run services proxy`.
    - iap:         No VPN needed; direct browser HTTPS Google Sign-In via Cloud Run built-in IAP.
                   Requires a GCP Organization (Google Workspace / Cloud Identity).
    - private-vpn: No public endpoint (INGRESS_TRAFFIC_INTERNAL_ONLY); reachable only via VPC / VPN.
  EOT
  type        = string
  default     = "personal"

  validation {
    condition     = contains(["personal", "iap", "private-vpn"], var.access_mode)
    error_message = "access_mode must be one of: personal, iap, private-vpn."
  }
}

variable "allow_deployer_invoker" {
  description = "Automatically grant the currently authenticated Terraform/gcloud user access (roles/run.invoker or roles/iap.httpsResourceAccessor)."
  type        = bool
  default     = true
}

variable "ingress_override" {
  description = "Optional Cloud Run ingress override (e.g., INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER in private-vpn mode). Leave empty to derive from access_mode."
  type        = string
  default     = ""

  validation {
    condition = var.ingress_override == "" || contains([
      "INGRESS_TRAFFIC_INTERNAL_ONLY",
      "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER",
      "INGRESS_TRAFFIC_ALL",
    ], var.ingress_override)
    error_message = "ingress_override must be empty or one of: INGRESS_TRAFFIC_INTERNAL_ONLY, INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER, INGRESS_TRAFFIC_ALL."
  }
}

variable "invoker_members" {
  description = "Additional IAM members allowed to access the app (roles/run.invoker in personal/private-vpn modes, roles/iap.httpsResourceAccessor in iap mode). Unauthenticated access (allUsers / allAuthenticatedUsers) is forbidden."
  type        = list(string)
  default     = []

  validation {
    condition = alltrue([
      for m in var.invoker_members : can(regex("^(user|group|serviceAccount|domain):[^\\s]+$", m))
    ])
    error_message = "Each invoker_members entry must use a valid IAM principal prefix (user:, group:, serviceAccount:, or domain:) with no whitespace; allUsers and allAuthenticatedUsers are forbidden."
  }
}

variable "gemini_auth_mode" {
  description = "Server-side Gemini authentication mode: vertexai (keyless ADC, recommended), api-key (Secret Manager), or none (Demo Scan only)."
  type        = string
  default     = "vertexai"

  validation {
    condition     = contains(["vertexai", "api-key", "none"], var.gemini_auth_mode)
    error_message = "gemini_auth_mode must be one of: vertexai, api-key, none."
  }
}

variable "gemini_model" {
  description = "Gemini model ID used by /api/identify-pokemon."
  type        = string
  default     = "gemini-3.5-flash"
}

variable "vertex_location" {
  description = "GCP location for Vertex AI Gemini requests (used when gemini_auth_mode is vertexai)."
  type        = string
  default     = "europe-west3"
}

variable "gemini_api_key_secret_id" {
  description = "Secret Manager secret ID storing GEMINI_API_KEY (used when gemini_auth_mode is api-key)."
  type        = string
  default     = "pokebuddy-gemini-api-key"
}

variable "create_gemini_api_key_secret" {
  description = "Create the Secret Manager secret container when gemini_auth_mode is api-key (secret value is added out-of-band, never stored in Terraform state)."
  type        = bool
  default     = true
}

variable "vpc_network" {
  description = "Optional VPC network name or self-link for Direct VPC Egress."
  type        = string
  default     = ""
}

variable "vpc_subnetwork" {
  description = "Optional VPC subnetwork name or self-link for Direct VPC Egress."
  type        = string
  default     = ""
}

variable "vpc_egress" {
  description = "Direct VPC Egress routing mode when vpc_network and vpc_subnetwork are set."
  type        = string
  default     = "PRIVATE_RANGES_ONLY"

  validation {
    condition     = contains(["PRIVATE_RANGES_ONLY", "ALL_TRAFFIC"], var.vpc_egress)
    error_message = "vpc_egress must be PRIVATE_RANGES_ONLY or ALL_TRAFFIC."
  }
}

variable "min_instances" {
  description = "Minimum number of warm Cloud Run instances (0 enables scale-to-zero)."
  type        = number
  default     = 0
}

variable "max_instances" {
  description = "Maximum number of Cloud Run instances."
  type        = number
  default     = 3
}

variable "cpu" {
  description = "CPU limit per Cloud Run container instance."
  type        = string
  default     = "1"
}

variable "memory" {
  description = "Memory limit per Cloud Run container instance."
  type        = string
  default     = "512Mi"
}

variable "max_concurrency" {
  description = "Maximum concurrent requests per container instance."
  type        = number
  default     = 80
}

variable "timeout" {
  description = "Request timeout duration for Cloud Run."
  type        = string
  default     = "60s"
}

variable "max_image_body_bytes" {
  description = "Maximum JSON request body size accepted by POST /api/identify-pokemon."
  type        = number
  default     = 2097152
}

variable "gemini_timeout_ms" {
  description = "Upstream timeout in milliseconds for Gemini SDK requests."
  type        = number
  default     = 25000
}

variable "deletion_protection" {
  description = "Enable Cloud Run service deletion protection."
  type        = bool
  default     = false
}

variable "labels" {
  description = "Default labels applied to created GCP resources."
  type        = map(string)
  default = {
    app        = "pokebuddy"
    managed-by = "terraform"
  }
}
