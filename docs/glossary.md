# Glossary

Terms used throughout Boston Property Lookup. Written for readers with no City of Boston or Assessing Department background. Repeated definitions also appear in domain docs so those pages stay readable alone.

## Parcel and property identity

**Parcel**  
A unit of real property the City tracks for assessment and taxation (land, a building, a condo unit, etc.).

**Parcel ID**  
The City’s identifier for a parcel. Often shown as about 10 digits (sometimes with hyphens). In code we usually normalize to digits only, zero-padded to 10 characters.

**Master parcel**  
In EGIS Layer 15, a parcel that is the “parent” of one or more child parcels (for example a condo building with many units). The master often has `parcel_id === master_parcel_id` and has children.

**Child parcel**  
A parcel that belongs to a master (`parcel_id !== master_parcel_id`). Search results group children under their master when Layer 15 says they are a family.

**Standalone parcel**  
A parcel that is its own family in Layer 15 (self-master, no children).

**7-digit prefix**  
The first seven digits of a parcel ID. Used only for fuzzy-search result expansion / bucketing — **not** the authoritative family relationship. Family relationships come from Layer 15.

**Address pairing**  
A `{ parcelId, fullAddress }` record used for client-side search. The full set is generated from EGIS, gzip-compressed, stored in Cloud Storage, and downloaded by the browser.

## Fiscal year and tax calendar

**Fiscal year (FY)**  
Boston’s property tax fiscal year runs **July 1 through June 30**, and is named for the calendar year in which it **ends**.  
Example: July 1, 2025 – June 30, 2026 = **FY2026**.

**Preliminary tax period (Q1 in this app)**  
Roughly **July 1 – December 31**. Residents often receive estimated / preliminary tax information. EGIS preliminary tax data lives on **Layer 14**.

**Actual / third-quarter period (Q3 in this app)**  
Roughly **January 1 – June 30**. Full tax bill data for the fiscal year. EGIS tax bill data lives on **Layer 12**.

**Tax rate**  
Amount charged per **$1,000** of assessed value. Residential and commercial rates differ. Stored per FY in `fiscalData.yaml`.

**Owner disclaimer**  
Notice that owner-of-record information may lag behind deeds filed after a cutoff date. Cutoff dates change about twice per FY (Q1 and Q3) and live in `fiscalData.yaml`.

**Assessed value**  
The value Assessing assigns to the property for tax purposes. Used in tax estimates and on forms.

## Exemptions and abatements

**Exemption**  
A reduction in tax for owners who meet statutory criteria (for example residential exemption for a primary residence, or personal exemptions such as elderly / veteran / blind categories). Residents apply during an open window; this app can pre-fill PDF applications.

**Residential exemption**  
Exemption tied to using the property as a primary residence (form type `residential` in this app).

**Personal exemption**  
Exemption categories for qualifying individuals (form type `personal`).

**Abatement**  
A formal request to lower the assessed value (or correct classification), typically because the owner believes the assessment is too high or wrong. Form type `abatement`; the app chooses short vs long PDF based on property type.

**Application phase**  
Whether applications are open, past deadline, or in the preliminary half of the year. Computed in `periods.ts` and drives UI copy and whether PDF download is offered.

**Checkpoint / deadline**  
Calendar anchors (Jan 1 open, early February abatement deadline, early April exemption deadline, July 1 new FY, etc.). Many deadlines end at **5:00 PM local time**.

## Systems and data sources

**EGIS (Enterprise GIS)**  
Boston’s GIS / ArcGIS services that hold Assessing Online Data. This app’s backend queries MapServer layers (geometry, owners, taxes, attributes, master/child, etc.).

**Layer (EGIS)**  
A numbered dataset on the Assessing MapServer (Layer 0 geometry, Layer 12 taxes, Layer 13 real estate / addresses, Layer 15 master parcel, and others). See [domain/egis-data.md](./domain/egis-data.md).

**Firebase**  
Google’s platform used here for Hosting (frontend), Cloud Functions (backend), Firestore (feedback + abatement sequence counters), and Cloud Storage (pairings gzip, map images, PDF cache, feedback CSV).

**Callable function**  
A Cloud Function invoked from the Firebase client SDK (typed request/response). Used for property fetch, PDF generate, pairings download, feedback.

**HTTPS function**  
A Cloud Function exposed as a normal HTTP endpoint (for example public PDF download, internal pairings rebuild, feedback export).

**Scheduler function**  
A Cloud Function triggered on a cron (yearly pairings refresh on January 1).

## Frontend content system

**`content.yaml`**  
Component labels, shared strings, and flags such as maintenance mode.

**`periods.yaml`**  
Time-based user-facing messages and links for tax / exemption / abatement phases.

**`fiscalData.yaml`**  
Per-FY tax rates and owner disclaimer dates.

**TimeChanger**  
Dev/QA control that pretends “today” is another calendar date so phases and copy can be tested without waiting for the real calendar. Enabled with `VITE_ENABLE_TIME_CHANGER=true`.

**Maintenance mode**  
When enabled in `content.yaml`, the SPA only shows the maintenance page until redeployed with the flag off.
