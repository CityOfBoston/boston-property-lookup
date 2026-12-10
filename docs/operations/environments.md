# Environments and secrets

## Firebase projects

The repo uses separate Firebase projects for development and production (IDs live in `.firebaserc` / GitHub secrets — do not hardcode secrets in docs).

Select locally:

```bash
firebase login
firebase use <project-alias-or-id>
```

## Frontend environment variables

Loaded via Vite (`VITE_*`). Typical concerns:

| Variable | Role |
|----------|------|
| Firebase web config (`VITE_…`) | Connect SPA to the right project |
| `VITE_ENABLE_TIME_CHANGER` | Show calendar simulator (`true` / unset) |
| Analytics IDs | GA4 when enabled |

Local: `frontend/.env` (gitignored). CI: GitHub secret `DEV_FRONTEND_ENV` / `PROD_FRONTEND_ENV` (or similarly named — see workflow YAML) pasted as a multi-line `.env` file body.

## Functions environment variables

Typical concerns (names may vary slightly — check `functions/.env.example` if present and workflow files):

| Concern | Examples |
|---------|----------|
| EGIS | `EGIS_API_URL` |
| Buckets | pairings, PDF cache, map images, feedback export |
| Auth for internal HTTPS | `EXTERNAL_API_TOKEN` (or equivalent verified by `FunctionsClient`) |
| Firebase project linkage | set by deploy / runtime |

Local: `functions/.env`. CI: `DEV_FUNCTIONS_ENV` / `PROD_FUNCTIONS_ENV` style secrets.

### Storage buckets (code-synced)

`StorageClient.ts` uses:

| Purpose | Bucket |
|---------|--------|
| Parcel/address pairings | `PARCEL_ID_ADDRESS_PAIRINGS_CACHE_BUCKET` (dedicated) |
| Static maps, generated PDFs, feedback CSV | Project **default** Firebase Storage bucket (`admin.storage().bucket()`, no env name) |

That matches objects already in cloud. Deploy may still set unused `STATIC_PROPERTY_MAP_IMAGES_BUCKET`; safe to ignore until cleaned from secrets. Optional leftover note: [active-todos.md](./active-todos.md).

## GitHub Actions secrets (expected set)

Exact names are defined in `.github/workflows/*.yml`. Conceptually you need for each environment:

- Frontend env file body  
- Functions env file body  
- Firebase project ID  
- Firebase CI token and/or service account JSON  

Production should use GitHub **Environments** with protection rules (required reviewers) when possible.

## CLI secrets

See [cli.md](./cli.md) — `DEV_*` / `PRD_*` project IDs and API tokens in `cli/.env`.

## Firestore and Storage rules

- `firestore.rules` / `firestore.indexes.json`  
- `storage.rules` / `storage.cors.json`  

Deploy with Firebase when rules change; they are not updated by frontend-only hosting deploys unless included in the deploy command.
