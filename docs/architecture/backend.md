# Backend architecture (Cloud Functions)

Backend code lives in `functions/`. It is Firebase Functions v2 + TypeScript + Admin SDK.

Setup and scripts: [`functions/README.md`](../../functions/README.md). Full export list: [reference/cloud-functions.md](../reference/cloud-functions.md).

## Layout

```
functions/src/
├── index.ts              # Initializes Admin; re-exports all functions
├── callable/             # Client SDK callable handlers
├── https/                # HTTP endpoints
├── scheduler/            # Cron triggers
├── lib/                  # Shared clients and domain helpers
│   ├── EGISClient.ts     # EGIS MapServer queries + fiscal year/quarter helper
│   ├── PdfGenerator.ts   # Fill PDF fields, barcodes, form subtype choice
│   ├── PdfFieldMapper.ts # Load fyXX YAML configs + map property → fields
│   ├── SequenceClient.ts # Abatement application sequence numbers
│   ├── StorageClient.ts  # Pairings, maps, PDFs, feedback CSV
│   ├── FirestoreClient.ts
│   ├── FunctionsClient.ts# Auth / rate-limit helpers for HTTPS
│   └── BarcodeGenerator.ts
├── assets/forms/fyXX/    # PDF templates + .config.yaml per fiscal year
└── types/                # Shared TypeScript types
```

Assets are copied into the build output (`copy-assets` on build) so deployed functions can read `fyXX` PDFs and configs from disk.

## Function families

### Callable (frontend SDK)

Used for interactive SPA flows: property details, summaries, master overview, pairings download, feedback write, PDF generate.

### HTTPS

| Function | Audience |
|----------|----------|
| `downloadPdf` | Public direct download links |
| `generateAndStoreParcelIdAddressPairings` | Internal (API token) — rebuild search index |
| `exportFeedback` | Internal (API token) — CSV export |

### Scheduler

| Function | Schedule |
|----------|----------|
| `runYearlyParcelIdAddressPairingsUpdate` | `0 0 1 1 *` America/New_York (midnight Jan 1). Rebuilds pairings in-process; does not HTTP-call the token-protected endpoint. |

## Fiscal year on the backend

`getFiscalYearAndQuarter(date)` in `EGISClient.ts`:

- Before July 1 → FY = calendar year, quarter **`"3"`** (actual tax half)  
- On/after July 1 → FY = calendar year + 1, quarter **`"1"`** (preliminary half)

That quarter string selects tax layers (14 vs 12) and filters other temporal layers. Same FY concept as the frontend: July–June named by ending year. See [domain/fiscal-year-and-taxes.md](../domain/fiscal-year-and-taxes.md) and [domain/egis-data.md](../domain/egis-data.md).

## PDF pipeline (summary)

1. Resolve FY from date  
2. Fetch property via EGIS helpers  
3. Check Storage cache `generated-pdfs/{fy}/{parcelId}/{formType}.pdf`  
4. On miss: map fields, optional abatement sequence, barcode, fill template from `assets/forms/fy{YY}/`  
5. Store + return URLs (callable) or stream bytes (HTTPS download)

Details: [domain/pdf-forms.md](../domain/pdf-forms.md).

## Storage buckets (conceptual)

Exact bucket names come from environment variables (see [operations/environments.md](../operations/environments.md)):

- Parcel ID / address pairings gzip  
- Static map PNGs  
- Generated PDF cache  
- Feedback CSV exports  

## Local testing

- `yarn build` / `yarn build:watch`  
- `yarn serve` — Firebase emulators  
- `yarn test:pdf` — generate a sample filled PDF to inspect field placement  

PDF test workflow is part of [domain/pdf-forms.md](../domain/pdf-forms.md) and [operations/annual-update.md](../operations/annual-update.md).
