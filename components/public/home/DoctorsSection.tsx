import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getHomepageDoctors } from "@/lib/public/homepage";
import { getDoctorsUrl } from "@/lib/public/urls";
import { applyCityToken, resolveHomepageLink } from "@/lib/public/homepage-settings";
import type { HomepageSectionOf } from "@/types/homepage-settings";
import { SectionHeader } from "@/components/public/shared/SectionHeader";
import { DoctorCarousel } from "./DoctorCarousel";

type DoctorsSectionProps = {
  /** The already-resolved city id from the root resolver (`null` on the nationwide `/` homepage) — never re-derived here. */
  currentCityId: number | null;
  /** City context for {city} / {home} in the section copy; null on the nationwide homepage. */
  cityName?: string | null;
  citySeoUrl?: string | null;
  content: HomepageSectionOf<"doctors">;
};

/**
 * Server Component: fetches the current city's active doctors (mixed
 * nationwide when there's no city context, same convention already used
 * by Specialities/Treatments) and hands them, as a public-safe DTO, to
 * the Client Component that needs interactivity (the marquee carousel).
 * Renders nothing when there are no active doctors — never an empty
 * shell, and never a duplicated card to "fill" the carousel.
 *
 * No speciality/sort filter UI: there is no public URL/query architecture
 * for filtering doctors today (confirmed: `getDoctorsUrl()` is a bare
 * `/doctors`, no query params defined anywhere in lib/public/urls.ts),
 * and building one would mean inventing new route/query capability outside
 * this section's scope — so per the "no non-functional dropdowns" rule,
 * none is added.
 */
export async function DoctorsSection({ currentCityId, cityName = null, citySeoUrl = null, content }: DoctorsSectionProps) {
  const doctors = await getHomepageDoctors(currentCityId, content.limit ?? undefined);

  if (doctors.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="doctors-heading" className="public-container py-16 sm:py-20 lg:py-24">
      <SectionHeader
        eyebrow={applyCityToken(content.eyebrow, cityName)}
        title={applyCityToken(content.title, cityName)}
        headingId="doctors-heading"
        description={applyCityToken(content.description, cityName) || undefined}
        action={
          <Link
            href={resolveHomepageLink(content.cta_url, { cityId: currentCityId, citySeoUrl }) ?? getDoctorsUrl()}
            className="group inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-(--public-primary) transition-colors hover:text-(--public-accent)"
          >
            {content.cta_label}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        }
      />

      <div className="mt-10 sm:mt-12">
        <DoctorCarousel doctors={doctors} />
      </div>
    </section>
  );
}
