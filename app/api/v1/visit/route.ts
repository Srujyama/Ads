import { admit } from "@/lib/eyeball/live";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const out = await admit(body);
  if ("error" in out) return Response.json({ error: out.error }, { status: out.status });
  // A refusal is a signed answer like any other; the slate's outcome says "refused".
  return Response.json(out);
}
