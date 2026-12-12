"use client";
import { useEffect, useState } from "react";
import { Odometer } from "@/components/Odometer";

/** A number that rolls up from zeros to its value once the page has loaded. */
export function Roll({ value, className }: { value: string; className?: string }) {
  const [shown, setShown] = useState(() => value.replace(/\d/g, "0"));
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setShown(value), reduce ? 0 : 250);
    return () => clearTimeout(t);
  }, [value]);
  return <Odometer value={shown} label={value} className={className} />;
}
