"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { MapPinned } from "lucide-react";
import { getContactUsUrl, getSpecialitiesUrl, getTreatmentsUrl } from "@/lib/public/urls";
import type { PublicGlobalContentDetail } from "@/lib/public/global-content";
import { PublicBreadcrumb } from "@/components/public/shared/PublicBreadcrumb";
import { HeroBackground } from "@/components/public/shared/HeroBackground";
import { HeroShell } from "@/components/public/shared/HeroShell";

type GlobalHeroProps = {
  detail: PublicGlobalContentDetail;
};

/**
 * Hero for a Global Speciality / Global Treatment (the city-independent `/dcg/…` pages): breadcrumb, a kind badge,
 * the title, a short description and a "Book an Appointment" CTA. Rendered through the shared `HeroShell`, so its
 * height is the site-wide hero standard (app/globals.css `.hero-standard`, lib/hero-image.ts).
 *
 * `detail.heroImageUrl` (the Global content's own `hero_image` field — an upload or an external URL) is the full-bleed
 * background, cropped to the standard shape; with no image (or one that fails to load) the hero is the plain hero
 * colour. This hero is for Global content only: it never reads a city record, and city pages never render it.
 */
export function GlobalHero({ detail }: GlobalHeroProps) {
  const prefersReducedMotion = useReducedMotion();
  const kindLabel = detail.kind === "treatment" ? "Treatment" : "Speciality";

  const fadeUp = prefersReducedMotion ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 } };

  return (
    <HeroShell
      labelledBy="global-hero-heading"
      background={<HeroBackground desktopSrc={detail.heroImageUrl} overlay="strong" />}
      top={
        <PublicBreadcrumb
          tone="dark"
          items={[
            { label: "Home", href: "/" },
            detail.kind === "speciality"
              ? { label: "Specialities", href: getSpecialitiesUrl() }
              : { label: "Treatments", href: getTreatmentsUrl() },
            { label: detail.name },
          ]}
        />
      }
    >
      <motion.div {...fadeUp} transition={{ duration: 0.5, ease: "easeOut" }} className="w-full max-w-2xl lg:max-w-3xl">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold tracking-[0.2em] text-(--color-hero-eyebrow) uppercase">{kindLabel}</span>

          {detail.cities.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[0.6875rem] font-semibold tracking-wide text-white/80 uppercase">
              <MapPinned className="size-3.5 text-(--color-hero-eyebrow)" aria-hidden="true" />
              Available Across Multiple Cities
            </span>
          )}
        </div>

        <h1
          id="global-hero-heading"
          className="mt-3 line-clamp-3 text-3xl font-black tracking-tight text-(--color-hero-heading) sm:text-4xl lg:mt-2 lg:text-5xl"
        >
          {detail.name}
        </h1>

        {detail.shortDescription && (
          <p className="mt-3 line-clamp-3 max-w-xl text-base text-white/70 sm:text-lg lg:mt-3">{detail.shortDescription}</p>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-3 lg:mt-5">
          <Link
            href={getContactUsUrl({ treatment: detail.kind === "treatment" ? `global:${detail.id}` : null })}
            className="group inline-flex items-center gap-2 rounded-lg bg-(--color-cta-primary-bg) px-5 py-3 text-sm font-semibold text-(--color-cta-primary-text) transition-colors hover:bg-(--color-cta-primary-bg)/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--color-hero-background)"
          >
            Book an Appointment
          </Link>
        </div>
      </motion.div>
    </HeroShell>
  );
}
