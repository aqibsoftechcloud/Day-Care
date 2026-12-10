import Link from "next/link";

import { getCityUrl, getContactUsUrl, getCityTreatmentsUrl } from "@/lib/public/urls";
import type { PublicTreatmentDetail } from "@/lib/public/treatments";
import { PublicBreadcrumb } from "@/components/public/shared/PublicBreadcrumb";
import { HeroShell } from "@/components/public/shared/HeroShell";
import { HeroBackground } from "@/components/public/shared/HeroBackground";

type TreatmentHeroProps = {
  detail: PublicTreatmentDetail;
};

/**
 * City treatment hero. Rendered through the shared `HeroShell`, so its height is the site-wide hero standard
 * (app/globals.css `.hero-standard`) — identical to the speciality, global and homepage heroes.
 *
 * Its background is the treatment's own Hero / Banner image (`treatments.hero_image`, an upload or an external URL),
 * cropped to the standard shape; with none set it is the plain hero colour. Content images (`content_images`) are
 * shown further down the page and never here.
 *
 * The appointment form is NOT rendered in this hero: `TreatmentDetailPage.tsx` renders it once as a sticky overlay
 * (id `treatment-appointment-form`) that visually occupies the right-hand side, so the text column is capped
 * (`max-w-2xl lg:max-w-3xl`) to leave that space.
 */
export function TreatmentHero({ detail }: TreatmentHeroProps) {
  return (
    <HeroShell
      labelledBy="treatment-hero-heading"
      background={<HeroBackground desktopSrc={detail.heroImageUrl} overlay="strong" />}
      top={
        <PublicBreadcrumb
          tone="dark"
          items={[
            { label: "Home", href: "/" },
            { label: detail.cityName, href: getCityUrl(detail.citySeoUrl) },
            { label: "Treatments", href: getCityTreatmentsUrl(detail.citySeoUrl) },
            { label: detail.name },
          ]}
        />
      }
    >
      <div className="w-full max-w-2xl lg:max-w-3xl">
        <span className="text-xs font-bold tracking-[0.2em] text-(--color-hero-eyebrow) uppercase">{detail.specialityName}</span>
        <h1 id="treatment-hero-heading" className="mt-3 line-clamp-3 text-3xl font-black tracking-tight text-(--color-hero-heading) sm:text-4xl lg:text-[2.75rem]">
          {detail.name}
        </h1>
        {detail.shortDescription && <p className="mt-4 line-clamp-3 max-w-xl text-base text-white/70 sm:text-lg">{detail.shortDescription}</p>}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href={getContactUsUrl({ cityId: detail.cityId, treatment: `city:${detail.id}` })}
            className="group inline-flex items-center gap-2 rounded-lg bg-(--color-cta-primary-bg) px-5 py-3 text-sm font-semibold text-(--color-cta-primary-text) transition-colors hover:bg-(--color-cta-primary-bg)/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--color-hero-background)"
          >
            Book an Appointment
          </Link>
          <span className="text-sm text-white/50">{detail.cityName}</span>
        </div>
      </div>
    </HeroShell>
  );
}
