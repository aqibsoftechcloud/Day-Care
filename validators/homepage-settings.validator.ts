import { z } from "zod";
import { isValidIconName } from "@/lib/icon-registry";
import { isValidHeroImageUrl } from "@/lib/hero-image";
import { isValidFooterHref } from "@/validators/footer-settings.validator";
import {
  HERO_IMAGE_SOURCES,
  HOMEPAGE_LIMIT_MAX,
  HOMEPAGE_UPLOAD_PATH_PATTERN,
  HOMEPAGE_SECTION_KEYS,
  MAX_HOSPITAL_BULLETS,
  MAX_WHY_CHOOSE_CARDS,
  WHY_CHOOSE_LEGACY_ICON_KEYS,
  type HomepageSettings,
} from "@/types/homepage-settings";

/** Plain text only — everything here is rendered as React text, never as HTML. */
const text = (max: number, label: string) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long (max ${max})`);
const optionalText = (max: number, label: string) => z.string().trim().max(max, `${label} is too long (max ${max})`);

/** `""` = "use the built-in destination"; otherwise a site path, #anchor, http(s)/mailto/tel URL or a {home}/{contact} token. */
const optionalHref = z
  .string()
  .trim()
  .max(500, "Link is too long (max 500)")
  .refine((value) => value === "" || isValidFooterHref(value), {
    message: "Use a /path, #anchor, https:// URL, mailto:, tel:, {home} or {contact}",
  });

const enabled = z.boolean();
const limit = (max: number) => z.number().int("Limit must be a whole number").min(1, "Limit must be at least 1").max(max, `Limit can be at most ${max}`).nullable();

const iconValueSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("lucide"), name: z.string().trim().min(1).refine(isValidIconName, "Unsupported icon") }),
  z.object({ type: z.literal("custom"), assetId: z.number().int().positive() }),
]);

export const whyChooseCardSchema = z
  .object({
    id: z.string().trim().min(1).max(64).regex(/^[a-z0-9][a-z0-9_-]*$/i, "Invalid card id"),
    title: text(100, "Card heading"),
    description: optionalText(300, "Card description"),
    enabled,
    icon_key: z.enum(WHY_CHOOSE_LEGACY_ICON_KEYS).nullable(),
    icon: iconValueSchema.nullable(),
  })
  .refine((card) => card.icon_key !== null || card.icon !== null, { message: "Choose an icon", path: ["icon"] });

const statsSection = z.object({
  key: z.literal("stats"),
  enabled,
  metrics: z.object({ specialities: z.boolean(), treatments: z.boolean(), doctors: z.boolean(), hospitals: z.boolean() }),
});

const specializedCareSection = z.object({
  key: z.literal("specialized_care"),
  enabled,
  title: text(200, "Heading"),
  description: optionalText(500, "Description"),
  tab_specialities: text(40, "Specialities tab label"),
  tab_treatments: text(40, "Treatments tab label"),
  limit: limit(HOMEPAGE_LIMIT_MAX.specialized_care),
});

const hospitalsSection = z.object({
  key: z.literal("hospitals"),
  enabled,
  eyebrow: text(100, "Eyebrow"),
  city_eyebrow: text(100, "City eyebrow"),
  // One optional line break is allowed in this heading (the original layout has one).
  title: z.string().trim().min(1, "Heading is required").max(200, "Heading is too long (max 200)").refine((v) => v.split("\n").length <= 2, "At most one line break"),
  description: optionalText(500, "Description"),
  bullets: z.array(text(100, "Bullet")).max(MAX_HOSPITAL_BULLETS, `At most ${MAX_HOSPITAL_BULLETS} bullets`),
  cta_label: text(60, "Button label"),
  cta_url: optionalHref,
  limit: limit(HOMEPAGE_LIMIT_MAX.hospitals),
});

const doctorsSection = z.object({
  key: z.literal("doctors"),
  enabled,
  eyebrow: text(100, "Eyebrow"),
  title: text(200, "Heading"),
  description: optionalText(500, "Description"),
  cta_label: text(60, "Button label"),
  cta_url: optionalHref,
  limit: limit(HOMEPAGE_LIMIT_MAX.doctors),
});

const whyChooseSection = z.object({
  key: z.literal("why_choose"),
  enabled,
  eyebrow: text(100, "Eyebrow"),
  title: text(200, "Heading"),
  description: optionalText(500, "Description"),
  cards: z.array(whyChooseCardSchema).max(MAX_WHY_CHOOSE_CARDS, `At most ${MAX_WHY_CHOOSE_CARDS} cards`),
});

const testimonialsSection = z.object({
  key: z.literal("testimonials"),
  enabled,
  title: text(200, "Heading"),
  tag: optionalText(60, "Tag line"),
  limit: limit(HOMEPAGE_LIMIT_MAX.testimonials),
});

const blogsSection = z.object({
  key: z.literal("blogs"),
  enabled,
  eyebrow: text(100, "Eyebrow"),
  title: text(200, "Heading"),
  description: optionalText(500, "Description"),
  limit: limit(HOMEPAGE_LIMIT_MAX.blogs),
});

const finalCtaSection = z.object({
  key: z.literal("final_cta"),
  enabled,
  title: text(200, "Heading"),
  description: optionalText(500, "Description"),
});

const locationsSection = z.object({
  key: z.literal("locations"),
  enabled,
  eyebrow: text(100, "Eyebrow"),
  title: text(200, "Heading"),
  description: optionalText(500, "Description"),
});

const faqSection = z.object({
  key: z.literal("faq"),
  enabled,
  eyebrow: text(100, "Eyebrow"),
  title: text(200, "Heading"),
  description: optionalText(500, "Description"),
  limit: limit(HOMEPAGE_LIMIT_MAX.faq),
});

export const homepageSectionSchema = z.discriminatedUnion("key", [
  statsSection,
  specializedCareSection,
  hospitalsSection,
  doctorsSection,
  whyChooseSection,
  testimonialsSection,
  blogsSection,
  finalCtaSection,
  locationsSection,
  faqSection,
]);

// The URL rule is shared with the other hero-image fields: see lib/hero-image.ts.
export { isValidHeroImageUrl };

const heroImageUrl = z
  .string()
  .trim()
  .max(500, "Image URL is too long (max 500)")
  .refine((value) => value === "" || isValidHeroImageUrl(value), { message: "Enter a valid https:// image URL" });

const heroUploadPath = z.string().regex(HOMEPAGE_UPLOAD_PATH_PATTERN, "Invalid uploaded image").nullable();

const heroDesktopImageSchema = z.object({
  source: z.enum(HERO_IMAGE_SOURCES),
  upload: heroUploadPath,
  url: heroImageUrl,
});

const heroMobileImageSchema = heroDesktopImageSchema.extend({
  banner_id: z.number().int().positive().nullable(),
});

export const homepageHeroSchema = z.object({
  eyebrow: text(100, "Eyebrow"),
  city_eyebrow: text(100, "City eyebrow"),
  heading: optionalText(200, "Heading"),
  description: optionalText(500, "Description"),
  primary_label: text(60, "Primary button label"),
  primary_url: optionalHref,
  secondary_label: text(60, "Secondary button label"),
  secondary_url: optionalHref,
  desktop_image: heroDesktopImageSchema,
  mobile_image: heroMobileImageSchema,
});

export const homepageWordmarkSchema = z.object({
  primary: text(40, "Wordmark text"),
  accent: optionalText(40, "Wordmark accent text"),
});

export const updateHomepageSettingsSchema = z
  .object({
    seo_title: optionalText(255, "SEO title"),
    seo_description: optionalText(500, "SEO description"),
    seo_keywords: optionalText(500, "SEO keywords"),
    hero_banner_id: z.number().int().positive().nullable(),
    wordmark: homepageWordmarkSchema,
    hero: homepageHeroSchema,
    sections: z.array(homepageSectionSchema).length(HOMEPAGE_SECTION_KEYS.length, "Every homepage section must be present"),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();

    value.sections.forEach((section, index) => {
      if (seen.has(section.key)) {
        ctx.addIssue({ code: "custom", message: `Duplicate section "${section.key}"`, path: ["sections", index] });
      }
      seen.add(section.key);
    });

    for (const key of HOMEPAGE_SECTION_KEYS) {
      if (!seen.has(key)) {
        ctx.addIssue({ code: "custom", message: `Missing section "${key}"`, path: ["sections"] });
      }
    }

    const cards = value.sections.find((s) => s.key === "why_choose");
    if (cards?.key === "why_choose") {
      const ids = new Set<string>();
      cards.cards.forEach((card, index) => {
        if (ids.has(card.id)) ctx.addIssue({ code: "custom", message: "Duplicate card id", path: ["sections", "why_choose", "cards", index, "id"] });
        ids.add(card.id);
      });
    }
  });

export type UpdateHomepageSettingsInput = z.infer<typeof updateHomepageSettingsSchema>;

/** Compile-time guarantee that the validated shape is exactly the shape the rest of the app uses. */
export type _HomepageSettingsShapeCheck = UpdateHomepageSettingsInput extends HomepageSettings ? (HomepageSettings extends UpdateHomepageSettingsInput ? true : never) : never;
