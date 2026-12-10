# Frontend — Boston Property Lookup

React + Vite + TypeScript SPA hosted on Firebase Hosting.

**Product / domain / architecture documentation lives in [`../docs/`](../docs/README.md)** (source of truth). This README is setup and scripts only. Conventions: [`../docs/conventions.md`](../docs/conventions.md). Agents: [`../AGENTS.md`](../AGENTS.md).

## Prerequisites

- Node.js v20+
- Yarn

## Install and run

```bash
cd frontend
yarn install
yarn dev
```

### Scripts

| Command | Purpose |
|---------|---------|
| `yarn dev` | Dev server |
| `yarn build` | Production build → `dist/` |
| `yarn preview` | Preview production build |
| `yarn lint` | ESLint |
| `yarn storybook` | Component workshop |
| `yarn build-storybook` | Build static Storybook |

## Environment

Copy or create `.env` (gitignored). Important flags:

- Firebase web config (`VITE_*` keys used by `src/hooks/firebaseConfig.ts`)
- `VITE_ENABLE_TIME_CHANGER=true` — calendar simulator for QA ([docs](../docs/domain/maintenance-and-testing.md))

CI injects env from GitHub secrets — see [`../docs/operations/environments.md`](../docs/operations/environments.md).

## Where things live

```
src/
├── pages/          # Route screens
├── components/     # Presentational UI
├── containers/     # Wire UI to data/hooks
├── hooks/          # logic/ + content/ + data hooks
├── presenters/     # Tax/exemption React messaging
├── services/       # YAML content resolution
├── utils/          # periods, fiscalData, content YAML, helpers
├── layouts/
└── types/
```

Deep architecture: [`../docs/architecture/frontend.md`](../docs/architecture/frontend.md).  
Routes: [`../docs/reference/frontend-routes.md`](../docs/reference/frontend-routes.md).  
Fiscal year / YAML: [`../docs/domain/fiscal-year-and-taxes.md`](../docs/domain/fiscal-year-and-taxes.md).  
Annual update: [`../docs/operations/annual-update.md`](../docs/operations/annual-update.md).

## Path aliases

Prefer `@pages`, `@hooks`, `@components`, `@services`, `@presenters`, `@utils`, `@styles` (see Vite/TS config) over deep relative imports.

## Stack (short)

React 18, TypeScript, Vite, React Router (HashRouter), COB-USWDS, Firebase client SDK, Fuse.js, Pako, Storybook.
