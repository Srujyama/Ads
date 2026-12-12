import Security from "@/site/pages/Security";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "Security \u2014 Eyeball",
  "What a signed receipt proves, how anyone can check it, and what Eyeball never collects.",
);

export default function Page() {
  return <Security />;
}
