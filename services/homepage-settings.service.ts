import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getPublicCities } from "@/lib/public/cities";
import { storageProvider, type UploadInput } from "@/lib/storage";
import { getHomepageCustomIconsByIds } from "@/services/homepage-custom-icon.service";
import {
  cloneDefaultHomepageSettings,
  HOMEPAGE_UPLOAD_FOLDER,
  HOMEPAGE_UPLOAD_PATH_PATTERN,
  type HomepageAdminState,
  type HomepageSection,
  type HomepageSettings,
} from "@/types/homepage-settings";
import { updateHomepageSettingsSchema, type UpdateHomepageSettingsInput } from "@/validators/homepage-settings.validator";

export class HomepageBannerNotFoundError extends Error {
  constructor(id: number) {
    super(`Banner with id ${id} not found`);
    this.name = "HomepageBannerNotFoundError";
  }
}

export class HomepageIconAssetNotFoundError extends Error {
  constructor(id: number) {
    super(`Custom icon with id ${id} not found`);
    this.name = "HomepageIconAssetNotFoundError";
  }
}

export class HomepageNoDraftError extends Error {
  constructor() {
    super("There are no unpublished changes to publish");
    this.name = "HomepageNoDraftError";
  }
}

type Version = "draft" | "published";

type SettingsRow = {
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  hero_banner_id: number | null;
  content: unknown;
};

/**
 * Stored sections plus any section the stored copy predates (appended in
 * default order), so adding a section in a later release never invalidates
 * an already-saved homepage.
 */
function mergeSections(stored: unknown, defaults: HomepageSection[]): unknown[] {
  if (!Array.isArray(stored)) return defaults;

  const seen = new Set<string>();
  const kept: unknown[] = [];
  for (const entry of stored) {
    const key = (entry as { key?: unknown } | null)?.key;
    if (typeof key === "string" && !seen.has(key)) {
      seen.add(key);
      kept.push(entry);
    }
  }

  return [...kept, ...defaults.filter((section) => !seen.has(section.key))];
}

/**
 * `strict` (public site): invalid stored content throws so the caller logs it
 * and falls back deliberately. A missing row is the legitimate "never
 * customised" state and returns the built-in defaults. The admin editor reads
 * leniently so it can always open and repair a bad value.
 */
export function toHomepageSettings(row: SettingsRow | null, strict: boolean): HomepageSettings {
  const defaults = cloneDefaultHomepageSettings();
  if (!row) return defaults;

  const content = row.content && typeof row.content === "object" && !Array.isArray(row.content) ? (row.content as Record<string, unknown>) : {};

  const parsed = updateHomepageSettingsSchema.safeParse({
    seo_title: row.seo_title ?? "",
    seo_description: row.seo_description ?? "",
    seo_keywords: row.seo_keywords ?? "",
    hero_banner_id: row.hero_banner_id,
    wordmark: content.wordmark ?? defaults.wordmark,
    hero: mergeHero(content.hero, defaults.hero),
    sections: mergeSections(content.sections, defaults.sections),
  });

  if (parsed.success) return parsed.data;

  if (strict) throw new Error(`Stored homepage settings are invalid: ${JSON.stringify(parsed.error.issues)}`);
  console.error("Stored homepage settings are invalid, using defaults:", parsed.error.issues);
  return defaults;
}

/** Stored hero + defaults, so a copy saved before the image-source fields existed still loads (they take their defaults). */
function mergeHero(stored: unknown, defaults: HomepageSettings["hero"]): unknown {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return defaults;
  const hero = stored as Record<string, unknown>;
  const object = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

  return {
    ...defaults,
    ...hero,
    desktop_image: { ...defaults.desktop_image, ...object(hero.desktop_image) },
    mobile_image: { ...defaults.mobile_image, ...object(hero.mobile_image) },
  };
}

function toRowValues(settings: HomepageSettings) {
  return {
    seo_title: settings.seo_title || null,
    seo_description: settings.seo_description || null,
    seo_keywords: settings.seo_keywords || null,
    hero_banner_id: settings.hero_banner_id,
    content: { wordmark: settings.wordmark, hero: settings.hero, sections: settings.sections } as unknown as Prisma.InputJsonValue,
  };
}

async function findRow(version: Version) {
  return prisma.homepage_settings.findUnique({ where: { version } });
}

/** One stored version, or the defaults when it doesn't exist. */
export async function getStoredHomepageSettings(version: Version, options: { strict?: boolean } = {}): Promise<HomepageSettings> {
  return toHomepageSettings(await findRow(version), options.strict ?? false);
}

/** Working copy for the preview: unpublished draft, else what is published, else the defaults. */
export async function getDraftOrPublishedHomepageSettings(): Promise<HomepageSettings> {
  const draft = await findRow("draft");
  if (draft) return toHomepageSettings(draft, false);
  return toHomepageSettings(await findRow("published"), false);
}

export async function getHomepageAdminState(): Promise<HomepageAdminState> {
  const [draft, published, banners, cities] = await Promise.all([
    findRow("draft"),
    findRow("published"),
    prisma.banners.findMany({
      select: { id: true, banner_name: true, status: true, banner_image: true, mobile_banner_image: true, cities: { select: { city_name: true } } },
      orderBy: [{ status: "asc" }, { sorting_order: "asc" }, { id: "desc" }],
    }),
    getPublicCities(),
  ]);

  const settings = toHomepageSettings(draft ?? published, false);
  const draftDiffers = draft
    ? !published || JSON.stringify(settings) !== JSON.stringify(toHomepageSettings(published, false))
    : false;

  return {
    settings,
    source: draft ? "draft" : published ? "published" : "defaults",
    has_draft: draft !== null,
    has_published: published !== null,
    draft_differs: draftDiffers,
    banner_options: banners.map((banner) => ({
      id: banner.id,
      name: banner.banner_name,
      city_name: banner.cities.city_name,
      status: banner.status,
      image: banner.banner_image,
      mobile_image: banner.mobile_banner_image,
    })),
    preview_cities: cities.map((city) => ({ name: city.name, seo_url: city.seoUrl })),
  };
}

async function assertReferencesExist(settings: HomepageSettings): Promise<void> {
  if (settings.hero_banner_id !== null) {
    const banner = await prisma.banners.findUnique({ where: { id: settings.hero_banner_id }, select: { id: true } });
    if (!banner) throw new HomepageBannerNotFoundError(settings.hero_banner_id);
  }

  const mobileBannerId = settings.hero.mobile_image.banner_id;
  if (mobileBannerId !== null) {
    const banner = await prisma.banners.findUnique({ where: { id: mobileBannerId }, select: { id: true } });
    if (!banner) throw new HomepageBannerNotFoundError(mobileBannerId);
  }

  const customAssetIds = new Set<number>();
  for (const section of settings.sections) {
    if (section.key !== "why_choose") continue;
    for (const card of section.cards) {
      if (card.icon_key === null && card.icon?.type === "custom") customAssetIds.add(card.icon.assetId);
    }
  }

  if (customAssetIds.size > 0) {
    const found = new Set((await getHomepageCustomIconsByIds([...customAssetIds])).map((row) => row.id));
    const missing = [...customAssetIds].find((id) => !found.has(id));
    if (missing !== undefined) throw new HomepageIconAssetNotFoundError(missing);
  }
}

/**
 * Stores one hero image through the shared storage provider (the same one Banners and every other upload uses; the
 * file type/size rules are enforced by the shared multipart parser). Returns the stored path the draft then references.
 */
export async function uploadHomepageHeroImage(image: UploadInput): Promise<string> {
  return storageProvider.upload(image, HOMEPAGE_UPLOAD_FOLDER);
}

function uploadedPaths(settings: HomepageSettings | null): Set<string> {
  const paths = new Set<string>();
  for (const path of [settings?.hero.desktop_image.upload, settings?.hero.mobile_image.upload]) {
    if (path) paths.add(path);
  }
  return paths;
}

/**
 * Best-effort removal of uploaded hero images that no stored version references any more (replaced or removed
 * images). Only ever touches paths of our own upload folder/format, and never a file the other version still uses.
 */
async function deleteUnreferenced(candidates: Set<string>, stillUsed: Set<string>): Promise<void> {
  for (const path of candidates) {
    if (stillUsed.has(path) || !HOMEPAGE_UPLOAD_PATH_PATTERN.test(path)) continue;
    await storageProvider.delete(path).catch((error) => console.error("Failed to delete an unused homepage image:", error));
  }
}

/** Saves the working copy. Nothing the public sees changes until `publishHomepageDraft`. */
export async function saveHomepageDraft(data: UpdateHomepageSettingsInput): Promise<HomepageAdminState> {
  await assertReferencesExist(data);

  const [previousDraft, published] = await Promise.all([findRow("draft"), findRow("published")]);

  const values = toRowValues(data);
  await prisma.homepage_settings.upsert({
    where: { version: "draft" },
    create: { version: "draft", ...values },
    update: { ...values, updated_at: new Date() },
  });

  await deleteUnreferenced(
    uploadedPaths(previousDraft ? toHomepageSettings(previousDraft, false) : null),
    new Set([...uploadedPaths(data), ...uploadedPaths(published ? toHomepageSettings(published, false) : null)])
  );

  return getHomepageAdminState();
}

/**
 * Makes the saved draft the live homepage and removes the draft (a draft means
 * "unpublished changes"). Re-validated strictly first, so corrupt content can
 * never go live.
 */
export async function publishHomepageDraft(): Promise<HomepageAdminState> {
  let replaced = new Set<string>();
  let nowLive = new Set<string>();

  await prisma.$transaction(async (tx) => {
    const draft = await tx.homepage_settings.findUnique({ where: { version: "draft" } });
    if (!draft) throw new HomepageNoDraftError();

    const settings = toHomepageSettings(draft, true);
    await assertReferencesExist(settings);

    const previouslyPublished = await tx.homepage_settings.findUnique({ where: { version: "published" } });
    replaced = uploadedPaths(previouslyPublished ? toHomepageSettings(previouslyPublished, false) : null);
    nowLive = uploadedPaths(settings);

    const values = toRowValues(settings);
    await tx.homepage_settings.upsert({
      where: { version: "published" },
      create: { version: "published", ...values },
      update: { ...values, updated_at: new Date() },
    });
    await tx.homepage_settings.delete({ where: { version: "draft" } });
  });

  await deleteUnreferenced(replaced, nowLive);

  return getHomepageAdminState();
}

/** Throws away unpublished changes; the editor reloads from what is published (or the defaults). */
export async function discardHomepageDraft(): Promise<HomepageAdminState> {
  const [draft, published] = await Promise.all([findRow("draft"), findRow("published")]);
  await prisma.homepage_settings.deleteMany({ where: { version: "draft" } });

  await deleteUnreferenced(
    uploadedPaths(draft ? toHomepageSettings(draft, false) : null),
    uploadedPaths(published ? toHomepageSettings(published, false) : null)
  );

  return getHomepageAdminState();
}
