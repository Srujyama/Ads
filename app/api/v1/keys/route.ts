import { allPublicKeys } from "@/lib/eyeball/protocol";

export async function GET() {
  return Response.json({ keys: await allPublicKeys() });
}
