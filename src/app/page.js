'use client';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import IssuerPills from '@/components/IssuerPills';
import { ISSUERS, getIssuer, partnersOf } from '@/lib/template';
import { diffVersions } from '@/lib/diff';
import { fmtRate, passOnPct, passOnBand, BAND_ORDER, BAND_LABELS, fmtDateTime } from '@/lib/ui';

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
  const partners = partnersOf(data);
  const d = { _partners: [...partners] };
  for (const issuer of ISSUERS) {
    d[issuer.id] = {};
    for (const tenure of issuer.tenures) {
      const row = data[issuer.id]?.[tenure] || {};
      d[issuer.id][tenure] = {
        actual: toStr(row.actual),
        maxAllowed: issuer.hasMaxAllowed ? toStr(row.maxAllowed) : undefined,
        partners: Object.fromEntries(partners.map((p) => [p, toStr(row.partners?.[p])])),
      };
    }
  }
  return d;
}

function draftToData(draft) {
  const data = { _partners: [...draft._partners] };
  for (const issuer of ISSUERS) {
    data[issuer.id] = {};
    for (const tenure of issuer.tenures) {
      const row = draft[issuer.id][tenure];
      data[issuer.id][tenure] = {
        actual: toNum(row.actual),
        ...(issuer.hasMaxAllowed ? { maxAllowed: toNum(row.maxAllowed) } : {}),
        partners: Object.fromEntries(draft._partners.map((p) => [p, toNum(row.partners[p] ?? '')])),
      };
    }
  }
  return data;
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
  const [managing, setManaging] = useState(false); // partner add/remove modal
  const [newPartner, setNewPartner] = useState('');
  const [partnerCard, setPartnerCard] = useState(null); // partner name → rate card modal

  const load = () =>
    fetch('/api/versions/latest')
      .then((r) => r.json())
      .then((j) => setVersion(j.version));

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const anyModal = history || managing || partnerCard;
    if (!anyModal) return;
    const onKey = (e) => {
      if (e.key === 'Escape') { setHistory(null); setManaging(false); setPartnerCard(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history, managing, partnerCard]);

  const issuer = getIssuer(issuerId);
  const basePartners = useMemo(() => (version ? partnersOf(version.data) : []), [version]);
  const partners = editing && draft ? draft._partners : basePartners;

  const changeCount = useMemo(
    () => (editing && draft && version ? diffVersions(version.data, draftToData(draft)).length : 0),
    [editing, draft, version]
  );

  if (!version) return <Shell><div className="loading">Loading rate card…</div></Shell>;

  const startEdit = () => { setDraft(makeDraft(version.data)); setEditing(true); setError(''); setNote(''); setPassOn(''); };
  const cancelEdit = () => { setEditing(false); setDraft(null); setError(''); setManaging(false); };

  const setCell = (tenure, field, value, partner) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      const row = next[issuerId][tenure];
      if (field === 'partner') row.partners[partner] = value;
      else row[field] = value;
      return next;
    });
  };

  // ----- Partner add / remove (applies on save, versioned like rate edits) -----
  const openManage = () => {
    if (!editing) startEdit();
    setManaging(true);
    setNewPartner('');
  };

  const addPartner = () => {
    const name = newPartner.trim().replace(/\s+/g, ' ');
    if (!name) return;
    if (draft._partners.some((p) => p.toLowerCase() === name.toLowerCase())) {
      setError(`Partner “${name}” already exists.`);
      return;
    }
    setError('');
    setDraft((prev) => {
      const next = structuredClone(prev);
      next._partners.push(name);
      for (const iss of ISSUERS) {
        for (const tenure of iss.tenures) next[iss.id][tenure].partners[name] = '';
      }
      return next;
    });
    setNewPartner('');
  };

  const removePartner = (name) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      next._partners = next._partners.filter((p) => p !== name);
      return next;
    });
  };

  const restorePartner = (name) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      // Re-insert at the original position relative to the base list.
      const order = [...basePartners, ...next._partners.filter((p) => !basePartners.includes(p))];
      next._partners = order.filter((p) => next._partners.includes(p) || p === name);
      for (const iss of ISSUERS) {
        for (const tenure of iss.tenures) {
          const base = version.data[iss.id]?.[tenure]?.partners?.[name];
          next[iss.id][tenure].partners[name] = toStr(base);
        }
      }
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
          for (const p of next._partners) row.partners[p] = value.toFixed(2);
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
      setEditing(false); setDraft(null); setManaging(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const baseRow = (tenure) => version.data[issuerId]?.[tenure] || {};
  const viewRow = (tenure) => (editing ? draft[issuerId][tenure] : null);

  // Rows for one partner's rate card across every issuer & tenure.
  const partnerCardRows = (partner) => {
    const out = [];
    for (const iss of ISSUERS) {
      for (const tenure of iss.tenures) {
        const row = version.data[iss.id]?.[tenure];
        if (!row) continue;
        const rate = row.partners?.[partner];
        const pct = passOnPct(row.actual, rate);
        out.push({
          issuer: iss, tenure, actual: row.actual, rate,
          diff: row.actual != null && rate != null ? row.actual - rate : null, pct,
        });
      }
    }
    return out;
  };

  const legendSwatch = (b) => ({
    background: `var(--band-${b}-tint)`,
    ...(b === 'orange' || b === 'red' ? { boxShadow: `inset 0 0 0 1.5px var(--band-${b})` } : {}),
  });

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
          <button className="btn" onClick={openManage}>⚙ Add / remove partners</button>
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
              {partners.map((p) => (
                <th
                  key={p}
                  className={!editing ? 'partner-head-clickable' : ''}
                  onClick={!editing ? () => setPartnerCard(p) : undefined}
                  title={!editing ? `Open ${p}'s rate card across all issuers` : undefined}>
                  {p}
                </th>
              ))}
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
                  {partners.map((p) => {
                    const baseVal = base.partners?.[p];
                    const val = editing ? toStr(row.partners[p]) : baseVal;
                    const pct = passOnPct(actualNum, editing ? toNum(val) : baseVal);
                    const band = heat ? passOnBand(pct) : null;
                    const edited = editing && !sameVal(baseVal, val);
                    return (
                      <td key={p}
                        className={`${band ? `band-${band}` : ''} ${edited ? 'cell-edited' : ''} ${!editing ? 'cell-clickable' : ''}`}
                        onClick={!editing ? () => openHistory(tenure, p) : undefined}
                        title={`${pct !== null ? `${pct.toFixed(1)}% of actual passed on` : 'No rate set'}${!editing ? ' · click for edit history' : ''}`}>
                        {editing ? (
                          <input className="cell-input" inputMode="decimal" value={val}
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
          {BAND_ORDER.map((b) => (
            <span key={b} className="legend-item">
              <span className="legend-swatch" style={legendSwatch(b)} />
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

      {!editing && (
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
          Tip: click a partner's name in the table header to see their full rate card across every issuer.
        </div>
      )}

      {/* ---------- Partner rate card modal ---------- */}
      {partnerCard && (
        <div className="modal-backdrop" onClick={() => setPartnerCard(null)}>
          <div className="modal" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="modal-title">{partnerCard} — Rate Card</div>
                <div className="modal-sub">
                  Every issuer &amp; tenure with actual rate, partner rate, difference kept and pass-on %.
                </div>
              </div>
              <button className="btn btn-sm" onClick={() => setPartnerCard(null)}>✕ Close</button>
            </div>
            {(() => {
              const rows = partnerCardRows(partnerCard);
              const rated = rows.filter((r) => r.pct !== null);
              const avg = rated.length ? rated.reduce((a, r) => a + r.pct, 0) / rated.length : null;
              return (
                <>
                  <div className="kpi-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    <div className="kpi">
                      <div className="kpi-label">Average pass-on</div>
                      <div className="kpi-value">{avg === null ? '—' : `${avg.toFixed(1)}%`}</div>
                    </div>
                    <div className="kpi">
                      <div className="kpi-label">Average retained</div>
                      <div className="kpi-value">{avg === null ? '—' : `${(100 - avg).toFixed(1)}%`}</div>
                    </div>
                    <div className="kpi">
                      <div className="kpi-label">Rated cells</div>
                      <div className="kpi-value">{rated.length}<span style={{ fontSize: 14, color: 'var(--muted)' }}> / {rows.length}</span></div>
                    </div>
                  </div>
                  <div className="table-wrap" style={{ maxHeight: '46vh', overflowY: 'auto' }}>
                    <table className="data">
                      <thead>
                        <tr>
                          <th>Issuer</th><th>Tenure</th><th>Actual (%)</th>
                          <th>{partnerCard} rate (%)</th><th>Difference (%)</th><th>Pass-on</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => {
                          const band = r.pct === null ? null : passOnBand(r.pct);
                          return (
                            <tr key={i}>
                              <td>{r.issuer.name}</td>
                              <td style={{ textAlign: 'left' }}>{r.tenure}</td>
                              <td>{fmtRate(r.actual)}</td>
                              <td>{fmtRate(r.rate)}</td>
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
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ---------- Manage partners modal ---------- */}
      {managing && editing && draft && (
        <div className="modal-backdrop" onClick={() => setManaging(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div className="modal-title">Add / remove partners</div>
                <div className="modal-sub">
                  Changes apply to every issuer and are saved as part of the next version.
                  Removing a partner deletes their rates when you save.
                </div>
              </div>
              <button className="btn btn-sm" onClick={() => setManaging(false)}>✕ Done</button>
            </div>
            <div className="partner-list">
              {[...basePartners, ...draft._partners.filter((p) => !basePartners.includes(p))].map((p) => {
                const removed = !draft._partners.includes(p);
                const isNew = !basePartners.includes(p);
                return (
                  <div key={p} className={`partner-row ${removed ? 'is-removed' : ''} ${isNew ? 'is-new' : ''}`}>
                    <span>{p}{isNew && <span className="muted"> · new</span>}</span>
                    {removed ? (
                      <button className="btn btn-sm" onClick={() => restorePartner(p)}>↺ Restore</button>
                    ) : (
                      <button className="btn btn-sm btn-danger" onClick={() => removePartner(p)}>✕ Remove</button>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="partner-add">
              <input
                placeholder="New partner name"
                value={newPartner}
                onChange={(e) => setNewPartner(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') addPartner(); }}
              />
              <button className="btn btn-primary" onClick={addPartner} disabled={!newPartner.trim()}>＋ Add partner</button>
            </div>
          </div>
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
