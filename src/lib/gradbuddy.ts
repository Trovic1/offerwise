// Server-only client for GradBuddy's Plan API (https://plan.gradbuddy.io/openapi.yaml).
import "server-only";
import { cacheLife } from "next/cache";

export const GB_BASE = "https://plan.gradbuddy.io";
const PARTNER = "offerwise";
const HEADERS = {
  "content-type": "application/json",
  // Cloudflare may block default client user agents; the spec asks for our own.
  "user-agent": "OfferWise/0.1 (+https://github.com/Trovic1/offerwise)",
};

export type College = {
  id: string;
  name: string;
  city: string;
  state: string;
  sector: "public" | "private";
  degrees: string[];
};

type RawCollege = {
  unit_id: string;
  name: string;
  short_name: string;
  alias: string;
  city: string;
  state: string;
  sector: "public" | "private";
  degrees: string[];
};

/** Every college that awards a degree the planner knows. Cached for a day. */
export async function getColleges(): Promise<(College & { short: string; alias: string })[]> {
  "use cache";
  cacheLife("days");
  const res = await fetch(`${GB_BASE}/v1/colleges`, { headers: HEADERS, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`GradBuddy colleges: HTTP ${res.status}`);
  const raw = (await res.json()) as RawCollege[];
  return raw
    .filter((c) => c.degrees.length > 0)
    .map((c) => ({
      id: c.unit_id,
      name: c.name,
      short: c.short_name,
      alias: c.alias,
      city: c.city,
      state: c.state,
      sector: c.sector,
      degrees: c.degrees,
    }));
}

export type MajorOption = { name: string; cip: string; pay: number | null };

/** The planner's short list of majors (one row per family), as gradbuddy.io's picker shows it. */
export async function getMajors(): Promise<MajorOption[]> {
  "use cache";
  cacheLife("days");
  const res = await fetch(`${GB_BASE}/v1/majors?degree_type=bachelors&view=families`, {
    headers: HEADERS,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`GradBuddy majors: HTTP ${res.status}`);
  const raw = (await res.json()) as { name: string; cip_code: string; pay?: { amount?: number } }[];
  return raw
    .map((m) => ({ name: m.name, cip: m.cip_code, pay: m.pay?.amount ?? null }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// ---------- POST /v1/plan ----------

export type PlanInput = {
  collegeId: string;
  major: string;
  state: string;
  familyIncome: number;
  tuition: number;
  housing: number;
  other: number;
  grants: number;
  grantsRenew: boolean;
  years: number;
  growth: number;
  familyPerYear: number;
  workPerYear: number;
};

/** What the browser gets back: the parts of GradBuddy's answer we show. */
export type PlanSummary = {
  kind: "plan" | "no-loans" | "no-plan";
  title: string;
  lead: string;
  details: string[];
  reason: string | null;
  fixes: { title: string; body: string; amount?: string }[];
  totalBorrowed: number;
  monthly: number | null;
  incomeSharePct: number | null;
  repaymentMonths: number | null;
  repaid: number | null;
  lowestFixed: number | null;
  salary: number | null;
  loans: { name: string; borrowed: number }[];
  college: string;
  link: string;
  linkNote: string;
};

export type PlanError = {
  status: number;
  error: string;
  field?: string;
  closest?: (string | { value: string; label: string })[];
  retryAfter?: number;
};

export function buildPlanBody(p: PlanInput) {
  return {
    partner: PARTNER,
    person: {
      college: p.collegeId,
      major: p.major,
      state: p.state,
      degree_type: "bachelors",
      family_income: p.familyIncome,
      tuition: p.tuition,
      room_and_board: p.housing,
      other_expenses: p.other,
      // Sending scholarships replaces GradBuddy's own grant estimate with the real offer.
      scholarships:
        p.grants > 0
          ? [
              {
                name: "Grants and scholarships in the offer",
                // A one-time row is spread evenly over the years, so send the first-year total.
                amount: p.grants,
                is_recurring: p.grantsRenew,
              },
            ]
          : [],
      graduation_time: p.years,
      tuition_increase_rate: p.growth,
      parent_contribution: p.familyPerYear,
      student_employment_contribution: p.workPerYear,
    },
  };
}

type Answer = {
  person?: { starting_income?: number };
  context?: { college_name?: string };
  explanation: {
    kind: PlanSummary["kind"];
    title: string;
    lead: string;
    details: string[];
    reason?: string;
    fixes: { title: string; body: string; amount?: string }[];
  };
  headline: {
    total_borrowed?: number;
    monthly_payment?: number;
    income_share_pct?: number;
    repayment_months?: number;
    breakdown?: { repaid?: number; loans?: { name: string; borrowed: number }[] };
  };
  lowest_fixed_payment: { monthly_payment: number } | null;
  link: { url: string; note: string };
};

export function summarize(a: Answer): PlanSummary {
  const h = a.headline ?? {};
  return {
    kind: a.explanation.kind,
    title: a.explanation.title,
    lead: a.explanation.lead,
    details: a.explanation.details ?? [],
    reason: a.explanation.reason ?? null,
    fixes: a.explanation.fixes ?? [],
    totalBorrowed: h.total_borrowed ?? 0,
    monthly: h.monthly_payment ?? null,
    incomeSharePct: h.income_share_pct ?? null,
    repaymentMonths: h.repayment_months ?? null,
    repaid: h.breakdown?.repaid ?? null,
    lowestFixed: a.lowest_fixed_payment?.monthly_payment ?? null,
    salary: a.person?.starting_income ?? null,
    loans: h.breakdown?.loans ?? [],
    college: a.context?.college_name ?? "",
    link: a.link.url,
    linkNote: a.link.note,
  };
}

export async function requestPlan(p: PlanInput): Promise<{ ok: true; plan: PlanSummary } | { ok: false; err: PlanError }> {
  let res: Response;
  try {
    res = await fetch(`${GB_BASE}/v1/plan`, {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify(buildPlanBody(p)),
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    });
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return {
      ok: false,
      err: { status: 504, error: timeout ? "GradBuddy took too long to answer. Try again." : "Couldn't reach GradBuddy. Check your connection and try again." },
    };
  }
  let body: Record<string, unknown> = {};
  try {
    body = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (res.ok) return { ok: true, plan: summarize(body as unknown as Answer) };

  const retryAfter = Number(res.headers.get("retry-after") ?? body.retry_after) || undefined;
  let error = typeof body.error === "string" ? body.error : `GradBuddy returned an error (HTTP ${res.status}).`;
  if (res.status === 429) error = `GradBuddy is getting too many requests. Try again in ${retryAfter ?? 60} seconds.`;
  else if (res.status === 503 && body.reason === "solver_timeout") error = "This plan took GradBuddy too long to solve. Try fewer years in school.";
  else if (res.status === 503) error = `GradBuddy is busy. Try again in ${retryAfter ?? 30} seconds.`;
  else if (res.status >= 500) error = "GradBuddy hit an error on its side. Try again in a minute.";
  return {
    ok: false,
    err: {
      status: res.status,
      error,
      field: typeof body.field === "string" ? body.field : undefined,
      closest: Array.isArray(body.closest) ? (body.closest as PlanError["closest"]) : undefined,
      retryAfter,
    },
  };
}
