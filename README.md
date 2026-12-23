# PokéBuddy — Kids Pokémon App (Built with Google Antigravity)

[![Publish Container to GHCR](https://github.com/Itchimonji/gdg-kids-pokemon-app/actions/workflows/publish-container.yml/badge.svg)](https://github.com/Itchimonji/gdg-kids-pokemon-app/actions/workflows/publish-container.yml)
[![Publish Helm Chart to GHCR](https://github.com/Itchimonji/gdg-kids-pokemon-app/actions/workflows/publish-helm.yml/badge.svg)](https://github.com/Itchimonji/gdg-kids-pokemon-app/actions/workflows/publish-helm.yml)
[![Validate Terraform](https://github.com/Itchimonji/gdg-kids-pokemon-app/actions/workflows/validate-terraform.yml/badge.svg)](https://github.com/Itchimonji/gdg-kids-pokemon-app/actions/workflows/validate-terraform.yml)

A kid-friendly, bilingual (English / German) Pokémon web app built iteratively with a 7-year-old using Google Antigravity, React 19, Vite 8, TypeScript, PokeAPI, Gemini 3.5 Flash, and optional Redis (`standalone` or `sentinel`).

## Features

- **Feed & Care (`Feed` / `Füttern`):**
  - Buddy strip (**Your Buddies / Deine Freunde**) with inline `+N` overlapping-thumbnail expander, hover-only type symbol badges, staggered automatic evolutions with live countdown timers, and a top-left remove (`×`) button that clears evolution timers while keeping Pokédex discoveries, Levels, and stats safe.
  - Interactive hero stage with custom hand-cursor petting (`+20 EP` and cozy throttled cries), Shiny toggle, regional form switchers, **Say Name / Vorlesen** speech button, clickable mood bubble, sparkle/ray Level-Up celebrations, and **Level -1 / Reset Level 1** controls.
  - Authentic PokeAPI `.ogg` cries with mood-adjusted pitch and a deterministic type-seeded Web Audio synth fallback for browsers like Safari.
  - Compact 4-column treats grid combining 6 base treats (Oran Berry, Poké Puff, Golden Razz, Rare Candy, Malasada, Pokémon Curry) with up to 24 unlocked Advent treats, using visual berry and star pips instead of dense text.
- **Magic Gemini Webcam Scanner (`Webcam Scan` / `Kamera-Scan`):**
  - Live webcam capture, photo upload, and **Try Demo Scan** mode so kids can test scanning before adding an API key.
  - Gemini 3.5 Flash returns structured JSON including official species match, regional/Mega `regionTag`, `isShiny` flag, and a kid-safe fun fact in English and German with a read-aloud button.
  - Optional Redis SHA-256 scan-result caching (`1h` default) and per-IP sliding-window rate limiting (`20/min` default).
  - Explicit localized error guidance for billing (`402`), quota (`429`), auth (`401/403`), model (`404`), and timeout (`504`) issues. Local dev points parents straight to [Google AI Studio projects](https://aistudio.google.com/projects); production mode hides local `.env` instructions.
- **Complete Pokédex (`Pokédex`):**
  - `1,025` base species (Gen 1–9) plus `184` regional, alternate-type, and Mega forms (`1,209` total entries), progressively loaded (`24` cards per batch with `IntersectionObserver`).
  - Golden **Shiny / Schillernd** mode with a 4-step image fallback chain for regional forms missing high-resolution shiny artwork.
  - Pre-reader friendly 18-type icon filter bar, starter-thumbnail Gen 1–9 pills, icon-labeled status filters (`All`, `Forms`, `Discovered`, `Fed`), trailing `×` clear button, click or click-and-hold Web Speech microphone voice search with fuzzy matching, keyboard-aware scrolling, random surprise modal, and detail modal with clickable evolution chains and form switcher thumbnails.
- **Play Hub (`Play` / `Spielen`, 4th main tab alongside `Feed`, `Webcam Scan`, and `Pokédex`):**
  - **Poké Quiz (`Poké Quiz` / `Poké-Quiz`):** Pre-reader-friendly **Shadow** (`Who’s that Pokémon?` silhouette with progressive tips and inline celebration reveal before moving on) and **Type** (4 elemental buttons excluding dual-type collisions) modes with a sequential **Read All / Alles vorlesen** button. Switch between **Favorites** (Gen 1 + buddies + discovered) and **All 1,025**, earn `+100 XP` buddy bonus on 5-streaks, track **Streak**, **Best**, and **Solved** in `localStorage`, and auto-submit streaks to the optional Redis leaderboard.
  - **Seasonal Activity (Calendar-Driven + Runtime Override):**
    - **Pokémon Labyrinth (Jan 7–Nov 30):** Progressive maze game with sculpted neighbor-aware 3D hedge walls, fog-of-war visibility, off-path black-podium berry traps that reset to start and regenerate the maze, collectible berries, 4-step **Show Path / Weg-Tipp**, arrow/WASD/D-pad/swipe/tap controls, and an illiterate-friendly custom walker picker (search bar, voice mic, dice surprise, 18 visual type icons across all 1,025 Pokémon).
    - **Advent Calendar (Dec 1–23):** Fixed shuffled 24-door grid with unique Pokémon cover art and an aligned golden Pokéball Bézier garland. Opened doors reveal their treat for `2.2s` before fading away to unveil the Pokémon across a 4-tier perspective snowfield (with directional moonlit shadows) plus a sky-flying layer for Delibird, Mew, and Jirachi.
    - **Christmas Tree (Dec 24–Jan 6):** Unlocks automatically on Christmas Eve. Starts completely bare with unified pointer drag-and-drop for 10 ornaments (including tapered gold and red garlands), an animated trash bin drop zone, **Magic Decorate** wand, lights bulb toggle, and plain-tree clear button.
  - **Memory Match:** Classic pairs or Evolution Match (`base ↔ evolution`) across 4 grid levels (`3×2` up to `6×4`), with cries on match and Redis `memoryFlips` rankings.
  - **Gym Badges & Sticker Album:** 12 visual icon badges across feeding, discovery, elemental types, quiz, labyrinth, memory, arena, and creative play with progress bars and read-aloud fanfare.
  - **Type Arena:** Pre-reader-friendly elemental mini-battle (`fire`, `water`, `grass`, `electric`, etc.) awarding buddy XP and discovering wild Pokémon.
  - **Gemini Storytime:** 3-chapter interactive EN/DE adventure starring 1–2 chosen buddies in Forest, Beach, Snow, or Castle with automatic read-aloud and 2 picture choices (graceful offline fallback when Gemini is unavailable).
  - **Drawing Studio:** Touch/mouse canvas with colors, brushes, eraser, translucent buddy tracing guide, and **Magic Check** Gemini Vision compliment (`3–5` stars + read-aloud).
  - **Gift Box:** Send and claim wrapped Pokémon or treat gifts across Sync Codes via Redis.
  - **Global Holiday Theme:** Midnight-blue-to-evergreen winter theme with drifting snow and a continuous 3-voice Web Audio chiptune loop controlled independently from SFX by separate **Music On/Off** and **Sound On/Muted** toolbar pills.
- **Cloud Sync, Leaderboards & Live Feature Flags (Optional Redis):**
  - Shared L2 sprite/cry binary cache (`ioredis`) behind per-pod LRU RAM cache.
  - Cross-device progress sync using kid-friendly codes (e.g., `PIKA-4821`) in the **Progress Backup** modal.
  - **Leaderboard** trophy modal (Quiz Streak, Labyrinth Level, Fewest Steps per level) for families and GDG workshops.
  - Live runtime seasonal mode override (`auto` / `labyrinth` / `advent` / `tree`) via `/api/flags`.
- **Bilingual & Pre-Reader Friendly (EN / DE):**
  - Flag-labeled **Language / Sprache** switcher syncing `document.documentElement.lang`, `document.title`, and ranked natural German/English speech synthesis voices (`voiceschanged`).
  - All state (buddies, levels, care meters, discovered IDs, staggered evolution timers, opened Advent doors, tree ornaments, lights, music, sound, language) persists locally in `localStorage` (`pokebuddy-v1`).

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add your free Gemini API key (for live webcam scanning):
   ```bash
   cp .env.example .env
   ```
   Get a free key from [Google AI Studio](https://aistudio.google.com/apikey) and paste it into `GEMINI_API_KEY=` inside `.env`.
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:5173` in your browser.

## Scripts

```bash
npm run dev            # Start Vite dev server with local Gemini + asset proxy middleware
npm run build:client   # Type-check and build frontend bundle (incl. self-hosted fonts) to dist/
npm run build:server   # Compile standalone production server to dist-server/
npm run build          # Build both client and standalone server
npm test               # Run zero-dependency node:test server contract suite
npm start              # Run production server (PORT=8080, NODE_ENV=production)
npm run preview        # Preview production build locally via Vite
npm run fetch-pokemon  # Refresh src/data/pokemon.json from PokeAPI GraphQL v1beta2
npx tsc --noEmit -p tsconfig.app.json && npx tsc --noEmit -p tsconfig.node.json && npx tsc --noEmit -p tsconfig.server.json && npx tsc --noEmit -p tsconfig.test.json
```

## Production Container & Cloud Run Contract

This repo ships a standalone Node HTTP server (`server/prod.ts`) and pinned multi-stage `Dockerfile` for authenticated Google Cloud Run (`personal`, `iap`, or `private-vpn`) and Kubernetes, with ready-to-use deployment templates in [`deployment/`](deployment/README.md).

```bash
# Build production image (excludes .env via .dockerignore; pinned node:26-alpine digest)
docker build -t pokebuddy:local .

# Run locally with a Gemini API key
docker run --rm -p 8080:8080 -e GEMINI_API_KEY="$GEMINI_API_KEY" pokebuddy:local

# Check health & auth mode
curl http://127.0.0.1:8080/api/health
```

- **Port & host:** Binds `0.0.0.0` on `PORT` (default `8080`), runs as non-root `node` user, drains on `SIGTERM` (9s safety timeout).
- **Pre-compressed static cache & fail-fast startup:** Preloads `pokemon.json` and compresses `dist/` (`br` + `gzip`) into memory before listening. Missing assets or catalog fail startup immediately.
- **Zero third-party browser egress:** Bundles Fredoka/Nunito WOFF2 fonts via `@fontsource/*` and proxies PokeAPI sprites/cries through allowlisted same-origin `/api/assets/*` (`server/assetProxy.ts`, bounded LRU cache), enabling a strict self-only CSP.
- **Auth modes (server-side only):**
  - **Vertex AI ADC (recommended on Cloud Run):** Set `GOOGLE_GENAI_USE_VERTEXAI=true`, `GOOGLE_CLOUD_PROJECT`, and `GOOGLE_CLOUD_LOCATION` (default `europe-west3`).
  - **API Key (local or Secret Manager):** Set `GEMINI_API_KEY`.
- **Timeouts:** Server Gemini client times out at `25s` (`GEMINI_TIMEOUT_MS`) returning `504 GEMINI_TIMEOUT`; frontend aborts stalled requests at `30s`.
- **Probe:** `GET /api/health` (also supports `HEAD`) returns `{ ok, geminiConfigured, authMode, model }`.
- **Logging & traces:** Single-line structured JSON (`severity`, `message`, `timestamp`, metadata) when `NODE_ENV=production` or `LOG_FORMAT=json`, correlating `X-Cloud-Trace-Context` into `logging.googleapis.com/trace`.
- **Security headers:** Sets `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and a strict self-only CSP (`default-src 'self'`).
- **Request limits & slim runtime:** Caps `POST /api/identify-pokemon` JSON payloads at `2 MB` (`MAX_IMAGE_BODY_BYTES`). Only `@google/genai` ships in runtime `node_modules` (`react`/`react-dom` are bundled devDependencies). `Dockerfile` runs pure-JS build stages on `--platform=$BUILDPLATFORM` for fast multi-arch builds and strips unused `npm`, `corepack`, and `yarn` from the runtime image to eliminate base-image package-manager CVEs.

### HTTP Endpoints

- `GET` / `HEAD /api/health` — startup/liveness probe returning `{ ok, geminiConfigured, authMode, model, redis }`.
- `POST /api/identify-pokemon` — Gemini Vision scanner (`2 MB` cap, `25s` timeout, optional Redis SHA-256 scan cache & per-IP rate limiting).
- `GET` / `HEAD /api/assets/sprite/:variant/:id.png` — allowlisted (`artwork`, `artwork-shiny`, `sprite`, `sprite-shiny`) PokeAPI sprite proxy with bounded L1 LRU cache (`512` entries / `32 MB`) and optional L2 Redis binary cache.
- `GET` / `HEAD /api/assets/cry/:track/:id.ogg` — allowlisted (`latest`, `legacy`) PokeAPI cry proxy with bounded L1 LRU cache and optional L2 Redis binary cache.
- `POST /api/sync` & `GET` / `PUT /api/sync/:code` — optional Redis cross-device progress sync (90-day TTL, returns `503` when Redis is disconnected).
- `GET` / `POST /api/leaderboard` — optional Redis sorted-set leaderboards (`quizStreak`, `labyrinthLevel`, `labyrinthSteps` by level, `memoryFlips` by level, and instant `profile` rename).
- `POST /api/story` — Gemini 3-chapter interactive EN/DE kids adventure (`30/min` Redis rate limit, cheerful offline fallback).
- `POST /api/judge-drawing` — Gemini Vision drawing compliment (`3–5` stars, graceful offline fallback).
- `POST /api/gifts`, `GET /api/gifts/:code`, `POST /api/gifts/:code/claim` — optional Redis cross-device wrapped gift inbox (`30d` TTL).
- `GET` / `PUT /api/flags` — optional Redis runtime seasonal feature flag (`auto` / `labyrinth` / `advent` / `tree`; `PUT` checks `X-Admin-Token` when `ADMIN_TOKEN` is set).

### Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(unset)* | Gemini API key (local dev or Secret Manager); ignored when Vertex AI ADC is active |
| `GEMINI_MODEL` | `gemini-3.5-flash` | Gemini model ID used for image identification |
| `GOOGLE_GENAI_USE_VERTEXAI` | `false` | Set `true` or `1` to use keyless Vertex AI ADC on Cloud Run |
| `GOOGLE_CLOUD_PROJECT` (`GCLOUD_PROJECT`) | *(unset)* | GCP project ID for Vertex AI ADC and Cloud Logging trace correlation |
| `GOOGLE_CLOUD_LOCATION` | `europe-west3` | GCP region for Vertex AI requests |
| `PORT` | `8080` | HTTP listen port for `server/prod.ts` |
| `HOST` | `0.0.0.0` | HTTP bind address for `server/prod.ts` |
| `NODE_ENV` | *(unset)* | Set `production` to enable JSON logs and sanitized error responses |
| `LOG_FORMAT` | *(unset)* | Set `json` to force structured JSON logging outside `NODE_ENV=production` |
| `MAX_IMAGE_BODY_BYTES` | `2097152` (2 MB) | Maximum JSON request size accepted by `POST /api/identify-pokemon` |
| `GEMINI_TIMEOUT_MS` | `25000` (25s) | Upstream request timeout for Gemini SDK calls (`504 GEMINI_TIMEOUT`) |
| `REDIS_ENABLED` | `false` | Set `true` or `1` to enable optional Redis integration (`ioredis`) |
| `REDIS_MODE` | `standalone` | Redis topology: `standalone` or `sentinel` |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Standalone Redis connection URL (used when `REDIS_MODE=standalone`) |
| `REDIS_SENTINELS` | *(unset)* | Comma-separated Sentinel `host:port` list (e.g., `10.8.192.13:26379`) |
| `REDIS_MASTER_NAME` | `mymaster` | Sentinel master set name (used when `REDIS_MODE=sentinel`) |
| `REDIS_PASSWORD` | *(unset)* | Optional Redis password |
| `REDIS_DB` | `0` | Redis database index (`0..15`) |
| `REDIS_KEY_PREFIX` | `pokebuddy:` | Key namespace prefix applied to all Redis keys |
| `REDIS_ASSET_TTL_SEC` | `604800` (7d) | TTL for L2 cached sprites and cries in Redis |
| `GEMINI_RATE_LIMIT_PER_MIN` | `20` | Per-IP sliding-window scan limit when Redis is connected (`0` disables) |
| `GEMINI_SCAN_CACHE_TTL_SEC` | `3600` (1h) | TTL for SHA-256 cached Gemini scan responses (`0` disables) |
| `ADMIN_TOKEN` | *(unset)* | Optional shared token required via `X-Admin-Token` for `PUT /api/flags` |

### Container Egress Note

Browsers make zero third-party requests (fonts are bundled via `@fontsource/*`, sprites/cries use same-origin `/api/assets/*`, and CSP is strictly `'self'`). The Cloud Run container itself requires outbound egress to Gemini/Vertex AI and `raw.githubusercontent.com` (for `server/assetProxy.ts`).

### GitHub Container Registry (GHCR)

[`.github/workflows/publish-container.yml`](.github/workflows/publish-container.yml) runs `npm test`, `npm run build`, and all four TypeScript checks, scans the built `linux/amd64` image with Trivy (uploading `CRITICAL`/`HIGH` SARIF results to GitHub Security and failing on fixable `CRITICAL` CVEs), and pushes a multi-arch (`linux/amd64,linux/arm64`) image to `ghcr.io/itchimonji/gdg-kids-pokemon-app`. SLSA build provenance (`actions/attest-build-provenance@v2`) is attached automatically on public repositories and skipped on private ones (`github.event.repository.private == false`).

#### Pull and Run the Pre-Built Container

```bash
# Pull the pinned v1.2.0 multi-arch release (linux/amd64 for Cloud Run, linux/arm64 for Apple Silicon)
docker pull ghcr.io/itchimonji/gdg-kids-pokemon-app:1.2.0

# Run locally with a Gemini API key
docker run --rm -p 8080:8080 \
  -e GEMINI_API_KEY="$GEMINI_API_KEY" \
  ghcr.io/itchimonji/gdg-kids-pokemon-app:1.2.0

# Or pull the rolling latest tag or an immutable commit tag
docker pull ghcr.io/itchimonji/gdg-kids-pokemon-app:latest
docker pull ghcr.io/itchimonji/gdg-kids-pokemon-app:sha-<commit>
```

> Note: The GHCR package is **Public** (no authentication required for `docker pull`). Release notes are available on the [v1.2.0 GitHub Release](https://github.com/Itchimonji/gdg-kids-pokemon-app/releases/tag/v1.2.0).

- **Triggers:** Pushes to `main`, `v*.*.*` tags, `workflow_dispatch`, and PRs (markdown-only and `deployment/**` pushes are ignored via `paths-ignore`; PRs run tests, build, and Trivy scan without pushing).
- **Tags:** `latest` (default branch), `main`, `sha-<commit>`, plus semver tags (`<major>.<minor>.<patch>` and `<major>.<minor>`) on `v*.*.*` releases.
- **Automated updates:** [`.github/dependabot.yml`](.github/dependabot.yml) opens grouped weekly PRs for `npm` (`vite`, `react`, `fonts`), `docker` (keeping the pinned `node:26-alpine` digest fresh), `terraform` (`hashicorp/google`), and `github-actions` (`actions`).
- **Deployment repos:** Pull by immutable `sha-` tag, release tag (`1.2.0`), or digest (or mirror to GCP Artifact Registry for private Cloud Run).

## Deployment (`deployment/`)

Ready-to-use deployment templates live under [`deployment/`](deployment/README.md):

- **Kubernetes Helm Chart ([`deployment/helm/pokebuddy/`](deployment/helm/pokebuddy/)):** `restricted` Pod Security compliant (`readOnlyRootFilesystem: true`, `uid=1000`), `values.schema.json` input validation, `GET /api/health` startup/readiness/liveness probes, optional TLS Ingress, HPA, PDB, NetworkPolicy, and `api-key` (`existingSecret`) or `vertexai` (GKE Workload Identity) modes. Automatically linted, uploaded as a `.tgz` workflow artifact, and published as a **public** OCI chart (no login required for `helm pull`/`install`) by [`.github/workflows/publish-helm.yml`](.github/workflows/publish-helm.yml).
  ```bash
  # Install published OCI chart from GHCR (or use ./deployment/helm/pokebuddy)
  helm upgrade --install pokebuddy oci://ghcr.io/itchimonji/gdg-kids-pokemon-app/charts/pokebuddy \
    --version 0.3.0 \
    --namespace pokebuddy --create-namespace \
    --set gemini.authMode=api-key \
    --set gemini.apiKey.existingSecret=pokebuddy-gemini
  ```
- **Authenticated Google Cloud Run Terraform ([`deployment/terraform/cloud-run/`](deployment/terraform/cloud-run/)):** Deploys Cloud Run v2 with mandatory auth (`allUsers` forbidden) and three `access_mode` profiles: `personal` (default, no VPN — personal Google account via `gcloud run services proxy`), `iap` (built-in Google Sign-In for GCP Organizations), and `private-vpn` (`INGRESS_TRAFFIC_INTERNAL_ONLY`). Includes a dedicated least-privilege service account, keyless Vertex AI ADC (or Secret Manager secret container without storing values in state), optional Direct VPC Egress, and an Artifact Registry Remote Repository proxying `https://ghcr.io`. Automatically formatted, validated, and scanned with Trivy IaC by [`.github/workflows/validate-terraform.yml`](.github/workflows/validate-terraform.yml).
  ```bash
  cd deployment/terraform/cloud-run
  cp terraform.tfvars.example terraform.tfvars   # personal mode (no VPN)
  terraform init && terraform plan && terraform apply
  $(terraform output -raw proxy_command)         # open at http://127.0.0.1:8080
  ```
  > Opening the raw `*.a.run.app` URL directly in a browser in `personal` mode returns `Error: Forbidden` (`403`) by design—use `http://127.0.0.1:8080` via `proxy_command` (or `access_mode = "iap"` in a GCP Organization).

## Project Structure

- `server/geminiHandler.ts`: Framework-agnostic Gemini API handler (Vertex AI ADC or API key, `25s` timeout, catalog preload, Redis scan cache & rate limit).
- `server/assetProxy.ts`: Allowlisted same-origin PokeAPI sprite/cry proxy with bounded L1 LRU cache, mirror fallback, and optional L2 Redis binary cache.
- `server/redisClient.ts`: Optional `ioredis` client supporting `standalone` and `sentinel` modes with non-blocking graceful degradation and in-memory test backend.
- `server/redisFeatureHandler.ts`: REST handlers for `/api/sync`, `/api/leaderboard`, and `/api/flags`.
- `server/prod.ts`: Standalone production HTTP server (in-memory `br`/`gzip` `dist/`, self-only CSP, SPA fallback, trace logging, `/api/*`).
- `server/logger.ts`: Structured JSON logger and `X-Cloud-Trace-Context` parser for Google Cloud Logging.
- `server/__tests__/server.test.ts`: Zero-dependency `node:test` contract tests for logger, Gemini handler, asset proxy, and prod server.
- `server/geminiMiddleware.ts`: Thin Vite plugin wrapper reusing `server/assetProxy.ts` and `server/geminiHandler.ts` in local dev.
- `Dockerfile` / `.dockerignore`: Pinned multi-stage `node:26-alpine` container build running as non-root `node`.
- `deployment/helm/pokebuddy/`: Kubernetes Helm chart (`restricted` PSA, probes, optional Ingress/HPA/PDB/NetworkPolicy).
- `deployment/terraform/cloud-run/`: Authenticated Cloud Run v2 Terraform (`personal`, `iap`, `private-vpn` modes) with Artifact Registry GHCR remote repo.
- `scripts/fetch-pokemon.mjs`: Fetches `1,025` base species, `184` alternate forms, and `457` evolution chains into `src/data/pokemon.json`.
- `src/hooks/usePokemonStore.ts`: `localStorage` store with synchronous `useRef` mirror and staggered evolution scheduler.
- `src/utils/sound.ts`: Pure Web Audio SFX, 16-bar Pokémon-style Christmas chiptune loop, ranked EN/DE Web Speech TTS, and same-origin PokeAPI `.ogg` cry player with synth fallback.
- `src/utils/christmas.ts`: Date-driven seasonal phase helper (`advent`, `tree`, `labyrinth`) with URL/runtime flag override and door unlock check.
- `src/utils/labyrinth.ts`: Deterministic solvable maze generator with biome themes, berries, off-path traps, fog-of-war radius helper, and BFS shortest-path hints.
- `src/components/`: `FeedView`, `ScannerView`, `PokedexView`, `QuizView`, `LabyrinthView`, `HolidayView`, `LeaderboardModal`, `ErrorBoundary`, `PokemonArtwork`, `TypeChip`, and inline SVG `Icons`.

## Architecture Note

The Gemini API call and PokeAPI asset proxy run strictly server-side (`server/geminiHandler.ts`, `server/assetProxy.ts`) via Vite middleware in local dev and the standalone Node HTTP server (`server/prod.ts`) in production containers, so credentials stay off the client and browsers make zero third-party requests.

## License & Disclaimer

Source code is licensed under the [MIT License](LICENSE). PokéBuddy is an unofficial, non-commercial educational project using [PokeAPI](https://pokeapi.co/) data; Pokémon names, trademarks, and artwork belong to Nintendo, Creatures Inc., and GAME FREAK Inc.
