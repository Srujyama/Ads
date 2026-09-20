"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";

/**
 * The edition switch, on `next-themes`.
 *
 * Dark is the instrument's resting state and light is an *edition*, not an echo of the operating
 * system — which is why `app/layout.tsx` mounts the provider with `enableSystem={false}` and why
 * this reads `theme` rather than `resolvedTheme`: with no system state there is nothing to resolve,
 * and `resolvedTheme` would only make the two disagree during the first paint.
 *
 * `mounted` is not ceremony. The provider's pre-paint script writes `data-theme` on `<html>` before
 * React exists, so the server's markup and the client's first render are guaranteed to differ for
 * anyone who has chosen the light edition. Rendering the dark icon until the effect runs keeps the
 * button the same size in both passes — the label and the box never change, only the glyph — so
 * there is no layout shift and no hydration mismatch to suppress.
 *
 * It is read through `useSyncExternalStore` rather than the usual `useState(false)` +
 * `useEffect(() => setMounted(true), [])`: that effect is exactly the cascading render React's
 * `set-state-in-effect` rule exists to catch. A store that never emits, whose server snapshot is
 * `false` and whose client snapshot is `true`, says the same thing declaratively — React hydrates
 * against the server value and re-renders once it sees the client's.
 */
const subscribe = () => () => {};
const isClient = () => true;
const isServer = () => false;

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, isClient, isServer);

  const light = mounted && theme === "light";

  return (
    <IconButton
      size="sm"
      variant="ghost"
      label={light ? "Dark edition" : "Light edition"}
      className={className}
      onClick={() => setTheme(light ? "dark" : "light")}
    >
      {light ? (
        <Moon aria-hidden size={14} strokeWidth={1.5} />
      ) : (
        <Sun aria-hidden size={14} strokeWidth={1.5} />
      )}
    </IconButton>
  );
}
