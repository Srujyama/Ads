/** Narrow, attributed statements checked against primary publications on 2026-11-07.
 * These organizations are sources, not Eyeball customers or partners. No market statistics,
 * traffic figures or other companies' product news: the site doesn't cite them. */
export const evidenceCheckedAt = "2026-11-07";
export const marketEvidence = [
  {
    id: "device-evidence",
    title: "A legitimate device answers one question",
    summary:
      "Apple describes Private Access Tokens as proof of requests from legitimate devices without disclosing identity.",
    qualification:
      "A legitimate device can’t tell us who wrote something, whether they paid attention, or whether they had the experience.",
    source: "Apple Developer",
    sourceDate: "2022-06-09",
    href: "https://developer.apple.com/news/?id=huqjyh7k",
  },
  {
    id: "signed-agents",
    title: "A signed agent still needs permission",
    summary:
      "Web Bot Auth is an active IETF draft for authenticating automated HTTP clients.",
    qualification:
      "The October 2026 draft is still being written. Delegation and chaining are outside its scope.",
    source: "IETF Web Bot Auth working group",
    sourceDate: "2026-10-29",
    href: "https://datatracker.ietf.org/doc/draft-ietf-webbotauth-httpsig-protocol/01/",
  },
  {
    id: "genuine-experience",
    title: "Presence and experience are different",
    summary:
      "The FTC review rule addresses deception about a reviewer’s actual experience.",
    qualification:
      "A person can be present and still invent a review. A genuine experience needs its own proof.",
    source: "Federal Trade Commission",
    sourceDate: "2024-08-14",
    href: "https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials",
  },
] as const;

export const pilotDownloads = [
  {
    label: "Pilot evaluation brief",
    href: "/downloads/pilot-evaluation-brief.md",
    format: "Markdown",
  },
  {
    label: "Data dictionary",
    href: "/downloads/data-dictionary.md",
    format: "Markdown",
  },
  {
    label: "Independent evaluation protocol",
    href: "/downloads/evaluation-protocol.md",
    format: "Markdown",
  },
  {
    label: "Pilot success card",
    href: "/downloads/pilot-success-card.md",
    format: "Markdown",
  },
  {
    label: "Data-sharing checklist",
    href: "/downloads/data-sharing-checklist.md",
    format: "Markdown",
  },
  {
    label: "Customer discovery guide",
    href: "/downloads/discovery-interview.md",
    format: "Markdown",
  },
  {
    label: "Observation CSV template",
    href: "/downloads/observations-template.csv",
    format: "CSV",
  },
  {
    label: "Example observation CSV",
    href: "/downloads/observations-example.csv",
    format: "CSV",
  },
  {
    label: "Market evidence register",
    href: "/downloads/market-evidence.md",
    format: "Markdown",
  },
] as const;
