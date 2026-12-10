# Maintenance mode and calendar testing

## Maintenance mode

When the site must not serve normal lookup (emergency, freeze, content issue):

1. Set in `frontend/src/utils/content.yaml`:

```yaml
config:
  maintenance:
    enabled: true
    message: "Your public message here"
```

2. Rebuild and deploy the **frontend**.

`App.tsx` then only registers `/maintenance` and redirects every other path there. Turning maintenance off is the reverse (`enabled: false`) plus redeploy.

This is **not** a server feature flag — it is baked into the hosted SPA bundle via YAML.

## TimeChanger (simulate “today”)

Property tax UI depends heavily on the calendar. Waiting for January or July to QA phases is impractical.

### Enable

Set in frontend env:

```env
VITE_ENABLE_TIME_CHANGER=true
```

### Behavior

- `DateProvider` exposes a simulated calendar date (often synced to `?date=YYYY-MM-DD`)  
- UI controls (timeline / slider) use checkpoints from `getAllTimepoints`  
- Optional bounds: `periods.yaml` → `periods.date_range.start_date` / `end_date`  
- Crossing **July 1 / year boundaries** may **full-page reload** so FY-scoped data reloads cleanly  
- `useEffectiveNow` = TimeChanger **date** + **real clock time** so 5:00 PM deadlines still matter during QA  

### What to verify with TimeChanger

- Tax rates and owner disclaimer flip correctly across FY and Q1/Q3 ([fiscal-year-and-taxes.md](./fiscal-year-and-taxes.md))  
- Exemption / abatement messages and PDF CTAs appear only in `open` phases  
- Preliminary vs actual tax messaging after July 1 vs January 1  
- PDF download links from details include `date=YYYY-MM-DD` so `/form` keeps the simulated day (`buildPdfFormHashPath` in `frontend/src/utils/pdfFormLinks.ts`). Without that, DateProvider resets to real today and shows “Application not available.”  

Disable the flag in production builds unless you intentionally want the control live.

## PDF field QA

Use `yarn test:pdf` in `functions/` — see [pdf-forms.md](./pdf-forms.md). Visual inspection is required; automated pixel tests are not the primary gate.

## Search / pairings QA

After regenerating pairings:

- Hard refresh or wait for IndexedDB TTL  
- Confirm a known new address resolves  
- Confirm master/child grouping still matches Layer 15 expectations  

See [parcels-and-search.md](./parcels-and-search.md) and [operations/pairings-refresh.md](../operations/pairings-refresh.md).

## Storybook

Frontend components can be developed in isolation via `yarn storybook` in `frontend/`. Prefer Storybook for UI states; prefer TimeChanger for calendar-domain states.
