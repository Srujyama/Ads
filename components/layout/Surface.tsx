import { createElement, type HTMLAttributes, type ReactNode } from "react";

/**
 * The elements a surface is allowed to be.
 *
 * A union rather than a generic `as`, because the list is short and finite and every entry is a
 * deliberate one: `figure`, `aside` and `form` are what the HTML spec calls self-contained units of
 * content, which is the same claim this component makes visually. `li` is here so a surface can be
 * an item in a real list instead of a div pretending to be one. Anything not on this list is a
 * plane, and a plane does not get an edge.
 */
export type SurfaceTag = "div" | "figure" | "section" | "aside" | "article" | "li" | "form";

/** Which overlay the fill layer paints. The names are the token names, so there is nothing to map. */
export type SurfaceLevel = "alt" | "raised" | "sunken";

/**
 * The corner, named off tokens.css's ladder rather than in pixels: `sm` a row or a well nested in
 * another surface, `md` a small object standing on the page, `lg` a card or a panel, `xl` a surface
 * presented over the page.
 */
export type SurfaceRadius = "sm" | "md" | "lg" | "xl";

/** Which of the three shadow tiers the object rests on. `none` is a surface with no ground of its own. */
export type SurfaceLift = "none" | "low" | "medium" | "high";

/**
 * Where the light lands.
 *
 * `top` agrees with the page: base.css paints one source on `body`, centred just above the top
 * edge, so an edge lit by it is brightest along the top of the box. The two corner values are for a
 * small box in a set, where a top-lit rim on five boxes in a row reads as five identical borders.
 */
export type SurfaceLight = "top" | "top-start" | "top-end";

/** The rim's strength. `strong` is --edge-strong, which the mask then spends most of. */
export type SurfaceRimStrength = "quiet" | "strong";

/** The inset on the content layer, on the site's spacing scale. `0` is a surface that bleeds. */
export type SurfacePad = 0 | 3 | 4 | 5 | 6;

/** Props shared by the three layers that exist only to carry an effect. */
type LayerProps = Omit<HTMLAttributes<HTMLDivElement>, "children" | "aria-hidden">;

export type SurfaceProps = HTMLAttributes<HTMLElement> & {
  children: ReactNode;
  as?: SurfaceTag;
  radius?: SurfaceRadius;
  lift?: SurfaceLift;
  /** Moves the fill, the rim and the shadow together on hover, the way `a.card` does. */
  interactive?: boolean;
};

export type SurfaceFillProps = LayerProps & { level?: SurfaceLevel };
export type SurfaceRimProps = LayerProps & {
  light?: SurfaceLight;
  strength?: SurfaceRimStrength;
};
export type SurfaceGlowProps = LayerProps & { at?: SurfaceLight };
export type SurfaceContentProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  pad?: SurfacePad;
};

/**
 * An object on the page, built the way docs/22-the-linear-look.md says Linear builds one.
 *
 * > "a card is not `<div class="card">`, it is a positioned container, a surface layer, a masked
 * > rim layer and the content."
 *
 * That is the whole component. Each effect is a layer of its own because each one has to be
 * controllable on its own — the fill can change without touching the rim, the rim can be lit from a
 * different side without moving the fill, and the glow can sit anywhere in the box without either
 * of them knowing. One `<div>` carrying all three with `background`, `border` and `box-shadow`
 * cannot do any of that, which is the reason for the extra markup rather than an excuse for it.
 *
 * ```tsx
 * <Surface as="figure" radius="lg" lift="low">
 *   <Surface.Fill />
 *   <Surface.Rim />
 *   <Surface.Glow at="top-start" />
 *   <Surface.Content pad={5}>{children}</Surface.Content>
 * </Surface>
 * ```
 *
 * The order is paint order and it is the only thing a call site can get wrong: fill, then rim, then
 * glow, then content. Content carries `z-index: 1` in app/styles/depth.css so a layer can never end
 * up over the words even if that order slips.
 *
 * **When to reach for this and when not to.** The 39 published figures, 11 metric rows and 14
 * standing tables already on the site take the same material through their own class names in
 * app/styles/depth.css — a `::after` is a second layer too, and rewriting 39 `<figure>`s to use
 * this would have been a large diff for no change in pixels. This is for markup that is NEW or
 * being restructured: a block that needs a glow (the pseudo-element form deliberately has none, for
 * a reason depth.css states), a rim lit from somewhere other than the top, or a surface whose
 * layers have to animate independently.
 *
 * Every piece of state is a `data-` attribute rather than a class, which is the Radix contract:
 * `[data-interactive]`, `[data-level]`, `[data-light]`, `[data-lift]` and `[data-radius]` are all
 * reachable from CSS, from a parent's selector, and from a test, without a line of JavaScript.
 */
export function Surface({
  children,
  as = "div",
  radius = "lg",
  lift = "low",
  interactive = false,
  className,
  ...rest
}: SurfaceProps) {
  return createElement(
    as,
    {
      ...rest,
      className: className ? `surface ${className}` : "surface",
      "data-radius": radius,
      "data-lift": lift,
      "data-interactive": interactive ? "true" : undefined,
    },
    children,
  );
}

/**
 * The surface layer: the translucent white overlay that composites over whatever is behind it.
 *
 * It is a layer rather than a `background` on the container because that is what lets it move on
 * its own — and because an overlay that is its own element cannot be accidentally replaced by a
 * call site setting `background` for some other reason.
 */
function SurfaceFill({ level = "raised", className, ...rest }: SurfaceFillProps) {
  return <div {...rest} aria-hidden="true" data-part="fill" data-level={level} className={className} />;
}

/**
 * The lit rim: a border over the whole box, masked so it is only present where light would land.
 *
 * This is the layer the whole file exists for. A plain border is the same brightness the whole way
 * round and light never is; the mask is what makes the edge read as lit rather than drawn, and it
 * is impossible without a second element.
 */
function SurfaceRim({ light = "top", strength = "strong", className, ...rest }: SurfaceRimProps) {
  return (
    <div
      {...rest}
      aria-hidden="true"
      data-part="rim"
      data-light={light}
      data-strength={strength}
      className={className}
    />
  );
}

/**
 * The glow: a radial gradient, never `filter: blur()`.
 *
 * docs/22 measured linear.app and found not one blur above 0px on the page — the gradient *is* the
 * blur, and it costs no compositor layer. It has no children by design: every glow this project has
 * shipped so far was painted over by something opaque standing on it, and a layer with nothing
 * inside it has nothing that can.
 */
function SurfaceGlow({ at = "top", className, ...rest }: SurfaceGlowProps) {
  return <div {...rest} aria-hidden="true" data-part="glow" data-at={at} className={className} />;
}

export type SurfaceCaptionProps = HTMLAttributes<HTMLElement> & { children: ReactNode };

/** The content, and the only part that is in flow. */
function SurfaceContent({ children, pad = 5, className, ...rest }: SurfaceContentProps) {
  return (
    <div {...rest} data-part="content" data-pad={pad} className={className}>
      {children}
    </div>
  );
}

/**
 * A `<figcaption>`, and the reason it is a part rather than something a call site writes inside
 * `Surface.Content`.
 *
 * A `<figcaption>` only names its `<figure>` when it is the figure's **first or last child**.
 * Written inside `Surface.Content` it is a grandchild, so the figure has no accessible name — and
 * that is exactly what shipped: six `figure.surface` elements across `/badges`, `/developers`,
 * `/movers`, `/intents`, `/intents/[slug]` and `/decisions/[id]`, every one of them with a caption
 * a sighted reader can see and a screen reader cannot use. `ChartFrame` carries a comment about
 * this same trap, written the last time it happened.
 *
 * Rendering it here puts it where the spec wants it. It is in flow and above the fill for the same
 * reason `Surface.Content` is, and `depth.css` gives it the padding that matches the content's.
 * Put it last.
 */
function SurfaceCaption({ children, className, ...rest }: SurfaceCaptionProps) {
  return (
    <figcaption {...rest} data-part="caption" className={className}>
      {children}
    </figcaption>
  );
}

Surface.Fill = SurfaceFill;
Surface.Rim = SurfaceRim;
Surface.Glow = SurfaceGlow;
Surface.Content = SurfaceContent;
Surface.Caption = SurfaceCaption;
