import Privacy from "@/site/pages/Privacy";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "Privacy \u2014 Eyeball",
  "This site keeps nothing about you: your access log stays in your browser, and the store's door answers each visit and forgets it. What a pilot shares, and what it never does.",
);

export default function Page() {
  return <Privacy />;
}
