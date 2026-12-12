import type { Metadata } from "next";
import { auditText, LISTING_DEFAULT } from "@/lib/audit/audit";
import { sampleLog } from "@/lib/audit/sample";
import { TERMS_DEFAULT } from "@/lib/eyeball/world";
import { Bench } from "./Bench";

export const metadata: Metadata = {
  title: "Your logs",
  description: "Count the AI agents already in your own access log, read in your browser with nothing sent anywhere.",
};

export default function YourLogs() {
  // The page arrives already counted: the made-up day of logs for Halden Goods, read on the server.
  const first = auditText(sampleLog());
  return <Bench first={first} toll={TERMS_DEFAULT.toll} listing={LISTING_DEFAULT} />;
}
