import { EYEBALL_FEE } from "@/lib/eyeball/world";
import Pricing from "@/site/pages/Pricing";
import { pageMeta } from "@/site/meta";

const FEE = `${Math.round(EYEBALL_FEE * 100)}%`;

export const metadata = pageMeta(
  "Pricing — Eyeball",
  `AI agents that sign their visits carry your labelled sponsored listings or pay your toll, and your advertisers pay only for the listings an agent showed. Eyeball takes ${FEE} of what agents bring you, nothing from a visit that pays nothing, and nothing during the 30-day pilot.`,
);

export default function Page() {
  return <Pricing />;
}
