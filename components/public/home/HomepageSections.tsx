import { HeroBanner } from "@/components/public/home/HeroBanner";
import { TrustStatsSection } from "@/components/public/home/TrustStatsSection";
import { SpecializedCareSection } from "@/components/public/home/SpecializedCareSection";
import { HospitalsSection } from "@/components/public/home/HospitalsSection";
import { DoctorsSection } from "@/components/public/home/DoctorsSection";
import { WhyChooseDcsSection } from "@/components/public/home/WhyChooseDcsSection";
import { ReviewsSection } from "@/components/public/home/ReviewsSection";
import { BlogsSection } from "@/components/public/home/BlogsSection";
import { HomepageConsultationSection } from "@/components/public/home/HomepageConsultationSection";
import { OurLocationsSection } from "@/components/public/home/OurLocationsSection";
import { FAQSection } from "@/components/public/home/FAQSection";
import type { HomepageSettings } from "@/types/homepage-settings";

type HomepageSectionsProps = {
  settings: HomepageSettings;
  /** `null` on the nationwide `/` homepage; the resolved city on `/{city}`. */
  city: { id: number; name: string; seoUrl: string } | null;
};

/**
 * The homepage body, shared by the nationwide `/` page, every `/{city}` page
 * and the admin preview: the Hero first (always), then the sections Homepage
 * Management has enabled, in the order it saved. Each section still fetches
 * its own items from its own module — this only decides WHICH sections render,
 * IN WHAT ORDER, with WHAT copy.
 */
export function HomepageSections({ settings, city }: HomepageSectionsProps) {
  const cityId = city?.id ?? null;
  const cityName = city?.name ?? null;
  const citySeoUrl = city?.seoUrl ?? null;

  return (
    <>
      <HeroBanner currentCityId={cityId} cityName={cityName} settings={settings} />
      {settings.sections.map((section) => {
        if (!section.enabled) return null;

        switch (section.key) {
          case "stats":
            return <TrustStatsSection key={section.key} currentCityId={cityId} content={section} />;
          case "specialized_care":
            return <SpecializedCareSection key={section.key} currentCityId={cityId} content={section} />;
          case "hospitals":
            return <HospitalsSection key={section.key} currentCityId={cityId} cityName={cityName} citySeoUrl={citySeoUrl} content={section} />;
          case "doctors":
            return <DoctorsSection key={section.key} currentCityId={cityId} cityName={cityName} citySeoUrl={citySeoUrl} content={section} />;
          case "why_choose":
            return <WhyChooseDcsSection key={section.key} currentCityId={cityId} cityName={cityName} content={section} />;
          case "testimonials":
            return <ReviewsSection key={section.key} cityName={cityName} content={section} />;
          case "blogs":
            return <BlogsSection key={section.key} currentCityId={cityId} cityName={cityName} content={section} />;
          case "final_cta":
            return <HomepageConsultationSection key={section.key} cityName={cityName} content={section} />;
          case "locations":
            return <OurLocationsSection key={section.key} cityName={cityName} content={section} />;
          case "faq":
            return <FAQSection key={section.key} cityName={cityName} content={section} />;
        }
      })}
    </>
  );
}
