import type { Metadata, Viewport } from "next";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://chosen.ai"),
  title: {
    default: "CHOSEN—the benchmark for AI purchase decisions",
    template: "%s · CHOSEN",
  },
  description:
    "CHOSEN independently measures which products AI systems select in realistic buying decisions, why the decision changes, and how reliably it repeats.",
  applicationName: "CHOSEN",
  openGraph: {
    type: "website",
    siteName: "CHOSEN",
    title: "CHOSEN—the benchmark for AI purchase decisions",
    description:
      "Visibility tells you who appeared. Choice tells you who won. An independent benchmark of explicit AI purchase decisions.",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <head>
        {/*
          Entrance animations start from hidden, which means that without JavaScript the page would
          render blank. The text is in the DOM either way — this is opacity, not display — but
          "present in the accessibility tree" is not the same as "readable". One rule, no request.
        */}
        <noscript>
          <style>{`.m-anim{opacity:1!important;filter:none!important;transform:none!important}` +
            `.scene__bar{width:var(--v)!important}`}</style>
        </noscript>
      </head>
      <body>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
