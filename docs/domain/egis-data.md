# EGIS data (Assessing Online MapServer)

EGIS is Boston’s Enterprise GIS. This app does not store the City’s property database; Cloud Functions **read** the Assessing `properties_boston_gov` MapServer and shape the results for the SPA.

Base URL comes from env `EGIS_API_URL` (ArcGIS REST MapServer). Deployed / local values:

| Environment | Host / service |
|-------------|----------------|
| **Prod** | `https://gisportal.boston.gov/arcgis/rest/services/Assessing/properties_boston_gov/MapServer` |
| **Dev / test** | `https://testgisportal.boston.gov/arcgis/rest/services/Assessing/properties_boston_gov/MapServer` |

Set via GitHub secrets `PROD_FUNCTIONS_ENV` / `DEV_FUNCTIONS_ENV` (and local `functions/.env`). Layer `/query` and static map `/export` both use that MapServer base.

Client implementation: `functions/src/lib/EGISClient.ts` (large file; header comments document temporal field patterns — keep those comments accurate when editing).

## Fiscal year and quarter on every temporal query

`getFiscalYearAndQuarter(date)`:

- Date in **January–June** → `{ year: calendarYear, quarter: "3" }`  
- Date in **July–December** → `{ year: calendarYear + 1, quarter: "1" }`  

Same July–June FY naming as the frontend. Quarter `"1"` drives preliminary tax layer usage; `"3"` drives actual tax layer usage.

## Layers this app uses

| Layer | Name / role | Temporal filter pattern |
|-------|-------------|-------------------------|
| **0** | Geometry (parcel polygon) | None (current) |
| **5** | Value history | `fiscal_year` |
| **6** | Residential attributes | `fiscal_year` + `quarter` |
| **7** | Owners (`owner_name`, `seqno`) | `fiscal_year` + `quarter` |
| **9** | Condo attributes | `fiscal_year` + `quarter` |
| **10** | Outbuildings | `fiscal_year` + `quarter` |
| **11** | Sales | Date fields (not FY/quarter) |
| **12** | Taxes (actual / Q3) | `bill_year` |
| **13** | Real estate / address (also **search pairings**) | `fiscal_year` (+ quarter where applicable) |
| **14** | Preliminary taxes (Q1) | `bill_year` |
| **15** | Master / child relationships | `fiscal_year` + `quarter` |

### Tax layer selection (repeat)

- **Q1 (July–December)** → Layer **14** preliminary taxes  
- **Q3 (January–June)** → Layer **12** actual taxes  

## High-level fetch helpers

| Helper / callable path | What it pulls |
|------------------------|---------------|
| `fetchAllParcelIdAddressPairingsHelper` | Layer 13 citywide → pairings list |
| `fetchPropertySummariesByParcelIdsHelper` | Batch (≈50): Layers 13, 7, 12/14, 15 |
| `fetchPropertyDetailsByParcelIdHelper` | Full details: 0, 5, 6/9, 7, 12/14, 13, sales/outbuildings as needed |
| `fetchMasterParcelInfoHelper` / `fetchMasterParcelOverviewHelper` | Layer 15 (+ values for children) |
| Map export helper | MapServer `/export` around geometry (SR 2249) |

When no explicit FY/quarter is supplied, helpers may use `filterForHighestFiscalYearAndQuarter` to pick the latest available records per parcel.

## Static map images

On property details:

1. Check Storage for `static-map-images/{parcelId}.png`  
2. If missing and geometry exists → generate export → store → signed URL  
3. If no geometry → `imageSrc = "UNAVAILABLE"`  

Signed URLs expire (on the order of an hour); the PNG object itself remains cached by parcel ID (not by FY).

## Failure modes maintainers see

- EGIS down or slow → function timeouts / empty search after pairings refresh  
- gisportal returns **HTTP 403** HTML when `User-Agent` is missing or empty. EGIS calls from Cloud Functions must send `cob-assessing-properties/1.0 (assessing@boston.gov; property lookup)`.  
- Details Layer 13 failure used to be swallowed and shown as “Address not available” / `$0`. That is now a load error. Missing optional layers (sales, map, some attributes) still render the page.  
- New FY published in EGIS but pairings not regenerated → search misses new addresses  
- Layer schema changes → parsing breaks; fix in `EGISClient.ts` and update this doc + inline comments  

## Relationship to annual update

The app does not hardcode a list of “all fiscal years in EGIS.” After Assessing publishes new FY data:

1. Confirm Layers 12/13/14/15 look correct for the new year  
2. Refresh pairings ([pairings-refresh.md](../operations/pairings-refresh.md))  
3. Ship new PDF/`fiscalData` artifacts ([annual-update.md](../operations/annual-update.md))
