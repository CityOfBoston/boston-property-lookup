# Exemptions and abatements

Residents use this app to understand whether they can apply for tax relief and to download **pre-filled PDF applications**. This page explains the domain and how the code gates those features. Glossary: [glossary.md](../glossary.md). PDF mechanics: [pdf-forms.md](./pdf-forms.md). Calendar math: [fiscal-year-and-taxes.md](./fiscal-year-and-taxes.md).

## Exemptions (reduce tax if you qualify)

An **exemption** lowers the tax bill for owners who meet legal criteria. This product surfaces two application PDF types:

| Form type | Meaning |
|-----------|---------|
| `residential` | Residential exemption (typically primary residence) |
| `personal` | Personal exemption categories (elderly, veteran, blind, etc. — links/copy in `periods.yaml`) |

UI messaging depends on:

- Whether we are in the **preliminary** half of the FY (July–December) vs application season  
- Whether the application window is **open**, **after deadline**, or **before Jan 1**  
- Whether EGIS data already shows an exemption **granted** (amounts / flags on the property)

Logic hook: `useExemptionPhases`. Presenter: `ExemptionPresenter`. Copy: `periods.yaml` under exemption-related keys.

### Exemption PDF availability

Helpers such as `isExemptionPdfFormAvailable` (in `periods.ts`) only allow PDF generation when the exemption phase is **`open`**. Outside that window the UI should explain status instead of offering a misleading download.

## Abatements (challenge the assessment)

An **abatement** is a formal application arguing the assessed value (or classification) is wrong. It is not the same as an exemption.

| Form subtype | When chosen |
|--------------|-------------|
| `abatement_short` | Residential-oriented land use / type codes (see `determineFormType` in `PdfGenerator.ts` — typically type codes starting with `0` or `1`) |
| `abatement_long` | Commercial / other type codes |

The resident still requests form type `abatement`; the backend picks short vs long.

### Abatement phases

`getAbatementPhase` roughly:

| Phase | Meaning for UI |
|-------|----------------|
| `open` | Application window active — PDF available |
| `after_deadline` | Past deadline (may still show grace messaging) |
| `preliminary` | July → next January prelim period — abatement section often quiet / empty message |

Abatement deadline: first weekday on/after **February 1**, ending **5:00 PM** local. Grace period extends **28 days** after that deadline (also 5 PM end). See `ABATEMENT_*` constants in `periods.ts`.

### Abatement application numbers

Each abatement PDF needs a unique application / barcode value for the fiscal year:

- Firestore collection `abatement_sequences`, document per year  
- First number **10001**, then atomic increment (`SequenceClient`)  
- Barcode / application value shape: `{fiscalYear}{sequenceNumber}` (example `202615001`)

Exemption barcodes use the **parcel ID** instead (no sequence).

## End-to-end resident path (repeat)

1. Search → open property details  
2. Taxes & Exemptions / Abatements sections show phase-appropriate markdown messages  
3. If phase is `open`, CTA navigates to `/form?parcelId=…&formType=…`  
4. `PdfGenerationPage` re-checks period gates, loads property, calls `generatePdf`  
5. Resident downloads / prints / submits per City instructions in the copy  

## What maintainers change yearly

- PDF templates + field configs for the new FY folder (`fy27`, etc.)  
- Deadline **wording** if Assessor changes published text (`periods.yaml`) — code deadlines change only if policy changes  
- Personal exemption **links** in `periods.yaml`  
- Not usually the phase state machine itself  

Checklist: [operations/annual-update.md](../operations/annual-update.md).
