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
  description = "Tag to pull from GHCR (use an immutable release tag like 1.0.0 or sha-<commit>)."
  type        = string
  default     = "1.0.0"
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
  default     = "gemini-2.5-flash"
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

variable "ingress" {
  description = "Cloud Run ingress setting. Defaults to INGRESS_TRAFFIC_INTERNAL_ONLY for private VPN access."
  type        = string
  default     = "INGRESS_TRAFFIC_INTERNAL_ONLY"

  validation {
    condition     = contains(["INGRESS_TRAFFIC_INTERNAL_ONLY", "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER", "INGRESS_TRAFFIC_ALL"], var.ingress)
    error_message = "ingress must be INGRESS_TRAFFIC_INTERNAL_ONLY, INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER, or INGRESS_TRAFFIC_ALL."
  }
}

variable "invoker_members" {
  description = "IAM members granted roles/run.invoker on the Cloud Run service (e.g., group:family@example.com or user:you@example.com)."
  type        = list(string)
  default     = []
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
  default     = 60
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
