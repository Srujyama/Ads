import Agents from "@/site/pages/Agents";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "For agent makers \u2014 Eyeball",
  "Register your agent, send its person to /grant once, request labelled offers and check every receipt against our public keys.",
);

export default function Page() {
  return <Agents />;
}
