import { getMajors } from "@/lib/gradbuddy";

// GET /api/majors  ->  GradBuddy's short list of bachelor's majors
export async function GET() {
  try {
    return Response.json({ majors: await getMajors() });
  } catch {
    return Response.json({ error: "Couldn't load majors from GradBuddy." }, { status: 502 });
  }
}
