# Parcels, master/child families, and search

This page explains how the app finds properties. You do not need prior GIS experience. Related glossary: [glossary.md](../glossary.md). EGIS layers: [egis-data.md](./egis-data.md).

## What a parcel ID is

Every taxable property unit Assessing tracks has a **parcel ID**. Residents may type it with or without leading zeros or hyphens. Code normalizes to digits, zero-padded to **10 characters** (`normalizeParcelId` in `frontend/src/utils/parcelGrouping.ts` and equivalent backend padding).

Example shapes you might see: `0500815020`, `500815020`, `05-008150-20` (after normalization they align for lookup).

## Master parcels vs children (Layer 15)

Boston condo buildings and some multi-unit situations are modeled as a **family**:

| Role | Meaning in EGIS Layer 15 |
|------|---------------------------|
| **Master** | Parent parcel; often `parcel_id === master_parcel_id`, and other parcels point at it |
| **Child** | `parcel_id !== master_parcel_id`; belongs to that master |
| **Standalone** | Self-master with no children |

Authoritative family identity for UI grouping is **Layer 15**, not the first seven digits of the ID.

### 7-digit prefix (search only)

`getMasterPrefix` takes the first **7** digits. That is used only to expand fuzzy search hits / bucket pairings-related UX. Multiple unrelated families can share a prefix. Comments in `parcelGrouping.ts` state this explicitly — keep that distinction when changing search code.

Search results are grouped with `groupByMasterParcel`, which keys on Layer 15 (`getLayer15FamilyKey`).

## Address pairings = the search index

The browser cannot call EGIS for every keystroke across the whole city. Instead:

1. **Backend builds** a list of `{ parcelId, fullAddress }` from EGIS **Layer 13** (real estate / address), for the current fiscal year and quarter.  
   Why Layer 13 (not geometry Layer 0)? Newly created parcels may appear on Layer 13 before Layer 0 — comment in `fetchAllParcelIdAddressPairingsHelper` documents this.  
2. **Compress** JSON with gzip (pako on write path).  
3. **Store** in Cloud Storage as `parcel-id-address-pairings-{ISO timestamp}.json.gz` (bucket from `PARCEL_ID_ADDRESS_PAIRINGS_CACHE_BUCKET`).  
4. **Serve** the newest file via callable `getCurrentParcelIdAddressPairings` as **base64**.  
5. **Frontend** inflates, parses, and caches in IndexedDB.

### Client cache rules

Database: `AssessingPropertiesDB` (see `useIndexedDB` / `useParcelPairings`).

Pairings are treated as fresh if:

- Same **calendar year** as when cached, and  
- Age under **24 hours**

Otherwise the client downloads again. Forcing a schema bump (`DB_VERSION`) wipes local stores when you need a hard reset after format changes.

### How the index is refreshed

- **Automatic**: scheduler `runYearlyParcelIdAddressPairingsUpdate` at midnight January 1 (America/New_York). It runs the Layer 13 rebuild in-process and does not send the internal HTTPS token.  
- **Manual**: HTTPS `generateAndStoreParcelIdAddressPairings` (Bearer `EXTERNAL_API_TOKEN` from Secret Manager) or `cli/generate_and_store_pairings.sh`  

Ops detail: [operations/pairings-refresh.md](../operations/pairings-refresh.md).

> Note: Older CLI wording said “stored in Firestore.” The implementation stores the gzip in **Cloud Storage**. Docs here are authoritative.

## Fuzzy search (Fuse.js)

- Indexes `fullAddress` and a normalized address form (`addressSearchNormalize`).  
- Typical Fuse thresholds are in the ~0.3–0.4 range (see search hooks).  
- Extra ranking prefers sensible street-number / unit matches.  
- Parcel-ID queries match digit substrings and rank accordingly.  
- Autocomplete (`useSearchSuggestions`) debounces (~500ms).  
- Results page (`useSearchResults`) takes Fuse hits → batch `fetchPropertySummariesByParcelIds` → `groupByMasterParcel` → navigate to details or master overview.

## Master parcel page

When the resident needs the whole family, `/master-parcel?parcelId=…` calls `fetchMasterParcelOverviewByParcelId`, which uses Layer 15 (and assessed values from tax layers) to list children.

## Mental model (repeat)

```
EGIS Layer 13  →  gzip pairings in Storage  →  browser IndexedDB
                                              →  Fuse.js
                                              →  summaries callable (EGIS)
                                              →  Layer 15 grouping
                                              →  details callable (EGIS)
```
