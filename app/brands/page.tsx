import Brands from "@/site/pages/Brands";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "For brands \u2014 Eyeball",
  "Write a labelled offer, get it reviewed, and put it in front of AI shopping agents a person sent. Every delivery and choice is signed.",
);

export default function Page() {
  return <Brands />;
}
