/**
 * Returns a YYYY-MM-DD string using the user's LOCAL timezone.
 *
 * ⚠️  Never use `new Date().toISOString().slice(0, 10)` for calendar dates
 *     because toISOString() is always UTC. In timezones behind UTC (e.g. UTC-4)
 *     that shifts the date forward several hours before local midnight.
 */
export function localDateStr(d: Date = new Date()): string {
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
