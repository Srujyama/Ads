import Faq from "@/site/pages/Faq";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "Questions \u2014 Eyeball",
  "Questions about advertising to AI shopping agents, answered: who gets an offer, what it can say, what retail platforms get, and what works today.",
);

export default function Page() {
  return <Faq />;
}
