# Parcel ID / address pairings refresh

The search index is a gzip file of `{ parcelId, fullAddress }` records. Without a fresh index, autocomplete and search miss new or changed addresses even if EGIS is correct.

Domain background: [domain/parcels-and-search.md](../domain/parcels-and-search.md).

## When to refresh

- **January 1** — automatic via `runYearlyParcelIdAddressPairingsUpdate`  
- **After EGIS publishes** significant Assessing data for a new FY/quarter mid-year  
- **New environment setup** — first time search will work  
- **Incident** — search empty/stale after a bad deploy or failed scheduled run  

## Automatic path

Scheduler function `runYearlyParcelIdAddressPairingsUpdate`:

- Cron: `0 0 1 1 *` (midnight January 1)  
- Timezone: `America/New_York`  
- Runs the same Layer 13 → gzip helper as the HTTPS endpoint, **in-process**  
- Does **not** call the HTTPS URL and does **not** send `EXTERNAL_API_TOKEN`  
- Timeout / memory: `1800s` (scheduled-function max) and `1GiB`, because a citywide rebuild takes minutes

If the helper throws, the scheduled run fails. A 401 on the HTTPS endpoint is unrelated to the cron job after this design.

The 2027-01-01 prod run failed because the old scheduler mocked an HTTP request with empty headers. After auth was hardened to stop on 401, that mock never rebuilt the index. Recover with the CLI below; do not rotate secrets for that failure.

## Manual path (CLI)

```bash
cd cli
# Ensure .env has DEV_/PRD_ PROJECT_ID and EXTERNAL_API_TOKEN values
./generate_and_store_pairings.sh
```

The script prompts for **dev** vs **prd**, then POSTs to `generateAndStoreParcelIdAddressPairings` with `Authorization: Bearer <token>`.

The token must match GCP Secret Manager secret `EXTERNAL_API_TOKEN` in that Firebase project. GitHub Actions secrets (`PROD_FUNCTIONS_ENV`, etc.) are for deploy-time env files; they are not what this HTTPS check reads at runtime.

Optional override: `GENERATE_PAIRINGS_URL` for emulators or custom endpoints.

Full CLI setup: [cli.md](./cli.md).

## What the HTTPS function does

1. Authenticate (`Authorization: Bearer` vs Secret Manager `EXTERNAL_API_TOKEN`)  
2. Query EGIS Layer 13 for current FY/quarter parcel/address rows  
3. Build pairings JSON  
4. Gzip compress  
5. Store timestamped object in the pairings Cloud Storage bucket  

The January 1 scheduler skips step 1 and starts at the Layer 13 fetch.

## Client pickup

Browsers cache pairings in IndexedDB for up to **24 hours** within the same calendar year. After a refresh:

- Wait for TTL, or  
- Clear site data / bump `DB_VERSION` if you changed the on-disk format  

## Verification

1. Call succeeds (CLI prints success JSON)  
2. New object appears in the pairings bucket  
3. In the SPA: search a newly added address; confirm hit  
4. Check function logs on failure (EGIS timeouts are common)

## Storage note (repeat)

Pairings are stored in **Cloud Storage** as `.json.gz`, not in Firestore. Firestore is used for feedback and abatement sequence counters.
