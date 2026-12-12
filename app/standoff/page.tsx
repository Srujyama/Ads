import type { Metadata } from "next";
import { ShutDoor } from "./ShutDoor";
import { Timeline } from "./Timeline";
import s from "./page.module.css";

export const metadata: Metadata = {
  title: "The standoff",
  description: "Amazon has kept Meta's shopping agent out since September. The dated record, with sources, and what a fair exchange looks like.",
};

export default function Standoff() {
  return (
    <>
      <section className={`pagehead ${s.hero}`}>
        <div className="wrap">
          <h1 className={`display ${s.h1}`}>
            Amazon has kept Meta&rsquo;s shopping agent out since September.
            <span className="beat">The fight is over who sees the ads.</span>
          </h1>
        </div>
        <ShutDoor className={s.scene} />
      </section>

      <noscript>
        <style>{`[data-armed] [data-e] { opacity: 1 !important; transform: none !important; }`}</style>
      </noscript>
      <Timeline />
    </>
  );
}
