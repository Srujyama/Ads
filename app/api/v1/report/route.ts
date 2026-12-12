import { settle } from "@/lib/eyeball/live";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const out = await settle(body);
  if ("error" in out) return Response.json({ error: out.error }, { status: out.status });
  return Response.json(out);
}
