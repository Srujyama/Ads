export type Line = {
  text: string;
  /** Render in the serif italic — the site's one typographic emphasis. */
  em?: boolean;
};

/**
 * A display headline with author-declared line breaks.
 *
 * This used to animate: each word sat in an `overflow: hidden` mask and rose into it from below.
 * It is now static, for two reasons.
 *
 * The first is a bug it could not avoid. The word started at `y: 105%` — outside its own mask —
 * and was animated in by `whileInView` with `amount: 0.4`. But the mask was hiding it, so the
 * intersection observer could never see 40% of it, so it never became "in view", so it never
 * animated out of hiding. The headline sat permanently sliced in half. That is not a tuning
 * problem: anything that animates *into* visibility can deadlock, and the rule now is that motion
 * eases out from an already-visible default (docs/18-anti-slop.md).
 *
 * The second is that word-by-word headline reveals are a tell. What survives here is the part that
 * was doing real work: lines are declared rather than measured, so the break is the author's
 * decision and holds at every width, and a line can be set in the serif italic.
 */
export function TextReveal({
  lines,
  className,
  as: Tag = "h1",
}: {
  lines: Line[];
  className?: string;
  as?: "h1" | "h2" | "p" | "div";
  /** Accepted and ignored: call sites still pass the old timing props. Nothing animates now. */
  delay?: number;
  stagger?: number;
}) {
  return (
    <Tag className={className}>
      {lines.map((line, index) => (
        <span key={index} style={{ display: "block" }}>
          {line.em ? <em>{line.text}</em> : line.text}
        </span>
      ))}
    </Tag>
  );
}
