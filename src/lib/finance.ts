// Pure money math for comparing aid offers. No network, no React: easy to test.

export type Offer = {
  id: string;
  school: string;
  collegeId: string | null; // IPEDS id from GradBuddy, needed for the loan plan
  tuition: number; // tuition and fees, per year
  housing: number; // room and board, per year
  other: number; // books, travel, personal, per year
  grants: number; // grants + scholarships, per year
  grantsRenew: boolean; // false: the grants are for the first year only
  loans: number; // loans offered, per year
};

export type Assumptions = {
  years: number; // years in school
  rate: number; // loan interest rate, e.g. 0.0652
  term: number; // repayment years
  growth: number; // yearly cost increase, e.g. 0.03
};

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  years: 4,
  rate: 0.0652, // 2026-27 federal undergraduate Direct Loan rate
  term: 10,
  growth: 0.03,
};

export type OfferMath = {
  id: string;
  coa: number; // first-year cost of attendance
  netPriceYear1: number; // first-year cost minus grants
  netPriceTotal: number; // all years, with cost growth
  cashTotal: number; // what the family pays out of pocket, all years
  borrowed: number; // loan principal, all years
  debtAtGrad: number; // principal plus interest built up in school and a 6-month grace
  monthly: number; // standard fixed payment over the term
  repaid: number; // monthly x months
  trueCost: number; // cash + everything repaid on loans
  years: YearRow[];
};

export type YearRow = { cost: number; grants: number; net: number; loans: number; cash: number };

const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export function coa(o: Offer) {
  return n(o.tuition) + n(o.housing) + n(o.other);
}

/** Fixed monthly payment that pays `principal` off in `years` at yearly `rate`. */
export function monthlyPayment(principal: number, rate: number, years: number) {
  const p = n(principal);
  const months = Math.max(1, Math.round(years * 12));
  if (p === 0) return 0;
  const r = rate / 12;
  if (r <= 0) return p / months;
  return (p * r) / (1 - Math.pow(1 + r, -months));
}

export function computeOffer(o: Offer, a: Assumptions): OfferMath {
  const base = coa(o);
  const rows: YearRow[] = [];
  let debtAtGrad = 0;
  for (let i = 0; i < a.years; i++) {
    const cost = base * Math.pow(1 + a.growth, i);
    const grants = o.grantsRenew || i === 0 ? n(o.grants) : 0;
    const net = Math.max(0, cost - grants);
    const loans = Math.min(n(o.loans), net);
    const cash = net - loans;
    rows.push({ cost, grants, net, loans, cash });
    // Unsubsidized-style simple interest from the start of year i to the end of the grace period.
    const yearsAccruing = a.years - i + 0.5;
    debtAtGrad += loans * (1 + a.rate * yearsAccruing);
  }
  const sum = (k: keyof YearRow) => rows.reduce((s, r) => s + r[k], 0);
  const monthly = monthlyPayment(debtAtGrad, a.rate, a.term);
  const repaid = monthly * Math.round(a.term * 12);
  const cashTotal = sum("cash");
  return {
    id: o.id,
    coa: base,
    netPriceYear1: rows[0]?.net ?? 0,
    netPriceTotal: sum("net"),
    cashTotal,
    borrowed: sum("loans"),
    debtAtGrad,
    monthly,
    repaid,
    trueCost: cashTotal + repaid,
    years: rows,
  };
}

export type Verdict =
  | { kind: "empty" }
  | { kind: "single"; id: string }
  | {
      kind: "winner";
      id: string;
      runnerUp: string;
      saves: number; // true-cost difference vs the runner-up
      lessDebt: number; // debt-at-grad difference (can be negative)
      lowerMonthly: number;
      close: boolean; // within 5%
    };

/** An offer counts once it has a cost. */
export function isFilled(o: Offer) {
  return coa(o) > 0;
}

export function verdict(offers: Offer[], math: Map<string, OfferMath>): Verdict {
  const filled = offers.filter(isFilled);
  if (filled.length === 0) return { kind: "empty" };
  if (filled.length === 1) return { kind: "single", id: filled[0].id };
  const ranked = [...filled].sort((x, y) => math.get(x.id)!.trueCost - math.get(y.id)!.trueCost);
  const best = math.get(ranked[0].id)!;
  const next = math.get(ranked[1].id)!;
  const saves = next.trueCost - best.trueCost;
  return {
    kind: "winner",
    id: best.id,
    runnerUp: next.id,
    saves,
    lessDebt: next.debtAtGrad - best.debtAtGrad,
    lowerMonthly: next.monthly - best.monthly,
    close: saves < 0.05 * Math.max(1, next.trueCost),
  };
}
