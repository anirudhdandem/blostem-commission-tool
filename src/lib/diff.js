import { ISSUERS, PARTNERS } from './template';

// Cell-by-cell diff between two version data objects.
// Returns [{ issuerId, issuerName, tenure, column, oldValue, newValue }]
export function diffVersions(oldData, newData) {
  const changes = [];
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
      for (const p of PARTNERS) push(p, a.partners?.[p], b.partners?.[p]);
    }
  }
  return changes;
}

export function norm(v) {
  if (v === null || v === undefined || v === '') return null;
  return Math.round(Number(v) * 10000) / 10000;
}
