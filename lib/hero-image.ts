/**
 * THE hero image standard — one place to change it.
 *
 * Every banner-style hero on the public site (homepage, city homepages, speciality / treatment / global detail pages,
 * CMS page hero sections) renders its image the same way, and every admin hero-image field shows the same guidance.
 * The matching HEIGHT standard lives in `app/globals.css` (`--hero-height-*`, `.hero-standard`) — keep the two in step:
 * the desktop height equals the recommended image height.
 *
 * Pure module (no server-only imports): used by the admin UI, the validators and the public components.
 */

export const HERO_IMAGE = {
  /** Recommended desktop hero image, in pixels. */
  width: 1920,
  height: 600,
  /** Human-readable ratio shown to administrators (1920 / 600 = 3.2). */
  aspectLabel: "16:5",
  aspectRatio: 1920 / 600,
  /** Every hero crops its image around this point (never stretches it): horizontally centred, biased upward to keep faces/headlines in frame. */
  objectPosition: "center 30%",
  /** How far the ratio may deviate before the admin gets a warning (12 %). Uploads are never blocked. */
  ratioTolerance: 0.12,
  /** Below this width a desktop hero image looks soft on large screens. */
  minWidth: 1280,
} as const;

/** The guidance line shown next to every desktop hero image field. */
export const HERO_IMAGE_GUIDANCE = `Recommended: ${HERO_IMAGE.width} × ${HERO_IMAGE.height} px (${HERO_IMAGE.aspectLabel}). Other sizes are cropped to fit, never stretched.`;

/**
 * An external hero image URL is loaded by the VISITOR'S browser (never fetched by this server). https only (the site's
 * CSP allows https images), no embedded credentials, and a real hostname — not localhost or an IP literal.
 */
export function isValidHeroImageUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return false;
  // IPv4 / IPv6 literals
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) return false;
  return true;
}

/**
 * What a stored hero image value can be: a same-origin upload path (`/uploads/…`) or a valid external https URL.
 * Anything else is treated as "no image" (never passed to the page as an untrusted source).
 */
export function toHeroImageSrc(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  return isValidHeroImageUrl(trimmed) ? trimmed : null;
}

export type HeroImageCheck = { level: "ok" | "warn"; message: string | null };

/**
 * Compares an image's pixel size with the standard. Returns a warning (never an error — uploads are not blocked)
 * explaining that the image will be cropped and/or may look soft.
 */
export function checkHeroImageDimensions(width: number, height: number): HeroImageCheck {
  if (!width || !height) return { level: "ok", message: null };

  const ratio = width / height;
  const deviation = Math.abs(ratio - HERO_IMAGE.aspectRatio) / HERO_IMAGE.aspectRatio;
  const notes: string[] = [];

  if (deviation > HERO_IMAGE.ratioTolerance) {
    notes.push(
      `This image is ${width} × ${height} px (about ${ratio.toFixed(2)}:1) but the standard is ${HERO_IMAGE.width} × ${HERO_IMAGE.height} px (${HERO_IMAGE.aspectLabel}). It will be cropped to fit the hero — keep important parts near the centre.`
    );
  }

  if (width < HERO_IMAGE.minWidth) {
    notes.push(`It is narrower than ${HERO_IMAGE.minWidth} px, so it may look soft on large screens.`);
  }

  return notes.length > 0 ? { level: "warn", message: notes.join(" ") } : { level: "ok", message: null };
}
