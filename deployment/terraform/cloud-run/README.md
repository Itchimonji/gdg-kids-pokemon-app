# PokéBuddy — Private Cloud Run (Terraform)

Deploys `ghcr.io/itchimonji/gdg-kids-pokemon-app` as a **private Google Cloud Run v2** service (`INGRESS_TRAFFIC_INTERNAL_ONLY` by default) with a dedicated least-privilege runtime service account, structured JSON logging, startup/liveness probes on `GET /api/health`, and an Artifact Registry Remote Repository that transparently proxies `ghcr.io`.

## Prerequisites

- Terraform `>= 1.6.0` (`hashicorp/google ~> 8.12`)
- Authenticated `gcloud` CLI (`gcloud auth application-default login`)
- A GCP project with billing enabled

## Quick Start

```bash
cd deployment/terraform/cloud-run
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your project_id, region, and invoker_members

terraform init
terraform plan
terraform apply
```

### If Using `gemini_auth_mode = "api-key"`

Terraform creates **only the empty Secret Manager secret** so your API key never enters Terraform state. Add the secret version out-of-band after creating the secret (before the first Cloud Run revision starts, or re-run `terraform apply`):

```bash
printf '%s' "$GEMINI_API_KEY" | gcloud secrets versions add pokebuddy-gemini-api-key \
  --project="YOUR_PROJECT_ID" \
  --data-file=-
```

## Verify Over VPN / Authenticated Proxy

```bash
SERVICE_URL="$(terraform output -raw service_url)"
curl -H "Authorization: Bearer $(gcloud auth print-identity-token)" "$SERVICE_URL/api/health"
```

Expected response:

```json
{"ok":true,"geminiConfigured":true,"authMode":"vertexai","model":"gemini-2.5-flash"}
```

## Notes

- **Cloud Run & `ghcr.io`:** Cloud Run pulls only from Artifact Registry. This module creates an Artifact Registry `REMOTE_REPOSITORY` pointing to `https://ghcr.io` automatically (or set `container_image` to use an already mirrored image).
- **Container Egress:** Browsers make zero third-party requests (bundled fonts + same-origin `/api/assets/*` proxy). The Cloud Run container needs outbound egress to Vertex AI / Gemini API and `raw.githubusercontent.com` (for sprites and `.ogg` cries). If using `vpc_egress = "ALL_TRAFFIC"`, ensure Cloud NAT is attached.
- **HTTPS for Webcam:** Browsers require HTTPS for `navigator.mediaDevices.getUserMedia`; Cloud Run provides managed TLS automatically.
- **Remote State:** Uncomment the `backend "gcs"` block in `versions.tf` for team or CI/CD usage.
- **CI Validation:** [`.github/workflows/validate-terraform.yml`](../../../.github/workflows/validate-terraform.yml) automatically runs `terraform fmt -check`, `terraform validate`, and Trivy IaC config scanning on changes under `deployment/terraform/`.
