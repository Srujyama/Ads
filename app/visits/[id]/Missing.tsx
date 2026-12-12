"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import s from "./page.module.css";

export function Missing() {
  const id = decodeURIComponent(usePathname().split("/").filter(Boolean).pop() ?? "");
  return (
    <div className={`wrap ${s.missing}`}>
      <h1 className="display">There was no visit {id} today.</h1>
      <p className="lead">
        <Link className="link" href="/">Every visit today</Link> is on the first page, one ticket each.
      </p>
    </div>
  );
}
