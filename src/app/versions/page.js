'use client';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import { fmtDateTime, monthKey } from '@/lib/ui';

export default function VersionsPage() {
  const [versions, setVersions] = useState(null);
  const [openMonths, setOpenMonths] = useState({});
  const [selected, setSelected] = useState([]); // up to 2 version ids
  const [diff, setDiff] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/versions').then((r) => r.json()).then((j) => {
      setVersions(j.versions);
      if (j.versions.length) setOpenMonths({ [monthKey(j.versions[0].created_at)]: true });
    });
  }, []);

  const months = useMemo(() => {
    if (!versions) return [];
    const map = new Map();
    for (const v of versions) {
      const key = monthKey(v.created_at);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(v);
    }
    return [...map.entries()]; // newest first (versions are DESC)
  }, [versions]);

  const toggleSelect = (id) => {
    setDiff(null);
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev.slice(-1), id]
    );
  };

  const compare = async () => {
    setBusy(true);
    const [a, b] = selected;
    const res = await fetch(`/api/versions/diff?a=${a}&b=${b}`);
    setDiff(await res.json());
    setBusy(false);
  };

  // One-click diff of a version against the one saved just before it.
  const showChanges = async (v) => {
    const idx = versions.findIndex((x) => x.id === v.id);
    const prev = versions[idx + 1];
    if (!prev) return;
    setSelected([prev.id, v.id]);
    setBusy(true);
    const res = await fetch(`/api/versions/diff?a=${prev.id}&b=${v.id}`);
    setDiff(await res.json());
    setBusy(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!versions) return <Shell><div className="loading">Loading versions…</div></Shell>;

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Version History</h1>
          <div className="page-sub">
            Every save creates a new version, grouped by month. Select any two versions to see exactly what changed.
          </div>
        </div>
      </div>

      <div className="compare-bar">
        <strong>Compare:</strong>
        <span>
          {selected.length === 0 && 'select two versions below'}
          {selected.length === 1 && `Version ${selected[0]} — select one more`}
          {selected.length === 2 && `Version ${Math.min(...selected)} vs Version ${Math.max(...selected)}`}
        </span>
        <button className="btn btn-sm btn-primary" disabled={selected.length !== 2 || busy} onClick={compare}>
          {busy ? 'Comparing…' : 'Show changes'}
        </button>
        {selected.length > 0 && (
          <button className="btn btn-sm" onClick={() => { setSelected([]); setDiff(null); }}>Clear</button>
        )}
      </div>

      {diff && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div className="card-title">
            {diff.changes.length} change{diff.changes.length === 1 ? '' : 's'} between Version {diff.older.id} ({fmtDateTime(diff.older.created_at)}) and Version {diff.newer.id} ({fmtDateTime(diff.newer.created_at)})
          </div>
          {diff.changes.length === 0 ? (
            <div className="muted">These two versions are identical.</div>
          ) : (
            <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
              <table className="data">
                <thead>
                  <tr><th>Issuer</th><th>Tenure</th><th>Column</th><th>Change</th></tr>
                </thead>
                <tbody>
                  {diff.changes.map((c, i) => (
                    <tr key={i}>
                      <td>{c.issuerName}</td>
                      <td style={{ textAlign: 'left' }}>{c.tenure}</td>
                      <td style={{ textAlign: 'left' }}>{c.column}</td>
                      <td>
                        {c.action ? (
                          <span className={c.action === 'added' ? 'diff-new' : 'diff-old'} style={{ textDecoration: 'none' }}>
                            partner {c.action}
                          </span>
                        ) : (
                          <>
                            <span className="diff-old">{c.oldValue === null ? 'empty' : c.oldValue.toFixed(2)}</span>
                            <span className="diff-arrow">→</span>
                            <span className="diff-new">{c.newValue === null ? 'empty' : c.newValue.toFixed(2)}</span>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {months.map(([month, list]) => (
        <div className="month-block" key={month}>
          <button className="month-head" onClick={() => setOpenMonths((p) => ({ ...p, [month]: !p[month] }))}>
            <span>{openMonths[month] ? '▾' : '▸'} {month}</span>
            <span className="meta">{list.length} version{list.length === 1 ? '' : 's'}</span>
          </button>
          {openMonths[month] && (
            <div className="version-list">
              {list.map((v) => (
                <div key={v.id} className={`version-row ${selected.includes(v.id) ? 'selected' : ''}`}>
                  <label className="toggle">
                    <input type="checkbox" checked={selected.includes(v.id)} onChange={() => toggleSelect(v.id)} />
                    <span className="vnum">v{v.id}</span>
                  </label>
                  <span className="vmeta">{fmtDateTime(v.created_at)} · {v.created_by}</span>
                  {v.change_count > 0 && <span className="badge">{v.change_count} change{v.change_count === 1 ? '' : 's'}</span>}
                  {v.note && <span className="vnote">“{v.note}”</span>}
                  <span className="spacer" />
                  {versions[versions.length - 1].id !== v.id && (
                    <button className="btn btn-sm" onClick={() => showChanges(v)}>Δ What changed</button>
                  )}
                  <a className="btn btn-sm" href={`/api/versions/${v.id}/csv`}>⬇ Rates CSV</a>
                  <a className="btn btn-sm" href={`/api/versions/${v.id}/overview`}>⬇ Overview CSV</a>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </Shell>
  );
}
