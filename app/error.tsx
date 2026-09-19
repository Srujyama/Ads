"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surfacing the digest matters here: a benchmark that fails silently and renders a partial
    // figure is worse than one that refuses to render.
    console.error("[chosen] route error", error.digest, error);
  }, [error]);

  return (
    <main className="band frame">
      <p className="kicker kicker--mark">Something broke</p>
      <h1 className="display-3" style={{ marginBlock: "var(--space-5)", maxWidth: "20ch" }}>
        We couldn’t show this number.
      </h1>
      <p className="lead measure">
        Rather than show a half-loaded or misleading number, the page stopped. Nothing here has
        been guessed or filled in.
      </p>
      {error.digest && (
        <p className="mono" style={{ marginBlockStart: "var(--space-4)", color: "var(--fg-subtle)" }}>
          error code {error.digest}
        </p>
      )}
      <button className="button button--ghost" type="button" onClick={reset} style={{ marginBlockStart: "var(--space-6)" }}>
        Try again <span aria-hidden="true">↻</span>
      </button>
    </main>
  );
}
