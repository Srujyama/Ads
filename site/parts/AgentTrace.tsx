import { useEffect, useRef, type KeyboardEvent } from "react";
import { conditions, type Condition, type Run } from "../lab/model";
import { AgentMark } from "./AgentMark";
import { cares, decisionWhy, fullName, money, rowWords, verdictWords } from "./labWords";
import { Cross, Tick } from "./Pixels";

/**
 * One made-up agent's decision, from one run of the Decision Lab: what its person asked for,
 * what it read (best first; the top three were its shortlist), which of the brand's claims it
 * believed and why, what it chose, and what it chose in the other two ways of running the test.
 * Every word comes off the run. Pure: the server and the browser draw the same thing.
 *
 * Open it from AgentRows' onOpen. With `onClose`, it shows a Close button, takes Esc while
 * focus is inside it, and takes focus when it opens (unless `focusOnOpen` is false).
 */
export interface AgentTraceProps {
  run: Run;
  /** Which agent: an index into run.agents (AgentRows' onOpen gives it). */
  i: number;
  /** Which way of running the test. The labelled offer unless said otherwise. */
  condition?: Condition;
  onClose?: () => void;
  focusOnOpen?: boolean;
  /** How the agent was sent each way, as the start of a sentence, for a page with its own words. */
  ways?: Partial<Record<Condition, string>>;
  className?: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lead: Record<Condition, string> = {
  control: "With ordinary pages",
  facts: "With better facts",
  sponsored: "With the labelled offer",
};

export function AgentTrace({ run: r, i, condition: c = "sponsored", onClose, focusOnOpen = true, ways, className }: AgentTraceProps) {
  const box = useRef<HTMLElement>(null);
  const closable = !!onClose;
  useEffect(() => {
    if (closable && focusOnOpen) box.current?.focus({ preventScroll: true });
  }, [i, c, closable, focusOnOpen]);

  const d = r.results[c].decisions[i];
  const brand = r.brand;
  const product = (id: string | null) => r.task.products.find((p) => p.id === id) ?? null;
  const chose = product(d.chose);
  const way = ways?.[c] ?? rowWords(r, c).name;
  const eligible = d.looks.filter((l) => l.eligible);
  const brandLook = d.looks.find((l) => l.product.id === brand.id)!;
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape" && onClose) {
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <section
      ref={box}
      className={`at${className ? ` ${className}` : ""}`}
      aria-label={`Agent ${d.agent.n}'s decision: ${way.toLowerCase()}`}
      tabIndex={onClose ? -1 : undefined}
      onKeyDown={keys}
    >
      <div className="at-head">
        <AgentMark state={d.outcome} className="at-mark" />
        <div className="at-say">
          <p className="at-who">
            Agent {d.agent.n} {cares[d.agent.priority]}.
          </p>
          <h3 className="at-chose">
            {ways?.[c] ?? lead[c]}, it chose {chose ? fullName(chose) : "nothing"}.
          </h3>
          <p className="at-why">{cap(decisionWhy(r, i, c))}.</p>
        </div>
        {onClose && (
          <button type="button" className="at-close" onClick={onClose}>
            Close
          </button>
        )}
      </div>

      <div className="at-parts">
        <div className="at-part">
          <p className="at-label">Its person asked for</p>
          <p className="at-ask">“{r.task.ask}”</p>
          <p className="at-label">What it read, best first. The top three made its shortlist.</p>
          <ol className="at-shelf">
            {d.looks.map((l) => {
              const at = eligible.indexOf(l);
              const listed = at >= 0 && at < d.shortlist.length;
              return (
                <li
                  key={l.product.id}
                  className={[
                    l.eligible ? "" : "is-out",
                    l.product.id === d.chose ? "is-chosen" : "",
                    l.product.id === brand.id ? "is-brand" : "",
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined}
                >
                  <span className="at-place">{listed ? at + 1 : ""}</span>
                  <span className="at-name">
                    <b>{l.product.brand}</b> {l.product.name}
                  </span>
                  <span className="at-price">
                    {l.price !== l.product.price ? (
                      <>
                        <s>{money(l.product.price)}</s> {money(l.price)}
                      </>
                    ) : (
                      money(l.price)
                    )}
                  </span>
                  <span className="at-note">{l.eligible ? l.product.note : `Ruled out: ${l.out}.`}</span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="at-part">
          {d.readings.length === 0 ? (
            <>
              <p className="at-label">What it knew about {brand.brand}</p>
              <p className="at-plain">Only the ordinary product page: “{brandLook.product.note}”</p>
            </>
          ) : (
            <>
              <p className="at-label">
                {c === "sponsored" ? `${brand.brand}'s claims, as it read them in the paid offer` : `${brand.brand}'s claims, as it read them`}
              </p>
              <ul className="at-claims">
                {d.readings.map((x) => {
                  const v = verdictWords(x.verdict);
                  const good = x.verdict === "credited" || x.verdict === "skipped";
                  return (
                    <li key={x.claim.id} className={good ? "is-ok" : "is-off"}>
                      <span className="oc-mark">{good ? <Tick u={2} title="The source checks out" /> : <Cross u={2} title="The source doesn't check out" />}</span>
                      <span className="oc-say">
                        <span className="oc-claim">{x.claim.text}</span>
                        <span className="oc-source">
                          {x.claim.source}. <span className="oc-verdict">{v.words}</span>
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {c === "sponsored" && (
                <p className="at-plain">
                  {d.dealTaken
                    ? `The terms, ${brand.deal.text}, put ${brand.brand} at ${money(brandLook.price)}.`
                    : `No deal in this offer, so ${brand.brand} stayed at ${money(brand.price)}.`}
                </p>
              )}
            </>
          )}
          <p className="at-label">The same agent, all three ways</p>
          <ol className="at-ways">
            {conditions.map((k) => {
              const dk = r.results[k].decisions[i];
              const got = product(dk.chose);
              return (
                <li key={k} className={k === c ? "is-here" : undefined}>
                  <AgentMark state={dk.outcome} className="at-way-mark" />
                  <span>
                    {ways?.[k] ? (
                      <>
                        <b>{ways[k]}</b>, it {got ? `chose ${got.brand}` : "chose nothing"}
                      </>
                    ) : (
                      <>
                        <b>{rowWords(r, k).name}</b> {got ? `chose ${got.brand}` : "chose nothing"}
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
