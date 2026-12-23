# PokéBuddy Deployment Options

Two ready-to-use deployment templates for running the pre-built multi-arch container image `ghcr.io/itchimonji/gdg-kids-pokemon-app:1.0.0` (`linux/amd64` + `linux/arm64`).

## Shared Container Contract

- **Port:** `8080` (`HOST=0.0.0.0`)
- **User:** Non-root `node` (`uid=1000`, `gid=1000`), compatible with `readOnlyRootFilesystem: true` and Kubernetes `restricted` Pod Security Standards
- **Health Probe:** `GET` / `HEAD /api/health` returning `{ ok, geminiConfigured, authMode, model }`
- **Logs:** Single-line structured JSON (`NODE_ENV=production`, `LOG_FORMAT=json`) with `X-Cloud-Trace-Context` correlation
- **Egress:** Browsers make **zero** third-party requests (bundled fonts + same-origin `/api/assets/*` proxy). The server container needs outbound HTTPS (`443`) to Gemini/Vertex AI and `raw.githubusercontent.com`.
- **TLS:** Browsers require HTTPS (or `localhost`) for live webcam scanning (`getUserMedia`).

## Option 1: Kubernetes (`deployment/helm/pokebuddy`)

Best when you already operate a Kubernetes cluster (GKE, k3s, kind, EKS, AKS).

```bash
# Create secret for GEMINI_API_KEY
kubectl create secret generic pokebuddy-gemini --from-literal=GEMINI_API_KEY="$GEMINI_API_KEY"

# Install from the published GHCR OCI chart artifact
helm upgrade --install pokebuddy oci://ghcr.io/itchimonji/gdg-kids-pokemon-app/charts/pokebuddy \
  --version 0.1.0 \
  --namespace pokebuddy --create-namespace \
  --set gemini.authMode=api-key \
  --set gemini.apiKey.existingSecret=pokebuddy-gemini

# Or install directly from this repository checkout
helm upgrade --install pokebuddy ./deployment/helm/pokebuddy \
  --namespace pokebuddy --create-namespace \
  --set gemini.authMode=api-key \
  --set gemini.apiKey.existingSecret=pokebuddy-gemini

# Verify
helm test pokebuddy --namespace pokebuddy
```

[`.github/workflows/publish-helm.yml`](../.github/workflows/publish-helm.yml) lints (with `values.schema.json` input validation), renders multiple value matrices, uploads `pokebuddy-*.tgz` as a GitHub Actions artifact (30-day retention), pushes the **public** OCI chart to `oci://ghcr.io/itchimonji/gdg-kids-pokemon-app/charts/pokebuddy` (no login required for `helm pull`/`install`), and attaches SLSA provenance on public repositories.

For GKE Workload Identity with keyless Vertex AI ADC:

```bash
helm upgrade --install pokebuddy ./deployment/helm/pokebuddy \
  --namespace pokebuddy --create-namespace \
  --set gemini.authMode=vertexai \
  --set gemini.vertexai.project="YOUR_PROJECT_ID" \
  --set serviceAccount.annotations."iam\.gke\.io/gcp-service-account"="pokebuddy-sa@YOUR_PROJECT_ID.iam.gserviceaccount.com"
```

Optional features in `values.yaml`: TLS `ingress`, `autoscaling` (HPA), `podDisruptionBudget`, and `networkPolicy`.

## Option 2: Private Google Cloud Run (`deployment/terraform/cloud-run`)

Best for serverless, scale-to-zero private deployments on GCP behind a VPN (`INGRESS_TRAFFIC_INTERNAL_ONLY`). Creates an Artifact Registry Remote Repository proxying `https://ghcr.io` automatically because Cloud Run cannot pull directly from `ghcr.io`.

```bash
cd deployment/terraform/cloud-run
cp terraform.tfvars.example terraform.tfvars
# Edit project_id, region, and invoker_members

terraform init
terraform plan
terraform apply
```

See [`terraform/cloud-run/README.md`](terraform/cloud-run/README.md) for Secret Manager API key setup and VPN verification steps. [`.github/workflows/validate-terraform.yml`](../.github/workflows/validate-terraform.yml) automatically checks formatting, runs `terraform validate`, and scans the configuration with Trivy IaC.
