import Company from "@/site/pages/Company";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "The Human Eyeball Company",
  "The Human Eyeball Company: what we believe, where we work among the ways to advertise to agents, and what works today and what doesn't yet.",
);

export default function Page() {
  return <Company />;
}
