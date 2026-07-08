import { ISSUERS, partnersOf } from './template';

// Cell-by-cell diff between two version data objects.
// Returns [{ issuerId, issuerName, tenure, column, oldValue, newValue, action? }]
// Partner-list changes are reported as extra rows with action 'added'/'removed'.
export function diffVersions(oldData, newData) {
  const changes = [];
  const oldPartners = partnersOf(oldData);
  const newPartners = partnersOf(newData);
  const union = [...new Set([...oldPartners, ...newPartners])];

  for (const p of newPartners) {
    if (!oldPartners.includes(p)) {
      changes.push({ issuerId: '_partners', issuerName: 'Partner list', tenure: '—', column: p, oldValue: null, newValue: null, action: 'added' });
    }
  }
  for (const p of oldPartners) {
    if (!newPartners.includes(p)) {
      changes.push({ issuerId: '_partners', issuerName: 'Partner list', tenure: '—', column: p, oldValue: null, newValue: null, action: 'removed' });
    }
  }

  for (const issuer of ISSUERS) {
    for (const tenure of issuer.tenures) {
      const a = oldData?.[issuer.id]?.[tenure] || {};
      const b = newData?.[issuer.id]?.[tenure] || {};
      const push = (column, ov, nv) => {
        if (norm(ov) !== norm(nv)) {
          changes.push({
            issuerId: issuer.id, issuerName: issuer.name, tenure,
            column, oldValue: norm(ov), newValue: norm(nv),
          });
        }
      };
      push('Actual', a.actual, b.actual);
      if (issuer.hasMaxAllowed) push('Max Allowed', a.maxAllowed, b.maxAllowed);
      for (const p of union) push(p, a.partners?.[p], b.partners?.[p]);
    }
  }
  return changes;
}

export function norm(v) {
  if (v === null || v === undefined || v === '') return null;
  return Math.round(Number(v) * 10000) / 10000;
}
