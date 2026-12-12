import Lab from "@/site/pages/Lab";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "Decision Lab \u2014 Eyeball",
  "Run a shopping task three ways and see whether a labelled brand offer changes what AI agents choose. A made-up lab in your browser.",
);

export default function Page() {
  return <Lab />;
}
