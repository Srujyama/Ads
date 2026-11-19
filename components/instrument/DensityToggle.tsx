"use client";

import clsx from "clsx";
import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Row height, as one attribute (docs/DESIGN-SYSTEM.md §2.5).
 *
 * `data-density` is the only thing in the system that sets `--row-h`, `--pad` and `--band-y`, so
 * this toggle writes that attribute and persists the choice — and nothing else.
 *
 * It writes to the NEAREST `[data-density]` ancestor rather than to `<html>`, because the dashboard
 * shell declares its own (`compact`) and an attribute on `<html>` would lose to it: the toggle
 * would appear to do nothing on exactly the nine routes that care most.
 *
 * `localStorage` is the store, read through `useSyncExternalStore` rather than copied into state in
 * an effect. That is what makes the server render stable (nothing stored → `defaultDensity`), keeps
 * two open tabs in agreement through the `storage` event, and leaves no synchronous `setState` in an
 * effect for React's lint to object to. Storage throws in a partitioned or blocked-storage context,
 * so every access is wrapped and a module-level fallback keeps the control working without it — a
 * preference is never worth a crash.
 */
const KEY = "chosen:density";

const OPTIONS = [
  /* The labels are the attribute values, upper-cased. `docs/15-plain-language.md` keeps being
     relearned the hard way: two vocabularies for one thing is how a table column and its own
     figure end up disagreeing. */
  { value: "comfortable", label: "COMFORTABLE" },
  { value: "compact", label: "COMPACT" },
] as const;

type Density = (typeof OPTIONS)[number]["value"];

function isDensity(value: string | null | undefined): value is Density {
  return value === "comfortable" || value === "compact";
}

/** Where the choice lives when storage is blocked. Per-session, per-tab, and still correct.
 *  A Map rather than a `let`, because a module-level binding that a component reassigns is exactly
 *  what `react-hooks/globals` exists to catch. */
const memory = new Map<"density", Density>();

const listeners = new Set<() => void>();

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function readStored(): Density | null {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (isDensity(stored)) return stored;
  } catch {
    /* blocked — fall through to the in-memory choice */
  }
  return memory.get("density") ?? null;
}

/** On the server, and during hydration, nothing is stored yet. */
function readNothing(): Density | null {
  return null;
}

export function DensityToggle({
  defaultDensity = "comfortable",
  className,
}: {
  /** What the surrounding shell declares. The dashboard passes `compact` (§2.5). */
  defaultDensity?: Density;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stored = useSyncExternalStore(subscribe, readStored, readNothing);
  const density = stored ?? defaultDensity;

  useEffect(() => {
    const host = ref.current?.closest<HTMLElement>("[data-density]") ?? document.documentElement;
    host.dataset.density = density;
  }, [density]);

  const choose = (next: Density) => {
    memory.set("density", next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      /* the attribute and the fallback still carry the choice for this session */
    }
    for (const listener of listeners) listener();
  };

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Row density"
      className={clsx(
        "readout inline-flex items-center gap-px rounded-md border border-rule p-px",
        className,
      )}
    >
      {OPTIONS.map((option) => {
        const active = density === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => choose(option.value)}
            className={clsx(
              "interactive rounded-sm px-2 py-1 text-rd-xs",
              active ? "bg-hover text-fg" : "hover:text-fg",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
