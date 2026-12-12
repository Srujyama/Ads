import { useEffect, useState } from "react";
import EyeMark from "./eyes/EyeMark";

/** The six places in the bar, each with the one line the phone menu shows under it. */
const places: [href: string, name: string, line: string][] = [
  ["/lab", "The test", "See whether an offer changes what agents choose."],
  ["/brands", "Brands", "Put your offer in front of the agents people send."],
  ["/retailers", "Retailers", "Let the brands that advertise with you reach shopping agents."],
  ["/agents", "Agent makers", "Offers your agent can check, and never an instruction."],
  ["/how-it-works", "How it works", "Who gets an offer, and how we count what it changed."],
  ["/developers", "Developers", "The API, the SDK and the keys."],
];

export function Header({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("menu-open", open);
  }, [open]);
  const here = (href: string) => (path === href ? "page" : undefined);
  return (
    <header className="site-top">
      <a className="brand" href="/" aria-label="Eyeball, home">
        <EyeMark kind="H1" u={2} />
        <span>eyeball</span>
      </a>
      <nav className="site-bar" aria-label="Site">
        {places.map(([href, name]) => (
          <a key={href} className="site-link" href={href} aria-current={here(href)}>
            {name}
          </a>
        ))}
      </nav>
      <div className="site-acts">
        <a className="e-btn site-cta" href="/pilot" aria-current={here("/pilot")}>
          Start a pilot
        </a>
      </div>
      <button
        type="button"
        className="site-menu"
        aria-expanded={open}
        aria-controls="site-nav"
        onClick={() => setOpen(!open)}
      >
        {open ? "Close" : "Menu"}
      </button>
      <nav id="site-nav" className={`site-sheet${open ? " is-open" : ""}`} aria-label="Menu">
        {places.map(([href, name, line]) => (
          <a key={href} className="menu-row" href={href} aria-current={here(href)}>
            <span className="menu-name">{name}</span>
            <span className="menu-what">{line}</span>
          </a>
        ))}
        <div className="sheet-acts">
          <a className="e-btn is-large" href="/pilot">
            Start a pilot
          </a>
        </div>
      </nav>
    </header>
  );
}

const columns: [name: string, links: [href: string, label: string][]][] = [
  [
    "For",
    [
      ["/brands", "Brands"],
      ["/retailers", "Retailers"],
      ["/agents", "Agent makers"],
      ["/publishers", "Publishers"],
    ],
  ],
  [
    "Product",
    [
      ["/lab", "The test"],
      ["/how-it-works", "How it works"],
      ["/pricing", "Pricing"],
      ["/audit", "Agents in your logs"],
      ["/doors", "The door survey"],
      ["/developers", "Developers"],
    ],
  ],
  [
    "Trust",
    [
      ["/security", "Security"],
      ["/privacy", "Privacy"],
      ["/faq", "Questions"],
      ["/sources", "Sources"],
    ],
  ],
  [
    "Company",
    [
      ["/company", "About"],
      ["/changelog", "Changelog"],
      ["/pilot", "Start a pilot"],
    ],
  ],
];

/** The year, read once the page is in the browser, so the server's drawing and the first
 * browser render always match (a page built in December and opened in January would not). */
function useYear() {
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => setYear(new Date().getFullYear()), []);
  return year;
}

export function Footer() {
  const year = useYear();
  return (
    <footer className="site-foot">
      <div className="wrap">
        <nav className="foot-cols" aria-label="Everything on this site">
          {columns.map(([name, links]) => (
            <div className="foot-col" key={name}>
              <p className="foot-head">{name}</p>
              <ul>
                {links.map(([href, label]) => (
                  <li key={href}>
                    {href.startsWith("/downloads/") ? (
                      <a href={href} download>
                        {label} <span className="foot-quiet">download</span>
                      </a>
                    ) : (
                      <a href={href}>{label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="foot-end">
          <EyeMark kind="H1" u={2} />
          <span>{year ? `© ${year} ` : "© "}The Human Eyeball Company</span>
        </p>
      </div>
    </footer>
  );
}
