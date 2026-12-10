# Documentation — Boston Property Lookup

This folder is the **source of truth** for how the Boston Property Lookup application works.

If you are new to the City of Boston, new to property tax assessment, or new to this codebase, start here. You should be able to understand the product, the domain, and the yearly maintenance process by reading these docs alone.

## Who this is for

- Engineers joining the project with no prior Assessing Department context
- Contractors and agents working in the repo for the first time
- Returning maintainers doing the annual fiscal-year update

## How documentation is split in this repo

| Place | Purpose |
|-------|---------|
| **`docs/` (this folder)** | Human-readable explanation of product, domain, architecture, and operations. Read this to understand *why* and *how the whole system works*. |
| **Inline code comments** | Guidance for people *changing that specific file*. Explain local application logic next to the code. |
| **Root / `frontend/` / `functions/` README.md** | Short setup, scripts, and pointers into `docs/`. Not the place for deep domain writeups. |
| **`AGENTS.md`** | Instructions for AI coding agents: conventions, where truth lives, and which docs to open first. |

Full convention rules: [conventions.md](./conventions.md).

## Reading order (recommended)

1. [glossary.md](./glossary.md) — City / tax vocabulary used everywhere else
2. [overview.md](./overview.md) — What the product does for residents
3. [architecture/system.md](./architecture/system.md) — How frontend, functions, EGIS, and storage fit together
4. Domain guides (as needed):
   - [domain/parcels-and-search.md](./domain/parcels-and-search.md)
   - [domain/fiscal-year-and-taxes.md](./domain/fiscal-year-and-taxes.md)
   - [domain/exemptions-and-abatements.md](./domain/exemptions-and-abatements.md)
   - [domain/egis-data.md](./domain/egis-data.md)
   - [domain/pdf-forms.md](./domain/pdf-forms.md)
   - [domain/feedback.md](./domain/feedback.md)
   - [domain/maintenance-and-testing.md](./domain/maintenance-and-testing.md)
5. [operations/annual-update.md](./operations/annual-update.md) — **Checklist for new fiscal year work**
6. [operations/active-todos.md](./operations/active-todos.md) — **Open follow-ups for the current rollover**
7. Reference docs when you need exact endpoints, routes, or file paths

## Index

### Foundations

| Doc | Contents |
|-----|----------|
| [conventions.md](./conventions.md) | Docs vs README vs inline comments; what to update when |
| [glossary.md](./glossary.md) | Parcel, fiscal year, exemption, abatement, EGIS, etc. |
| [overview.md](./overview.md) | Product purpose, users, main features |

### Architecture

| Doc | Contents |
|-----|----------|
| [architecture/system.md](./architecture/system.md) | End-to-end system diagram and data flow |
| [architecture/frontend.md](./architecture/frontend.md) | React layers: services, presenters, hooks, YAML content |
| [architecture/backend.md](./architecture/backend.md) | Cloud Functions layout, libs, auth patterns |

### Domain

| Doc | Contents |
|-----|----------|
| [domain/parcels-and-search.md](./domain/parcels-and-search.md) | Parcel IDs, master/child, Fuse search, IndexedDB |
| [domain/fiscal-year-and-taxes.md](./domain/fiscal-year-and-taxes.md) | FY calendar, rates, owner disclaimers, periods |
| [domain/exemptions-and-abatements.md](./domain/exemptions-and-abatements.md) | Application windows, phases, PDF gates |
| [domain/egis-data.md](./domain/egis-data.md) | EGIS layers and what each fetch uses |
| [domain/pdf-forms.md](./domain/pdf-forms.md) | Templates, configs, barcodes, cache, testing |
| [domain/feedback.md](./domain/feedback.md) | Feedback types, Firestore, CSV export |
| [domain/maintenance-and-testing.md](./domain/maintenance-and-testing.md) | Maintenance mode, TimeChanger, QA tips |

### Operations

| Doc | Contents |
|-----|----------|
| [operations/annual-update.md](./operations/annual-update.md) | Full new-year checklist (PDFs, rates, pairings, copy) |
| [operations/active-todos.md](./operations/active-todos.md) | Deferred / in-progress items for the current FY rollover |
| [operations/pairings-refresh.md](./operations/pairings-refresh.md) | Search index rebuild (scheduler + CLI) |
| [operations/deployment.md](./operations/deployment.md) | Dev/prod deploy via GitHub Actions and Firebase |
| [operations/cli.md](./operations/cli.md) | Admin shell scripts |
| [operations/environments.md](./operations/environments.md) | Env vars, secrets, Firebase projects |

### Reference

| Doc | Contents |
|-----|----------|
| [reference/cloud-functions.md](./reference/cloud-functions.md) | Every exported function |
| [reference/frontend-routes.md](./reference/frontend-routes.md) | Hash routes and page responsibilities |
| [reference/config-files.md](./reference/config-files.md) | YAML and config inventory |

## Related entry points outside `docs/`

- [`../AGENTS.md`](../AGENTS.md) — agent instructions (cites this folder)
- [`../README.md`](../README.md) — repo landing + quick start
- [`../frontend/README.md`](../frontend/README.md) — frontend setup scripts
- [`../functions/README.md`](../functions/README.md) — functions setup scripts
