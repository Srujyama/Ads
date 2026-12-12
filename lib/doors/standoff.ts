/**
 * What stores, publishers and agent makers have done at the door, as dated news. Observed, like the
 * door survey, and kept apart from the made-up day. On the site it is shown on /doors only, newest
 * first: real companies appear only there and in docs/, each with its source.
 *
 * Restored from the /standoff page (commit bac20f2, app/standoff/record.ts) when that page folded
 * into /doors on 2026-12-12. Data and types only.
 */

export type Source = { name: string; href: string };
export type Entry = { text: string; sources: Source[] };
/** What the day did to the door: refused, sold ads to agents, opened talks, or was opened by a court. */
export type Mark = "refused" | "ads" | "talks" | "opened";
export type Day = { iso: string; date: string; mark: Mark; entries: Entry[] };

/** The last day the record was checked against its sources. */
export const CHECKED_ON = "2026-12-09";

/**
 * Real news only. Every sentence here is in the source it links to; nothing is paraphrased past it.
 * Checked on 2026-12-05. On 2026-12-09 the appeal ruling of August 4 was added (the March order no
 * longer stands), and two entries were reworded to stay inside their sources.
 *
 * Oldest first, in the order the days happened. The one day its source gives only as a month
 * ("November 2026") keeps the place it was given, between November 3 and November 25, so a page
 * that wants the newest first reverses this list rather than sorting it by `iso`.
 */
export const RECORD: Day[] = [
  {
    iso: "2026-03-09",
    date: "March 9, 2026",
    mark: "refused",
    entries: [
      {
        text: "A federal judge in San Francisco ordered Perplexity to stop its Comet agent from getting into Amazon customers’ accounts. Amazon had argued that Comet was set up to “covertly pose as human traffic.”",
        sources: [{ name: "CyberScoop", href: "https://cyberscoop.com/amazon-perplexity-comet-browser-injunction/" }],
      },
    ],
  },
  {
    iso: "2026-07-30",
    date: "July 30, 2026",
    mark: "ads",
    entries: [
      {
        text: "TIME started serving ads to AI agents. It puts one sponsored block in each text-only copy of its pages that bots read, sold through an ad company called Mobian.",
        sources: [{ name: "Digiday", href: "https://digiday.com/media/time-has-started-serving-ads-to-ai-agents/" }],
      },
    ],
  },
  {
    iso: "2026-08-04",
    date: "August 4, 2026",
    mark: "opened",
    entries: [
      {
        text: "An appeals court overturned that order. Comet needs its user’s direction to use Amazon, so the court found it was the user getting into Amazon’s computers, not Perplexity. Amazon said: “We respectfully disagree with today’s decision.”",
        sources: [{ name: "Engadget", href: "https://engadget.com/2230471/perplexity-has-successfully-overturned-amazon-injunction-on-its-ai-shopping-bot" }],
      },
    ],
  },
  {
    iso: "2026-08-11",
    date: "August 11, 2026",
    mark: "refused",
    entries: [
      {
        text: "Perplexity said it would block those ads from its answers. It called them “deceptive advertising.”",
        sources: [{ name: "AdTech Radar", href: "https://adtechradar.com/2026/08/11/time-perplexity-ads-for-agents-mobian/" }],
      },
    ],
  },
  {
    iso: "2026-09-20",
    date: "September 20, 2026",
    mark: "refused",
    entries: [
      {
        text: "Amazon shut Meta’s Muse shopping agent out of its store. Muse got a page that read: “Continued access by an unauthorized AI agent violates Amazon’s Conditions of Use.”",
        sources: [
          { name: "Axios", href: "https://www.axios.com/2026/09/21/amazon-meta-muse-ai-agentic-shopping" },
          { name: "PPC Land", href: "https://ppc.land/amazon-blocks-metas-muse-ai-agent-from-shopping-on-its-site/" },
        ],
      },
      {
        text: "Amazon said Muse never identifies itself while it browses, and that it stores customers’ login details. Fortune later reported that Amazon is also worried about losing ad revenue. Its ad business made more than $68 billion last year.",
        sources: [
          { name: "PPC Land", href: "https://ppc.land/amazon-blocks-metas-muse-ai-agent-from-shopping-on-its-site/" },
          { name: "Fortune", href: "https://fortune.com/2026/11/25/exclusive-amazon-meta-talks-deal-muse-ai-shopping-agent-blockade/" },
        ],
      },
      {
        text: "Since then, Muse’s shopping instructions tell it to leave Amazon out unless you ask for it. It sends you to Walmart, Target and Best Buy instead.",
        sources: [{ name: "GeekWire", href: "https://www.geekwire.com/2026/do-not-search-amazon-metas-muse-now-shops-elsewhere-by-default/" }],
      },
    ],
  },
  {
    iso: "2026-11-03",
    date: "November 3, 2026",
    mark: "ads",
    entries: [
      {
        text: "Reddit began testing ads in its search results. It did so as its traffic falls.",
        sources: [{ name: "TechCrunch", href: "https://techcrunch.com/2026/11/03/reddit-tests-ads-in-search-results-as-traffic-declines-and-growth-concerns-mount/" }],
      },
    ],
  },
  {
    iso: "2026-11",
    date: "November 2026",
    mark: "talks",
    entries: [
      {
        text: "Andy Jassy, Amazon’s chief executive, said outside shopping agents are not ruled out. They would have to offer a “fair exchange of value.”",
        sources: [{ name: "Fortune, on his Semafor remarks", href: "https://fortune.com/2026/11/25/exclusive-amazon-meta-talks-deal-muse-ai-shopping-agent-blockade/" }],
      },
    ],
  },
  {
    iso: "2026-11-25",
    date: "November 25, 2026",
    mark: "talks",
    entries: [
      {
        text: "Amazon and Meta are talking about letting Muse back in. The sticking points are the ads and the search results.",
        sources: [{ name: "Fortune", href: "https://fortune.com/2026/11/25/exclusive-amazon-meta-talks-deal-muse-ai-shopping-agent-blockade/" }],
      },
      {
        text: "Reddit wants to test a server for AI agents next year, so that an advertiser’s agent can buy Reddit ads. That is agents buying ads, not ads shown to agents.",
        sources: [
          { name: "The Keyword", href: "https://www.thekeyword.co/news/reddit-ai-agent-ad-buying" },
          { name: "AI Matter", href: "https://aimatter.in/2026/11/25/reddit-tests-search-ads-and-plans-ad-sales-to/" },
        ],
      },
    ],
  },
];
