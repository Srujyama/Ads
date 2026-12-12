import { useEffect, useRef, useState } from "react";

/** The word "copy". It says "copied" once the text is on the clipboard. */
export function Copy({ text, about }: { text: string; about?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      timer.current = setTimeout(() => setState("idle"), 2500);
    } catch {
      setState("failed");
    }
  }
  return (
    <span className="doc-copy">
      <span className="doc-copy-said" role="status">
        {state === "failed" ? "Couldn't copy. Select the text and copy it yourself." : ""}
        {state === "copied" && <span className="sr-only">Copied.</span>}
      </span>
      <button
        type="button"
        className="e-link doc-copy-word"
        aria-describedby={about}
        onClick={() => void copy()}
      >
        {state === "copied" ? "copied" : "copy"}
      </button>
    </span>
  );
}
