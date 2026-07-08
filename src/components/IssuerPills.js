'use client';
import { ISSUERS } from '@/lib/template';

// Single-select (default): `selected` is an issuer id, `onSelect(id)` fires per click.
// Multi-select (`multi`): `selected` is an array of issuer ids — empty array
// means "all issuers" — and clicking a pill toggles it via `onSelect(nextArray)`.
export default function IssuerPills({ selected, onSelect, allowAll = false, multi = false }) {
  const nbfcs = ISSUERS.filter((i) => i.type === 'nbfc');
  const banks = ISSUERS.filter((i) => i.type === 'bank');

  const isActive = (id) => (multi ? selected.includes(id) : selected === id);
  const click = (id) => {
    if (!multi) return onSelect(id);
    onSelect(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };
  const allActive = multi ? selected.length === 0 : selected === 'all';

  return (
    <div className="issuer-groups">
      <div className="issuer-group">
        <span className="group-label">NBFCs</span>
        {(allowAll || multi) && (
          <button className={`pill ${allActive ? 'active' : ''}`} onClick={() => onSelect(multi ? [] : 'all')}>
            All Issuers
          </button>
        )}
        {nbfcs.map((i) => (
          <button key={i.id} className={`pill ${isActive(i.id) ? 'active' : ''}`} onClick={() => click(i.id)}>
            {i.name}
          </button>
        ))}
      </div>
      <div className="issuer-group">
        <span className="group-label">Banks</span>
        {banks.map((i) => (
          <button key={i.id} className={`pill ${isActive(i.id) ? 'active' : ''}`} onClick={() => click(i.id)}>
            {i.name.replace(' Small Finance Bank', ' SFB')}
          </button>
        ))}
      </div>
      {multi && (
        <div className="muted" style={{ fontSize: 12 }}>
          Click issuers to select more than one — “All Issuers” clears the selection.
        </div>
      )}
    </div>
  );
}
