terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.12"
    }
  }

  # Recommended for team/CI usage: store state in a versioned GCS bucket.
  # backend "gcs" {
  #   bucket = "YOUR_TF_STATE_BUCKET"
  #   prefix = "pokebuddy/cloud-run"
  # }
}

provider "google" {
  project        = var.project_id
  region         = var.region
  default_labels = var.labels
}
