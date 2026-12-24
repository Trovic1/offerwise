import type { NextRequest } from "next/server";
import { getColleges, norm } from "@/lib/gradbuddy";

// GET /api/colleges?q=minnesota  ->  up to 8 matching colleges
export async function GET(req: NextRequest) {
  const q = norm(req.nextUrl.searchParams.get("q") ?? "");
  if (q.length < 2) return Response.json({ colleges: [] });

  let all;
  try {
    all = await getColleges();
  } catch {
    return Response.json({ error: "Couldn't load the college list from GradBuddy. Try again in a minute." }, { status: 502 });
  }

  const scored: { score: number; c: (typeof all)[number] }[] = [];
  for (const c of all) {
    const name = norm(c.name);
    const short = norm(c.short);
    const alias = norm(c.alias);
    let score = 0;
    if (name === q || short === q) score = 100;
    else if (name.startsWith(q) || short.startsWith(q)) score = 80;
    else if ((" " + name).includes(" " + q)) score = 60;
    else if (name.includes(q) || alias.includes(q) || norm(c.city) === q) score = 40;
    if (score) scored.push({ score: score + Math.min(c.degrees.length, 3), c });
  }
  scored.sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name));

  return Response.json({
    colleges: scored.slice(0, 8).map(({ c }) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      state: c.state,
      sector: c.sector,
      bachelors: c.degrees.includes("bachelors"),
    })),
  });
}
