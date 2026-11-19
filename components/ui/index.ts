/**
 * components/ui — the primitive set. docs/DESIGN-SYSTEM.md §6.1.
 *
 * Everything here is a Server Component unless the Radix part it wraps genuinely needs state, in
 * which case the file opens with `"use client"`: Tabs, Select, ToggleGroup, Tooltip, HoverCard,
 * Popover, Dialog, Drawer, Accordion, DropdownMenu, ScrollArea, Toaster. Button, Link, Badge, Chip,
 * Kbd, Panel, Card, Separator, the table set, DL, VisuallyHidden and Skeleton ship no client JS at
 * all — `@radix-ui/react-slot`, `-separator` and `-visually-hidden` carry no `"use client"`
 * directive, which is what keeps a figure route at zero (§9, T8).
 *
 * ON A ROUTE WITH A CLIENT-JS BUDGET (§9: ≤45 KB gz on `/`, ≤18 KB elsewhere), import the primitive
 * by its own path — `from "@/components/ui/Button"` — rather than through this barrel. The barrel is
 * for convenience on routes that already pay for interactivity.
 */

// ── server ───────────────────────────────────────────────────────────────────
export { Badge, badgeVariants, type BadgeProps, type BadgeTone } from "./Badge";
export { Button, buttonVariants, type ButtonProps } from "./Button";
export { Card, type CardProps } from "./Card";
export { Chip, type ChipKind, type ChipProps } from "./Chip";
export { DL, type DLProps, type DLRow } from "./DL";
export { IconButton, type IconButtonProps } from "./IconButton";
export { Kbd } from "./Kbd";
export { Link, type LinkProps } from "./Link";
export { Panel, PanelHead, type PanelHeadProps, type PanelProps } from "./Panel";
export { Separator } from "./Separator";
export { Skeleton, type SkeletonProps } from "./Skeleton";
export {
  GutterCell,
  NumCell,
  TCaption,
  TCell,
  TH,
  THead,
  TRow,
  Table,
  type GutterCellProps,
  type NumCellProps,
  type TableProps,
} from "./Table";
export { VisuallyHidden } from "./VisuallyHidden";

// ── client ───────────────────────────────────────────────────────────────────
export { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./Accordion";
export { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./Dialog";
export { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger } from "./Drawer";
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./DropdownMenu";
export { HoverCard, HoverCardContent, HoverCardTrigger } from "./HoverCard";
export { Popover, PopoverAnchor, PopoverClose, PopoverContent, PopoverTrigger } from "./Popover";
export { ScrollArea, ScrollBar } from "./ScrollArea";
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./Select";
export { Tabs, TabsContent, TabsList, TabsTrigger } from "./Tabs";
export { Toaster } from "./Toaster";
export { ToggleGroup, ToggleGroupItem } from "./ToggleGroup";
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./Tooltip";

// ── THE OVERLAY LANGUAGE (POLISH §P3) — one recipe for every layer ───────────
export {
  POP_FIGURE,
  POP_ITEM,
  POP_LABEL,
  POP_MOTION,
  POP_PAD,
  POP_RULE,
  POP_SURFACE,
} from "./surfaces";

// ── THE TAP TARGET (WCAG 2.2 §2.5.8) — 24px of hit area, 0px of layout ──────
export { TAP_SELF, TAP_WITHIN } from "./tapTarget";
