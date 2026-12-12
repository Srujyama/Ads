import { auditText, LISTING_DEFAULT } from "@/lib/audit/audit";
import { sampleLog } from "@/lib/audit/sample";
import { TERMS_DEFAULT } from "@/lib/eyeball/world";
import { pageMeta } from "@/site/meta";
import { Closing } from "@/site/Page";
import { Bench } from "./Bench";

export const metadata = pageMeta(
  "Your logs — Eyeball",
  "Count the AI agents already in your own access log, in your browser. Your log never leaves your computer.",
);

export default function YourLogs() {
  // The page arrives already counted: a made-up day of one store's log (lib/audit/sample.ts), read on the server.
  const first = auditText(sampleLog());
  return (
    <div className="au">
      <Bench first={first} toll={TERMS_DEFAULT.toll} listing={LISTING_DEFAULT} />
      <Closing
        title="This count is day 1 of a 30-day pilot."
        action="Start a pilot"
        note="The next 14 days price every agent visit at your own terms. Nothing on your site changes."
      />
    </div>
  );
}
