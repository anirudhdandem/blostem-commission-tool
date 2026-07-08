'use client';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import IssuerPills from '@/components/IssuerPills';
import { getIssuer, partnersOf } from '@/lib/template';
import { fmtRate, passOnPct, passOnBand, fmtDateTime } from '@/lib/ui';

function Chip({ pct }) {
  if (pct === null) return <span className="chip chip-neutral"><span className="dot" />—</span>;
  const band = passOnBand(pct);
  return (
    <span className={`chip chip-${band}`}>
      <span className="dot" />{pct.toFixed(1)}%{band === 'red' ? ' ⚠' : ''}
    </span>
  );
}

export default function AnalyticsPage() {
  const [version, setVersion] = useState(null);
  const [issuerId, setIssuerId] = useState('shriram');

  useEffect(() => {
    fetch('/api/versions/latest').then((r) => r.json()).then((j) => setVersion(j.version));
  }, []);

  const issuer = getIssuer(issuerId);
  const PARTNERS = useMemo(() => (version ? partnersOf(version.data) : []), [version]);

  const stats = useMemo(() => {
    if (!version) return null;
    const rows = version.data[issuerId] || {};
    const partnerStats = PARTNERS.map((p) => {
      let sumRate = 0, sumDiff = 0, sumPct = 0, n = 0;
      for (const tenure of issuer.tenures) {
        const row = rows[tenure];
        if (!row || row.actual == null || row.partners?.[p] == null) continue;
        const pct = passOnPct(row.actual, row.partners[p]);
        sumRate += row.partners[p];
        sumDiff += row.actual - row.partners[p];
        sumPct += pct;
        n++;
      }
      return n === 0
        ? { partner: p, n: 0, avgRate: null, avgDiff: null, avgPct: null }
        : { partner: p, n, avgRate: sumRate / n, avgDiff: sumDiff / n, avgPct: sumPct / n };
    });
    const covered = partnerStats.filter((s) => s.n > 0);
    const overall = covered.length ? covered.reduce((a, s) => a + s.avgPct, 0) / covered.length : null;
    const sorted = [...covered].sort((a, b) => b.avgPct - a.avgPct);
    return { partnerStats, covered, overall, highest: sorted[0] || null, lowest: sorted[sorted.length - 1] || null };
  }, [version, issuerId, issuer, PARTNERS]);

  if (!version) return <Shell><div className="loading">Loading analytics…</div></Shell>;

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Issuer Analytics</h1>
          <div className="page-sub">
            Based on <span className="badge">Version {version.id}</span> saved {fmtDateTime(version.created_at)} —
            how much of each actual rate is passed on to every partner.
          </div>
        </div>
        <div className="head-actions">
          <a className="btn" href={`/api/versions/latest/overview?issuer=${issuerId}`}>⬇ Download {issuer.name} CSV</a>
        </div>
      </div>

      <IssuerPills selected={issuerId} onSelect={setIssuerId} />

      <div className="kpi-row">
        <div className="kpi">
          <div className="kpi-label">Average pass-on</div>
          <div className="kpi-value">{stats.overall === null ? '—' : `${stats.overall.toFixed(1)}%`}</div>
          <div className="kpi-sub">across {stats.covered.length} partners with rates</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Average retained by Blostem</div>
          <div className="kpi-value">{stats.overall === null ? '—' : `${(100 - stats.overall).toFixed(1)}%`}</div>
          <div className="kpi-sub">share of actual commission kept</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Highest pass-on partner</div>
          <div className="kpi-value" style={{ fontSize: 18 }}>{stats.highest ? stats.highest.partner : '—'}</div>
          <div className="kpi-sub">{stats.highest ? `${stats.highest.avgPct.toFixed(1)}% avg` : 'no partner rates yet'}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Lowest pass-on partner</div>
          <div className="kpi-value" style={{ fontSize: 18 }}>{stats.lowest ? stats.lowest.partner : '—'}</div>
          <div className="kpi-sub">{stats.lowest ? `${stats.lowest.avgPct.toFixed(1)}% avg` : 'no partner rates yet'}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Partner summary — {issuer.name}</div>
        {stats.covered.length === 0 ? (
          <div className="muted">
            No partner rates set for this issuer yet. Use “Edit rates” on the Rate Card and apply a bulk pass-on % to fill them.
          </div>
        ) : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Avg partner rate (%)</th>
                  <th>Avg difference kept (%)</th>
                  <th style={{ textAlign: 'left', paddingLeft: 24 }}>Avg pass-on of actual</th>
                </tr>
              </thead>
              <tbody>
                {stats.partnerStats.filter((s) => s.n > 0).sort((a, b) => b.avgPct - a.avgPct).map((s) => (
                  <tr key={s.partner}>
                    <td>{s.partner}</td>
                    <td>{fmtRate(s.avgRate)}</td>
                    <td>{fmtRate(s.avgDiff)}</td>
                    <td style={{ paddingLeft: 24 }}>
                      <div className="meter">
                        <div className="meter-track">
                          <div className="meter-fill" style={{ width: `${Math.min(s.avgPct, 100)}%` }} />
                        </div>
                        <Chip pct={s.avgPct} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-title">Pass-on % by tenure — {issuer.name}</div>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="data">
            <thead>
              <tr>
                <th>Partner</th>
                {issuer.tenures.map((t) => <th key={t}>{t.replace(' Months', 'M').replace(' Month', 'M')}</th>)}
              </tr>
            </thead>
            <tbody>
              {PARTNERS.map((p) => (
                <tr key={p}>
                  <td>{p}</td>
                  {issuer.tenures.map((t) => {
                    const row = version.data[issuerId]?.[t];
                    const pct = row ? passOnPct(row.actual, row.partners?.[p]) : null;
                    return <td key={t}><Chip pct={pct} /></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Shell>
  );
}
