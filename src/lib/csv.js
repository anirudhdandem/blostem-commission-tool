import { ISSUERS, partnersOf } from './template';

const fmt = (v) => (v === null || v === undefined || v === '' ? '' : Number(v).toFixed(2));
const esc = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

// Full rates CSV in the same layout as the original "Commission Tool - NBFCs.csv",
// with a Banks section appended in the same shape.
export function buildRatesCsv(data) {
  const PARTNERS = partnersOf(data);
  const cols = 2 + PARTNERS.length + 1; // tenure + actual + partners + max/blank
  const blank = ','.repeat(cols - 1);
  const lines = [];
  for (const issuer of ISSUERS.filter((i) => i.type === 'nbfc')) {
    pushIssuer(lines, issuer, data, cols, PARTNERS);
    lines.push(blank);
  }
  lines.push(blank);
  lines.push(pad(['Banks'], cols));
  const bankHeader = ['Bank', 'Actual (Annual)', ...PARTNERS];
  lines.push(pad(bankHeader, cols));
  for (const issuer of ISSUERS.filter((i) => i.type === 'bank')) {
    const row = data[issuer.id]?.Annual || {};
    lines.push(pad([esc(issuer.name), fmt(row.actual), ...PARTNERS.map((p) => fmt(row.partners?.[p]))], cols));
  }
  return lines.join('\n') + '\n';
}

function pushIssuer(lines, issuer, data, cols, PARTNERS) {
  lines.push(pad([esc(issuer.name)], cols));
  const header = ['FD Tenure', issuer.actualLabel, ...PARTNERS];
  if (issuer.hasMaxAllowed) header.push('Max Allowed');
  lines.push(pad(header, cols));
  for (const tenure of issuer.tenures) {
    const row = data[issuer.id]?.[tenure] || {};
    const cells = [esc(tenure), fmt(row.actual), ...PARTNERS.map((p) => fmt(row.partners?.[p]))];
    if (issuer.hasMaxAllowed) cells.push(fmt(row.maxAllowed));
    lines.push(pad(cells, cols));
  }
}

function pad(cells, cols) {
  const out = cells.slice();
  while (out.length < cols) out.push('');
  return out.join(',');
}

// Overview CSV: Issuer, Type, Tenure, Partner, Actual Rate, Partner Rate,
// Difference, Percentage Pass On.
export function buildOverviewCsv(data, issuerId = null) {
  const PARTNERS = partnersOf(data);
  const lines = ['Issuer,Type,FD Tenure,Partner,Actual Rate (%),Partner Rate (%),Difference (%),Percentage Pass On (%)'];
  const issuers = ISSUERS.filter((i) => !issuerId || i.id === issuerId);
  for (const issuer of issuers) {
    for (const tenure of issuer.tenures) {
      const row = data[issuer.id]?.[tenure];
      if (!row) continue;
      for (const p of PARTNERS) {
        const pr = row.partners?.[p];
        const actual = row.actual;
        const diff = actual != null && pr != null ? actual - pr : null;
        const passOn = actual ? (pr != null ? (pr / actual) * 100 : null) : null;
        lines.push([
          esc(issuer.name), issuer.type.toUpperCase(), esc(tenure), esc(p),
          fmt(actual), fmt(pr), fmt(diff),
          passOn === null ? '' : passOn.toFixed(1),
        ].join(','));
      }
    }
  }
  return lines.join('\n') + '\n';
}
