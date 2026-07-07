'use client';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import IssuerPills from '@/components/IssuerPills';
import { ISSUERS, PARTNERS, getIssuer } from '@/lib/template';
import { fmtRate, passOnPct, passOnBand, BAND_LABELS, fmtDateTime } from '@/lib/ui';

const toStr = (v) => (v === null || v === undefined ? '' : String(v));
const toNum = (s) => {
  if (s === '' || s === null || s === undefined) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const sameVal = (a, b) => {
  const na = toNum(toStr(a)), nb = toNum(toStr(b));
  return (na === null && nb === null) || (na !== null && nb !== null && Math.abs(na - nb) < 1e-9);
};

function makeDraft(data) {
  const d = {};
  for (const issuer of ISSUERS) {
    d[issuer.id] = {};
    for (const tenure of issuer.tenures) {
      const row = data[issuer.id]?.[tenure] || {};
      d[issuer.id][tenure] = {
        actual: toStr(row.actual),
        maxAllowed: issuer.hasMaxAllowed ? toStr(row.maxAllowed) : undefined,
        partners: Object.fromEntries(PARTNERS.map((p) => [p, toStr(row.partners?.[p])])),
      };
    }
  }
  return d;
}

function draftToData(draft) {
  const data = {};
  for (const issuer of ISSUERS) {
    data[issuer.id] = {};
    for (const tenure of issuer.tenures) {
      const row = draft[issuer.id][tenure];
      data[issuer.id][tenure] = {
        actual: toNum(row.actual),
        ...(issuer.hasMaxAllowed ? { maxAllowed: toNum(row.maxAllowed) } : {}),
        partners: Object.fromEntries(PARTNERS.map((p) => [p, toNum(row.partners[p])])),
      };
    }
  }
  return data;
}

function countChanges(base, draft) {
  let n = 0;
  for (const issuer of ISSUERS) {
    for (const tenure of issuer.tenures) {
      const b = base[issuer.id]?.[tenure] || {};
      const d = draft[issuer.id][tenure];
      if (!sameVal(b.actual, d.actual)) n++;
      if (issuer.hasMaxAllowed && !sameVal(b.maxAllowed, d.maxAllowed)) n++;
      for (const p of PARTNERS) if (!sameVal(b.partners?.[p], d.partners[p])) n++;
    }
  }
  return n;
}

export default function RateCardPage() {
  const [version, setVersion] = useState(null);
  const [issuerId, setIssuerId] = useState('shriram');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [note, setNote] = useState('');
  const [passOn, setPassOn] = useState('');
  const [heat, setHeat] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState(null); // { tenure, column, loading, events?, error? }

  const load = () =>
    fetch('/api/versions/latest')
      .then((r) => r.json())
      .then((j) => setVersion(j.version));

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!history) return;
    const onKey = (e) => { if (e.key === 'Escape') setHistory(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history]);

  const issuer = getIssuer(issuerId);
  const changeCount = useMemo(
    () => (editing && draft && version ? countChanges(version.data, draft) : 0),
    [editing, draft, version]
  );

  if (!version) return <Shell><div className="loading">Loading rate card…</div></Shell>;

  const startEdit = () => { setDraft(makeDraft(version.data)); setEditing(true); setError(''); setNote(''); setPassOn(''); };
  const cancelEdit = () => { setEditing(false); setDraft(null); setError(''); };

  const setCell = (tenure, field, value, partner) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      const row = next[issuerId][tenure];
      if (field === 'partner') row.partners[partner] = value;
      else row[field] = value;
      return next;
    });
  };

  // Fill partner rates as (pass-on % × actual) — for one issuer or all.
  const applyPassOn = (scope) => {
    const pct = Number(passOn);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      setError('Enter a pass-on percentage between 0 and 100 first.');
      return;
    }
    setError('');
    setDraft((prev) => {
      const next = structuredClone(prev);
      const targets = scope === 'all' ? ISSUERS : [issuer];
      for (const iss of targets) {
        for (const tenure of iss.tenures) {
          const row = next[iss.id][tenure];
          const actual = toNum(row.actual);
          if (actual === null) continue;
          let value = Math.round(actual * pct) / 100; // actual × pct ÷ 100, 2dp
          const max = iss.hasMaxAllowed ? toNum(row.maxAllowed) : null;
          if (max !== null && value > max) value = max;
          for (const p of PARTNERS) row.partners[p] = value.toFixed(2);
        }
      }
      return next;
    });
  };

  // Full edit history of one cell (issuer + tenure + column) across all versions.
  const openHistory = async (tenure, column) => {
    setHistory({ tenure, column, loading: true });
    try {
      const qs = new URLSearchParams({ issuer: issuerId, tenure, column });
      const res = await fetch(`/api/versions/history?${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load history.');
      setHistory({ tenure, column, loading: false, events: json.events });
    } catch (err) {
      setHistory({ tenure, column, loading: false, error: err.message });
    }
  };

  const save = async () => {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: draftToData(draft), note }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed.');
      setEditing(false); setDraft(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const baseRow = (tenure) => version.data[issuerId]?.[tenure] || {};
  const viewRow = (tenure) => (editing ? draft[issuerId][tenure] : null);

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Rate Card</h1>
          <div className="page-sub">
            <span className="badge">Version {version.id}</span>{' '}
            last modified {fmtDateTime(version.created_at)} by {version.created_by}
          </div>
        </div>
        <div className="head-actions">
          <label className="toggle">
            <input type="checkbox" checked={heat} onChange={(e) => setHeat(e.target.checked)} />
            Pass-on colour indicators
          </label>
          <a className="btn" href="/api/versions/latest/csv">⬇ Download CSV</a>
          {!editing && <button className="btn btn-primary" onClick={startEdit}>✎ Edit rates</button>}
        </div>
      </div>

      <IssuerPills selected={issuerId} onSelect={setIssuerId} />

      {editing && (
        <div className="edit-toolbar">
          <strong>Bulk pass-on:</strong>
          <input
            className="passon-input" placeholder="e.g. 85" inputMode="decimal"
            value={passOn} onChange={(e) => setPassOn(e.target.value)}
          />
          <span>%</span>
          <button className="btn btn-sm" onClick={() => applyPassOn('current')}>Apply to {issuer.name}</button>
          <button className="btn btn-sm" onClick={() => applyPassOn('all')}>Apply to all issuers &amp; banks</button>
          <span className="hint">
            Fills every partner rate as pass-on % of the actual rate (capped at Max Allowed where it exists).
            You can still fine-tune any single cell after applying.
          </span>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-wrap">
        <table className="rates">
          <thead>
            <tr>
              <th className="sticky-col">{issuer.type === 'bank' ? 'Tenure' : 'FD Tenure'}</th>
              <th className="col-actual">{issuer.actualLabel}</th>
              {PARTNERS.map((p) => <th key={p}>{p}</th>)}
              {issuer.hasMaxAllowed && <th className="col-max">Max Allowed</th>}
            </tr>
          </thead>
          <tbody>
            {issuer.tenures.map((tenure) => {
              const base = baseRow(tenure);
              const row = viewRow(tenure);
              const actualNum = editing ? toNum(row.actual) : base.actual;
              return (
                <tr key={tenure}>
                  <td className="sticky-col">{tenure}</td>
                  <td
                    className={`col-actual ${editing && !sameVal(base.actual, row.actual) ? 'cell-edited' : ''} ${!editing ? 'cell-clickable' : ''}`}
                    onClick={!editing ? () => openHistory(tenure, 'Actual') : undefined}
                    title={!editing ? 'Click to see edit history' : undefined}>
                    {editing ? (
                      <input className="cell-input" inputMode="decimal" value={row.actual}
                        onChange={(e) => setCell(tenure, 'actual', e.target.value)} />
                    ) : fmtRate(base.actual)}
                  </td>
                  {PARTNERS.map((p) => {
                    const baseVal = base.partners?.[p];
                    const val = editing ? row.partners[p] : baseVal;
                    const pct = passOnPct(actualNum, editing ? toNum(val) : baseVal);
                    const band = heat ? passOnBand(pct) : null;
                    const edited = editing && !sameVal(baseVal, row.partners[p]);
                    return (
                      <td key={p}
                        className={`${band ? `band-${band}` : ''} ${edited ? 'cell-edited' : ''} ${!editing ? 'cell-clickable' : ''}`}
                        onClick={!editing ? () => openHistory(tenure, p) : undefined}
                        title={`${pct !== null ? `${pct.toFixed(1)}% of actual passed on` : 'No rate set'}${!editing ? ' · click for edit history' : ''}`}>
                        {editing ? (
                          <input className="cell-input" inputMode="decimal" value={row.partners[p]}
                            onChange={(e) => setCell(tenure, 'partner', e.target.value, p)} />
                        ) : (
                          <span className={baseVal == null ? 'empty-cell' : ''}>{fmtRate(baseVal)}</span>
                        )}
                      </td>
                    );
                  })}
                  {issuer.hasMaxAllowed && (
                    <td
                      className={`col-max ${editing && !sameVal(base.maxAllowed, row.maxAllowed) ? 'cell-edited' : ''} ${!editing ? 'cell-clickable' : ''}`}
                      onClick={!editing ? () => openHistory(tenure, 'Max Allowed') : undefined}
                      title={!editing ? 'Click to see edit history' : undefined}>
                      {editing ? (
                        <input className="cell-input" inputMode="decimal" value={row.maxAllowed}
                          onChange={(e) => setCell(tenure, 'maxAllowed', e.target.value)} />
                      ) : fmtRate(base.maxAllowed)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {heat && (
        <div className="legend">
          <strong style={{ color: 'var(--ink-2)' }}>Pass-on to partner:</strong>
          {['good', 'warning', 'serious', 'critical', 'over'].map((b) => (
            <span key={b} className="legend-item">
              <span className="legend-swatch" style={{ background: `var(--${b === 'over' ? 'critical' : b}-tint)`, ...(b === 'over' ? { boxShadow: 'inset 0 0 0 1.5px var(--critical)' } : {}) }} />
              {BAND_LABELS[b]}
            </span>
          ))}
          {editing && (
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: 'var(--edited-tint)' }} />
              unsaved edit
            </span>
          )}
        </div>
      )}

      {history && (
        <div className="modal-backdrop" onClick={() => setHistory(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="modal-title">Edit history</div>
                <div className="modal-sub">
                  {issuer.name} · {history.tenure} · <b>{history.column}</b>
                </div>
              </div>
              <button className="btn btn-sm" onClick={() => setHistory(null)}>✕ Close</button>
            </div>
            {history.loading && <div className="loading">Loading history…</div>}
            {history.error && <div className="alert alert-error">{history.error}</div>}
            {history.events && (
              history.events.length === 1 && history.events[0].initial ? (
                <div className="muted">
                  This rate has never been edited — it still holds its initial value of{' '}
                  <b>{fmtRate(history.events[0].newValue)}</b>.
                </div>
              ) : (
                <div className="history-list">
                  {history.events.map((ev) => (
                    <div className="history-item" key={ev.versionId}>
                      <div className="history-change">
                        {ev.initial ? (
                          <><span className="diff-new">{fmtRate(ev.newValue)}</span>
                            <span className="muted"> — initial value</span></>
                        ) : (
                          <>
                            <span className="diff-old">{ev.oldValue === null ? 'empty' : fmtRate(ev.oldValue)}</span>
                            <span className="diff-arrow">→</span>
                            <span className="diff-new">{ev.newValue === null ? 'empty' : fmtRate(ev.newValue)}</span>
                          </>
                        )}
                      </div>
                      <div className="history-meta">
                        Version {ev.versionId} · {fmtDateTime(ev.created_at)} · {ev.created_by}
                        {ev.note && <span className="history-note"> · “{ev.note}”</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {editing && (
        <div className="save-bar">
          <span className="count">{changeCount} change{changeCount === 1 ? '' : 's'}</span>
          <input placeholder="Optional note — e.g. “Q3 revision after Shriram circular”"
            value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn" onClick={cancelEdit} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={busy || changeCount === 0}>
            {busy ? 'Saving…' : 'Save as new version'}
          </button>
        </div>
      )}
    </Shell>
  );
}
