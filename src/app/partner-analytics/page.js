'use client';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import IssuerPills from '@/components/IssuerPills';
import { ISSUERS, partnersOf } from '@/lib/template';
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

// Analytics for a single partner across any selection of issuers/banks.
export default function PartnerAnalyticsPage() {
  const [version, setVersion] = useState(null);
  const [partner, setPartner] = useState('');
  const [issuerIds, setIssuerIds] = useState([]); // empty = all issuers

  useEffect(() => {
    fetch('/api/versions/latest').then((r) => r.json()).then((j) => {
      setVersion(j.version);
      const list = partnersOf(j.version?.data);
      if (list.length) setPartner((p) => p || list[0]);
    });
  }, []);

  const PARTNERS = useMemo(() => (version ? partnersOf(version.data) : []), [version]);
  const selectedIssuers = useMemo(
    () => ISSUERS.filter((i) => !issuerIds.length || issuerIds.includes(i.id)),
    [issuerIds]
  );

  const stats = useMemo(() => {
    if (!version || !partner) return null;
    const detail = [];
    const perIssuer = [];
    for (const issuer of selectedIssuers) {
      let sumRate = 0, sumDiff = 0, sumPct = 0, n = 0;
      for (const tenure of issuer.tenures) {
        const row = version.data[issuer.id]?.[tenure];
        if (!row) continue;
        const rate = row.partners?.[partner];
        const pct = passOnPct(row.actual, rate);
        detail.push({
          issuer, tenure, actual: row.actual, rate,
          diff: row.actual != null && rate != null ? row.actual - rate : null, pct,
        });
        if (pct === null) continue;
        sumRate += rate; sumDiff += row.actual - rate; sumPct += pct; n++;
      }
      perIssuer.push(n === 0
        ? { issuer, n: 0, avgRate: null, avgDiff: null, avgPct: null }
        : { issuer, n, avgRate: sumRate / n, avgDiff: sumDiff / n, avgPct: sumPct / n });
    }
    const covered = perIssuer.filter((s) => s.n > 0);
    const overall = covered.length ? covered.reduce((a, s) => a + s.avgPct, 0) / covered.length : null;
    const sorted = [...covered].sort((a, b) => b.avgPct - a.avgPct);
    return {
      detail, perIssuer, covered, overall,
      highest: sorted[0] || null,
      lowest: sorted[sorted.length - 1] || null,
    };
  }, [version, partner, selectedIssuers]);

  if (!version) return <Shell><div className="loading">Loading partner analytics…</div></Shell>;

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Partner Analytics</h1>
          <div className="page-sub">
            Pick one partner and any combination of issuers &amp; banks — based on{' '}
            <span className="badge">Version {version.id}</span> saved {fmtDateTime(version.created_at)}.
          </div>
        </div>
        <div className="head-actions">
          <select className="select" value={partner} onChange={(e) => setPartner(e.target.value)}>
            {PARTNERS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </div>

      <IssuerPills multi selected={issuerIds} onSelect={setIssuerIds} />

      {stats && (
        <>
          <div className="kpi-row">
            <div className="kpi">
              <div className="kpi-label">Average pass-on to {partner}</div>
              <div className="kpi-value">{stats.overall === null ? '—' : `${stats.overall.toFixed(1)}%`}</div>
              <div className="kpi-sub">across {stats.covered.length} of {selectedIssuers.length} selected issuers</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Average retained by Blostem</div>
              <div className="kpi-value">{stats.overall === null ? '—' : `${(100 - stats.overall).toFixed(1)}%`}</div>
              <div className="kpi-sub">share of actual commission kept</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Highest pass-on issuer</div>
              <div className="kpi-value" style={{ fontSize: 18 }}>{stats.highest ? stats.highest.issuer.name : '—'}</div>
              <div className="kpi-sub">{stats.highest ? `${stats.highest.avgPct.toFixed(1)}% avg` : 'no rates yet'}</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Lowest pass-on issuer</div>
              <div className="kpi-value" style={{ fontSize: 18 }}>{stats.lowest ? stats.lowest.issuer.name : '—'}</div>
              <div className="kpi-sub">{stats.lowest ? `${stats.lowest.avgPct.toFixed(1)}% avg` : 'no rates yet'}</div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">Issuer summary — {partner}</div>
            {stats.covered.length === 0 ? (
              <div className="muted">No rates set for {partner} on the selected issuers yet.</div>
            ) : (
              <div className="table-wrap" style={{ border: 'none' }}>
                <table className="data">
                  <thead>
                    <tr>
                      <th>Issuer</th>
                      <th>Type</th>
                      <th>Tenures rated</th>
                      <th>Avg partner rate (%)</th>
                      <th>Avg difference kept (%)</th>
                      <th style={{ textAlign: 'left', paddingLeft: 24 }}>Avg pass-on of actual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.perIssuer.filter((s) => s.n > 0).sort((a, b) => b.avgPct - a.avgPct).map((s) => (
                      <tr key={s.issuer.id}>
                        <td>{s.issuer.name}</td>
                        <td style={{ textAlign: 'left' }}>
                          <span className="chip chip-neutral">{s.issuer.type.toUpperCase()}</span>
                        </td>
                        <td>{s.n} / {s.issuer.tenures.length}</td>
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
            <div className="card-title">Every tenure — {partner}</div>
            <div className="table-wrap" style={{ border: 'none', maxHeight: '55vh', overflowY: 'auto' }}>
              <table className="data">
                <thead>
                  <tr>
                    <th>Issuer</th>
                    <th>Tenure</th>
                    <th>Actual (%)</th>
                    <th>{partner} rate (%)</th>
                    <th>Difference (%)</th>
                    <th>Pass-on</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.detail.map((r, i) => (
                    <tr key={i}>
                      <td>{r.issuer.name}</td>
                      <td style={{ textAlign: 'left' }}>{r.tenure}</td>
                      <td>{fmtRate(r.actual)}</td>
                      <td>{fmtRate(r.rate)}</td>
                      <td>{fmtRate(r.diff)}</td>
                      <td><Chip pct={r.pct} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Shell>
  );
}
