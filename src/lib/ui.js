// Client-safe helpers shared by dashboard pages.

export const fmtRate = (v) =>
  v === null || v === undefined || v === '' ? '—' : Number(v).toFixed(2);

export const passOnPct = (actual, partner) => {
  const a = Number(actual), p = Number(partner);
  if (!a || partner === null || partner === undefined || partner === '' || !Number.isFinite(p)) return null;
  return (p / a) * 100;
};

// Color band for a pass-on percentage. Higher pass-on = less margin retained.
const EPS = 1e-9;
export function passOnBand(pct) {
  if (pct === null) return null;
  if (pct > 100 + EPS) return 'red';        // above the actual — loss-making
  if (pct >= 100 - EPS) return 'orange';    // exactly 100%
  if (pct >= 90) return 'brown';            // 90 – 100%
  if (pct >= 85) return 'yellow';           // 85 – 90%
  if (pct >= 80) return 'violet';           // 80 – 85%
  if (pct >= 75) return 'blue';             // 75 – 80%
  return 'green';                           // up to 75% — healthy margin retained
}

export const BAND_ORDER = ['green', 'blue', 'violet', 'yellow', 'brown', 'orange', 'red'];

export const BAND_LABELS = {
  green: '≤ 75% passed on',
  blue: '75 – 80%',
  violet: '80 – 85%',
  yellow: '85 – 90%',
  brown: '90 – 100%',
  orange: 'exactly 100%',
  red: '> 100% (above actual)',
};

export function fmtDateTime(sqliteUtc) {
  // SQLite datetime('now') is UTC: "YYYY-MM-DD HH:MM:SS"
  const d = new Date(sqliteUtc.replace(' ', 'T') + 'Z');
  return d.toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

export function monthKey(sqliteUtc) {
  const d = new Date(sqliteUtc.replace(' ', 'T') + 'Z');
  return d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
}
