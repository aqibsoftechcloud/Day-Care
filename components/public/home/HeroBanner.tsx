import { prisma } from "@/lib/prisma";
import { getContactUsUrl, getDoctorsUrl } from "@/lib/public/urls";
import { getPublicCities } from "@/lib/public/cities";
import { resolveFooterHref } from "@/lib/public/footer";
import { applyCityToken, getPublishedHomepageSettings } from "@/lib/public/homepage-settings";
import { isValidFooterHref } from "@/validators/footer-settings.validator";
import { toHeroImageSrc } from "@/lib/hero-image";
import { HOMEPAGE_BRAND_NAME, type HeroImageConfig, type HomepageSettings } from "@/types/homepage-settings";
import { HeroBannerView, type HeroBannerData } from "./HeroBannerView";

interface HeroBannerProps {
  currentCityId: number | null;
  cityName?: string | null;
  /** The homepage content to render (the live one by default; the preview route passes the draft). */
  settings?: HomepageSettings;
}

/** The image a custom source (uploaded file or external URL) points at, or null when that source has nothing set. */
function customImageSrc(config: HeroImageConfig): string | null {
  if (config.source === "upload") return config.upload || null;
  if (config.source === "url") return config.url || null;
  return null;
}

export async function HeroBanner({ currentCityId, cityName, settings }: HeroBannerProps) {
  const homepage = settings ?? (await getPublishedHomepageSettings());
  const { hero } = homepage;
  const nationwide = currentCityId === null;

  // Custom hero images (an upload, an external URL, or a chosen banner) apply to the NATIONWIDE homepage only. City
  // homepages always use their own city's banner, so nothing configured here can leak an unrelated image onto a city page.
  const customDesktop = nationwide ? customImageSrc(hero.desktop_image) : null;
  const customMobile = nationwide ? customImageSrc(hero.mobile_image) : null;

  // A banner chosen in Homepage Management applies to the nationwide homepage only. If it is inactive (or was deleted)
  // the hero renders without an image rather than falling back to another city's banner.
  const selectedBannerId = nationwide ? homepage.hero_banner_id : null;
  // Mobile "existing banner": its mobile image, else its desktop image. Nothing chosen = fall back to the desktop image.
  const mobileBannerId = nationwide && hero.mobile_image.source === "banner" && customMobile === null ? hero.mobile_image.banner_id : null;

  let banner: HeroBannerData | null = null;
  // The banner's own link is validated and resolved here on the server (below); the raw admin-entered string is never sent to the client.
  let rawBannerUrl: string | null = null;
  let mobileBannerImage: string | null = null;

  try {
    // Skip the banner lookup entirely when a custom desktop image is in use (that source ignores banners).
    if (customDesktop === null) {
      const activeBanner = await prisma.banners.findFirst({
        where:
          selectedBannerId !== null
            ? { id: selectedBannerId, status: "active" }
            : {
                status: "active",
                // If on a city route, scope by city_id; if on nationwide route with no banner selected, do not filter by city (the original behavior)
                ...(currentCityId !== null ? { city_id: currentCityId } : {}),
              },
        orderBy: [
          { sorting_order: "asc" },
          { id: "desc" },
        ],
        select: {
          id: true,
          banner_name: true,
          banner_url: true,
          banner_image: true,
          mobile_banner_image: true,
        },
      });

      if (activeBanner) {
        rawBannerUrl = activeBanner.banner_url;
        banner = {
          id: activeBanner.id,
          name: activeBanner.banner_name,
          desktopImage: toHeroImageSrc(activeBanner.banner_image) ?? "",
          mobileImage: toHeroImageSrc(activeBanner.mobile_banner_image),
        };
      }
    }

    if (mobileBannerId !== null) {
      const mobileBanner = await prisma.banners.findFirst({
        where: { id: mobileBannerId, status: "active" },
        select: { banner_image: true, mobile_banner_image: true },
      });
      mobileBannerImage = mobileBanner ? toHeroImageSrc(mobileBanner.mobile_banner_image) ?? toHeroImageSrc(mobileBanner.banner_image) : null;
    }
  } catch (error) {
    console.error("[HeroBanner] Failed to fetch active banner:", error);
  }

  if (customDesktop !== null) {
    // A custom desktop image has no banner record: the heading/alt text come from the configured heading (else the brand), and there is no banner link.
    banner = { id: 0, name: applyCityToken(hero.heading, cityName) || HOMEPAGE_BRAND_NAME, desktopImage: customDesktop, mobileImage: null };
  }

  if (banner) {
    // Mobile precedence: its own custom image / chosen banner; else (desktop on a banner) that banner's own mobile image; else the desktop image (applied by the view).
    banner = { ...banner, mobileImage: customMobile ?? mobileBannerImage ?? banner.mobileImage };
  }

  const cities = currentCityId !== null ? await getPublicCities() : [];
  const linkContext = {
    homeHref: cities.find((city) => city.id === currentCityId)?.href ?? "/",
    contactHref: getContactUsUrl({ cityId: currentCityId }),
  };
  const resolveHref = (value: string, fallback: string) => (value ? resolveFooterHref(value, linkContext) : fallback);

  const bannerUrl = rawBannerUrl?.trim() ?? "";
  // The banner link is admin-entered free text — only ever rendered when it passes the same safe-link rules as every other CMS link.
  const bannerHref = bannerUrl && isValidFooterHref(bannerUrl) ? resolveFooterHref(bannerUrl, linkContext) : null;

  return (
    <HeroBannerView
      banner={banner}
      bannerHref={bannerHref}
      content={{
        eyebrow: applyCityToken(currentCityId !== null ? hero.city_eyebrow : hero.eyebrow, cityName),
        heading:
          applyCityToken(hero.heading, cityName) ||
          banner?.name ||
          (cityName ? `${HOMEPAGE_BRAND_NAME} in ${cityName}` : HOMEPAGE_BRAND_NAME),
        description: applyCityToken(hero.description, cityName),
        primaryLabel: hero.primary_label,
        primaryHref: resolveHref(hero.primary_url, getContactUsUrl()),
        secondaryLabel: hero.secondary_label,
        secondaryHref: resolveHref(hero.secondary_url, getDoctorsUrl()),
      }}
    />
  );
}
