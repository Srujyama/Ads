import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
// The type and the stylesheets in the order isokra.ai loads them (src/main.tsx at 08ac86b).
import "@fontsource-variable/red-hat-display/wght.css";
import "@fontsource-variable/red-hat-text/wght.css";
import "@fontsource-variable/red-hat-mono/wght.css";
import "@/site/eyes/tokens.css";
import "@/site/eyes/eyes.css";
import "@/site/shell.css";
import "@/site/page.css";
import "@/site/parts/parts.css";
import "@/site/home.css";
import "@/site/pages/visual.css";
import "@/site/pages/docs.css";
import "@/site/pages/info.css";
import "@/site/pages/explain.css";
import "@/site/pages/lab.css";
import "@/site/pages/brands.css";
import "@/site/pages/retailers.css";
import "@/site/pages/agents.css";
import "@/site/pages/money.css";
import "@/site/pages/developers.css";
import "@/site/pages/audit.css";
import "@/site/pages/doors.css";
import "@/site/pages/pilot.css";
import Frame from "@/site/Frame";
import { pageMeta } from "@/site/meta";

const origin = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  ...pageMeta(
    "Eyeball — Advertising for AI shopping agents",
    "Eyeball hands a brand's offer to the AI shopping agents people send, labelled as paid, with a source for every claim. Then it shows whether the offer changed what the agent chose.",
  ),
  ...(origin ? { metadataBase: new URL(origin) } : {}),
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = { themeColor: "#eef0ed" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div id="root">
          <Frame>{children}</Frame>
        </div>
      </body>
    </html>
  );
}
