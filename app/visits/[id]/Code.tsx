import s from "./code.module.css";

/* Keys, strings, numbers, words and punctuation. Tolerant of half-typed text: an unclosed string
   runs to the end of its line, and anything unrecognised is left as plain text. */
const TOKEN = /("(?:[^"\\\n]|\\.)*"?)(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],])/g;

/** One line of a receipt, coloured so the field names step back and the values read first. */
export function Tokens({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  let k = 0;
  for (const m of text.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    if (i > at) out.push(text.slice(at, i));
    if (m[1] !== undefined) {
      if (m[2] !== undefined) {
        out.push(<span key={k++} className={s.k}>{m[1]}</span>, <span key={k++} className={s.p}>{m[2]}</span>);
      } else out.push(<span key={k++} className={s.v}>{m[1]}</span>);
    } else if (m[3] !== undefined) out.push(<span key={k++} className={s.v}>{m[3]}</span>);
    else if (m[4] !== undefined) out.push(<span key={k++} className={s.v}>{m[4]}</span>);
    else out.push(<span key={k++} className={s.p}>{m[5]}</span>);
    at = i + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

/** The signature, in groups of eight so it can be read and compared by eye. */
export function SigGroups({ sig, shown = sig.length }: { sig: string; shown?: number }) {
  const groups = sig.match(/.{1,8}/g) ?? [];
  return (
    <span className={s.sig}>
      {groups.map((g, i) => {
        const from = i * 8;
        const on = Math.max(0, Math.min(g.length, shown - from));
        return (
          <span key={i} className={s.group}>
            <span>{g.slice(0, on)}</span>
            <span className={s.dim}>{g.slice(on)}</span>
          </span>
        );
      })}
    </span>
  );
}
