import type { Metadata } from "next";

/** A page's title and description, also used for its social card. */
export function pageMeta(title: string, description: string): Metadata {
  return {
    title: { absolute: title },
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [
        {
          url: "/og.png",
          width: 1200,
          height: 630,
          alt: "Eyeball: offers for the AI shopping agents people send, and what each offer changed.",
        },
      ],
    },
    twitter: { card: "summary_large_image" },
  };
}
