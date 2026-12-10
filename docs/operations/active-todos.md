# Active todos — FY2027 rollover & follow-ups

Living checklist of work that is **known and deferred** (or in progress) for the current seasonal update. Update this file when items land or new gaps appear. Not a substitute for [annual-update.md](./annual-update.md); this is the short “what’s still open right now” board.

Last reviewed: **2026-12-10** (FY2027 Q1 / preliminary period).

---

## Open

### 1. FY2027 PDF form templates

- [x] Add `functions/src/assets/forms/fy27/` PDFs (from Assessing zip) + copied `.config.yaml` from `fy26/`.
- [ ] Visually QA with `yarn test:pdf` — **residential** AcroForm order changed (new “Applicant Signature” field); confirm `field_index` values still map correctly. Personal/abatement field lists look identical to fy26 at first check.
- [ ] Deploy **functions** once configs look good.
- **Why it matters now:** Calendar “today” already resolves to FY2027, so generation looks for `fy27/` once residents hit the January application window.

See [domain/pdf-forms.md](../domain/pdf-forms.md), [annual-update.md](./annual-update.md).

### 2. Owner disclaimer dates (FY2027)

- [ ] Replace temporary FY2027 `ownerDisclaimerDates` in `frontend/src/utils/fiscalData.yaml` when Assessing provides official cutoffs.
- **Current state:** FY2027 `q1` / `q3` intentionally copy **FY2026** values (`April 25, 2025` / `November 21, 2025`) as placeholders. Tax rates for FY2027 are already updated to **13.13 / 28.00**.

### 3. Tax-rate history PDF

- [ ] Obtain FY2027 tax-rate history PDF from Assessing.
- [ ] Add under `frontend/public/` (e.g. `FY27-tax-rates.pdf`) and point `periods.property_taxes.tax_rate_history_url` at it.
- **Current state:** Still serving `/FY26-tax-rates.pdf`. Commented in `periods.yaml`.
- [ ] Optional cleanup: `periods.buttons.tax_rate_history_url` still points at an old FY24 boston.gov PDF (not the primary UI path). Align or remove when touching this area.

### 4. Prod EGIS URL cutover

- [ ] Confirm with analytics the **new** EGIS MapServer base URL.
- [ ] Update prod functions env `EGIS_API_URL` (and docs) later this month.
- **Current state:** Prod is on `gisportal-deprecated.boston.gov/.../properties_boston_gov` by request. Counts still match the non-deprecated twin today, but the host name is a longevity risk.

See [environments.md](./environments.md), [domain/egis-data.md](../domain/egis-data.md).

### 5. Prod pairings — rely on Jan 1 scheduler

- [ ] After **2027-01-01**, verify prod pairings object is newer than `2026-07-15` and record count ≈ EGIS Layer 13 for the then-current FY/quarter.
- **Current decision:** No mid-quarter manual regen. July 15 index already matches FY2027 Q1 EGIS count (~185,542). Next quarter starts at New Year; scheduled `runYearlyParcelIdAddressPairingsUpdate` should refresh. Manual CLI only if that job fails.

See [pairings-refresh.md](./pairings-refresh.md).

### 6. Storage env var name drift — mostly resolved in code

- [x] Code path: `StorageClient.ts` now uses the default project bucket explicitly for maps / PDFs / feedback CSV, and only `PARCEL_ID_ADDRESS_PAIRINGS_CACHE_BUCKET` for pairings (same cloud behavior as before).
- [ ] Optional cleanup: remove unused `STATIC_PROPERTY_MAP_IMAGES_BUCKET` from deployed function env / GitHub secrets when convenient (code does not read it; empty `property-static-maps-cache*` buckets can stay or be deleted later with ops approval).
- [ ] Deploy the functions build that contains this `StorageClient` change so cloud runs the explicit wiring (behavior should be unchanged).

See [environments.md](./environments.md).

### 7. `generated-pdfs/2027/` empty in Storage

- **Expected for now.** FY2027 application/disclosure cadence means we are not yet in the quarter where those cached filled forms are the active path in the same way; templates for `fy27` are also not shipped. No action until PDF templates + open window. Do not treat empty `generated-pdfs/2027/` as an incident.

---

## Done recently (this rollover pass)

- [x] Documented conventions + `docs/` source of truth / `AGENTS.md` (2026-12).
- [x] Regenerated **dev** parcel/address pairings after discovering truncated Aug 2026 objects were “newest” (~7k records vs ~185k).
- [x] Set FY2027 tax rates to **13.13** residential / **28.00** commercial in `fiscalData.yaml`.
- [x] Parked FY2027 owner disclaimer + tax-rate PDF + EGIS + PDF-template follow-ups in this file.
- [x] Preserve TimeChanger `date` on `/form` links (`pdfFormLinks.ts` + presenters / abatement YAML) so filing preview works from details.

---

## Related reading

- [annual-update.md](./annual-update.md) — full yearly checklist  
- [domain/fiscal-year-and-taxes.md](../domain/fiscal-year-and-taxes.md)  
- [domain/pdf-forms.md](../domain/pdf-forms.md)  
- [pairings-refresh.md](./pairings-refresh.md)  
