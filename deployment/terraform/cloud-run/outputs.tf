output "service_url" {
  description = "Cloud Run service URL."
  value       = google_cloud_run_v2_service.pokebuddy.uri
}

output "service_name" {
  description = "Cloud Run service name."
  value       = google_cloud_run_v2_service.pokebuddy.name
}

output "service_account_email" {
  description = "Email of the dedicated Cloud Run runtime service account."
  value       = google_service_account.runtime.email
}

output "resolved_image" {
  description = "Container image URI deployed to Cloud Run."
  value       = local.effective_image
}

output "artifact_registry_repository" {
  description = "ID of the created Artifact Registry remote repository (null if overridden)."
  value       = try(google_artifact_registry_repository.ghcr_remote[0].name, null)
}

output "gemini_api_key_secret_name" {
  description = "Secret Manager secret ID used for GEMINI_API_KEY (empty when using Vertex AI ADC or none)."
  value       = local.api_key_secret_name
}
