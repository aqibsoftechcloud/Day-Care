import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCachedRootSlugResolution } from "@/lib/public/root-resolver";
import { getGenericPageUrl } from "@/lib/public/urls";
import { buildPublicMetadata } from "@/lib/public/seo";
import { PublicHeader } from "@/components/public/layout/PublicHeader";
import { PublicFooter } from "@/components/public/layout/PublicFooter";
import { HomepageSections } from "@/components/public/home/HomepageSections";
import { getPublishedHomepageSettings } from "@/lib/public/homepage-settings";
import { GenericPageBody } from "@/components/public/pages/GenericPageBody";
import { PublicBreadcrumb } from "@/components/public/shared/PublicBreadcrumb";

type RootSlugPageProps = { params: Promise<{ rootSlug: string }> };

/**
 * Only the generic-Page branch gets real metadata here — the city
 * branch had none before this change and still has none now (returning
 * `{}` preserves that exactly), since building city-page SEO is a
 * separate, unrelated concern outside this fix's scope.
 */
export async function generateMetadata({ params }: RootSlugPageProps): Promise<Metadata> {
  const { rootSlug } = await params;
  const resolution = await getCachedRootSlugResolution(rootSlug);

  if (!resolution || resolution.type !== "page") {
    return {};
  }

  const page = resolution.data;

  return buildPublicMetadata({
    title: page.meta_title?.trim() || page.title,
    description: page.meta_description?.trim() || undefined,
    canonicalPath: getGenericPageUrl(page.seo_url),
  });
}

export default async function RootSlugPageRoute({ params }: RootSlugPageProps) {
  const { rootSlug } = await params;
  const resolution = await getCachedRootSlugResolution(rootSlug);

  if (!resolution) {
    notFound();
  }

  // Resolve currentCityId based on whether resolution is a city or a city-linked page
  const isCity = resolution.type === "city";
  // Only city homepages render the homepage sections; generic pages skip the settings read entirely.
  const homepageSettings = isCity ? await getPublishedHomepageSettings() : null;
  const currentCityId = isCity
    ? resolution.data.id
    : resolution.data.city_id ?? null;

  return (
    <>
      {/* Solid, sticky navbar from first paint on city homepages too (same as every other page) - no transparent/glass-over-hero state. */}
      <PublicHeader currentCityId={currentCityId} />
      <main>
        {isCity ? (
          <HomepageSections
            settings={homepageSettings!}
            city={{ id: resolution.data.id, name: resolution.data.city_name, seoUrl: resolution.data.seo_url }}
          />
        ) : (
          <>
            <PublicBreadcrumb
              className="public-container pt-4 pb-1"
              items={[{ label: "Home", href: "/" }, { label: resolution.data.title }]}
            />
            <GenericPageBody page={resolution.data} />
          </>
        )}
      </main>
      <PublicFooter currentCityId={currentCityId} />
    </>
  );
}