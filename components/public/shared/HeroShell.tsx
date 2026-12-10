import type { ReactNode } from "react";

type HeroShellProps = {
  /** id of the page's `<h1>` inside the hero. */
  labelledBy: string;
  /** Usually `<HeroBackground … />`; omitted for a plain-colour hero. */
  background?: ReactNode;
  /** Optional top row (breadcrumb) rendered above the main content. */
  top?: ReactNode;
  /** Lets the header observe this hero (homepage only — see HeaderVisibilityContext). */
  headerSentinel?: boolean;
  /** Lets clicks pass through the content area to a link placed in `background` (the homepage banner link); callers re-enable pointer events on their own blocks. */
  clickThrough?: boolean;
  children: ReactNode;
};

/**
 * THE banner-style hero layout. Every hero that is a banner (homepage, city homepage, speciality, treatment and
 * global detail pages, CMS page hero sections) renders through this component, so they all share:
 *   - the same height at the same breakpoint (`.hero-standard`, defined once in app/globals.css),
 *   - the same background treatment (`HeroBackground`, 1920 × 600 / 16:5 standard, cover-cropped, never stretched),
 *   - the same vertical rhythm: optional top row, then the main content vertically centred in the remaining space.
 *
 * Content inside must fit the standard height; headings and descriptions are line-clamped by the callers for that
 * reason. A lead form that would not fit on small screens is rendered by the caller BELOW the hero instead
 * (see `HeroFormBand`).
 */
export function HeroShell({ labelledBy, background, top, headerSentinel = false, clickThrough = false, children }: HeroShellProps) {
  const passThrough = clickThrough ? " pointer-events-none" : "";
  return (
    <section
      data-hero="standard"
      data-hero-sentinel={headerSentinel ? "true" : undefined}
      aria-labelledby={labelledBy}
      className="hero-standard relative isolate flex w-full flex-col overflow-hidden bg-(--color-hero-background)"
    >
      {background}
      {top && <div className={`public-container relative z-10 w-full shrink-0 pt-4${passThrough}`}>{top}</div>}
      <div className={`public-container relative z-10 flex min-h-0 w-full flex-1 items-center py-8 lg:py-10${passThrough}`}>{children}</div>
    </section>
  );
}

/**
 * Where a hero's lead form goes on screens narrower than `lg`: directly under the hero, on the hero's background
 * colour, so the hero itself keeps the standard height. From `lg` the form sits inside the hero instead.
 */
export function HeroFormBand({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <div className="bg-(--color-hero-background) pb-10 lg:hidden">
      <div className="public-container">
        <div id={id} className="mx-auto w-full max-w-md scroll-mt-24">
          {children}
        </div>
      </div>
    </div>
  );
}
