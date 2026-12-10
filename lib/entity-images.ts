import { checkHeroImageDimensions, isValidHeroImageUrl, toHeroImageSrc, type HeroImageCheck } from "@/lib/hero-image";

/**
 * The three INDEPENDENT image types of a Speciality / Treatment (city and global alike):
 *
 *   Hero / Banner image   -> `hero_image`     the banner at the top of the detail page   (standard: lib/hero-image.ts)
 *   Content images        -> `content_images` ordered images INSIDE the page content     (this file)
 *   Speciality / Treatment icon -> `card_icon` small square icon for listing cards      (this file)
 *
 * They use three different columns, three different admin fields and three different public renderers; replacing one
 * never touches another, and none is ever used as a fallback for another. Pure module (admin + server + public).
 */

/** Recommended icon: a small square image (a transparent PNG or WebP works best). */
export const ICON_IMAGE = { width: 512, height: 512, aspectLabel: "1:1", minSide: 128, ratioTolerance: 0.15 } as const;
export const ICON_IMAGE_GUIDANCE = `Recommended: ${ICON_IMAGE.width} × ${ICON_IMAGE.height} px (square). A transparent PNG or WebP works best.`;

export const MAX_CONTENT_IMAGES = 10;
export const CONTENT_IMAGES_GUIDANCE = "Shown inside the page content, in the order below (not in the banner). Any size works; wide images look best.";

/** Warns (never blocks) when an icon is not roughly square or is very small. */
export function checkIconDimensions(width: number, height: number): HeroImageCheck {
  if (!width || !height) return { level: "ok", message: null };

  const notes: string[] = [];
  const ratio = width / height;
  if (Math.abs(ratio - 1) > ICON_IMAGE.ratioTolerance) {
    notes.push(`This icon is ${width} × ${height} px but icons should be square (${ICON_IMAGE.width} × ${ICON_IMAGE.height} px). It will be shown whole, with empty space around it.`);
  }
  if (Math.min(width, height) < ICON_IMAGE.minSide) {
    notes.push(`It is smaller than ${ICON_IMAGE.minSide} px, so it may look blurry.`);
  }
  return notes.length ? { level: "warn", message: notes.join(" ") } : { level: "ok", message: null };
}

/** An uploaded path (`/uploads/…`, no traversal) or a valid external https URL. */
export function isValidContentImage(value: string): boolean {
  const v = value.trim();
  if (!v || v.length > 500) return false;
  if (v.startsWith("/")) return !v.startsWith("//") && !v.includes("..") && /^\/uploads\/[A-Za-z0-9._\-/]+$/.test(v);
  return isValidHeroImageUrl(v);
}

/** Tolerant reader for the stored JSON (an array of strings): drops anything invalid, never throws. */
export function parseContentImages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const src = toHeroImageSrc(entry);
    if (src && !seen.has(src)) {
      seen.add(src);
      out.push(src);
    }
  }
  return out;
}

export { checkHeroImageDimensions };
