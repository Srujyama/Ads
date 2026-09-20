"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/Button";

/**
 * Copy the question, exactly as we sent it.
 *
 * The record's claim is that the prompt is reproducible, and a prompt you cannot lift off the page
 * is a claim you have to take on trust. This is the whole interactive surface of `/decisions/[id]`.
 *
 * §8.7 asks for `sonner` to confirm the copy. It does not run here, and the reason is the budget
 * rather than taste: this route's ceiling is 18 KB gz of client JS (§10.3c), `sonner` plus a
 * `<Toaster>` mount is a large fraction of it, and no toaster is mounted in the root layout — so a
 * toast would be a dependency fetched by every visitor to confirm a state this button can show
 * itself. The confirmation is the button: it reads COPIED for two seconds, which is the same
 * information a metre closer to the eye.
 */
export function CopyPrompt({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setCopied(false), 2000);
        } catch {
          /* A blocked clipboard is the browser's decision, not an error worth an alert: the prompt
             is selectable text a metre away, and a failed copy leaves the label unchanged. */
        }
      }}
    >
      {copied ? (
        <Check aria-hidden className="size-3.5 text-accent" />
      ) : (
        <Copy aria-hidden className="size-3.5" />
      )}
      <span className="readout text-rd-xs">{copied ? "Copied" : "Copy"}</span>
    </Button>
  );
}
