"use client";
/** A number whose digits roll to their new value, like a counter on a till. Non-digits stay put. */
export function Odometer({ value, className, label }: { value: string; className?: string; label?: string }) {
  return (
    <span className={`odo ${className ?? ""}`} aria-label={label ?? value} role="text">
      {value.split("").map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={`${value.length}-${i}`} className="odo-col" aria-hidden="true">
            <span className="odo-strip" style={{ transform: `translateY(-${Number(ch) * 1.2}em)` }}>
              {"0123456789".split("").map((d) => <span key={d}>{d}</span>)}
            </span>
          </span>
        ) : (
          <span key={`${value.length}-${i}`} aria-hidden="true">{ch}</span>
        ),
      )}
    </span>
  );
}
