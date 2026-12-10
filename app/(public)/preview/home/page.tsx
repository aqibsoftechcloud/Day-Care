import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/authorization";
import { getPublicCities } from "@/lib/public/cities";
import { getDraftOrPublishedHomepageSettings } from "@/services/homepage-settings.service";
import { PublicHeader } from "@/components/public/layout/PublicHeader";
import { PublicFooter } from "@/components/public/layout/PublicFooter";
import { HomepageSections } from "@/components/public/home/HomepageSections";

export const dynamic = "force-dynamic";

// Never indexed, never cached: this renders unpublished content.
export const metadata: Metadata = {
  title: "Homepage preview",
  robots: { index: false, follow: false },
};

type HomepagePreviewProps = { searchParams: Promise<{ city?: string }> };

/**
 * Admin-only preview of the homepage DRAFT (Admin → Homepage Management →
 * Preview). Renders through the exact same `HomepageSections` + header + footer
 * as the live site, so what you see is what publishing will produce. Requires
 * the `homepage-management.view` permission server-side; everyone else gets a
 * plain 404 (the route's existence is not revealed). `?city=<seo_url>` previews
 * that city's homepage instead of the nationwide one.
 */
export default async function HomepagePreviewRoute({ searchParams }: HomepagePreviewProps) {
  try {
    await requirePermission("homepage-management", "view");
  } catch {
    notFound();
  }

  const { city: citySeoUrl } = await searchParams;
  const [settings, cities] = await Promise.all([getDraftOrPublishedHomepageSettings(), getPublicCities()]);
  const city = citySeoUrl ? cities.find((candidate) => candidate.seoUrl === citySeoUrl) ?? null : null;

  if (citySeoUrl && !city) {
    notFound();
  }

  return (
    <>
      <div className="bg-amber-100 px-4 py-2 text-center text-xs font-semibold text-amber-900">
        Preview of unpublished changes{city ? ` — ${city.name} homepage` : " — nationwide homepage"}. Visitors do not see this page.
      </div>
      <PublicHeader currentCityId={city?.id ?? null} wordmark={settings.wordmark} />
      <main>
        <HomepageSections settings={settings} city={city ? { id: city.id, name: city.name, seoUrl: city.seoUrl } : null} />
      </main>
      <PublicFooter currentCityId={city?.id ?? null} />
    </>
  );
}
