import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/layout/PublicHeader";
import { PublicFooter } from "@/components/public/layout/PublicFooter";
import { HomepageSections } from "@/components/public/home/HomepageSections";
import { getPublishedHomepageSettings } from "@/lib/public/homepage-settings";
import { buildPublicMetadata } from "@/lib/public/seo";

// Every other public route is already dynamic; without this the homepage —
// and the navbar it renders — was prerendered at build time, so CMS changes
// (e.g. a new global treatment) would not show until the next rebuild.
export const dynamic = "force-dynamic";

/**
 * SEO from Homepage Management. Nothing set there = no page-level metadata,
 * so the site-wide defaults in `app/layout.tsx` apply exactly as before.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { seo_title, seo_description, seo_keywords } = await getPublishedHomepageSettings();

  if (!seo_title && !seo_description && !seo_keywords) {
    return {};
  }

  const keywords = seo_keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);

  const metadata = buildPublicMetadata({
    title: seo_title || "MediyaHealth",
    description: seo_description || undefined,
    canonicalPath: "/",
    keywords: keywords.length > 0 ? keywords : undefined,
  });

  return metadata;
}

/**
 * Nationwide homepage. No city context here (`currentCityId: null`), so
 * the header's city selector shows its neutral "Select City" state and
 * the Hero shows the banner chosen in Homepage Management (or, if none is
 * chosen, the highest-priority active banner across all cities — see
 * `components/public/home/HeroBanner.tsx`) rather than guessing a default city.
 */
export default async function HomePageRoute() {
  const settings = await getPublishedHomepageSettings();

  return (
    <>
      <PublicHeader currentCityId={null} />
      <main>
        <HomepageSections settings={settings} city={null} />
      </main>
      <PublicFooter currentCityId={null} />
    </>
  );
}
