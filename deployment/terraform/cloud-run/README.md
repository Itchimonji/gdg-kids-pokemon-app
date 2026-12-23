# PokéBuddy — Cloud Run (Terraform)

Deploys the public multi-arch image `ghcr.io/itchimonji/gdg-kids-pokemon-app:1.2.0` to **Google Cloud Run v2** with **mandatory authentication** (`invoker_iam_disabled = false`; `allUsers` and `allAuthenticatedUsers` are blocked by Terraform validation).

Supports three `access_mode` profiles so anyone can deploy securely — from a **personal `@gmail.com` GCP account with no VPN** to a locked-down private VPN environment.

## Access Modes (`access_mode`)

| Mode | Best For | VPN Needed? | How Users Connect | Extra Cost |
| :--- | :--- | :--- | :--- | :--- |
| `personal` *(default)* | Personal `@gmail.com` GCP accounts, GDG workshops | **No** | `gcloud run services proxy` → `http://127.0.0.1:8080` | `$0` |
| `iap` | GCP Organization accounts (Workspace / Cloud Identity) | **No** | Direct browser HTTPS with Google Sign-In (Cloud Run built-in IAP) | `$0` |
| `private-vpn` | Private VPC / VPN environments (no public endpoint) | **Yes** | Internal ingress (`INGRESS_TRAFFIC_INTERNAL_ONLY`) over VPN | VPC/VPN |

## Prerequisites

- Terraform `>= 1.6.0` (`hashicorp/google ~> 8.12`)
- Authenticated `gcloud` CLI (`gcloud auth login` and `gcloud auth application-default login`)
- A GCP project with billing enabled

## Option 1: Personal GCP Account (Default, No VPN)

Works on any personal Google account with zero extra networking setup and zero unauthenticated exposure.

```bash
cd deployment/terraform/cloud-run
cp terraform.tfvars.example terraform.tfvars
# Set project_id (your personal GCP project) and optionally invoker_members

terraform init
terraform plan
terraform apply
```

Because `allow_deployer_invoker = true`, Terraform automatically grants your logged-in Google account `roles/run.invoker`. Open the app locally with:

```bash
$(terraform output -raw proxy_command)
# Runs: gcloud run services proxy pokebuddy --project=... --region=europe-west3 --port=8080
```

Visit `http://127.0.0.1:8080` in your browser! Every request is authenticated with your personal Google account, and `http://127.0.0.1:8080` counts as a browser **Secure Context**, so live webcam scanning works immediately.

*(To share with family/friends who have Google accounts, add `"user:friend@gmail.com"` to `invoker_members` and have them run the same `gcloud run services proxy` command.)*

## Option 2: Direct Browser Sign-In via Built-In IAP (`access_mode = "iap"`)

Requires a **GCP Organization** (Google Workspace or Cloud Identity). Grants `roles/run.invoker` strictly to the IAP service agent (`gcp-sa-iap`) and grants `roles/iap.httpsResourceAccessor` to you and `invoker_members`:

```bash
cp terraform.iap.tfvars.example terraform.tfvars
terraform init && terraform apply
terraform output -raw service_url
```

On a brand-new GCP project where IAP has never been enabled before, create the IAP service identity once before running `terraform apply`:

```bash
gcloud beta services identity create --service=iap.googleapis.com --project="YOUR_PROJECT_ID"
```

## Option 3: Private VPN-Only (`access_mode = "private-vpn"`)

Sets `INGRESS_TRAFFIC_INTERNAL_ONLY` with no public endpoint (optional Direct VPC Egress):

```bash
cp terraform.private-vpn.tfvars.example terraform.tfvars
terraform init && terraform apply
```

Verify over VPN with an identity token:

```bash
SERVICE_URL="$(terraform output -raw service_url)"
curl -H "Authorization: Bearer $(gcloud auth print-identity-token)" "$SERVICE_URL/api/health"
```

## Using a Gemini API Key Instead of Vertex AI ADC

By default, `gemini_auth_mode = "vertexai"` uses keyless Application Default Credentials (`roles/aiplatform.user`). To use a free AI Studio API key instead, set `gemini_auth_mode = "api-key"` in `terraform.tfvars`.

Terraform creates **only the empty Secret Manager secret** so your key never enters Terraform state. Populate it out-of-band:

```bash
printf '%s' "$GEMINI_API_KEY" | gcloud secrets versions add pokebuddy-gemini-api-key \
  --project="YOUR_PROJECT_ID" \
  --data-file=-
```

## Troubleshooting: `Error: Forbidden` (`403`) on `*.a.run.app`

If `terraform apply` succeeded and opening `https://pokebuddy-<hash>-ey.a.run.app/` directly in a browser returns **`Error: Forbidden` (`403`)**, this is **expected** in `access_mode = "personal"`.

- **Why it happens:** `invoker_iam_disabled = false` requires a GCP IAM Identity Token (`Authorization: Bearer ...`) on every request. Plain browsers do not attach that token when visiting a raw `*.a.run.app` URL directly, so Cloud Run blocks the request—confirming the app is not exposed unauthenticated.
- **Fix (personal accounts, `$0`, no VPN):** Run the proxy output command and open `http://127.0.0.1:8080`:
  ```bash
  $(terraform output -raw proxy_command)
  ```
  `gcloud run services proxy` attaches your personal Google Identity Token automatically, and `http://127.0.0.1:8080` satisfies the browser Secure Context required for live webcam scanning.
- **Want direct browser HTTPS sign-in without a CLI proxy?** Switch to `access_mode = "iap"` (requires a GCP Organization—Google Workspace or Cloud Identity).
- **If `gcloud run services proxy` itself returns `403`:** Confirm `gcloud auth list` matches the deployer account (`allow_deployer_invoker = true`) or an email listed in `invoker_members`.
- **In `private-vpn` mode:** Verify you are connected to the VPN and sending an identity token (or routing through an internal load balancer).

## Notes

- **Cloud Run & `ghcr.io`:** Cloud Run pulls only from Artifact Registry. This module creates an Artifact Registry `REMOTE_REPOSITORY` pointing to `https://ghcr.io` automatically (or set `container_image` to use an already mirrored image).
- **Container Egress:** Browsers make zero third-party requests (bundled fonts + same-origin `/api/assets/*` proxy). The Cloud Run container needs outbound egress to Vertex AI / Gemini API and `raw.githubusercontent.com`. If using `vpc_egress = "ALL_TRAFFIC"`, ensure Cloud NAT is attached.
- **Optional Redis (Memorystore / Sentinel):** When connecting to a private Redis instance over Direct VPC Egress, set `REDIS_ENABLED=true`, `REDIS_MODE=standalone` (or `sentinel`), `REDIS_URL` (or `REDIS_SENTINELS` + `REDIS_MASTER_NAME`), `REDIS_PASSWORD`, and `REDIS_DB` on the Cloud Run service to enable shared L2 asset caching, Gemini rate limiting/scan caching, cross-device progress sync, leaderboards, and live seasonal flags.
- **Remote State:** Uncomment the `backend "gcs"` block in `versions.tf` for team or CI/CD usage.
- **CI Validation:** [`.github/workflows/validate-terraform.yml`](../../../.github/workflows/validate-terraform.yml) automatically runs `terraform fmt -check`, `terraform validate`, and Trivy IaC config scanning on changes under `deployment/terraform/`.
