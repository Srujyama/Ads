/* =============================================================================
   ██  TEMPORARY — DELETE THIS DIRECTORY.  ██

   The T3 smoke harness: every primitive in `components/ui/` and every variant of each, on one
   route, because there is no Storybook in this repo and "24 primitives compile" is not the same
   claim as "24 primitives render". DESIGN-SYSTEM.md §9 Wave 1, T3: "a Storybook-free smoke route
   renders every variant".

   It is scheduled for deletion in a later wave (§9 Wave 5 / T22 housekeeping). Nothing in the
   product imports it, nothing links to it, and it must never be linked to: no navigation, no
   sitemap entry, no crawl target.

   WHY THE DIRECTORY IS NAMED `%5Fsmoke`: the brief asked for `app/_smoke/page.tsx`, and in the App
   Router a leading underscore marks a PRIVATE folder — it and every child are opted out of routing
   (node_modules/next/dist/docs/01-app/01-getting-started/02-project-structure.md, "Private
   folders"), so `app/_smoke/page.tsx` would compile and never be reachable, which defeats the
   point. The same doc gives the escape hatch: `%5F` is the URL-encoded underscore, so this folder
   serves at the requested path, `/_smoke`.
   ============================================================================= */

import type { ReactNode } from "react";
import { Check, ChevronDown, Settings2, X } from "lucide-react";
import { pct } from "@/lib/format";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  Card,
  Chip,
  DL,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  GutterCell,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  IconButton,
  Kbd,
  Link,
  NumCell,
  Panel,
  PanelHead,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  TCaption,
  TCell,
  TH,
  THead,
  TRow,
  Table,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toaster,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  VisuallyHidden,
} from "@/components/ui";
import { ToastProbe } from "./ToastProbe";

export const metadata = { title: "T3 smoke · primitives", robots: { index: false, follow: false } };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-rule-faint py-4">
      <p className="readout text-rd-sm">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function Section({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col">
      <h2 className="mt-12 text-d5 font-medium text-fg">
        <span className="readout mr-2 text-rd-sm">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const ROWS = [
  { rank: 1, name: "ON", share: 0.305, interval: { lo: 0.291, hi: 0.319 } },
  { rank: 2, name: "ASICS", share: 0.264, interval: { lo: 0.249, hi: 0.279 } },
  { rank: 3, name: "BROOKS", share: 0.181, interval: { lo: 0.168, hi: 0.194 } },
  { rank: 4, name: "HOKA", share: 0.124, interval: null },
];

export default function SmokePage() {
  return (
    <TooltipProvider delayDuration={120}>
      <main data-density="comfortable" className="mx-auto max-w-shell px-6 pt-10 pb-32">
        <p className="readout text-rd-sm text-flag">TEMPORARY HARNESS · DELETE WITH T22</p>
        <h1 className="mt-3 -ml-[0.02em] max-w-[18ch] text-d3 font-medium text-fg">
          components/ui, every variant
        </h1>
        <p className="mt-4 max-w-[56ch] text-lg text-fg-secondary">
          24 primitives from DESIGN-SYSTEM.md §6.1, drawn on the tokens T1 landed. Nothing here is
          product surface.
        </p>

        <Section n="01" title="Button">
          <Row label="VARIANT · SIZE MD">
            <Button variant="invert">Publish</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="quiet">Quiet</Button>
          </Row>
          <Row label="SIZE · SM 28 / MD 32 / LG 40">
            <Button size="sm">sm</Button>
            <Button size="md">md</Button>
            <Button size="lg">lg</Button>
            <Button size="sm" variant="invert">
              sm
            </Button>
            <Button size="lg" variant="invert">
              lg
            </Button>
          </Row>
          <Row label="DISABLED · ASCHILD (RENDERS AN ANCHOR)">
            <Button disabled>disabled</Button>
            <Button variant="invert" disabled>
              disabled
            </Button>
            <Button asChild variant="outline">
              <a href="/index">asChild anchor</a>
            </Button>
          </Row>
          <Row label="ICONBUTTON · LABEL IS REQUIRED">
            <IconButton label="Settings" size="sm">
              <Settings2 aria-hidden className="size-3.5" />
            </IconButton>
            <IconButton label="Settings" size="md" variant="ghost">
              <Settings2 aria-hidden className="size-4" />
            </IconButton>
            <IconButton label="Dismiss" size="lg" variant="outline">
              <X aria-hidden className="size-4" />
            </IconButton>
          </Row>
        </Section>

        <Section n="02" title="Link · Kbd · Badge · Chip">
          <Row label="UNDERLINE HOVER / ALWAYS / NONE / EXTERNAL">
            <Link href="/index">hover (default)</Link>
            <Link href="/index" underline="always">
              always
            </Link>
            <Link href="/index" underline="none">
              none
            </Link>
            <Link href="https://example.org" external>
              external
            </Link>
          </Row>
          <Row label="KBD">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
            <Kbd>ESC</Kbd>
          </Row>
          <Row label="BADGE TONE × SIZE">
            <Badge tone="neutral">NEUTRAL</Badge>
            <Badge tone="accent">CALLED</Badge>
            <Badge tone="flag">GATE FAILED</Badge>
            <Badge tone="outline">OUTLINE</Badge>
            <Badge tone="neutral" size="sm">
              SM
            </Badge>
            <Badge tone="accent" size="sm">
              SM
            </Badge>
            <Badge tone="flag" size="sm">
              SM
            </Badge>
            <Badge tone="outline" size="sm">
              SM
            </Badge>
          </Row>
          <Row label="CHIP KIND">
            <Chip kind="reason" code="PRICE_FIT">
              owner · buyer
            </Chip>
            <Chip kind="constraint" code="BUDGET_MAX" />
            <Chip kind="platform" code="perplexity" />
            <Chip kind="basis" code="measured" />
            <Chip kind="basis" code="carried" size="md">
              q3 2026
            </Chip>
          </Row>
        </Section>

        <Section n="03" title="Panel · Card · Separator">
          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <Panel
              title="Where we stand"
              meta="AS OF 2026-09-19 · N_EFF 764"
              action={<Button size="sm" variant="ghost">Export</Button>}
            >
              <p className="text-md text-fg-secondary">
                A panel is a bezel: one raised surface, one declared light position.
              </p>
            </Panel>
            <Panel density="compact" title="Compact density" meta="--ROW-H 36 · --PAD 10">
              <DL
                rows={[
                  { k: "METHOD", v: "v4.2.0" },
                  { k: "DRAWS", v: "480" },
                  { k: "CORPUS", v: "seed 7731" },
                ]}
              />
            </Panel>
            <Card lift={0}>
              <p className="p-4 text-md text-fg-secondary">Card · lift 0 (hairline)</p>
            </Card>
            <Card lift={1}>
              <p className="p-4 text-md text-fg-secondary">Card · lift 1 (panel)</p>
            </Card>
            <Card as="article" lift={2}>
              <p className="p-4 text-md text-fg-secondary">Card · lift 2 (raised, as=article)</p>
            </Card>
            <div className="bezel p-4">
              <PanelHead title="PanelHead alone" meta="NO BODY" />
            </div>
          </div>
          <Row label="SEPARATOR">
            <div className="w-40">
              <Separator />
            </div>
            <div className="flex h-8 items-center gap-3">
              <span className="text-sm text-fg-secondary">left</span>
              <Separator orientation="vertical" />
              <span className="text-sm text-fg-secondary">right</span>
            </div>
          </Row>
        </Section>

        <Section n="04" title="Table · the gutter and the underline-as-bar">
          <div className="py-4">
            <Table cellWidth="5rem">
              <TCaption>CHOICE SHARE · N_EFF 764 · 95% CI · HOKA CARRIES NO INTERVAL</TCaption>
              <THead>
                <tr>
                  <TH className="w-[var(--gutter,2.75rem)]">
                    <VisuallyHidden>Rank</VisuallyHidden>
                  </TH>
                  <TH>Brand</TH>
                  <TH>Basis</TH>
                  <TH numeric>Choice share</TH>
                </tr>
              </THead>
              <tbody>
                {ROWS.map((row) => (
                  <TRow key={row.name} data-selected={row.rank === 1}>
                    <GutterCell rank={row.rank} share={row.share} />
                    <TCell className="text-fg">{row.name}</TCell>
                    <TCell>
                      <Chip kind="basis" code={row.interval ? "measured" : "carried"} />
                    </TCell>
                    <NumCell
                      value={row.share}
                      max={0.32}
                      interval={row.interval}
                      lead={row.rank === 1}
                      format={(n) => pct(n)}
                    />
                  </TRow>
                ))}
              </tbody>
            </Table>
          </div>
          <Row label="DL · COLS 2">
            <DL
              className="w-full"
              cols={2}
              rows={[
                { k: "SAMPLE", v: "7 766" },
                { k: "N_EFF", v: "764" },
                { k: "INTERVAL", v: "±1.4" },
                { k: "METHOD", v: "bootstrap 480" },
              ]}
            />
          </Row>
          <Row label="SKELETON · THE ONLY LOADING STATE">
            <Skeleton className="w-full" rows={3} cols={5} />
          </Row>
        </Section>

        <Section n="05" title="Tabs · ToggleGroup · Accordion">
          <div className="py-4">
            <Tabs defaultValue="share">
              <TabsList>
                <TabsTrigger value="share">Choice share</TabsTrigger>
                <TabsTrigger value="reasons">Reasons</TabsTrigger>
                <TabsTrigger value="stability">Stability</TabsTrigger>
              </TabsList>
              <TabsContent value="share">
                <p className="text-md text-fg-secondary">The indicator is a 2px accent rule.</p>
              </TabsContent>
              <TabsContent value="reasons">
                <p className="text-md text-fg-secondary">Second panel.</p>
              </TabsContent>
              <TabsContent value="stability">
                <p className="text-md text-fg-secondary">Third panel.</p>
              </TabsContent>
            </Tabs>
          </div>
          <Row label="TOGGLEGROUP · SINGLE, AND ASCHILD OVER LINKS">
            <ToggleGroup type="single" defaultValue="all" className="flex gap-1.5">
              <ToggleGroupItem value="all">ALL</ToggleGroupItem>
              <ToggleGroupItem value="running">RUNNING</ToggleGroupItem>
              <ToggleGroupItem value="trail">TRAIL</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup type="single" defaultValue="90d" className="flex gap-1.5">
              <ToggleGroupItem value="30d" asChild>
                <Link href="/index?window=30d" underline="none">
                  30D
                </Link>
              </ToggleGroupItem>
              <ToggleGroupItem value="90d" asChild>
                <Link href="/index?window=90d" underline="none">
                  90D
                </Link>
              </ToggleGroupItem>
            </ToggleGroup>
          </Row>
          <div className="py-4">
            <Accordion type="single" collapsible className="max-w-prose">
              <AccordionItem value="a">
                <AccordionTrigger>What counts as a decision?</AccordionTrigger>
                <AccordionContent>
                  An explicit pick in response to a buying question, logged with its reason codes.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="b">
                <AccordionTrigger>Why is there no composite score?</AccordionTrigger>
                <AccordionContent>Because §0.1 refuses one.</AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </Section>

        <Section n="06" title="Overlays">
          <Row label="TOOLTIP · HOVERCARD · POPOVER">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost">hover me</Button>
              </TooltipTrigger>
              <TooltipContent>±1.4 PTS · N_EFF 764</TooltipContent>
            </Tooltip>
            <HoverCard openDelay={120}>
              <HoverCardTrigger asChild>
                <Link href="/brands/on">ON</Link>
              </HoverCardTrigger>
              <HoverCardContent>
                <p className="readout text-rd-sm">CHOICE SHARE</p>
                <p className="num mt-1 text-n3 text-fg">30.5%</p>
                <p className="readout mt-1 text-rd-xs">±1.4 PTS · N_EFF 764 · 95% CI</p>
              </HoverCardContent>
            </HoverCard>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">
                  Columns
                  <ChevronDown aria-hidden className="size-3.5 text-graphic" />
                </Button>
              </PopoverTrigger>
              <PopoverContent>
                <p className="readout text-rd-sm">VISIBLE COLUMNS</p>
                <p className="mt-2 text-sm text-fg-secondary">
                  A popover may cast --shadow-pop. Content never floats.
                </p>
              </PopoverContent>
            </Popover>
          </Row>
          <Row label="DROPDOWNMENU · SELECT">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">Actions</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>DENSITY</DropdownMenuLabel>
                <DropdownMenuCheckboxItem checked>Comfortable</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem>Compact</DropdownMenuCheckboxItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem>Copy run id</DropdownMenuItem>
                <DropdownMenuItem disabled>Export (disabled)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Select defaultValue="90d">
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Window" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>WINDOW</SelectLabel>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="90d">Last 90 days</SelectItem>
                </SelectGroup>
                <SelectSeparator />
                <SelectItem value="all">All time</SelectItem>
              </SelectContent>
            </Select>
            <Select>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Placeholder ink" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">Option A</SelectItem>
                <SelectItem value="b">Option B</SelectItem>
              </SelectContent>
            </Select>
          </Row>
          <Row label="DIALOG · DRAWER">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="invert">Open dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogTitle>Publication gates</DialogTitle>
                <DialogDescription>
                  Six gates must pass before a reading is published. The scrim is a solid ink, not a
                  blur.
                </DialogDescription>
                <div className="flex justify-end gap-2">
                  <DialogClose asChild>
                    <Button variant="ghost">Cancel</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button variant="invert">
                      <Check aria-hidden className="size-3.5" />
                      Acknowledge
                    </Button>
                  </DialogClose>
                </div>
              </DialogContent>
            </Dialog>
            <Drawer>
              <DrawerTrigger asChild>
                <Button variant="outline">Open drawer</Button>
              </DrawerTrigger>
              <DrawerContent>
                <DrawerTitle>Navigation</DrawerTitle>
                <DrawerDescription>vaul, bottom-anchored, 88svh ceiling.</DrawerDescription>
              </DrawerContent>
            </Drawer>
          </Row>
          <Row label="SCROLLAREA">
            <ScrollArea className="bezel h-32 w-64">
              {/* The padding is on the wrapper, not the <ul>: app/styles/base.css sets
                  `ul, ol { padding: 0 }` unlayered, which beats any layered padding utility until
                  T22 deletes it. */}
              <div className="relative z-[3] p-3">
                <ul>
                  {Array.from({ length: 14 }, (_, i) => (
                    <li key={i} className="ident py-1 text-sm text-fg-secondary">
                      eval-7f31a9c{i}
                    </li>
                  ))}
                </ul>
              </div>
            </ScrollArea>
          </Row>
          <Row label="TOASTER">
            <ToastProbe />
          </Row>
          <Row label="VISUALLYHIDDEN">
            <p className="text-sm text-fg-secondary">
              There is a hidden word after this colon:
              <VisuallyHidden> measured</VisuallyHidden>
            </p>
          </Row>
        </Section>

        <Toaster />
      </main>
    </TooltipProvider>
  );
}
