// Client-safe helpers shared by dashboard pages.

export const fmtRate = (v) =>
  v === null || v === undefined || v === '' ? '—' : Number(v).toFixed(2);

export const passOnPct = (actual, partner) => {
  const a = Number(actual), p = Number(partner);
  if (!a || partner === null || partner === undefined || partner === '' || !Number.isFinite(p)) return null;
  return (p / a) * 100;
};

// Color band for a pass-on percentage. Higher pass-on = less margin retained.
export function passOnBand(pct) {
  if (pct === null) return null;
  if (pct > 100) return 'over';      // partner receives more than the actual — loss-making
  if (pct >= 95) return 'critical';  // ≥95% passed on
  if (pct >= 85) return 'serious';   // 85–95%
  if (pct >= 70) return 'warning';   // 70–85%
  return 'good';                     // <70% — healthy margin retained
}

export const BAND_LABELS = {
  good: '< 70% passed on',
  warning: '70 – 85%',
  serious: '85 – 95%',
  critical: '≥ 95%',
  over: '> 100% (above actual)',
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
