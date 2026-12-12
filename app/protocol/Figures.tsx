import { LOOK, type Kind } from "@/components/street/art";

const HAIR = "rgba(150, 162, 186, 0.62)";
const WARM = "rgba(241, 210, 154, 0.32)";

/** An agent, as the street draws it: a slim upright form, a 1px outline in its hue, a visor line, its mark. */
export function Figure({ kind, size = 44 }: { kind: Kind; size?: number }) {
  const L = LOOK[kind];
  const hue = `rgb(${L.hue})`;
  const m = L.mark;
  const cx = 12, cy = 22, r = 2.6;
  return (
    <svg viewBox="0 0 24 44" width={(size * 24) / 44} height={size} aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="39" rx="5.5" fill="#121722" stroke={hue} strokeWidth="1" strokeDasharray={kind === "unsigned" ? "2 2" : undefined} vectorEffect="non-scaling-stroke" />
      <rect x="9" y="9" width="6" height="1" fill={hue} />
      {m === "circle" && <circle cx={cx} cy={cy} r={r} fill={hue} />}
      {m === "ring" && (
        <>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={hue} strokeWidth="1" />
          <circle cx={cx} cy={cy} r={r * 0.36} fill={hue} />
        </>
      )}
      {m === "triangle" && <path d={`M${cx} ${cy - r}L${cx + r} ${cy + r * 0.8}H${cx - r}Z`} fill={hue} />}
      {m === "square" && <rect x={cx - r * 0.85} y={cy - r * 0.85} width={r * 1.7} height={r * 1.7} fill={hue} />}
      {m === "diamond" && <path d={`M${cx} ${cy - r * 1.15}L${cx + r} ${cy}L${cx} ${cy + r * 1.15}L${cx - r} ${cy}Z`} fill={hue} />}
      {m === "cross" && <path d={`M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}`} stroke={hue} strokeWidth="1" />}
    </svg>
  );
}

/** Every agent at once: three figures standing together, for a message published to all of them. */
export function Crowd({ size = 44 }: { size?: number }) {
  return (
    <span style={{ display: "inline-flex", gap: 0 }} aria-hidden="true">
      <span style={{ marginRight: -size * 0.16 }}><Figure kind="lark" size={size} /></span>
      <span style={{ marginRight: -size * 0.16 }}><Figure kind="ferry" size={size} /></span>
      <Figure kind="quill" size={size} />
    </span>
  );
}

/** Halden Goods as a hairline elevation: cornice, two lit windows, the agent door, the lens over it. */
export function StoreFront({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 60 44" width={(size * 60) / 44} height={size} aria-hidden="true" fill="none" stroke={HAIR} strokeWidth="1">
      <g vectorEffect="non-scaling-stroke">
        <path d="M1 4.5h58M1 7.5h58" vectorEffect="non-scaling-stroke" />
        <rect x="5.5" y="7.5" width="49" height="35" fill="#10141e" vectorEffect="non-scaling-stroke" />
        <rect x="9.5" y="27.5" width="11" height="11" fill={WARM} vectorEffect="non-scaling-stroke" />
        <rect x="39.5" y="27.5" width="11" height="11" fill={WARM} vectorEffect="non-scaling-stroke" />
        <rect x="25.5" y="27.5" width="9" height="15" fill="#06080c" vectorEffect="non-scaling-stroke" />
        <circle cx="30" cy="17.5" r="6.5" vectorEffect="non-scaling-stroke" />
        <path d="M25 17.5C27 14.6 33 14.6 35 17.5C33 20.4 27 20.4 25 17.5Z" stroke="var(--iris)" vectorEffect="non-scaling-stroke" />
        <circle cx="30" cy="17.5" r="1.2" fill="var(--iris)" stroke="none" />
        <path d="M0 42.5h60" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

/** A message in transit: a hairline sheet, with the lens's mint dot once it is sealed. */
export function Letter({ sealed }: { sealed: boolean }) {
  return (
    <svg viewBox="0 0 26 18" width="26" height="18" aria-hidden="true">
      <rect x="0.5" y="0.5" width="25" height="17" rx="1.5" fill="#151a26" stroke="rgba(236, 232, 223, 0.7)" strokeWidth="1" />
      <path d="M4 5.5h12M4 9h15M4 12.5h8" stroke="rgba(150, 162, 186, 0.6)" strokeWidth="1" />
      {sealed && <circle cx="20" cy="12.5" r="2.4" fill="none" stroke="var(--iris)" strokeWidth="1" />}
    </svg>
  );
}
