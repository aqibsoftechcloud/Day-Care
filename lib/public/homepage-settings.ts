import { cache } from "react";
import { getStoredHomepageSettings } from "@/services/homepage-settings.service";
import { resolveFooterHref } from "@/lib/public/footer";
import { getCityUrl, getContactUsUrl } from "@/lib/public/urls";
import {
  cloneDefaultHomepageSettings,
  HOMEPAGE_CITY_TOKEN,
  type HomepageSectionKey,
  type HomepageSectionOf,
  type HomepageSettings,
} from "@/types/homepage-settings";

/**
 * The LIVE homepage content. Read strictly: if the stored copy can't be read
 * (DB error or invalid stored JSON) the public site must not go down with it,
 * so this logs the real error and renders the built-in defaults — the
 * original homepage. Cached per request (the header wordmark and the homepage
 * both read it), same convention as the other `lib/public/*` resolvers.
 */
export const getPublishedHomepageSettings = cache(async (): Promise<HomepageSettings> => {
  try {
    return await getStoredHomepageSettings("published", { strict: true });
  } catch (error) {
    console.error("Failed to load the published homepage settings, rendering the default homepage:", error);
    return cloneDefaultHomepageSettings();
  }
});

/** `{city}` -> the city's name on city pages, "your city" on the nationwide homepage. */
export function applyCityToken(value: string, cityName: string | null | undefined): string {
  return value.split(HOMEPAGE_CITY_TOKEN).join(cityName?.trim() || "your city");
}

/** The settings for one section (every section always exists after validation/merge). */
export function getSection<K extends HomepageSectionKey>(settings: HomepageSettings, key: K): HomepageSectionOf<K> {
  const section = settings.sections.find((candidate) => candidate.key === key);
  if (!section) throw new Error(`Homepage section "${key}" is missing`);
  return section as HomepageSectionOf<K>;
}

/**
 * A CMS-entered section link, resolved like footer links ({home} / {contact}
 * tokens, city-aware). Returns null for an empty value so the caller uses the
 * section's own built-in destination.
 */
export function resolveHomepageLink(value: string, context: { cityId: number | null; citySeoUrl: string | null }): string | null {
  const href = value.trim();
  if (!href) return null;

  return resolveFooterHref(href, {
    homeHref: context.citySeoUrl ? getCityUrl(context.citySeoUrl) : "/",
    contactHref: getContactUsUrl({ cityId: context.cityId }),
  });
}
