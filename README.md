# Boston Property Lookup

Public web application for searching City of Boston property assessment information: addresses and parcel IDs, values, tax context, exemptions/abatements messaging, and pre-filled application PDFs.

Live: [properties.boston.gov](https://properties.boston.gov/)

## Documentation (start here)

**[`docs/`](./docs/README.md) is the source of truth** for how the product and domain work — written for readers with no City or prior project context.

| Start with | Why |
|------------|-----|
| [`docs/README.md`](./docs/README.md) | Doc index and reading order |
| [`docs/glossary.md`](./docs/glossary.md) | Parcel, fiscal year, EGIS, exemption, abatement |
| [`docs/operations/annual-update.md`](./docs/operations/annual-update.md) | New fiscal year checklist (PDFs, rates, pairings) |
| [`docs/conventions.md`](./docs/conventions.md) | Docs vs inline comments vs READMEs |
| [`AGENTS.md`](./AGENTS.md) | Instructions for AI coding agents |

Setup-only READMEs (allowed locations): this file, [`frontend/README.md`](./frontend/README.md), [`functions/README.md`](./functions/README.md).

## Repository layout

```
assessing-properties/
├── docs/          # Product / domain / ops documentation (source of truth)
├── frontend/      # React + Vite + TypeScript SPA (Firebase Hosting)
├── functions/     # Firebase Cloud Functions (EGIS, PDFs, pairings, feedback)
├── cli/           # Admin scripts (pairings refresh, feedback export)
├── AGENTS.md      # Agent entrypoint (cites docs/)
└── firebase*.json / rules  # Firebase project config
```

## Quick start

### Prerequisites

- Node.js v20+
- Yarn
- Firebase CLI (`npm install -g firebase-tools`)

### Frontend

```bash
cd frontend
yarn install
yarn dev
```

See [`frontend/README.md`](./frontend/README.md).

### Functions

```bash
cd functions
yarn install
yarn build
yarn serve   # emulators
```

See [`functions/README.md`](./functions/README.md).

### Firebase project

```bash
firebase login
firebase use <project-id-or-alias>
```

## High-level architecture

```
Browser (SPA) → Firebase Hosting
             → Cloud Functions → EGIS (Assessing MapServer)
                               → Firestore / Cloud Storage
```

Full diagrams and flows: [`docs/architecture/system.md`](./docs/architecture/system.md).

## Deployment

- **Dev**: GitHub Actions on push/merge to `main` (path-filtered)
- **Prod**: Manual workflow with confirmation

Details: [`docs/operations/deployment.md`](./docs/operations/deployment.md), [`docs/operations/environments.md`](./docs/operations/environments.md).

## Yearly maintenance

Most annual work is: new `fyXX` PDF templates, `fiscalData.yaml` rates/disclaimers, tax-rate history PDF URL, content review, and pairings refresh after EGIS publishes.

Follow [`docs/operations/annual-update.md`](./docs/operations/annual-update.md).

## Contributing

1. Branch from `main`
2. Change code **and** update `docs/` + inline comments when behavior changes ([`docs/conventions.md`](./docs/conventions.md))
3. Test locally (TimeChanger for calendar; `yarn test:pdf` for forms)
4. Open a PR; merge deploys to dev

## License / support

Developed for the City of Boston. For product questions, use GitHub issues or contact the Digital Team.
