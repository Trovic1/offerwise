import { requestPlan, type PlanInput } from "@/lib/gradbuddy";

const STATES = new Set(
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR GU VI AS MP".split(" "),
);

const money = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 10_000_000;

// POST /api/plan  ->  a GradBuddy loan plan for one offer
export async function POST(req: Request) {
  let b: Partial<PlanInput>;
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Send JSON." }, { status: 400 });
  }

  const bad = (field: string, error: string) => Response.json({ error, field }, { status: 400 });
  if (!b.collegeId || !/^\d{1,8}$/.test(String(b.collegeId))) return bad("college", "Pick the school from the list so GradBuddy knows which one it is.");
  if (!b.major || typeof b.major !== "string") return bad("major", "Pick a major.");
  if (!b.state || !STATES.has(String(b.state).toUpperCase())) return bad("state", "Pick your home state.");
  if (!money(b.familyIncome)) return bad("familyIncome", "Enter your family's yearly income.");
  for (const k of ["tuition", "housing", "other", "grants", "familyPerYear", "workPerYear"] as const) {
    if (!money(b[k] ?? 0)) return bad(k, "Enter a dollar amount.");
  }
  const years = Math.round(Number(b.years ?? 4));
  if (years < 1 || years > 6) return bad("years", "Years in school must be 1 to 6.");
  const growth = Number(b.growth ?? 0.03);
  if (!(growth >= -0.2 && growth <= 0.2)) return bad("growth", "Cost growth must be between -20% and 20%.");

  const result = await requestPlan({
    collegeId: String(b.collegeId),
    major: b.major.slice(0, 120),
    state: String(b.state).toUpperCase(),
    familyIncome: b.familyIncome!,
    tuition: b.tuition ?? 0,
    housing: b.housing ?? 0,
    other: b.other ?? 0,
    grants: b.grants ?? 0,
    grantsRenew: b.grantsRenew !== false,
    years,
    growth,
    familyPerYear: b.familyPerYear ?? 0,
    workPerYear: b.workPerYear ?? 0,
  });

  if (result.ok) return Response.json({ plan: result.plan });
  const { status, ...err } = result.err;
  return Response.json(err, { status: status >= 400 ? status : 502 });
}
