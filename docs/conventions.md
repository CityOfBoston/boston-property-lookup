# Documentation and commenting conventions

This document defines how knowledge is stored in this repository. Follow these rules for every change.

Agents must also follow [`AGENTS.md`](../AGENTS.md), which cites this file as the source of truth for documentation conventions.

## Three layers of truth

### 1. `docs/` — source of truth for understanding the system

- Long-form Markdown for humans (and agents) who need to learn the product or domain.
- Explains processes end-to-end, including City of Boston concepts that are not obvious from code alone.
- **May and should repeat** important facts so a reader who lands on one page still gets the full picture.
- When behavior changes, update the relevant `docs/` pages in the same change.

### 2. Inline comments — source of truth for editing the code in front of you

- Live next to the logic they describe (`//`, `/* */`, or JSDoc/`/** */` on functions/types).
- Explain **application logic**: what this branch means in Assessing/tax terms, why a constant is `17` (5 PM), why Layer 15 beats a 7-digit prefix, why FY folders use `fy26`, etc.
- Do **not** replace `docs/`. Do **not** dump entire runbooks into a single comment.
- If you change non-obvious logic, update or add the nearby comment in the same change.

### 3. README.md files — setup only (three allowed locations)

Allowed README files:

| Path | Role |
|------|------|
| `/README.md` | Repo overview, quick start, link into `docs/` |
| `/frontend/README.md` | Frontend install, scripts, brief structure, link into `docs/` |
| `/functions/README.md` | Functions install, scripts, brief structure, link into `docs/` |

**Do not** add other Markdown documentation files under `frontend/src/`, `functions/src/`, `cli/`, `.github/`, etc. Put that content in `docs/` instead.

`AGENTS.md` (and optional thin pointers like `CLAUDE.md`) are agent entrypoints, not product docs. They must cite `docs/` rather than re-owning deep domain content.

## What goes where (examples)

| Topic | Put it in |
|-------|-----------|
| “What is a fiscal year in Boston?” | `docs/glossary.md`, `docs/domain/fiscal-year-and-taxes.md` |
| “How do I add FY27 PDF templates?” | `docs/operations/annual-update.md`, `docs/domain/pdf-forms.md` |
| “Why does this function pad parcel IDs to 10 digits?” | Inline comment on that function **and** `docs/domain/parcels-and-search.md` |
| “How do I run `yarn dev`?” | `frontend/README.md` |
| “Which env secrets does prod deploy need?” | `docs/operations/environments.md` (+ short pointer from root README) |

## Repetition is intentional

`docs/` pages should be readable in isolation. Prefer repeating a short definition (for example: fiscal year runs July 1–June 30) over forcing the reader to chase links for every term. Link out for depth; do not require the reader to have already memorized the glossary.

## Updating docs when code changes

When your change affects behavior or yearly process:

1. Update the matching page(s) under `docs/`.
2. Update inline comments on the touched logic.
3. If you add a new major concern (new function family, new annual artifact), add or extend a docs page and link it from `docs/README.md`.
4. Keep the three READMEs thin; only change them for setup/script changes or index links.

## What was removed / must not return

Domain writeups used to live next to code (for example Architecture.md under `frontend/src/`, forms README under `functions/src/assets/forms/`, tax rates README under `frontend/src/utils/`). Those were migrated into `docs/`.

**Do not recreate** those scattered Markdown files. Extend `docs/` instead.

## Agents

See [`AGENTS.md`](../AGENTS.md) for the agent-facing summary of these rules and the reading order before making changes.
