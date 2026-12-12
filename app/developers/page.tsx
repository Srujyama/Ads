import Developers from "@/site/pages/Developers";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "Developers — Eyeball",
  "Two signed calls get your agent through a store's door. Read its terms, sign a visit, report what you showed, and check every receipt against the store's public keys, live from the page.",
);

export default function Page() {
  return <Developers />;
}
