/**
 * Hash-route helpers for the PDF application page (`/form`).
 *
 * TimeChanger / DateProvider keep the simulated calendar day in the `date` query param.
 * Form links must include that param; otherwise DateProvider treats a missing `date` as
 * “reset to real today” and the filing-window gate closes again.
 *
 * See docs/domain/exemptions-and-abatements.md and docs/domain/maintenance-and-testing.md.
 */

/** Local calendar day as YYYY-MM-DD (matches DateProvider.formatDate). */
export function toDateQueryParam(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Build `#/form?parcelId=…&formType=…&date=…` for SPA navigation.
 * Always includes `date` so simulated days survive the details → form hop.
 */
export function buildPdfFormHashPath(
  parcelId: string,
  formType: string,
  date: Date | string
): string {
  const dateStr = typeof date === 'string' ? date.slice(0, 10) : toDateQueryParam(date);
  const params = new URLSearchParams({
    parcelId,
    formType,
    date: dateStr,
  });
  return `#/form?${params.toString()}`;
}

/** Details page path preserving optional simulated date. */
export function buildPropertyDetailsPath(parcelId: string, date?: Date | string | null): string {
  const params = new URLSearchParams({ parcelId });
  if (date) {
    params.set('date', typeof date === 'string' ? date.slice(0, 10) : toDateQueryParam(date));
  }
  return `/details?${params.toString()}`;
}
