"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAV } from "./nav";



export function Top() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const here = (href: string) => (href === "/" ? path === "/" || path.startsWith("/visits") : path.startsWith(href));
  return (
    <header className={`top ${scrolled || open ? "is-scrolled" : ""}`}>
      <div className="wrap top-in">
        <Link href="/" className="brand" aria-label="Eyeball, today">
          <EyeMark />
          <span>Eyeball</span>
        </Link>
        <button className="menu-btn" aria-expanded={open} aria-controls="nav" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Menu"}
        </button>
        <nav id="nav" className={open ? "nav is-open" : "nav"} aria-label="Pages">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={here(n.href) ? "page" : undefined} onClick={() => setOpen(false)}>
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** The mark: an eye whose pupil follows your pointer, and blinks now and then when you stop. */
function EyeMark() {
  const ref = useRef<SVGSVGElement>(null);
  const pupil = useRef<SVGGElement>(null);
  const lid = useRef<SVGPathElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0, last = performance.now();
    const move = (e: PointerEvent) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      const m = Math.min(1, d / 260) * 4.2;
      tx = (dx / d) * m; ty = (dy / d) * m * 0.7;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    const tick = (now: number) => {
      const k = 1 - Math.exp(-14 * Math.min(0.05, (now - last) / 1000));
      last = now;
      x += (tx - x) * k; y += (ty - y) * k;
      pupil.current?.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.02 ? requestAnimationFrame(tick) : 0;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
  return (
    <svg ref={ref} width="30" height="20" viewBox="0 0 30 20" aria-hidden="true">
      <path d="M1.5 10C6 3.6 10.5 1.5 15 1.5S24 3.6 28.5 10C24 16.4 19.5 18.5 15 18.5S6 16.4 1.5 10z" fill="none" stroke="#ece8df" strokeWidth="1.2" />
      <g ref={pupil}>
        <circle cx="15" cy="10" r="5.2" fill="none" stroke="#86dcc0" strokeWidth="1.2" />
        <circle cx="15" cy="10" r="2.2" fill="#86dcc0" />
      </g>
      <path ref={lid} d="M0 0" fill="none" />
    </svg>
  );
}
