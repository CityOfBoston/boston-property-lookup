# Product overview

Boston Property Lookup ([properties.boston.gov](https://properties.boston.gov/)) is a public web application for the City of Boston. Residents and others look up property assessment information: who owns a parcel, what it is assessed at, how taxes and exemptions relate to the fiscal calendar, and how to apply for exemptions or abatements using pre-filled PDFs.

You do not need City employment history to understand the product. You do need the domain vocabulary in [glossary.md](./glossary.md).

## Who uses it

- **Residents / property owners** searching an address or parcel ID
- **City staff / digital maintainers** deploying updates, refreshing search data, exporting feedback
- **Assessing partners** who publish EGIS data this app reads (the app does not edit EGIS)

There is no separate staff admin console in this repo. Admin work is CLI scripts, Cloud Scheduler, Firebase Console, and GitHub Actions.

## What the resident can do

1. **Search** by address (fuzzy) or parcel ID  
2. **Open property details** — overview, attributes, value history, taxes & exemptions messaging, abatements messaging, permits, contact  
3. **Navigate master / child parcels** when EGIS Layer 15 says parcels are a family  
4. **Download pre-filled PDF applications** for residential exemption, personal exemption, or abatement when the calendar phase allows it  
5. **Send feedback** (thumbs / comments on a property, or general “not found / bug / suggestion”)

## What the system does behind the scenes

- Loads a compressed citywide **parcel ID ↔ address** index so search can run in the browser  
- Calls **Firebase Cloud Functions**, which query **Boston EGIS** for live property details  
- Caches **static map images** and **generated PDFs** in Cloud Storage  
- Uses YAML content (`content.yaml`, `periods.yaml`, `fiscalData.yaml`) so much of the tax-calendar copy and rates can change without rewriting React components  
- Refreshes the search index on a **yearly schedule** (and on demand via CLI)

## Repository shape (high level)

```
assessing-properties/
├── docs/                 ← you are here (source of truth for understanding)
├── frontend/             ← React + Vite SPA (Firebase Hosting)
├── functions/            ← Firebase Cloud Functions (TypeScript)
├── cli/                  ← Shell scripts for pairings refresh and feedback export
├── AGENTS.md             ← Instructions for AI agents
└── firebase / GitHub     ← Hosting, rules, CI deploy
```

Deep architecture: [architecture/system.md](./architecture/system.md).

## Seasonal nature of the work

Much of the year the code is stable. Around each new fiscal year the City publishes new tax rates, new PDF form templates, and updated EGIS data. Maintainers must:

- Add new FY PDF templates and field configs  
- Update `fiscalData.yaml` rates and disclaimer dates  
- Update linked tax-rate history PDF / URLs in periods content when Assessor publishes them  
- Refresh parcel/address pairings when EGIS data for the new year is ready  
- Review phase copy in `periods.yaml` / `content.yaml`

That process is spelled out in [operations/annual-update.md](./operations/annual-update.md). Pairings alone also have an automatic January 1 scheduler; see [operations/pairings-refresh.md](./operations/pairings-refresh.md).

## What this app is not

- Not the system of record for assessments (EGIS / Assessing systems are)  
- Not a payment portal (it links residents toward City payment / application flows)  
- Not a monorepo of many products — one product, three workspaces (`frontend`, `functions`, `cli`)
