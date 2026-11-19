import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Figure } from "@/components/charts/Figure";
import { RankedBars } from "@/components/charts/RankedBars";
import { Breadcrumb } from "@/components/chrome/Breadcrumb";
import { PageShell } from "@/components/chrome/PageShell";
import { BasisBadge } from "@/components/instrument/BasisBadge";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { Readout } from "@/components/instrument/Readout";
import { REASON_LABEL, REASON_OWNER, count, pct } from "@/lib/format";
import { getBenchmark, getPlatformRecord } from "@/lib/metrics";
import { room } from "../_room";
import { BASIS_LABEL, basisValue, temperaments } from "../_temperament";
import { SHEET, RIGHT_CELL } from "../_sheet";

/** The six terms a decision weighs, in the order the record stores them. */
const WEIGHTS = [
  ["fit", "Fit"],
  ["price", "Price"],
  ["evidence", "Evidence"],
  ["availability", "In stock"],
  ["style", "Style"],
  ["brand", "Brand"],
] as const;

export function generateStaticParams() {
  return getBenchmark().platforms.map((record) => ({ slug: record.platform.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const record = getPlatformRecord(slug);
  if (!record) return { title: "AI assistant not found" };

  const leader = record.shares[0]!;
  const { meta } = getBenchmark();

  return {
    title: `How ${record.platform.name} decides`,
    description: `${record.platform.name} gives no answer in ${pct(record.noDecisionRate)} of ${meta.category.toLowerCase()} questions, breaks something the shopper asked for in ${pct(record.invalidRate)} of its picks, and repeats itself ${pct(record.stability, 0)} of the time. It picks ${leader.brand.name} most often. The assistant is named, not the model behind it. Example data.`,
    alternates: { canonical: `/platforms/${record.platform.slug}` },
  };
}

/**
 * One assistant, in its own room (docs/DESIGN-SYSTEM.md §4.4, §8, §14).
 *
 * `--lux-hue` is this assistant's own hue, so `/platforms/claude` is a faintly amber-lit room and
 * `/platforms/gemini` a blue one — from one integer, at the 26% rim ceiling that keeps a platform
 * hue off every surface (§2.6 rule 6). The residue strip above is this assistant's own decisions,
 * which is the same fact drawn as a barcode.
 *
 * Three figures and no paragraphs. The page used to spend 565 lines explaining what a weight is,
 * which direction each rate runs, and what a model snapshot is not; the bars carry the first two,
 * and the third is the one sentence §14.2 keeps — a limit a reader genuinely cannot infer from the
 * figure.
 */
export default async function PlatformPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getPlatformRecord(slug);
  if (!record) notFound();

  const { platforms } = getBenchmark();
  const platform = record.platform;
  const tag = temperaments(platforms).get(platform.id)!;

  return (
    <PageShell
      inSection="platforms"
      /* §4.5: this assistant's own decisions, all one hue. */
      residue={{ kind: "platform", slug: platform.slug }}
    >
      <div
        {...room(platform.id)}
        className={SHEET}
      >

        <Breadcrumb
          trail={[{ label: "Assistants", href: "/platforms" }, { label: platform.name }]}
        />

        <header className="mt-8 grid grid-cols-1 items-end gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div>
            <p className="readout flex flex-wrap items-center gap-x-3 gap-y-1 text-rd-sm">
              <PlatformDot id={platform.id} size={8} />
              <span>{platform.surface}</span>
              {/* POLISH §P1.1: the model snapshot (`observed-snapshot-08-2026`) is not printed.
                  It is one string, identical on all five assistants and every run, and it lives
                  on `/methodology` and in the API envelope. The four-word disclaimer that sat
                  beside it existed only because it was here, so it goes with it — and with it the
                  third of five differently-worded "named, not the model behind it" lines. The
                  surface is the observation and it is still stated, above. */}
            </p>

            <h1 className="mt-3 text-d2 text-fg">{platform.name}</h1>

            <p className="readout mt-4 text-rd-lg text-accent">
              {tag.term} · {BASIS_LABEL[tag.basis]} {pct(basisValue(record, tag.basis))}
            </p>
          </div>

          {/* Hairline, no fill, 8px (POLISH P5 and P3). It was `bezel rounded-2xl`: a filled,
              gradient-veiled, shadow-cast card at a radius (`--radius-2xl`) the system has since
              DELETED, standing beside type already stripped back to rules and air - two grammars
              on one screen. The reasoning is written out once, at the same panel in
              `app/brands/[slug]/page.tsx`. Every row and every number below is unchanged. */}
          <dl className="rounded-lg border border-rule px-5 py-4">
            <div className="flex items-baseline justify-between gap-3 border-b border-rule-faint pb-3">
              <dt className="readout text-rd-sm">No answer</dt>
              <dd className="num text-n2 text-fg">{pct(record.noDecisionRate)}</dd>
            </div>
            <Readout
              className="justify-between border-b border-rule-faint py-2.5"
              k="Bad picks"
              v={pct(record.invalidRate)}
            />
            <Readout
              className="justify-between border-b border-rule-faint py-2.5"
              k="Same answer again"
              v={pct(record.stability, 0)}
            />
            <Readout
              className="justify-between pt-2.5"
              k="Decisions"
              v={count(record.decisionCount)}
            />
          </dl>
        </header>

        <hr className="mt-12 border-0 border-t border-rule" />

        {/* --- Fig. 1 + Fig. 2 — the gap is the hairline ----------------------- */}
        <div className="mt-px grid grid-cols-1 gap-px bg-rule lg:grid-cols-2">
          <div className="bg-page py-8 lg:pr-8">
            <Figure
              id="picks"
              title={`What ${platform.name} picks`}
              caption={{
                n: record.effectiveN,
                uncertainty: "95% interval",
                note: "× is this assistant's rate against the five-assistant rate.",
              }}
            >
              <RankedBars
                labelWidth="7rem"
                rows={record.shares.map((share, rank) => ({
                  key: share.brand.id,
                  label: share.brand.name,
                  href: `/brands/${share.brand.slug}`,
                  value: share.share,
                  interval: share.interval,
                  mark: rank === 0,
                  note: `×${share.index.toFixed(2)}`,
                }))}
              />
            </Figure>
          </div>

          <div className={`bg-page py-8 ${RIGHT_CELL}`}>
            <Figure
              id="weights"
              title={`What ${platform.name} weighs`}
              aside={<BasisBadge basis="implied" />}
              caption={{
                n: record.decisionCount,
                uncertainty: "no interval",
              }}
            >
              <RankedBars
                labelWidth="6rem"
                max={Math.max(...WEIGHTS.map(([key]) => platform.weights[key])) * 1.15}
                rows={WEIGHTS.map(([key, label]) => ({
                  key,
                  label,
                  value: platform.weights[key],
                }))}
              />
            </Figure>
          </div>
        </div>

        {/* --- Fig. 3 — what carried its decisions ---------------------------- */}
        <div className="mt-px border-t border-rule py-8">
          <Figure
            id="reasons"
            title={`Why ${platform.name} picks what it picks`}
            caption={{
              n: record.decisionCount,
              uncertainty: "no interval",
              note: "Read from the decisions, never from asking the assistant to explain itself.",
            }}
          >
            <RankedBars
              labelWidth="11rem"
              rows={record.topReasons.slice(0, 7).map((reason) => ({
                key: reason.code,
                label: REASON_LABEL[reason.code],
                value: reason.share,
                note: REASON_OWNER[reason.code],
              }))}
            />
          </Figure>
        </div>
      </div>
    </PageShell>
  );
}
