# Fiscal year, tax rates, and tax messaging

Boston property tax does not use a January–December “tax year” for this product. Everything is keyed to the **fiscal year**. This page repeats definitions so it stands alone; also see [glossary.md](../glossary.md).

## Fiscal year definition (memorize this)

- Runs **July 1 → June 30**  
- Named for the calendar year when it **ends**  
- Example: July 1, 2025 through June 30, 2026 = **FY2026**

Frontend: `getFiscalYear` in `frontend/src/utils/periods.ts`.  
Backend: `getFiscalYearAndQuarter` in `functions/src/lib/EGISClient.ts`.

## Two halves the app cares about

| Half | Calendar span | App / EGIS role |
|------|---------------|-----------------|
| **Q1 / preliminary** | July 1 – December 31 | Estimated / preliminary tax messaging; EGIS **Layer 14** |
| **Q3 / actual** | January 1 – June 30 | Full tax bill data; EGIS **Layer 12** |

Residents still pay quarterly bills in real life (Q1–Q4 payment due dates appear in period labels). The **data layers** and much of the UI messaging focus on prelim vs actual halves above.

`isPrelimPeriod` (and related helpers) drive which tax copy presenters show.

## Configuration files

### `frontend/src/utils/fiscalData.yaml`

Per fiscal year:

```yaml
fiscalYears:
  2026:
    taxRates:
      residential: 12.40   # dollars per $1,000 of assessed value
      commercial: 26.96
    ownerDisclaimerDates:
      q1: "April 25, 2025"     # used July–December of that FY
      q3: "October 25, 2025"   # used January–June of that FY
```

Defaults exist for missing/past years. Future years beyond the last configured FY **fall back to the latest configured rates** and the latest Q3 disclaimer date so TimeChanger does not crash.

Loader: `frontend/src/utils/fiscalData.ts` (`getTaxRates`, `getOwnerDisclaimer`).

### `frontend/src/utils/periods.yaml`

User-facing strings for tax/exemption/abatement phases, links (payment, forms, **tax rate history PDF URL**), and optional TimeChanger `date_range`.

### `frontend/src/utils/periods.ts`

Calendar **math**: checkpoints, 5 PM deadlines, phase machines (`getAbatementPhase`, `getExemptionPhase`, PDF availability helpers).

### `frontend/src/utils/content.yaml`

Section chrome and shared copy; can reference period language. Also holds maintenance flag.

## Owner disclaimer

Overview UI shows that owner information may not reflect Assessing changes after a cutoff date. Cutoff depends on FY + half (Q1 vs Q3 dates from `fiscalData.yaml`). Text is assembled in `fiscalData.ts` / overview content hooks.

## Tax rate display

Rates are shown as money **per $1,000** of assessed value, residential vs commercial. `usePropertyTaxesContent` and `PropertyTaxPresenter` consume `getTaxRates(fiscalYear)`.

## Checkpoints on the calendar (frontend)

Approximate anchors (exact weekday sliding uses “first weekday on/after” helpers):

| Checkpoint | Rough rule |
|------------|------------|
| New application period begins | January 1 |
| Abatement application deadline | First weekday on/after February 1, ends **5:00 PM** |
| Abatement grace (+28 days) | After abatement deadline, ends 5:00 PM |
| Exemptions in progress | First weekday of March, 5:00 PM end marker |
| Exemption application deadline | First weekday on/after April 1, ends **5:00 PM** |
| New FY preliminary period | July 1 |

`CHECKPOINT_DEADLINE_HOUR = 17` encodes the 5 PM rule. `useEffectiveNow` combines TimeChanger’s **calendar date** with the **real clock time** so deadline-of-day behavior stays realistic in QA.

## Tax rate history PDF

`periods.yaml` includes a `tax_rate_history_url` (for example `/FY27-tax-rates.pdf`). That static file is served from frontend public/hosting assets. The FY27 sheet keeps the FY26 one-page layout and updates the year plus four figures: residential rate, commercial rate, residential-exemption value, and residential-exemption amount. When a new FY sheet is ready, replace the file **and** update the URL in YAML. This is easy to miss — it is on the [annual update checklist](../operations/annual-update.md).

## How UI assembles tax messaging (repeat)

1. Determine “now” (`DateProvider` / real date)  
2. Compute FY + prelim vs actual  
3. Load rates/disclaimer from `fiscalData.yaml`  
4. Resolve phase → message keys from `periods.yaml` via `LanguageService`  
5. `PropertyTaxPresenter` / content hooks produce React nodes for the Taxes & Exemptions section  

Architecture layers: [architecture/frontend.md](../architecture/frontend.md).
