'use client';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import IssuerPills from '@/components/IssuerPills';
import { ISSUERS, partnersOf } from '@/lib/template';
import { fmtRate, passOnPct, passOnBand, fmtDateTime } from '@/lib/ui';

export default function OverviewPage() {
  const [version, setVersion] = useState(null);
  const [issuerIds, setIssuerIds] = useState([]); // empty = all issuers
  const [partner, setPartner] = useState('all');
  const [onlyRated, setOnlyRated] = useState(true);

  useEffect(() => {
    fetch('/api/versions/latest').then((r) => r.json()).then((j) => setVersion(j.version));
  }, []);

  const PARTNERS = useMemo(() => (version ? partnersOf(version.data) : []), [version]);

  const rows = useMemo(() => {
    if (!version) return [];
    const out = [];
    for (const issuer of ISSUERS) {
      if (issuerIds.length && !issuerIds.includes(issuer.id)) continue;
      for (const tenure of issuer.tenures) {
        const row = version.data[issuer.id]?.[tenure];
        if (!row) continue;
        for (const p of PARTNERS) {
          if (partner !== 'all' && p !== partner) continue;
          const pr = row.partners?.[p];
          if (onlyRated && pr == null) continue;
          const diff = row.actual != null && pr != null ? row.actual - pr : null;
          const pct = passOnPct(row.actual, pr);
          out.push({ issuer, tenure, partner: p, actual: row.actual, partnerRate: pr, diff, pct });
        }
      }
    }
    return out;
  }, [version, issuerIds, partner, onlyRated, PARTNERS]);

  if (!version) return <Shell><div className="loading">Loading overview…</div></Shell>;

  const downloadHref =
    issuerIds.length === 1
      ? `/api/versions/latest/overview?issuer=${issuerIds[0]}`
      : '/api/versions/latest/overview';

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Full Overview</h1>
          <div className="page-sub">
            Issuer · actual rate · partner rate · difference · pass-on, from{' '}
            <span className="badge">Version {version.id}</span> saved {fmtDateTime(version.created_at)}.
          </div>
        </div>
        <div className="head-actions">
          <a className="btn btn-primary" href={downloadHref}>⬇ Download overview CSV</a>
        </div>
      </div>

      <IssuerPills multi selected={issuerIds} onSelect={setIssuerIds} />

      <div className="filters">
        <select className="select" value={partner} onChange={(e) => setPartner(e.target.value)}>
          <option value="all">All partners</option>
          {PARTNERS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <label className="toggle">
          <input type="checkbox" checked={onlyRated} onChange={(e) => setOnlyRated(e.target.checked)} />
          Hide partners without a rate
        </label>
        <span className="muted">
          {rows.length.toLocaleString()} rows
          {issuerIds.length > 0 && ` · ${issuerIds.length} issuer${issuerIds.length === 1 ? '' : 's'} selected`}
        </span>
      </div>

      <div className="table-wrap" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
        <table className="data">
          <thead>
            <tr>
              <th>Issuer</th>
              <th>Type</th>
              <th>Tenure</th>
              <th>Partner</th>
              <th>Actual rate (%)</th>
              <th>Partner rate (%)</th>
              <th>Difference (%)</th>
              <th>Pass-on</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const band = r.pct === null ? null : passOnBand(r.pct);
              return (
                <tr key={i}>
                  <td>{r.issuer.name}</td>
                  <td style={{ textAlign: 'left' }}>
                    <span className="chip chip-neutral">{r.issuer.type.toUpperCase()}</span>
                  </td>
                  <td style={{ textAlign: 'left' }}>{r.tenure}</td>
                  <td style={{ textAlign: 'left' }}>{r.partner}</td>
                  <td>{fmtRate(r.actual)}</td>
                  <td>{fmtRate(r.partnerRate)}</td>
                  <td>{fmtRate(r.diff)}</td>
                  <td>
                    {r.pct === null ? (
                      <span className="chip chip-neutral"><span className="dot" />—</span>
                    ) : (
                      <span className={`chip chip-${band}`}>
                        <span className="dot" />{r.pct.toFixed(1)}%{band === 'red' ? ' ⚠' : ''}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
