import NotFound from "@/site/pages/NotFound";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta("Not found — Eyeball", "There is no page at this address.");

export default function Missing() {
  return <NotFound />;
}
