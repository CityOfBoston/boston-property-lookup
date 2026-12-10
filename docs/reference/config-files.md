# Configuration file inventory

Where knobs live. Prefer changing YAML/config over hardcoding when the existing pattern supports it.

## Frontend YAML / content

| File | Purpose |
|------|---------|
| `frontend/src/utils/content.yaml` | Component copy, shared strings, **maintenance** flag |
| `frontend/src/utils/periods.yaml` | Phase messages, URLs, exemption links, TimeChanger range |
| `frontend/src/utils/fiscalData.yaml` | Per-FY tax rates + owner disclaimer Q1/Q3 dates |
| `frontend/src/utils/periods.ts` | Checkpoint **logic** (not copy) |
| `frontend/src/utils/fiscalData.ts` | Loaders for fiscal YAML |
| `frontend/src/utils/periodsLanguage.ts` | Template fill for period strings |
| `frontend/src/utils/contentMapper.ts` | Bridge into content YAML |

## PDF assets (functions)

| Path | Purpose |
|------|---------|
| `functions/src/assets/forms/fyXX/*.pdf` | Templates for that fiscal year |
| `functions/src/assets/forms/fyXX/*.config.yaml` | Field placement maps |

## Firebase / Google Cloud

| File | Purpose |
|------|---------|
| `firebase.json` | Hosting, functions, emulators wiring |
| `.firebaserc` | Project aliases |
| `firestore.rules` | Firestore security |
| `firestore.indexes.json` | Indexes |
| `storage.rules` | Storage security |
| `storage.cors.json` | CORS for Storage |

## CI / ops

| Path | Purpose |
|------|---------|
| `.github/workflows/deploy-dev.yml` | Auto deploy to dev |
| `.github/workflows/deploy-prod.yml` | Manual prod deploy |
| `.github/workflows/broadcast-release-notes.yml` | Release → Slack |
| `.github/config/releaseNotesConfig.yml` | Release notes config |
| `cli/.env` | Local tokens for admin scripts (gitignored) |
| `frontend/.env` / `functions/.env` | Local runtime env (gitignored) |

## Documentation meta

| Path | Purpose |
|------|---------|
| `docs/` | Source of truth for understanding ([conventions.md](../conventions.md)) |
| `AGENTS.md` | Agent entrypoint citing docs |
| `README.md`, `frontend/README.md`, `functions/README.md` | Setup only |
