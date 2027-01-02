# Active todos — FY2027 rollover & follow-ups

Living checklist of work that is **known and deferred** (or in progress) for the current seasonal update. Update this file when items land or new gaps appear. Not a substitute for [annual-update.md](./annual-update.md); this is the short “what’s still open right now” board.

Last reviewed: **2027-01-02** (FY2027 Q3 / details load failures).

---

## Open

### 0. Property details EGIS 403s (2027-01-02)

- [x] Confirmed EGIS is healthy from the public internet; prod `fetchPropertyDetailsByParcelId` gets HTTP 403 / retry exhaustion and used to return hollow “Address not available” pages.
- [x] Code: send an EGIS User-Agent, fail the details load when Layer 13 cannot be read, show Back to search / Back to home.
- [ ] Deploy **functions** and **frontend** for residents to get the UA fix and the error screen.
- **Current state:** Search summaries can still return real addresses while details pages spin, then show empty placeholders.

### 1. FY2027 PDF form templates

- [x] Add `functions/src/assets/forms/fy27/` PDFs (from Assessing zip) + copied `.config.yaml` from `fy26/`.
- [ ] Visually QA with `yarn test:pdf` — **residential** AcroForm order changed (new “Applicant Signature” field); confirm `field_index` values still map correctly. Personal/abatement field lists look identical to fy26 at first check.
- [ ] Deploy **functions** once configs look good.
- **Why it matters now:** Calendar “today” already resolves to FY2027, so generation looks for `fy27/` once residents hit the January application window.

See [domain/pdf-forms.md](../domain/pdf-forms.md), [annual-update.md](./annual-update.md).

### 2. Owner disclaimer dates (FY2027)

- [x] Set FY2027 `q3` owner disclaimer to **November 21, 2026** (shown January 1–June 30, 2027).
- [ ] FY2027 `q1` is still the FY2026 placeholder `April 25, 2025` until Assessing provides the July–December cutoff.
- **Current state:** Tax rates for FY2027 are **13.13 / 28.00**. Q3 disclaimer is live in YAML; frontend still needs deploy for residents to see it.

### 3. Tax-rate history PDF

- [x] Add `frontend/public/FY27-tax-rates.pdf` using the FY26 one-page layout. Updated figures: residential **$13.13**, commercial **$28.00**, exemption value **$356,081**, exemption amount **$4,675.34**.
- [x] Point `periods.property_taxes.tax_rate_history_url` at `/FY27-tax-rates.pdf`.
- **Current state:** File and YAML are in the repo; Hosting still serves the previous build until frontend deploy.
- [ ] Optional cleanup: `periods.buttons.tax_rate_history_url` still points at an old FY24 boston.gov PDF (not the primary UI path). Align or remove when touching this area.

### 4. EGIS URL cutover — docs done; redeploy if secrets just updated

- [x] Canonical MapServer bases documented in [egis-data.md](../domain/egis-data.md):
  - **Prod:** `https://gisportal.boston.gov/arcgis/rest/services/Assessing/properties_boston_gov/MapServer`
  - **Dev / test:** `https://testgisportal.boston.gov/arcgis/rest/services/Assessing/properties_boston_gov/MapServer`
- [ ] Ensure GitHub `PROD_FUNCTIONS_ENV` / `DEV_FUNCTIONS_ENV` `EGIS_API_URL` match those values, then redeploy functions for each env changed.

See [environments.md](./environments.md).

### 5. Prod pairings — Jan 1 scheduler failed; rebuild + code fix

- [x] Confirmed **2027-01-01** scheduler run logged `Unauthorized API key` and left prod on `parcel-id-address-pairings-2026-07-15T13-39-48-520Z.json.gz`.
- [x] Cause: scheduler mocked HTTPS with empty headers. Secret Manager `EXTERNAL_API_TOKEN` is present in prod and dev; GitHub deploy secrets are unrelated.
- [x] Manual **prod** pairings regen for FY2027 Q3: `parcel-id-address-pairings-2027-01-01T08-57-45-556Z.json.gz`, **185,519** records (matches EGIS Layer 13).
- [ ] Manual **dev** pairings regen when `testgisportal` is reachable (Layer 13 returned 503 on 2027-01-01).
- [ ] Deploy functions so the scheduler calls the pairings helper in-process, with `1800s` / `1GiB`, and fails the run on error.
- **Current state:** Prod search index is the 2027-01-01 Q3 file. Pairings cached in 2026 should refetch because IndexedDB freshness requires the same calendar year. Dev still has the 2026-12-10 index until test EGIS is back and pairings are regenerated. Scheduler code is fixed in the repo and still needs a functions deploy.

See [pairings-refresh.md](./pairings-refresh.md).

### 6. Storage bucket wiring

- [x] Code path: `StorageClient.ts` uses the default project bucket for maps / PDFs / feedback CSV, and only `PARCEL_ID_ADDRESS_PAIRINGS_CACHE_BUCKET` for pairings.
- [ ] Deploy the functions build that contains this `StorageClient` change so cloud runs the explicit wiring (behavior should be unchanged).

See [environments.md](./environments.md).

### 7. `generated-pdfs/2027/` empty in Storage

- **Expected for now.** FY2027 application/disclosure cadence means we are not yet in the quarter where those cached filled forms are the active path in the same way; templates for `fy27` are also not shipped. No action until PDF templates + open window. Do not treat empty `generated-pdfs/2027/` as an incident.

---

## Done recently (this rollover pass)

- [x] Documented conventions + `docs/` source of truth / `AGENTS.md` (2026-12).
- [x] Regenerated **dev** parcel/address pairings after discovering truncated Aug 2026 objects were “newest” (~7k records vs ~185k).
- [x] Set FY2027 tax rates to **13.13** residential / **28.00** commercial in `fiscalData.yaml`.
- [x] Parked FY2027 owner disclaimer + tax-rate PDF + PDF-template follow-ups in this file.
- [x] Preserve TimeChanger `date` on `/form` links (`pdfFormLinks.ts` + presenters / abatement YAML) so filing preview works from details.
- [x] Documented EGIS cutover off `gisportal-deprecated` / `_test` onto `gisportal` + `testgisportal` `properties_boston_gov` MapServer (2026-12-11).

---

## Related reading

- [annual-update.md](./annual-update.md) — full yearly checklist  
- [domain/fiscal-year-and-taxes.md](../domain/fiscal-year-and-taxes.md)  
- [domain/pdf-forms.md](../domain/pdf-forms.md)  
- [pairings-refresh.md](./pairings-refresh.md)  
