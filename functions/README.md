# Functions — Boston Property Lookup

Firebase Cloud Functions (TypeScript) for EGIS property fetch, search pairings, PDF generation, feedback, and scheduled refresh.

**Product / domain / API documentation lives in [`../docs/`](../docs/README.md)** (source of truth). This README is setup and scripts only. Conventions: [`../docs/conventions.md`](../docs/conventions.md). Agents: [`../AGENTS.md`](../AGENTS.md).

## Prerequisites

- Node.js v20+
- Yarn
- Firebase CLI
- Access to the target Firebase project

## Install and run

```bash
cd functions
yarn install
yarn build
yarn serve          # emulators (after build)
```

### Scripts

| Command | Purpose |
|---------|---------|
| `yarn lint` | ESLint |
| `yarn build` | Compile TS + copy PDF/YAML assets |
| `yarn build:watch` | Rebuild on change |
| `yarn serve` | Build + Firebase emulators |
| `yarn shell` | Functions shell |
| `yarn deploy` | Deploy functions |
| `yarn logs` | Tail logs |
| `yarn test:pdf` | Generate a sample filled PDF locally |

PDF testing details: [`../docs/domain/pdf-forms.md`](../docs/domain/pdf-forms.md).

## Environment

Create `functions/.env` (gitignored) with EGIS URL, bucket names, and internal API token as required by the code. See [`../docs/operations/environments.md`](../docs/operations/environments.md).

Never commit secrets.

## Layout

```
src/
├── index.ts           # Exports all functions
├── callable/          # Client SDK callables
├── https/             # HTTP endpoints
├── scheduler/         # Cron (yearly pairings)
├── lib/               # EGIS, PDF, Storage, Sequence, …
├── assets/forms/fyXX/ # PDF templates + field configs per fiscal year
└── types/
```

Function catalog: [`../docs/reference/cloud-functions.md`](../docs/reference/cloud-functions.md).  
Backend architecture: [`../docs/architecture/backend.md`](../docs/architecture/backend.md).  
EGIS layers: [`../docs/domain/egis-data.md`](../docs/domain/egis-data.md).  
PDF / fy folders: [`../docs/domain/pdf-forms.md`](../docs/domain/pdf-forms.md).  
Annual update: [`../docs/operations/annual-update.md`](../docs/operations/annual-update.md).  
Pairings refresh: [`../docs/operations/pairings-refresh.md`](../docs/operations/pairings-refresh.md).

## Exports (quick list)

**Callable:** `fetchPropertyDetailsByParcelId`, `fetchPropertySummariesByParcelIds`, `fetchMasterParcelOverviewByParcelId`, `getCurrentParcelIdAddressPairings`, `storePropertyFeedback`, `generatePdf`

**HTTPS:** `generateAndStoreParcelIdAddressPairings`, `downloadPdf`, `exportFeedback`

**Scheduler:** `runYearlyParcelIdAddressPairingsUpdate` (Jan 1, America/New_York)

## Stack (short)

Firebase Functions v2, TypeScript, Admin SDK, pdf-lib, pako, js-yaml.
