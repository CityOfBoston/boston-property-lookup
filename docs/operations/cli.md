# CLI tools

Directory: `cli/`. Shell scripts for admin tasks that are awkward from the Firebase Console alone.

## Scripts

### `generate_and_store_pairings.sh`

Triggers HTTPS `generateAndStoreParcelIdAddressPairings` for **dev** or **prd**.

Use for initial setup, failed scheduler recovery, or mid-year EGIS publishes. Details: [pairings-refresh.md](./pairings-refresh.md).

### `export_feedback.sh`

Triggers HTTPS `exportFeedback`, then downloads the CSV locally as `feedback-export-{env}-{timestamp}.csv`.

Details: [domain/feedback.md](../domain/feedback.md).

### `egis-arcgis-explorer.html`

Static helper page for exploring EGIS endpoints during development (open in a browser). Not part of production runtime.

## Setup

1. Create `cli/.env` (gitignored):

```bash
DEV_PROJECT_ID=...
DEV_EXTERNAL_API_TOKEN=...
PRD_PROJECT_ID=...
PRD_EXTERNAL_API_TOKEN=...
```

2. Ensure scripts are executable (`chmod +x *.sh` if needed).  
3. Run from `cli/` so `.env` resolves.

### Optional URL overrides

| Variable | Purpose |
|----------|---------|
| `GENERATE_PAIRINGS_URL` | Override pairings function URL |
| `EXPORT_FEEDBACK_URL` | Override export function URL |

## Security

- Never commit `.env` or tokens  
- Prefer separate tokens for dev and prod  
- Test in **dev** before **prd**  

## Troubleshooting (short)

| Symptom | Check |
|---------|--------|
| `.env` not found | Create `cli/.env` |
| 401 / 403 | Token value, IAM, correct env |
| 404 | `PROJECT_ID`, region (`us-central1`), function deployed |
| Timeout | EGIS health; function logs; pairings is a heavy job |
