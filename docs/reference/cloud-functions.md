# Cloud Functions reference

All exports are wired through `functions/src/index.ts`. Narrative backend overview: [architecture/backend.md](../architecture/backend.md).

## Callable functions

| Export | Source | Purpose |
|--------|--------|---------|
| `fetchPropertyDetailsByParcelId` | `callable/FetchPropertyDetailsByParcelId.ts` | Full property payload + static map URL; optional date → FY/quarter |
| `fetchPropertySummariesByParcelIds` | `callable/FetchPropertySummariesByParcelIds.ts` | Batch summaries for search results |
| `fetchMasterParcelOverviewByParcelId` | `callable/FetchMasterParcelOverviewByParcelId.ts` | Children / family overview from Layer 15 |
| `getCurrentParcelIdAddressPairings` | `callable/GetCurrentParcelIdAddressPairings.ts` | Latest pairings gzip as base64 |
| `storePropertyFeedback` | `callable/StorePropertyFeedback.ts` | Write feedback to Firestore |
| `generatePdf` | `callable/GeneratePdf.ts` | Pre-filled PDF; returns signed URLs + metadata |

## HTTPS functions

| Export | Source | Auth | Purpose |
|--------|--------|------|---------|
| `downloadPdf` | `https/DownloadPdf.ts` | Public GET | Stream PDF (`parcel_id`, `form_type`) |
| `generateAndStoreParcelIdAddressPairings` | `https/GenerateAndStoreParcelIdAddressPairings.ts` | Internal Bearer | Rebuild search index |
| `exportFeedback` | `https/ExportFeedback.ts` | Internal Bearer | Feedback → CSV in Storage |

### `downloadPdf` query params

- `parcel_id` (required) — validated length/charset  
- `form_type` (required) — `residential` \| `personal` \| `abatement`  

Uses **current** date for FY (no date override). Compare with callable `generatePdf`, which can accept a date for QA.

## Scheduler functions

| Export | Source | Schedule |
|--------|--------|----------|
| `runYearlyParcelIdAddressPairingsUpdate` | `scheduler/RunYearlyParcelIdAddressPairingsUpdate.ts` | `0 0 1 1 *` America/New_York. In-process Layer 13 rebuild; HTTPS pairings generate stays Bearer-protected for CLI. |

## Shared libraries (`functions/src/lib/`)

| Module | Role |
|--------|------|
| `EGISClient.ts` | MapServer queries, FY/quarter helper, layer constants |
| `PdfGenerator.ts` | Fill fields, barcodes, short/long abatement choice |
| `PdfFieldMapper.ts` | Load `fyXX` YAML + map property → field values + PDF paths |
| `SequenceClient.ts` | Abatement sequence numbers in Firestore |
| `StorageClient.ts` | Pairings, maps, PDFs, feedback CSV |
| `FirestoreClient.ts` | Feedback CRUD helpers |
| `FunctionsClient.ts` | HTTPS auth / rate limiting helpers |
| `BarcodeGenerator.ts` | Code128 (and related) barcode rendering |

## Types

Shared TypeScript types: `functions/src/types/`.
