import { useId } from "react";
import s from "./seal.module.css";

export type SealState = "plain" | "ok" | "broken";

const TICKS = Array.from({ length: 48 }, (_, i) => {
  const a = (i / 48) * Math.PI * 2;
  const long = i % 4 === 0;
  const r0 = 41.5, r1 = long ? 45.5 : 44;
  return `M${(50 + Math.cos(a) * r0).toFixed(2)} ${(50 + Math.sin(a) * r0).toFixed(2)}L${(50 + Math.cos(a) * r1).toFixed(2)} ${(50 + Math.sin(a) * r1).toFixed(2)}`;
}).join("");

const RAYS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  const r0 = 5.2, r1 = i % 2 ? 10.4 : 11.6;
  return `M${(50 + Math.cos(a) * r0).toFixed(2)} ${(50 + Math.sin(a) * r0).toFixed(2)}L${(50 + Math.cos(a) * r1).toFixed(2)} ${(50 + Math.sin(a) * r1).toFixed(2)}`;
}).join("");

/** One half of the seal, so it can part along a clean cut when the bytes no longer match. */
function Face() {
  return (
    <>
      <circle className={s.draw} cx="50" cy="50" r="47" pathLength={1} />
      <circle className={s.fine} cx="50" cy="50" r="41.5" />
      <path className={s.fine} d={TICKS} />
      <path className={s.draw} d="M22 50C33 33 67 33 78 50C67 67 33 67 22 50Z" pathLength={1} />
      <circle className={s.iris} cx="50" cy="50" r="12" />
      <path className={s.fine} d={RAYS} />
      <circle className={s.pupil} cx="50" cy="50" r="4.6" />
    </>
  );
}

/**
 * The seal on a signed message: the store's lens, drawn in hairlines. Grey when it has only been
 * signed, mint when the signature checked out, parted along a straight cut and red when it no
 * longer matches. Remount it (change its key) to draw it again.
 */
export function Seal({ state, signer, size = 64, delay = 0, className }: { state: SealState; signer?: string; size?: number; delay?: number; className?: string }) {
  const uid = "s" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <span
      className={`${s.seal} ${s[state]} ${className ?? ""}`}
      style={{ width: size, height: size, ["--sd" as string]: `${delay}ms` }}
      role="img"
      aria-label={signer ? `${state === "broken" ? "Broken seal" : "Seal"} of ${signer}` : undefined}
      aria-hidden={signer ? undefined : true}
    >
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <clipPath id={`${uid}l`}><polygon points="0,0 56.4,0 44.4,100 0,100" /></clipPath>
          <clipPath id={`${uid}r`}><polygon points="56,0 100,0 100,100 44,100" /></clipPath>
        </defs>
        <g className={s.l} clipPath={`url(#${uid}l)`}><Face /></g>
        <g className={s.r} clipPath={`url(#${uid}r)`}><Face /></g>
      </svg>
    </span>
  );
}
