# Frontend architecture

The SPA lives in `frontend/`. Stack: React 18, TypeScript, Vite, React Router (HashRouter), COB-USWDS, Firebase client SDK, Fuse.js, Pako, Storybook.

Setup and scripts: [`frontend/README.md`](../../frontend/README.md). Routes: [reference/frontend-routes.md](../reference/frontend-routes.md).

## Layered ownership

The Property Details area (and related tax/exemption UI) uses explicit layers. Each module should document what it **owns** in its file header comment.

```
Components / Containers / Pages
        ↓
Content hooks (coordination)
        ↓
   ┌────┼────────────┐
   ↓    ↓            ↓
Services   Logic   Presenters
(YAML)   hooks    (React nodes)
```

| Layer | Location | Owns | Does not own |
|-------|----------|------|--------------|
| Services | `src/services/content/` | Resolving `content.yaml` / language from `periods.yaml`, `@` references | Phase math, React trees |
| Presenters | `src/presenters/` | Building React nodes for tax/exemption messages | Deciding which phase is active |
| Logic hooks | `src/hooks/logic/` | Phase / granted status / calculations | Copy resolution, JSX structure |
| Content hooks | `src/hooks/content/` | Wiring services + logic + presenters for a section | Low-level YAML parsing |
| Components | `src/components/` | Reusable UI | Domain orchestration |
| Containers | `src/containers/` | Wiring components to hooks/data | Deep tax math |
| Pages | `src/pages/` | Route-level composition | Shared primitives |
| Utils | `src/utils/` | Pure helpers, YAML imports, period math | React lifecycle |

### Key modules (repeat for discoverability)

- `ContentService` — component content from `content.yaml`  
- `LanguageService` — period messages / template variables from `periods.yaml`  
- `ExemptionPresenter` / `PropertyTaxPresenter` — exemption and tax React messaging  
- `useExemptionPhases` — whether exemptions are open / preliminary / after deadline, granted flags  
- `usePropertyTaxCalculations` — numeric tax presentation helpers  
- Section content hooks: overview, attributes, property taxes, abatements, permits, contact, value  

## Content YAML trio

| File | Role |
|------|------|
| `src/utils/content.yaml` | Section labels, shared strings, **`config.maintenance`** |
| `src/utils/periods.yaml` | Phase messages, URLs (including tax rate history PDF path), personal exemption links, TimeChanger date range |
| `src/utils/fiscalData.yaml` | Per-FY residential/commercial rates + Q1/Q3 owner disclaimer dates |

Helpers: `contentMapper.ts`, `periods.ts`, `periodsLanguage.ts`, `fiscalData.ts`.

Changing rates or disclaimer dates is documented in [domain/fiscal-year-and-taxes.md](../domain/fiscal-year-and-taxes.md) and [operations/annual-update.md](../operations/annual-update.md).

## App shell providers

In `App.tsx`:

1. **`ParcelPairingsProvider`** — loads/caches the search index for the whole app  
2. **`HashRouter`** — routes without server path rewriting  
3. **`GoogleAnalyticsProvider`** — GA4 events when configured  
4. **`DateProvider`** — optional simulated “today” for TimeChanger; syncs `?date=`  

When `content.yaml` → `config.maintenance.enabled` is true, all routes redirect to `/maintenance`.

## Search-related frontend pieces

- `useParcelPairings` / IndexedDB (`useIndexedDB`) — download + decompress + cache pairings  
- `useSearchSuggestions` — debounced autocomplete  
- `useSearchResults` — Fuse match → summaries callable → `groupByMasterParcel`  
- `parcelGrouping.ts` — Layer 15 family grouping vs 7-digit prefix expansion  

Full narrative: [domain/parcels-and-search.md](../domain/parcels-and-search.md).

## PDF UI

`PdfGenerationPage` + `usePdfGeneration` + `PdfReviewer` call the `generatePdf` callable after period gates (`isExemptionPdfFormAvailable` / `isAbatementPdfFormAvailable` from `periods.ts`).

## Path aliases

Imports use aliases such as `@pages`, `@hooks`, `@components`, `@services`, `@presenters`, `@utils` (see `frontend` Vite/TS config). Prefer aliases over deep relative paths.

## Testing surfaces

- Storybook for components  
- Vitest (via Storybook test tooling where configured)  
- TimeChanger for calendar-phase QA (not a unit test — see [domain/maintenance-and-testing.md](../domain/maintenance-and-testing.md))
