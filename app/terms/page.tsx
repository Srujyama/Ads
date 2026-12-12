import type { Metadata } from "next";
import { Desk } from "./Desk";

export const metadata: Metadata = {
  title: "Your terms",
  description: "Set the toll, the floor and the sponsored slots, and watch the day re-sort under your terms.",
};

export default function TermsPage() {
  return <Desk />;
}
