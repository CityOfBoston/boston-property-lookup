# Deployment

Boston Property Lookup deploys with Firebase (Hosting + Functions) and GitHub Actions.

## Environments

| Environment | Typical trigger |
|-------------|-----------------|
| Development | Push / merge to `main` (path-filtered) |
| Production | Manual GitHub Actions workflow; type `deploy` to confirm |

Secret names and env file formats: [environments.md](./environments.md).

## GitHub Actions

Workflows live under `.github/workflows/`:

### `deploy-dev.yml`

- Detects whether `frontend/**` and/or `functions/**` changed  
- Builds and deploys only what changed to the **dev** Firebase project  

### `deploy-prod.yml`

- `workflow_dispatch` only  
- Requires confirmation string `deploy`  
- Builds and deploys frontend **and** functions to **prod**  

### `broadcast-release-notes.yml`

- On GitHub Release, can post notes to Slack (see workflow + `releaseNotesConfig.yml`)

## Manual Firebase deploy

From repo root (with correct `firebase use` project):

```bash
firebase deploy                 # all configured targets
firebase deploy --only hosting
firebase deploy --only functions
```

Frontend must be built (`frontend` → `dist`) before hosting deploy. Functions must be built (`functions` → `dist`, including copied PDF assets).

## What must ship together for FY updates

| Change | Deploy target |
|--------|----------------|
| New `fyXX` PDFs/configs | **Functions** |
| `fiscalData.yaml` / `periods.yaml` / `content.yaml` / public tax-rate PDF | **Frontend** |
| Pairings refresh | **No code deploy** — run function / CLI against env |
| `EGISClient` logic | **Functions** |

See [annual-update.md](./annual-update.md).

## Monitoring after deploy

- GitHub Actions logs  
- Firebase Console → Functions logs / Hosting  
- `cd functions && yarn logs` or `firebase functions:log`  
- Spot-check search, details, one PDF generate on the target URL  
