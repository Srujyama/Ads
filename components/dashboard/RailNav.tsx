import Link from "next/link";

export type RailItem = { id: string; label: string; href: string; hint?: string };

export type RailGroup = { title: string; items: RailItem[] };

/**
 * The rail is driven by a `current` prop rather than `usePathname` so the dashboard ships no client
 * JavaScript for navigation. Every dashboard route is statically prerendered.
 */
export function RailNav({ groups, current }: { groups: RailGroup[]; current: string }) {
  return (
    <>
      {groups.map((group) => (
        <div className="rail-group" key={group.title}>
          {/* A nav group label, not a document section. */}
          <p className="rail-group__label">{group.title}</p>
          {group.items.map((item) => (
            <Link
              className="rail-link"
              key={item.id}
              href={item.href}
              aria-current={item.id === current ? "page" : undefined}
            >
              {item.label}
              {item.hint && <em>{item.hint}</em>}
            </Link>
          ))}
        </div>
      ))}
    </>
  );
}
