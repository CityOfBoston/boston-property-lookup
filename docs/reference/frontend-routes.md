# Frontend routes

The SPA uses **HashRouter** (`App.tsx`). URLs look like `https://properties.boston.gov/#/details?parcelId=…`.

## Routes

| Path | Page | Responsibility |
|------|------|----------------|
| `/` | `WelcomePage` | Landing + search entry |
| `/search` | `SearchResultsPage` | Query `q`; Fuse → summaries → Layer 15 groups |
| `/details` | `PropertyDetailsPage` | Query `parcelId` (optional `date`); full property UI |
| `/master-parcel` | `MasterParcelPage` | Query `parcelId`; family overview |
| `/form` | `PdfGenerationPage` | Query `parcelId`, `formType`; PDF generate/review |
| `/maintenance` | `MaintenancePage` | Only when maintenance mode enabled |

When `content.yaml` → `config.maintenance.enabled` is true, all non-maintenance paths redirect to `/maintenance`.

## Providers wrapping routes

1. `ParcelPairingsProvider` — search index  
2. `GoogleAnalyticsProvider`  
3. `DateProvider` — simulated date / `?date=`  

See [architecture/frontend.md](../architecture/frontend.md) and [domain/maintenance-and-testing.md](../domain/maintenance-and-testing.md).
