# Annual fiscal-year update checklist

This is the primary runbook for “new year” work on Boston Property Lookup. Read it even if you have never worked for the City. Definitions: [glossary.md](../glossary.md).

Fiscal year reminder: **July 1 – June 30**, named by the ending calendar year (FY2027 = July 1, 2026 – June 30, 2027).

Do the steps in order when possible. Check boxes are for humans copying into a ticket; they are not automated.

---

## 0. Preconditions

- [ ] Confirm Assessing / EGIS has published (or will publish) data for the new FY on Layers 12/13/14/15 as needed  
- [ ] Confirm you have Firebase deploy access for the target environment(s)  
- [ ] Enable TimeChanger on a **non-prod** frontend env for QA (`VITE_ENABLE_TIME_CHANGER=true`)  
- [ ] Skim [domain/pdf-forms.md](../domain/pdf-forms.md) and [domain/fiscal-year-and-taxes.md](../domain/fiscal-year-and-taxes.md)

---

## 1. PDF templates (`functions`)

For new FY **20YY**, let `XX` = last two digits (FY2027 → `27`).

- [ ] Create `functions/src/assets/forms/fyXX/`  
- [ ] Add Assessor-provided PDFs: `residential`, `personal`, `abatement_short`, `abatement_long`  
- [ ] Copy `.config.yaml` files from the previous FY folder  
- [ ] Adjust field_index / bounding_box values for any layout changes  
- [ ] Run local tests:

```bash
cd functions
yarn test:pdf -- --form-type=residential --fiscal-year=20YY --parcel-id=<known> --output-path=./test/output/residential.pdf
# repeat for personal, abatement (short/long covered via property type or flags as supported by the test harness)
```

- [ ] Visually inspect barcodes (top center) and all filled fields  
- [ ] Deploy **functions** so assets ship with the bundle  

Details: [domain/pdf-forms.md](../domain/pdf-forms.md).

---

## 2. Tax rates and owner disclaimers (`frontend`)

- [ ] Edit `frontend/src/utils/fiscalData.yaml`  
- [ ] Add `fiscalYears.<NEW_FY>` with `taxRates.residential`, `taxRates.commercial`  
- [ ] Set `ownerDisclaimerDates.q1` and `q3` (human-readable date strings Assessing provides)  
- [ ] Leave older years in place for historical TimeChanger / browsing  

Example shape:

```yaml
2027:
  taxRates:
    residential: 0.00
    commercial: 0.00
  ownerDisclaimerDates:
    q1: "Month Day, Year"
    q3: "Month Day, Year"
```

QA with TimeChanger across July 1 and January 1 boundaries.

---

## 3. Tax rate history PDF + URL

Easy to miss.

- [ ] Obtain the new FY tax-rate history PDF from Assessing  
- [ ] Place / replace the static file under frontend public/hosting assets (name may be `FYXX-tax-rates.pdf`)  
- [ ] Update `tax_rate_history_url` (or equivalent) in `frontend/src/utils/periods.yaml` to match the new path  
- [ ] Click the link from a property taxes section in a built preview  

---

## 4. Period / content copy review

- [ ] Review `frontend/src/utils/periods.yaml` for deadline wording, payment links, personal exemption links  
- [ ] Review `frontend/src/utils/content.yaml` for section copy; leave `maintenance.enabled` false unless intentionally freezing the site  
- [ ] Only change `periods.ts` checkpoint math if **policy** changed (rare)

---

## 5. Parcel / address pairings refresh

After EGIS reflects the new year / quarter data residents should search:

- [ ] Run pairings generation against **dev**, verify search  
- [ ] Run against **prod** when ready (`cli/generate_and_store_pairings.sh` or wait for / trigger the HTTPS function)  
- [ ] Remember: scheduled job runs **January 1** automatically (in-process rebuild). If that run fails, regenerate with the CLI. Mid-cycle EGIS publishes still need a **manual** refresh  

See [pairings-refresh.md](./pairings-refresh.md).

---

## 6. Frontend deploy + integrated QA

- [ ] Deploy frontend (dev auto on `main`; prod via workflow — [deployment.md](./deployment.md))  
- [ ] TimeChanger: rates, disclaimers, exemption/abatement PDF gates  
- [ ] Generate one live PDF per form type in the target env  
- [ ] Search known addresses / parcel IDs; open a master parcel family  
- [ ] Confirm maintenance mode is off  

---

## 7. Abatement sequences

No manual seed required. First abatement PDF for the new FY creates `abatement_sequences/{year}` starting at **10001**.

- [ ] Optional: after first prod abatement generate, confirm Firestore counter looks sane  

---

## Surface area summary (repeat)

| Artifact | Path / system |
|----------|----------------|
| PDF templates + configs | `functions/src/assets/forms/fyXX/` |
| Tax rates + disclaimer dates | `frontend/src/utils/fiscalData.yaml` |
| Phase copy + tax-rate PDF URL | `frontend/src/utils/periods.yaml` |
| Static tax-rate PDF | Frontend public / hosting asset |
| Search index | Cloud Storage gzip via pairings function / CLI |
| EGIS | External — publish must exist before pairings help |
| Map PNG cache | Usually leave alone (per parcel, not FY-keyed) |
| PDF cache | New FY new keys under `generated-pdfs/{fy}/…` |

---

## Aftercare

- [ ] Update this checklist or related domain docs if the process changed  
- [ ] Keep inline comments on any code you touched accurate ([conventions.md](../conventions.md))  
- [ ] Note the FY rollover in release notes / Slack broadcast if your team uses them  
