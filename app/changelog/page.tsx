import Changelog from "@/site/pages/Changelog";
import { pageMeta } from "@/site/meta";

export const metadata = pageMeta(
  "Changelog \u2014 Eyeball",
  "What Eyeball's product can do, and the day it could do it, newest first.",
);

export default function Page() {
  return <Changelog />;
}
