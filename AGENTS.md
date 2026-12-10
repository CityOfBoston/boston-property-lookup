# Agent instructions — Boston Property Lookup

This file is the entrypoint for AI coding agents working in this repository. Humans should prefer [`docs/README.md`](./docs/README.md); agents should read **both** this file and the docs it cites.

## Non-negotiable documentation conventions

Full rules: [`docs/conventions.md`](./docs/conventions.md). Summary:

| Layer | Role |
|-------|------|
| **`docs/`** | **Source of truth** for product, domain, architecture, and operations. Explain processes so someone with **no City of Boston context** and **no prior work on this app** can understand them. Repetition across pages is intentional. |
| **Inline code comments** | Source of truth for people **editing the code in front of them**. Comment application logic (tax/FY/EGIS/PDF meaning), not only mechanical notes. Inline comments and `docs/` are complementary, not duplicates to delete. |
| **README.md** | Only at repo root, `frontend/`, and `functions/`. Setup + scripts + links into `docs/`. |

**Do not** create new Markdown guides under `frontend/src/`, `functions/src/`, `cli/`, `.github/`, etc. Put that content in `docs/` and link from here or from `docs/README.md`.

When you change behavior:

1. Update the relevant page(s) under `docs/` in the same change.  
2. Update or add inline comments on the touched logic.  
3. Keep the three READMEs thin unless setup/scripts changed.  
4. If you add a major concern, index it from [`docs/README.md`](./docs/README.md).

## What this product is

Public City of Boston property lookup: search parcels/addresses, show assessment/tax/exemption context, pre-fill exemption/abatement PDFs. Live site: properties.boston.gov.

Repo layout: `frontend/` (React SPA), `functions/` (Firebase Cloud Functions), `cli/` (admin scripts), `docs/` (truth for understanding).

## Read before changing code (ordered)

1. [`docs/conventions.md`](./docs/conventions.md) — where knowledge belongs  
2. [`docs/glossary.md`](./docs/glossary.md) — parcel, FY, exemption, abatement, EGIS  
3. [`docs/overview.md`](./docs/overview.md) — product scope  
4. Domain page for your task (see index below)  
5. For yearly / PDF / rates work: [`docs/operations/annual-update.md`](./docs/operations/annual-update.md) **first**, then open follow-ups in [`docs/operations/active-todos.md`](./docs/operations/active-todos.md)

### Docs index (cite these; do not re-invent)

- Architecture: [`docs/architecture/system.md`](./docs/architecture/system.md), [`frontend.md`](./docs/architecture/frontend.md), [`backend.md`](./docs/architecture/backend.md)  
- Domain: [`parcels-and-search`](./docs/domain/parcels-and-search.md), [`fiscal-year-and-taxes`](./docs/domain/fiscal-year-and-taxes.md), [`exemptions-and-abatements`](./docs/domain/exemptions-and-abatements.md), [`egis-data`](./docs/domain/egis-data.md), [`pdf-forms`](./docs/domain/pdf-forms.md), [`feedback`](./docs/domain/feedback.md), [`maintenance-and-testing`](./docs/domain/maintenance-and-testing.md)  
- Ops: [`annual-update`](./docs/operations/annual-update.md), [`active-todos`](./docs/operations/active-todos.md), [`pairings-refresh`](./docs/operations/pairings-refresh.md), [`deployment`](./docs/operations/deployment.md), [`cli`](./docs/operations/cli.md), [`environments`](./docs/operations/environments.md)  
- Reference: [`cloud-functions`](./docs/reference/cloud-functions.md), [`frontend-routes`](./docs/reference/frontend-routes.md), [`config-files`](./docs/reference/config-files.md)

## Domain facts agents get wrong — verify in docs

- **Fiscal year** = July 1–June 30, named by **ending** calendar year (FY2026 = Jul 2025–Jun 2026).  
- **Tax layers**: Q1 prelim → EGIS Layer **14**; Q3 actual → Layer **12**.  
- **Family grouping** = EGIS Layer **15**. The **7-digit prefix** is search bucketing only.  
- **Pairings** live in **Cloud Storage** gzip, not Firestore.  
- **PDF templates** path: `functions/src/assets/forms/fy{YY}/` where `YY` is last two FY digits.  
- **Abatement sequence** starts at **10001** per year in Firestore `abatement_sequences`.  
- **Maintenance mode** is `content.yaml` → requires frontend rebuild/deploy.  
- **Deadlines** often end at **5:00 PM** local (`CHECKPOINT_DEADLINE_HOUR = 17`).

## Safe change habits

- Prefer YAML (`fiscalData.yaml`, `periods.yaml`, `content.yaml`, PDF `*.config.yaml`) for copy/rates/layout knobs.  
- Do not commit secrets (`.env`, tokens, service accounts).  
- Test PDF field moves with `yarn test:pdf` in `functions/`.  
- Test calendar phases with TimeChanger (`VITE_ENABLE_TIME_CHANGER=true`), not by guessing.  
- After pairings regeneration, account for IndexedDB 24h cache.  
- Dev deploys from `main` automatically; prod is manual — see [`docs/operations/deployment.md`](./docs/operations/deployment.md).

## Inline comment expectations

When editing non-obvious application logic, leave comments that answer *why in Assessing terms*, for example:

- Why this EGIS layer or quarter filter  
- Why a phase returns `preliminary` vs `open`  
- Why cache keys include fiscal year  
- Why master/child uses Layer 15 instead of ID prefix  

Mechanical restatements of the next line of code are not enough. See [`docs/conventions.md`](./docs/conventions.md).

## Optional Claude pointer

[`CLAUDE.md`](./CLAUDE.md) exists only to load this file for Claude-family tools. Edit **this** file (`AGENTS.md`), not a fork of these rules.
