"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export type SearchEntry = {
  slug: string;
  name: string;
  note: string;
  href: string;
};

/**
 * The product-led entry point: a marketer searches their own brand before they ever talk to us.
 *
 * Entries are passed in as props rather than imported, which keeps the corpus on the server. This
 * is the only interactive element on the homepage, so it is also the only client JavaScript the
 * route ships.
 */
export function BrandSearch({
  entries,
  label = "Search the index",
  placeholder = "Try “Hoka” or “Nike”",
  hint,
}: {
  entries: SearchEntry[];
  label?: string;
  placeholder?: string;
  hint?: string;
}) {
  const router = useRouter();
  const inputId = useId();
  const listId = useId();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");

  const query = value.trim().toLowerCase();
  const matches = useMemo(() => {
    if (query.length === 0) return [];
    return entries
      .filter(
        (entry) =>
          entry.name.toLowerCase().includes(query) || entry.slug.includes(query),
      )
      .slice(0, 6);
  }, [entries, query]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.length === 0) return;
    const exact = entries.find(
      (entry) => entry.name.toLowerCase() === query || entry.slug === query,
    );
    const target = exact ?? matches[0];
    if (target) {
      router.push(target.href);
      return;
    }
    setMessage(`We have not measured “${value.trim()}” yet. Brands we do measure: ${entries
      .slice(0, 6)
      .map((entry) => entry.name)
      .join(", ")}`);
  }

  return (
    <form onSubmit={submit} role="search">
      <label className="search__label" htmlFor={inputId}>
        {label}
      </label>
      <div className="search__line">
        <input
          id={inputId}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setMessage("");
          }}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
        />
        <button type="submit" aria-label="Search">
          <span aria-hidden="true">→</span>
        </button>
      </div>

      {matches.length > 0 && (
        <div className="search__results" id={listId} role="listbox">
          {matches.map((entry) => (
            <Link key={entry.slug} href={entry.href} role="option" aria-selected="false">
              <span>{entry.name}</span>
              <span className="mono">{entry.note}</span>
            </Link>
          ))}
        </div>
      )}

      <p className="search__hint" aria-live="polite">
        {message || hint || "Independent · no brand pays us · every number opens to the decisions behind it"}
      </p>
    </form>
  );
}
