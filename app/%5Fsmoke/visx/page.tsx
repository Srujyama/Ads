/* =============================================================================
   ██  TEMPORARY — DELETE WITH THE REST OF `app/%5Fsmoke/`.  ██

   THE VISX GO/NO-GO, as a route rather than an assertion.

   T8 built `components/charts/{Figure,Plot,HatchDefs}.tsx` on `@visx/*` and reported that visx
   renders in a Server Component with zero client JS. Nothing in the product imports those three
   files yet, so at Gate 2 the claim was true of no running page — "it compiles and carries no
   `use client`" is a fact about source, not about what the server sends.

   This route is the experiment that settles it. It is a Server Component (no directive anywhere in
   its import graph below `Plot`), and it renders the parts of visx the system actually depends on:

     · `@visx/scale`   scaleLinear / scaleBand — the scales, computed on the server
     · `@visx/shape`   AreaClosed, LinePath, Bar — the path generators, `d` resolved on the server
     · `@visx/curve`   curveMonotoneX
     · `@visx/group`   Group
     · `@visx/pattern` PatternLines, via `<HatchDefs>`

   The proof is `curl`: every `<path d="M…">` below must be in the server HTML, and the route's
   client bundle must be the same size as a route with no chart on it. `@visx/tooltip` and
   `@visx/event` are the client-only halves of the library and are deliberately absent — they
   belong in a `ChartHover` overlay and nowhere else.

   Nothing links here. It is not in the sitemap and it is `noindex`.
   ============================================================================= */

import { curveMonotoneX } from "@visx/curve";
import { Group } from "@visx/group";
import { scaleBand, scaleLinear } from "@visx/scale";
import { AreaClosed, Bar, LinePath } from "@visx/shape";
import { Figure } from "@/components/charts/Figure";
import { HatchDefs, Unmeasured, hatch } from "@/components/charts/HatchDefs";
import { DataDot, Plot, Reference, TickLabel, ValueAxis } from "@/components/charts/Plot";

export const metadata = {
  title: "visx go/no-go · RSC",
  robots: { index: false, follow: false },
};

/** Twelve weeks of a brand's pick rate. Static, because this route is about rendering, not data. */
const SERIES = [
  { week: 1, value: 0.244 },
  { week: 2, value: 0.251 },
  { week: 3, value: 0.238 },
  { week: 4, value: 0.262 },
  { week: 5, value: 0.279 },
  { week: 6, value: 0.271 },
  { week: 7, value: 0.288 },
  { week: 8, value: 0.294 },
  { week: 9, value: 0.281 },
  { week: 10, value: 0.297 },
  { week: 11, value: 0.302 },
  { week: 12, value: 0.305 },
];

const BARS = [
  { brand: "Brooks", value: 0.305 },
  { brand: "Nike", value: 0.196 },
  { brand: "Hoka", value: 0.193 },
  { brand: "ASICS", value: 0.173 },
  { brand: "Adidas", value: 0.069 },
  { brand: "On", value: 0.065 },
];

export default function VisxGoNoGo() {
  return (
    <main className="mx-auto w-full max-w-(--container) px-5 pt-10 pb-20">
      <HatchDefs />

      <h1 className="text-d3 font-medium text-fg">visx under RSC</h1>
      <p className="readout mt-2 text-rd-xs text-fg-faint">
        SERVER COMPONENT · NO CLIENT DIRECTIVE · SCALES AND PATHS RESOLVED ON THE SERVER
      </p>

      <div className="mt-10 grid gap-px bg-rule md:grid-cols-2">
        <div className="bg-page p-5">
          <Figure
            id="visx-area"
            title="Pick rate, twelve weeks"
            caption={{
              n: 821,
              uncertainty: "95% interval, cluster bootstrap over scenarios (480 draws)",
              note: "AreaClosed + LinePath + curveMonotoneX, all server-rendered.",
            }}
          >
            <Plot
              title="Pick rate over twelve weeks"
              desc="Rising from 24.4% in week 1 to 30.5% in week 12."
              width={520}
              height={200}
            >
              {(frame) => {
                const x = scaleLinear({ domain: [1, 12], range: [0, frame.innerWidth] });
                const y = scaleLinear({
                  domain: [0.2, 0.34],
                  range: [frame.innerHeight, 0],
                  nice: true,
                });

                return (
                  <>
                    <Reference frame={frame} y={y(0.25)} label="25%" />
                    <AreaClosed
                      data={SERIES}
                      x={(d) => x(d.week)}
                      y={(d) => y(d.value)}
                      yScale={y}
                      curve={curveMonotoneX}
                      className="ci-band"
                      fill="var(--accent)"
                      fillOpacity={0.12}
                      stroke="none"
                    />
                    <LinePath
                      data={SERIES}
                      x={(d) => x(d.week)}
                      y={(d) => y(d.value)}
                      curve={curveMonotoneX}
                      stroke="var(--accent)"
                      strokeWidth={1.5}
                      fill="none"
                    />
                    {SERIES.map((d) => (
                      <DataDot key={d.week} cx={x(d.week)} cy={y(d.value)} />
                    ))}
                    <ValueAxis frame={frame} />
                  </>
                );
              }}
            </Plot>
          </Figure>
        </div>

        <div className="bg-page p-5">
          <Figure
            id="visx-bars"
            title="Pick rate by brand"
            caption={{
              n: 821,
              uncertainty: "95% interval, cluster bootstrap over scenarios (480 draws)",
              note: "scaleBand + Bar + a PatternLines fill, all server-rendered.",
            }}
          >
            <Plot
              title="Pick rate by brand"
              desc="Brooks 30.5%, Nike 19.6%, Hoka 19.3%, ASICS 17.3%, Adidas 6.9%, On 6.5%."
              width={520}
              height={200}
              margin={{ bottom: 28 }}
            >
              {(frame) => {
                const x = scaleBand({
                  domain: BARS.map((d) => d.brand),
                  range: [0, frame.innerWidth],
                  padding: 0.35,
                });
                const y = scaleLinear({
                  domain: [0, 0.34],
                  range: [frame.innerHeight, 0],
                });

                return (
                  <>
                    <Group>
                      {BARS.map((d) => {
                        const top = y(d.value);
                        return (
                          <Bar
                            key={d.brand}
                            x={x(d.brand)}
                            y={top}
                            width={x.bandwidth()}
                            height={frame.innerHeight - top}
                            fill="var(--accent)"
                            fillOpacity={0.55}
                          />
                        );
                      })}
                    </Group>
                    {/* The hatched NOT MEASURED band, on the visx `PatternLines` def — once as the
                        composite and once as a bare `fill`, because the two exercise different
                        halves of `HatchDefs` and only the composite carries a label. */}
                    <Unmeasured
                      x={0}
                      y={0}
                      width={frame.innerWidth}
                      height={12}
                      label="Not measured"
                      fontSize={8}
                    />
                    <rect
                      x={0}
                      y={16}
                      width={frame.innerWidth}
                      height={4}
                      fill={hatch("invalid")}
                    />
                    {BARS.map((d) => (
                      <TickLabel
                        key={d.brand}
                        x={(x(d.brand) ?? 0) + x.bandwidth() / 2}
                        y={frame.innerHeight + 14}
                        anchor="middle"
                      >
                        {d.brand}
                      </TickLabel>
                    ))}
                    <ValueAxis frame={frame} side="bottom" />
                  </>
                );
              }}
            </Plot>
          </Figure>
        </div>
      </div>
    </main>
  );
}
