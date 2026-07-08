// Fixed backend template: issuers, partners, tenure structures and the
// seed (version 1) rates taken from "Commission Tool - NBFCs.csv" and
// "Commissions - Actuals.xlsx". All rates are in percent.

export const PARTNERS = [
  'Centricity', 'Mobikwik', 'Tide', 'Fello', 'Ring', 'Aspero', 'Upstox',
  'Aditya Birla', 'Kfin', 'GoldenPi', 'Jupiter', 'Jio', 'Ashika Group',
  'Ippopay', 'Buildwealth', 'Nivesh', 'Faircent', 'Wealth Genie',
  'Chabi Digital', 'IPO Premium', 'Nest Money',
];

// The live partner list is stored inside each version's data under `_partners`
// so adding/removing partners is versioned like any rate edit. Older versions
// predate that key and fall back to the original hard-coded list.
export const partnersOf = (data) =>
  Array.isArray(data?._partners) && data._partners.length ? data._partners : PARTNERS;

// Row format: [tenure, actual, ...21 partner rates in PARTNERS order, maxAllowed?]
const SHRIRAM_ROWS = [
  ['12 Months', 0.65, 0.60, 0.26, 0.40, 0.55, 0.50, 0.50, 0.36, 0.55, 0.55, 0.50, 0.42, 0.60, 0.45, 0.55, 0.35, 0.60, 0.44, 0.44, 0.45, 0.44, 0.44, 0.60],
  ['18 Months', 0.65, 0.60, 0.26, 0.40, 0.55, 0.50, 0.50, 0.36, 0.55, 0.55, 0.50, 0.42, 0.60, 0.45, 0.55, 0.35, 0.60, 0.44, 0.44, 0.45, 0.44, 0.44, 0.60],
  ['24 Months', 1.30, 1.20, 0.51, 0.65, 0.85, 0.75, 0.85, 0.66, 1.10, 0.85, 1.00, 0.88, 1.20, 0.75, 0.80, 0.65, 1.20, 0.91, 0.91, 0.90, 0.91, 0.91, 1.20],
  ['30 Months', 1.30, 1.20, 0.51, 0.65, 0.85, 0.75, 0.85, 0.66, 1.10, 0.85, 1.00, 0.88, 1.20, 0.75, 0.80, 0.80, 1.20, 0.91, 0.91, 0.90, 0.91, 0.91, 1.20],
  ['36 Months', 2.05, 2.00, 1.02, 1.10, 1.45, 1.25, 1.45, 0.94, 1.75, 1.50, 1.60, 1.42, 2.00, 1.25, 1.30, 1.08, 2.00, 1.44, 1.44, 1.45, 1.44, 1.44, 2.00],
  ['42 Months', 2.05, 2.00, 1.02, 1.10, 1.45, 1.25, 1.45, 0.94, 1.75, 1.50, 1.60, 1.42, 2.00, 1.30, 1.30, 1.20, 2.00, 1.44, 1.44, 1.45, 1.44, 1.44, 2.00],
  ['50 Months', 2.20, 2.00, 1.11, 1.20, 1.60, 1.50, 1.60, 1.15, 1.85, 1.60, 1.65, 1.47, 2.00, 1.55, 1.55, 1.40, 2.00, 1.54, 1.54, 1.55, 1.54, 1.54, 2.00],
  ['60 Months', 2.35, 2.00, 1.19, 1.25, 1.70, 1.60, 1.70, 1.15, 1.95, 1.75, 1.75, 1.57, 2.00, 1.70, 1.65, 1.60, 2.00, 1.65, 1.65, 1.70, 1.65, 1.65, 2.00],
];

const MAHINDRA_ROWS = [
  ['12 Months', 0.45, 0.45, 0.10, 0.30, 0.35, 0.35, 0.35, 0.35, 0.40, 0.38, 0.34, 0.35, 0.45, 0.32, 0.45, 0.32, 0.41, 0.32, 0.32, 0.32, 0.32, 0.32],
  ['15 Months', 0.45, 0.40, null, 0.25, 0.35, 0.30, 0.35, 0.35, null, 0.35, 0.30, 0.30, 0.40, 0.28, 0.40, 0.28, 0.41, 0.32, 0.32, 0.32, 0.32, 0.32],
  ['24 Months', 0.75, 0.75, 0.34, 0.50, 0.65, 0.60, 0.65, 0.60, 0.70, 0.64, 0.60, 0.65, 0.80, 0.56, 0.65, 0.56, 0.68, 0.53, 0.53, 0.53, 0.53, 0.53],
  ['30 Months', 0.75, 0.40, null, 0.25, 0.35, 0.30, 0.30, 0.60, null, 0.35, 0.30, 0.30, 0.40, 0.28, 0.40, 0.28, 0.68, 0.53, 0.53, 0.53, 0.53, 0.53],
  ['36 Months', 1.00, 1.00, 0.68, 0.70, 0.95, 0.85, 0.90, 0.90, 0.90, 0.95, 0.86, 0.90, 1.15, 0.81, 0.95, 0.81, 1.04, 0.81, 0.81, 0.75, 0.81, 0.81],
  ['42 Months', 0.90, 0.40, null, 0.25, 0.35, 0.30, 0.30, 0.80, null, 0.35, 0.30, 0.30, 0.40, 0.28, 0.40, 0.28, 0.81, 0.63, 0.63, 0.63, 0.63, 0.63],
  ['48 Months', 0.95, 0.95, 0.77, 0.70, 0.95, 0.85, 0.95, 0.90, 0.90, 0.90, 0.86, 0.90, 1.15, 0.81, 0.95, 0.81, 0.86, 0.67, 0.67, 0.67, 0.67, 0.67],
  ['60 Months', 1.00, 1.00, 0.85, 0.70, 0.95, 0.85, 0.95, 0.95, 0.90, 0.90, 0.86, 0.90, 1.15, 0.81, 0.95, 0.81, 0.90, 0.70, 0.70, 0.70, 0.70, 0.70],
];

const BAJAJ_ROWS = [
  ['12 to 23 Months', 0.55, 0.55, 0.47, 0.35, 0.45, 0.40, 0.45, 0.42, null, 0.55, 0.50, 0.45, 0.55, 0.44, 0.45, 0.39, 0.50, 0.39, 0.39, 0.40, 0.39, 0.39],
  ['15 Months', 0.50, 0.50, 0.43, 0.30, 0.40, 0.35, 0.40, 0.42, null, 0.50, 0.45, 0.40, 0.50, 0.40, 0.40, 0.35, 0.45, 0.35, 0.35, null, 0.35, 0.35],
  ['24 Months to 35 Months', 0.75, 0.75, 0.68, 0.45, 0.60, 0.55, 0.60, 0.68, null, 0.75, 0.68, 0.60, 0.75, 0.60, 0.60, 0.53, 0.68, 0.53, 0.53, 0.53, 0.53, 0.53],
  ['36 Months to 47 Months', 1.15, 1.15, 0.98, 0.70, 0.95, 0.85, 0.95, 0.97, null, 1.15, 1.04, 0.90, 1.15, 0.92, 0.90, 0.81, 1.04, 0.81, 0.81, 0.81, 0.81, 0.81],
  ['42 Months', 1.00, 1.00, 0.98, 0.60, 0.35, 0.75, 0.80, 0.90, null, 1.00, 0.90, 0.80, 1.00, 0.80, 0.75, 0.70, 0.90, 0.70, 0.70, null, 0.70, 0.70],
  ['44 Months', 1.00, 1.00, 0.89, 0.60, 0.80, 0.75, 0.80, 0.90, null, 1.00, 0.90, 0.80, 1.00, 0.80, 0.75, 0.70, 0.90, 0.70, 0.70, null, 0.70, 0.70],
  ['48 to 60 Months', 1.30, 1.30, 1.32, 0.80, 1.05, 1.00, 1.05, 1.10, null, 1.30, 1.17, 1.05, 1.30, 1.04, 1.00, 0.91, 1.17, 0.91, 0.91, 0.91, 0.91, 0.91],
];

// Banks: single annual rate from "Commissions - Actuals.xlsx".
const BANK_ACTUALS = [
  ['Unity Small Finance Bank', 0.75],
  ['Suryoday Small Finance Bank', 0.50],
  ['Shivalik Small Finance Bank', 0.60],
  ['South Indian Bank', 0.40],
  ['IndusInd Bank', 0.12],
];

// Bank partner rates: each partner's average pass-on ratio across every NBFC
// cell in the CSV, applied to the bank's actual annual rate (2dp, capped at
// the actual). E.g. Centricity averages 92.5% pass-on on NBFCs, so Unity
// (0.75 actual) → 0.69.
export const BANK_PARTNER_RATES = {
  'unity-small-finance-bank': { Centricity: 0.69, Mobikwik: 0.49, Tide: 0.43, Fello: 0.56, Ring: 0.52, Aspero: 0.57, Upstox: 0.55, 'Aditya Birla': 0.65, Kfin: 0.62, GoldenPi: 0.59, Jupiter: 0.55, Jio: 0.71, 'Ashika Group': 0.52, Ippopay: 0.58, Buildwealth: 0.48, Nivesh: 0.69, Faircent: 0.53, 'Wealth Genie': 0.53, 'Chabi Digital': 0.53, 'IPO Premium': 0.53, 'Nest Money': 0.53 },
  'suryoday-small-finance-bank': { Centricity: 0.46, Mobikwik: 0.32, Tide: 0.29, Fello: 0.37, Ring: 0.35, Aspero: 0.38, Upstox: 0.37, 'Aditya Birla': 0.44, Kfin: 0.41, GoldenPi: 0.39, Jupiter: 0.36, Jio: 0.47, 'Ashika Group': 0.35, Ippopay: 0.38, Buildwealth: 0.32, Nivesh: 0.46, Faircent: 0.35, 'Wealth Genie': 0.35, 'Chabi Digital': 0.35, 'IPO Premium': 0.35, 'Nest Money': 0.35 },
  'shivalik-small-finance-bank': { Centricity: 0.55, Mobikwik: 0.39, Tide: 0.35, Fello: 0.45, Ring: 0.42, Aspero: 0.45, Upstox: 0.44, 'Aditya Birla': 0.52, Kfin: 0.50, GoldenPi: 0.47, Jupiter: 0.44, Jio: 0.57, 'Ashika Group': 0.42, Ippopay: 0.46, Buildwealth: 0.39, Nivesh: 0.55, Faircent: 0.42, 'Wealth Genie': 0.42, 'Chabi Digital': 0.42, 'IPO Premium': 0.42, 'Nest Money': 0.42 },
  'south-indian-bank': { Centricity: 0.37, Mobikwik: 0.26, Tide: 0.23, Fello: 0.30, Ring: 0.28, Aspero: 0.30, Upstox: 0.29, 'Aditya Birla': 0.35, Kfin: 0.33, GoldenPi: 0.31, Jupiter: 0.29, Jio: 0.38, 'Ashika Group': 0.28, Ippopay: 0.31, Buildwealth: 0.26, Nivesh: 0.37, Faircent: 0.28, 'Wealth Genie': 0.28, 'Chabi Digital': 0.28, 'IPO Premium': 0.28, 'Nest Money': 0.28 },
  'indusind-bank': { Centricity: 0.11, Mobikwik: 0.08, Tide: 0.07, Fello: 0.09, Ring: 0.08, Aspero: 0.09, Upstox: 0.09, 'Aditya Birla': 0.10, Kfin: 0.10, GoldenPi: 0.09, Jupiter: 0.09, Jio: 0.11, 'Ashika Group': 0.08, Ippopay: 0.09, Buildwealth: 0.08, Nivesh: 0.11, Faircent: 0.08, 'Wealth Genie': 0.08, 'Chabi Digital': 0.08, 'IPO Premium': 0.08, 'Nest Money': 0.08 },
};

export const ISSUERS = [
  { id: 'shriram', name: 'Shriram Finance', type: 'nbfc', actualLabel: 'Shriram (Actuals)', hasMaxAllowed: true, tenures: SHRIRAM_ROWS.map((r) => r[0]) },
  { id: 'mahindra', name: 'Mahindra Finance', type: 'nbfc', actualLabel: 'Mahindra (Actuals)', hasMaxAllowed: false, tenures: MAHINDRA_ROWS.map((r) => r[0]) },
  { id: 'bajaj', name: 'Bajaj Finance', type: 'nbfc', actualLabel: 'Bajaj (Actuals)', hasMaxAllowed: false, tenures: BAJAJ_ROWS.map((r) => r[0]) },
  ...BANK_ACTUALS.map(([name]) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name,
    type: 'bank',
    actualLabel: 'Actual (Annual)',
    hasMaxAllowed: false,
    tenures: ['Annual'],
  })),
];

function rowsToData(rows, hasMaxAllowed) {
  const out = {};
  for (const row of rows) {
    const [tenure, actual, ...rest] = row;
    const partners = {};
    PARTNERS.forEach((p, i) => { partners[p] = rest[i] ?? null; });
    out[tenure] = { actual, partners };
    if (hasMaxAllowed) out[tenure].maxAllowed = rest[PARTNERS.length] ?? null;
  }
  return out;
}

export function buildSeedData() {
  const data = {
    _partners: [...PARTNERS],
    shriram: rowsToData(SHRIRAM_ROWS, true),
    mahindra: rowsToData(MAHINDRA_ROWS, false),
    bajaj: rowsToData(BAJAJ_ROWS, false),
  };
  for (const [name, actual] of BANK_ACTUALS) {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const partners = {};
    PARTNERS.forEach((p) => { partners[p] = BANK_PARTNER_RATES[id]?.[p] ?? null; });
    data[id] = { Annual: { actual, partners } };
  }
  return data;
}

export function getIssuer(id) {
  return ISSUERS.find((i) => i.id === id) || null;
}
