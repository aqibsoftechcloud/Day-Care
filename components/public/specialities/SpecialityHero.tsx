"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";

import { getCityUrl, getContactUsUrl, getCitySpecialitiesUrl } from "@/lib/public/urls";
import type { PublicSpecialityDetail } from "@/lib/public/specialities";
import { AppointmentLeadForm } from "@/components/public/home/AppointmentLeadForm";
import { PublicBreadcrumb } from "@/components/public/shared/PublicBreadcrumb";
import { HeroBackground } from "@/components/public/shared/HeroBackground";
import { HeroFormBand, HeroShell } from "@/components/public/shared/HeroShell";

type SpecialityHeroProps = {
  detail: PublicSpecialityDetail;
};

/**
 * City speciality hero: breadcrumb + title + the real appointment form. Rendered through the shared `HeroShell`, so
 * its height is the site-wide hero standard (see app/globals.css `.hero-standard`, lib/hero-image.ts).
 *
 * `detail.heroImageUrl` (the speciality's own `hero_image` — an upload or an external URL, never `card_icon`,
 * which is only for listing cards) is the full-bleed background, cropped to the standard shape. With no image (or one
 * that fails to load) the hero is the plain hero colour.
 *
 * The form sits in the right column from `lg`; on smaller screens it is rendered directly below the hero
 * (`HeroFormBand`) so the hero keeps the standard height. The "Book an Appointment" button anchors to whichever
 * instance is visible. "Home" links to this speciality's own city home, since everything on the page is inside that
 * city's context.
 */
export function SpecialityHero({ detail }: SpecialityHeroProps) {
  const prefersReducedMotion = useReducedMotion();
  // The call button needs ONE unambiguous number: exactly one hospital (with a phone), otherwise no button.
  const singleHospitalPhone = detail.hospitals.length === 1 ? detail.hospitals[0].phoneNumber : null;

  const fadeUp = prefersReducedMotion
    ? {}
    : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 } };

  return (
    <>
      <HeroShell
        labelledBy="speciality-hero-heading"
        background={<HeroBackground desktopSrc={detail.heroImageUrl} overlay="strong" />}
        top={
          <PublicBreadcrumb
            tone="dark"
            items={[
              { label: "Home", href: "/" },
              { label: detail.cityName, href: getCityUrl(detail.citySeoUrl) },
              { label: "Specialities", href: getCitySpecialitiesUrl(detail.citySeoUrl) },
              { label: detail.name },
            ]}
          />
        }
      >
        <motion.div
          {...fadeUp}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]"
        >
          <div>
            <span className="text-xs font-bold tracking-[0.2em] text-(--color-hero-eyebrow) uppercase">{detail.name}</span>
            <h1 id="speciality-hero-heading" className="mt-3 line-clamp-3 text-3xl font-black tracking-tight text-(--color-hero-heading) sm:text-4xl lg:text-5xl">
              {detail.name}
            </h1>
            {detail.shortDescription && (
              <p className="mt-4 line-clamp-3 max-w-xl text-base text-white/70 sm:text-lg">{detail.shortDescription}</p>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={getContactUsUrl({ cityId: detail.cityId })}
                className="group inline-flex items-center gap-2 rounded-lg bg-(--color-cta-primary-bg) px-5 py-3 text-sm font-semibold text-(--color-cta-primary-text) transition-colors hover:bg-(--color-cta-primary-bg)/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--color-hero-background)"
              >
                Book an Appointment
              </Link>
              {/* Real hospital phone number only (hospitals.phone_number) — never a fabricated or generic number. Shown ONLY when exactly one hospital offers this speciality; with several, there is no single number to call, so the button is hidden. */}
              {singleHospitalPhone && (
                <a
                  href={`tel:${singleHospitalPhone}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-(--color-cta-secondary-border)/20 px-5 py-3 text-sm font-semibold text-(--color-cta-secondary-text) transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--color-hero-background)"
                >
                  Call {singleHospitalPhone}
                </a>
              )}
            </div>
          </div>

          <div id="speciality-appointment-form" className="hidden w-full max-w-md scroll-mt-24 lg:block lg:justify-self-end">
            <AppointmentLeadForm />
          </div>
        </motion.div>
      </HeroShell>

      <HeroFormBand id="speciality-appointment-form-mobile">
        <AppointmentLeadForm />
      </HeroFormBand>
    </>
  );
}
