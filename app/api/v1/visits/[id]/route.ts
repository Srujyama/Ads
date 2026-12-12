import { receiptsFor } from "@/lib/eyeball/protocol";
import { visitById } from "@/lib/eyeball/sim";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const v = visitById(id);
  if (!v) return Response.json({ error: `No visit ${id} today.` }, { status: 404 });
  return Response.json({ visit: v, receipts: await receiptsFor(v) });
}
