import Home from "@/site/Home";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "Eyeball \u2014 Advertising for AI shopping agents",
  "Eyeball puts a clearly labelled brand offer in front of AI shopping agents that a real person sent, and shows whether it changed what they chose.",
);

export default function Page() {
  return <Home />;
}
