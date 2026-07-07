'use client';
import { ISSUERS } from '@/lib/template';

export default function IssuerPills({ selected, onSelect, allowAll = false }) {
  const nbfcs = ISSUERS.filter((i) => i.type === 'nbfc');
  const banks = ISSUERS.filter((i) => i.type === 'bank');
  return (
    <div className="issuer-groups">
      <div className="issuer-group">
        <span className="group-label">NBFCs</span>
        {allowAll && (
          <button className={`pill ${selected === 'all' ? 'active' : ''}`} onClick={() => onSelect('all')}>
            All Issuers
          </button>
        )}
        {nbfcs.map((i) => (
          <button key={i.id} className={`pill ${selected === i.id ? 'active' : ''}`} onClick={() => onSelect(i.id)}>
            {i.name}
          </button>
        ))}
      </div>
      <div className="issuer-group">
        <span className="group-label">Banks</span>
        {banks.map((i) => (
          <button key={i.id} className={`pill ${selected === i.id ? 'active' : ''}`} onClick={() => onSelect(i.id)}>
            {i.name.replace(' Small Finance Bank', ' SFB')}
          </button>
        ))}
      </div>
    </div>
  );
}
