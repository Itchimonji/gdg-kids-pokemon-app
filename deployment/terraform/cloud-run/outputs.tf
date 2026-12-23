output "service_url" {
  description = "Cloud Run service URL (requires IAM auth or IAP depending on access_mode)."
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

output "access_mode" {
  description = "Configured access mode (personal, iap, or private-vpn)."
  value       = var.access_mode
}

output "effective_ingress" {
  description = "Effective Cloud Run ingress setting."
  value       = local.effective_ingress
}

output "deployer_email" {
  description = "Authenticated deployer email automatically granted access (null when allow_deployer_invoker is false)."
  value       = try(data.google_client_openid_userinfo.me[0].email, null)
}

output "proxy_command" {
  description = "Command to open the authenticated Cloud Run app locally at http://127.0.0.1:8080 (null in iap mode, where users connect directly to service_url in the browser)."
  value       = var.access_mode == "iap" ? null : "gcloud run services proxy ${google_cloud_run_v2_service.pokebuddy.name} --project=${var.project_id} --region=${var.region} --port=8080"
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
