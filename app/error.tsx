"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

/**
 * The route error boundary.
 *
 * §14's copy budget applies here harder than anywhere: this page has one job, which is to say that
 * a number was refused rather than guessed. Two sentences and the digest. The digest is the only
 * thing on the page a reader can act on, so it is set in the readout grammar the rest of the
 * instrument uses for identifiers rather than buried in a paragraph.
 *
 * It carries no chrome. `PageShell` pulls in the masthead, the dateline and the residue strip, all
 * of which read data — and this file renders precisely when reading data has already failed.
 */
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
    <main className="mx-auto w-full max-w-(--container-shell) px-5 py-(--band-y)">
      <h1 className="max-w-[20ch] text-d3 font-[480] text-balance text-fg">
        We couldn’t show this number.
      </h1>
      <p className="prose-measure mt-6 text-lg text-fg-secondary">
        Rather than show a half-loaded or misleading number, the page stopped. Nothing here has been
        guessed or filled in.
      </p>
      {error.digest && (
        <p className="readout mt-6 text-rd-sm">ERROR {error.digest}</p>
      )}
      <Button className="mt-8" size="lg" variant="outline" type="button" onClick={reset}>
        Try again <span aria-hidden="true">↻</span>
      </Button>
    </main>
  );
}
