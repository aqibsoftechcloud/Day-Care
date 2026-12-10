"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { MapPin, UserRound } from "lucide-react";
import { AppointmentLeadForm } from "./AppointmentLeadForm";
import { HeroBackground } from "@/components/public/shared/HeroBackground";
import { HeroFormBand, HeroShell } from "@/components/public/shared/HeroShell";

export type HeroBannerData = {
  id: number;
  name: string;
  desktopImage: string;
  mobileImage: string | null;
};

/** Fully resolved on the server (tokens applied, links resolved) — this client component only renders it. */
export type HeroContent = {
  eyebrow: string;
  heading: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
};

interface HeroBannerViewProps {
  banner: HeroBannerData | null;
  content: HeroContent;
  /** Optional destination of the banner itself (the Banners module's link). When set, the background image area is clickable. */
  bannerHref?: string | null;
}

/**
 * The homepage / city-homepage hero: a full-bleed CMS image as the background with the text and the consultation
 * card on top. It renders through the shared `HeroShell`, so its height is the site-wide hero standard (see
 * app/globals.css `.hero-standard` and lib/hero-image.ts) — it no longer sets its own heights. On screens narrower
 * than `lg` the consultation card sits directly below the hero (`HeroFormBand`) so the hero keeps the standard height.
 *
 * The shell's root `<section>` carries `data-hero-sentinel` — `HeaderVisibilityProvider` observes it to derive the
 * navbar states.
 */
export function HeroBannerView({ banner, content, bannerHref = null }: HeroBannerViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const { heading, eyebrow } = content;
  // Only when a banner link is set: let clicks pass through the content wrapper to the link beneath it, and keep the text/form blocks themselves interactive.
  const contentLayer = bannerHref ? "pointer-events-auto" : "";

  const fadeUp = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0 },
      };

  return (
    <>
      <HeroShell
        labelledBy="hero-heading"
        headerSentinel
        clickThrough={Boolean(bannerHref)}
        background={
          <>
            <HeroBackground desktopSrc={banner?.desktopImage} mobileSrc={banner?.mobileImage} alt={banner?.name} overlay="light" />
            {bannerHref && (
              <Link
                href={bannerHref}
                aria-label={banner?.name || heading}
                className="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
              />
            )}
          </>
        }
      >
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
          {/* ---------------- Left: eyebrow / heading / description / CTA ---------------- */}
          <motion.div {...fadeUp} transition={{ duration: 0.5, ease: "easeOut" }} className={contentLayer || undefined}>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              <MapPin className="size-3.5 text-(--color-hero-eyebrow)" aria-hidden="true" />
              {eyebrow}
            </span>

            <h1
              id="hero-heading"
              className="mt-5 line-clamp-3 max-w-xl text-[2.25rem] leading-[1.1] font-black tracking-tight text-balance text-(--color-hero-heading) sm:text-5xl lg:text-[3.25rem]"
            >
              {heading}
            </h1>

            {content.description && <p className="mt-5 line-clamp-3 max-w-md text-base text-white/85 sm:text-lg">{content.description}</p>}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={content.primaryHref}
                className="inline-flex items-center justify-center rounded-lg bg-(--color-cta-primary-bg) px-6 py-3 text-sm font-semibold text-(--color-cta-primary-text) transition-colors hover:bg-(--color-cta-primary-bg)/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--color-hero-background)"
              >
                {content.primaryLabel}
              </Link>
              <Link
                href={content.secondaryHref}
                className="inline-flex items-center gap-2 rounded-lg border border-(--color-cta-secondary-border)/70 px-6 py-3 text-sm font-semibold text-(--color-cta-secondary-text) transition-colors hover:bg-white hover:text-(--color-hero-background) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--color-hero-background)"
              >
                <UserRound className="size-4" aria-hidden="true" />
                {content.secondaryLabel}
              </Link>
            </div>
          </motion.div>

          {/* ---------------- Right: consultation card (from lg; below the hero on smaller screens) ---------------- */}
          <motion.div
            id="hero-consultation-form"
            initial={prefersReducedMotion ? undefined : { opacity: 0, y: 24 }}
            animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut", delay: 0.15 }}
            className={`hidden scroll-mt-28 lg:block lg:justify-self-end ${contentLayer}`}
          >
            <div className="w-full lg:w-90 xl:w-100">
              <AppointmentLeadForm />
            </div>
          </motion.div>
        </div>
      </HeroShell>

      <HeroFormBand id="hero-consultation-form-mobile">
        <AppointmentLeadForm />
      </HeroFormBand>
    </>
  );
}
