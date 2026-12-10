# PDF form generation

The app pre-fills Assessing Department application PDFs so residents do not retype parcel ID, owner, address, and assessed value. Domain context for *when* PDFs are offered: [exemptions-and-abatements.md](./exemptions-and-abatements.md). Yearly template swap: [operations/annual-update.md](../operations/annual-update.md).

## Form types

| Requested `formType` | Template file(s) |
|----------------------|------------------|
| `residential` | `residential.pdf` |
| `personal` | `personal.pdf` |
| `abatement` | `abatement_short.pdf` **or** `abatement_long.pdf` (chosen from property type / LUC) |

## Fiscal year folders

Templates live under:

```
functions/src/assets/forms/fyXX/
  residential.pdf
  residential.config.yaml
  personal.pdf
  personal.config.yaml
  abatement_short.pdf
  abatement_short.config.yaml
  abatement_long.pdf
  abatement_long.config.yaml
```

`XX` is the **last two digits** of the fiscal year (`PdfFieldMapper.getPdfPath` / `loadFieldConfig`).  
FY2026 → `fy26/`. FY2027 → `fy27/`.

If the folder or files are missing for the current FY, generation fails — shipping new FY templates is mandatory annual work.

## Field configuration YAML

Each PDF has a sibling `.config.yaml` mapping logical fields to placement.

### Mode: `field_index`

For fillable AcroForm fields — zero-based index into the PDF’s field list.

```yaml
fields:
  parcel_id:
    mode: field_index
    index: 0
```

### Mode: `bounding_box`

For drawing text at coordinates. Config uses a **top-left** origin (Y increases downward) for easier measurement; the generator converts to PDF’s native bottom-left system.

```yaml
fields:
  owner:
    mode: bounding_box
    x: 100
    y: 150
    width: 300
    height: 20
    auto_size_font: true
    max_font_size: 12
    min_font_size: 8
```

US Letter is 612 × 792 points at 72 DPI.

### Standard logical fields

Typically: `parcel_id`, `owner`, `address`, `assessed_value`, plus optional name/zip/date/application_number/class_code/street parts as needed (`mapPropertyDataToFields`).

## Barcodes (not configured in YAML)

Placed automatically: horizontally centered, ~25pt from top, ~80×24 pt, Code128.

| Form | Barcode value |
|------|----------------|
| Residential / personal exemption | Parcel ID |
| Abatement | `{fiscalYear}{sequenceNumber}` (e.g. `202615001`) |

Do not add a barcode field to the YAML configs.

## Sequence numbers (abatement only)

`SequenceClient.getNextAbatementSequenceNumber(year)`:

- Firestore `abatement_sequences/{year}`  
- Starts at **10001**  
- Transactional increment  

## Runtime flow (callable `generatePdf`)

1. Validate `parcelId`, `formType`, optional `date`  
2. Compute fiscal year from date (default now)  
3. Fetch property details from EGIS  
4. Look for cache: `generated-pdfs/{fiscalYear}/{parcelId}/{formType}.pdf` in the project **default** Firebase Storage bucket  
5. On miss: determine subtype, sequence (if abatement), map fields, fill PDF, barcode, store  
6. Return signed inline + attachment URLs + metadata  

HTTPS `downloadPdf` performs the same generation path but streams `application/pdf` as a GET with query params `parcel_id` and `form_type` (current date only; public).

## Frontend entry

Route: `/form?parcelId=…&formType=…` → `PdfGenerationPage` → period gate → `usePdfGeneration` → callable.

## Local testing

```bash
cd functions
yarn test:pdf -- --form-type=residential --parcel-id=0123456789 --output-path=./test/output/test.pdf
```

Useful flags: `--form-type`, `--parcel-id`, `--fiscal-year`, `--output-path`.

Workflow: generate → visually inspect → tweak YAML coordinates → repeat.

## Cache behavior (repeat)

Cache key includes **fiscal year**, parcel ID, and form type. A new FY automatically misses old cache. Within a FY, identical requests reuse the stored PDF (stable application numbers for abatements once generated).

## Adding a new fiscal year’s forms (summary)

1. Create `forms/fy{XX}/`  
2. Drop in four PDFs  
3. Copy prior year’s configs; adjust coordinates for new layouts  
4. Run `test:pdf` for each type  
5. Deploy **functions** (assets ship with the functions bundle)  

Full checklist including rates and pairings: [operations/annual-update.md](../operations/annual-update.md).
