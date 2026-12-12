import Sources from "@/site/pages/Sources";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "Sources \u2014 Eyeball",
  "The three outside sources this site leans on, what each one doesn't show, and what nobody has measured yet.",
);

export default function Page() {
  return <Sources />;
}
