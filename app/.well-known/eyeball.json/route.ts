import { termsDoc, allPublicKeys } from "@/lib/eyeball/protocol";

export async function GET() {
  return Response.json({ ...termsDoc(), keys: await allPublicKeys(), visit: "/api/v1/visit", report: "/api/v1/report" });
}
