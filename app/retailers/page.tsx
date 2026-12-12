import Retailers from "@/site/pages/Retailers";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "For retailers \u2014 Eyeball",
  "For retail platforms and marketplaces: test labelled brand offers with three of your advertisers, in your own assistant and in outside agents you approve.",
);

export default function Page() {
  return <Retailers />;
}
