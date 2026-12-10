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
- Invokes the same generation logic as the HTTPS endpoint  

## Manual path (CLI)

```bash
cd cli
# Ensure .env has DEV_/PRD_ PROJECT_ID and EXTERNAL_API_TOKEN values
./generate_and_store_pairings.sh
```

The script prompts for **dev** vs **prd**, then POSTs to `generateAndStoreParcelIdAddressPairings` with a Bearer token.

Optional override: `GENERATE_PAIRINGS_URL` for emulators or custom endpoints.

Full CLI setup: [cli.md](./cli.md).

## What the function does

1. Authenticate (internal token)  
2. Query EGIS Layer 13 for current FY/quarter parcel/address rows  
3. Build pairings JSON  
4. Gzip compress  
5. Store timestamped object in the pairings Cloud Storage bucket  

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
