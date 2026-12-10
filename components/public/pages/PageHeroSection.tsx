"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PublicHeroSection } from "@/lib/public/page-sections";
import { HeroBackground } from "@/components/public/shared/HeroBackground";
import { HeroShell } from "@/components/public/shared/HeroShell";

const isExternalUrl = (url: string) => /^https?:\/\//i.test(url);

/**
 * The "hero" section type of a CMS page. Rendered through the shared `HeroShell`: the same height as every other hero
 * (app/globals.css `.hero-standard`) and the same full-bleed, cover-cropped background (`section.imageUrl` — an upload
 * or an external URL; plain hero colour when empty or broken).
 */
export function PageHeroSection({ section }: { section: PublicHeroSection }) {
  return (
    <HeroShell
      labelledBy={`page-hero-${section.id}`}
      background={<HeroBackground desktopSrc={section.imageUrl} alt={section.title} overlay="strong" />}
    >
      <div className="w-full max-w-2xl lg:max-w-3xl">
        <h1 id={`page-hero-${section.id}`} className="line-clamp-3 text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
          {section.title}
        </h1>
        {section.subtitle && <p className="mt-4 line-clamp-3 max-w-xl text-base text-white/70 sm:text-lg">{section.subtitle}</p>}
        {section.ctaText && section.ctaUrl && (
          <div className="mt-7">
            {isExternalUrl(section.ctaUrl) ? (
              <a
                href={section.ctaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2 rounded-lg bg-(--public-accent) px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-(--public-accent)/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--public-primary)"
              >
                {section.ctaText}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </a>
            ) : (
              <Link
                href={section.ctaUrl}
                className="group inline-flex items-center gap-2 rounded-lg bg-(--public-accent) px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-(--public-accent)/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--public-primary)"
              >
                {section.ctaText}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </div>
    </HeroShell>
  );
}
