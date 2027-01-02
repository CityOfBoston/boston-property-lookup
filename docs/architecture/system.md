# System architecture

End-to-end view of Boston Property Lookup. For frontend layering see [frontend.md](./frontend.md). For Cloud Functions layout see [backend.md](./backend.md).

## Big picture

```
┌──────────────────────┐
│  Resident browser    │
│  React SPA (Hosting) │
└──────────┬───────────┘
           │ HTTPS (Firebase SDK callables + optional HTTPS)
           ▼
┌──────────────────────┐       ┌─────────────────────┐
│  Cloud Functions     │──────▶│  EGIS MapServer     │
│  (TypeScript)        │       │  Assessing Online   │
└──────────┬───────────┘       └─────────────────────┘
           │
           ├──────────▶ Firestore   (feedback, abatement_sequences)
           ├──────────▶ Cloud Storage
           │              • parcel pairings .json.gz
           │              • static-map-images/{parcelId}.png
           │              • generated-pdfs/{fy}/{parcel}/{type}.pdf
           │              • feedback-export-*.csv
           └──────────▶ Secret Manager / env (API tokens, buckets)
```

## Major flows (repeated with detail in domain docs)

### Search

1. On load, the SPA asks `getCurrentParcelIdAddressPairings` for the latest gzip index.  
2. Browser inflates with pako, caches in IndexedDB (calendar-year + 24h freshness).  
3. Fuse.js fuzzy-matches addresses; parcel IDs use digit matching.  
4. Matched IDs call `fetchPropertySummariesByParcelIds` (EGIS).  
5. Results group by Layer 15 family for display.

Details: [domain/parcels-and-search.md](../domain/parcels-and-search.md).

### Property details

1. Route `/details?parcelId=…` (optional `date` for TimeChanger / FY simulation).  
2. Callable `fetchPropertyDetailsByParcelId` aggregates EGIS layers for that parcel and FY/quarter.  
3. Static map: generate once from geometry, cache PNG in Storage, return signed URL.  
4. Frontend presenters + YAML content shape taxes, exemptions, abatements messaging for “now.”  
5. If the details load fails, the page shows an error with **Back to search** and **Back to home**. Missing optional fields still render.

Details: [domain/egis-data.md](../domain/egis-data.md), [domain/fiscal-year-and-taxes.md](../domain/fiscal-year-and-taxes.md).

### PDF application

1. Resident opens `/form?parcelId=…&formType=residential|personal|abatement` while the phase is open.  
2. Callable `generatePdf` (or public HTTPS `downloadPdf`) loads FY templates from `functions/src/assets/forms/fyXX/`.  
3. Fields filled from EGIS-derived property data; barcodes and abatement sequence numbers applied.  
4. PDF cached under `generated-pdfs/{fiscalYear}/{parcelId}/{formType}.pdf`.

Details: [domain/pdf-forms.md](../domain/pdf-forms.md).

### Pairings refresh (ops)

1. Scheduler `runYearlyParcelIdAddressPairingsUpdate` (Jan 1, in-process) or CLI / HTTPS `generateAndStoreParcelIdAddressPairings` (Bearer `EXTERNAL_API_TOKEN`).  
2. Pulls Layer 13 addresses for current FY/quarter from EGIS.  
3. Writes timestamped `.json.gz` to the pairings bucket.  
4. Clients pick up the new file within their IndexedDB TTL (or after a forced cache bump).

Details: [operations/pairings-refresh.md](../operations/pairings-refresh.md).

## Trust boundaries

| Surface | Auth |
|---------|------|
| Public SPA | No login for lookup |
| Callable property / pairings / generatePdf / feedback | Firebase callable channel; rate limiting via shared client helpers |
| HTTPS `downloadPdf` | Public GET with validated query params |
| HTTPS pairings generate + feedback export | Internal — Bearer API token |
| Firestore / Storage rules | Configured at repo root (`firestore.rules`, `storage.rules`) |

## Environments

Development and production are separate Firebase projects. GitHub Actions deploys:

- **Dev**: automatic on push/merge to `main` (path-filtered frontend vs functions)  
- **Prod**: manual workflow with typed confirmation  

See [operations/deployment.md](../operations/deployment.md) and [operations/environments.md](../operations/environments.md).

## Design principle: content vs logic

- **Calendar math and phase machines** live in TypeScript (`periods.ts`, hooks).  
- **Wording, links, rates, disclaimer dates** live in YAML so Assessing can change copy/rates without a React rewrite.  
- **PDF layouts** live as binary templates + YAML field maps per fiscal year folder.

That split is why annual updates touch YAML and `fyXX` assets more often than page components. See [operations/annual-update.md](../operations/annual-update.md).
