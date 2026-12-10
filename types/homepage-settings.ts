import type { HomepageIconValue } from "@/types/homepage-icon-settings";

/**
 * Homepage Management CMS — everything on the homepage that is TEXT, LINKS,
 * VISIBILITY, ORDER or a DISPLAY LIMIT. The items themselves (doctors,
 * hospitals, blogs, testimonials, FAQs, cities, specialities, treatments),
 * hero images (Banners) and icons (Homepage Icons) stay in their own modules.
 *
 * `DEFAULT_HOMEPAGE_SETTINGS` is the original, previously hardcoded homepage:
 * with nothing saved the site renders exactly as it always did.
 */

export const HOMEPAGE_BRAND_NAME = "MediyaHealth";

/** Replaced with the city name on city pages (and "your city" on the nationwide homepage). */
export const HOMEPAGE_CITY_TOKEN = "{city}";

/** Order here is the default order on the page (the Hero is always first and is not reorderable). */
export const HOMEPAGE_SECTION_KEYS = [
  "stats",
  "specialized_care",
  "hospitals",
  "doctors",
  "why_choose",
  "testimonials",
  "blogs",
  "final_cta",
  "locations",
  "faq",
] as const;

export type HomepageSectionKey = (typeof HOMEPAGE_SECTION_KEYS)[number];

export const HOMEPAGE_SECTION_LABELS: Record<HomepageSectionKey, string> = {
  stats: "Statistics",
  specialized_care: "Specialized Care",
  hospitals: "Hospitals",
  doctors: "Doctors",
  why_choose: "Why Choose Us",
  testimonials: "Testimonials",
  blogs: "Blogs",
  final_cta: "Final Consultation CTA",
  locations: "Our Locations",
  faq: "FAQ",
};

/** Where each section's items are managed — shown in the admin UI so nobody looks for them here. */
export const HOMEPAGE_SECTION_SOURCES: Record<HomepageSectionKey, { label: string; href: string } | null> = {
  stats: null,
  specialized_care: { label: "Global Specialities / Global Treatments", href: "/dcs-panel/global-specialities" },
  hospitals: { label: "Hospitals", href: "/dcs-panel/hospitals" },
  doctors: { label: "Doctors", href: "/dcs-panel/doctors" },
  why_choose: { label: "Homepage Icons", href: "/dcs-panel/homepage-icons" },
  testimonials: { label: "Testimonials", href: "/dcs-panel/testimonials" },
  blogs: { label: "Blogs", href: "/dcs-panel/blogs" },
  final_cta: { label: "Consultation Form Settings", href: "/dcs-panel/consultation-form-settings" },
  locations: { label: "Cities", href: "/dcs-panel/cities" },
  faq: { label: "General FAQs", href: "/dcs-panel/general-faqs" },
};

/** Max items each list-style section may show (`null` limit = the section's original built-in count). */
export const HOMEPAGE_LIMIT_MAX = {
  specialized_care: 11,
  hospitals: 12,
  doctors: 12,
  testimonials: 12,
  blogs: 12,
  faq: 20,
} as const;

export const HOMEPAGE_STATS_METRIC_KEYS = ["specialities", "treatments", "doctors", "hospitals"] as const;
export type HomepageStatsMetricKey = (typeof HOMEPAGE_STATS_METRIC_KEYS)[number];

/** The four built-in Why Choose cards read their icon from the Homepage Icons module under these keys (global + per-city overrides). */
export const WHY_CHOOSE_LEGACY_ICON_KEYS = [
  "why_verified_specialists",
  "why_associated_hospitals",
  "why_transparent_process",
  "why_patient_first_support",
] as const;
export type WhyChooseLegacyIconKey = (typeof WHY_CHOOSE_LEGACY_ICON_KEYS)[number];

export const MAX_WHY_CHOOSE_CARDS = 12;
export const MAX_HOSPITAL_BULLETS = 6;

export type WhyChooseCard = {
  /** Stable identifier (React key) — never shown. */
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  /** Built-in cards: icon comes from Homepage Icons (so existing global/per-city overrides keep working). */
  icon_key: WhyChooseLegacyIconKey | null;
  /** New cards: their own icon (Lucide name or an uploaded Homepage Icons asset). Used only when `icon_key` is null. */
  icon: HomepageIconValue | null;
};

type SectionCommon = { enabled: boolean };
type SectionText = { eyebrow: string; title: string; description: string };
/** Empty `cta_url` = the section's own built-in destination (city-aware). */
type SectionCta = { cta_label: string; cta_url: string };

export type StatsSection = SectionCommon & { key: "stats"; metrics: Record<HomepageStatsMetricKey, boolean> };
export type SpecializedCareSection = SectionCommon & {
  key: "specialized_care";
  title: string;
  description: string;
  tab_specialities: string;
  tab_treatments: string;
  limit: number | null;
};
export type HospitalsSection = SectionCommon &
  SectionText &
  SectionCta & {
    key: "hospitals";
    /** Eyebrow on city pages ({city} available). `eyebrow` is the nationwide one. */
    city_eyebrow: string;
    bullets: string[];
    limit: number | null;
  };
export type DoctorsSection = SectionCommon & SectionText & SectionCta & { key: "doctors"; limit: number | null };
export type WhyChooseSection = SectionCommon & SectionText & { key: "why_choose"; cards: WhyChooseCard[] };
export type TestimonialsSection = SectionCommon & { key: "testimonials"; title: string; tag: string; limit: number | null };
export type BlogsSection = SectionCommon & SectionText & { key: "blogs"; limit: number | null };
export type FinalCtaSection = SectionCommon & { key: "final_cta"; title: string; description: string };
export type LocationsSection = SectionCommon & SectionText & { key: "locations" };
export type FaqSection = SectionCommon & SectionText & { key: "faq"; limit: number | null };

export type HomepageSection =
  | StatsSection
  | SpecializedCareSection
  | HospitalsSection
  | DoctorsSection
  | WhyChooseSection
  | TestimonialsSection
  | BlogsSection
  | FinalCtaSection
  | LocationsSection
  | FaqSection;

export type HomepageSectionOf<K extends HomepageSectionKey> = Extract<HomepageSection, { key: K }>;

/** Where a hero image comes from. Only the selected source is used; the other two stay saved so switching never loses them. */
export const HERO_IMAGE_SOURCES = ["upload", "url", "banner"] as const;
export type HeroImageSourceKind = (typeof HERO_IMAGE_SOURCES)[number];

/** Uploaded hero images live in this storage folder (the shared `storageProvider`, same as Banners). */
export const HOMEPAGE_UPLOAD_FOLDER = "homepage";
export const HOMEPAGE_UPLOAD_PATH_PATTERN = /^\/uploads\/homepage\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$/;

export type HeroImageConfig = {
  source: HeroImageSourceKind;
  /** Stored path of an uploaded image (`/uploads/homepage/…`), or null. */
  upload: string | null;
  /** External https image URL, or "". */
  url: string;
};

/**
 * Desktop: the "banner" source is `HomepageSettings.hero_banner_id` (a real foreign key). Mobile: `banner_id` here —
 * the banner whose mobile image (else its desktop image) is used. null = nothing chosen = fall back to the desktop image.
 */
export type HeroMobileImageConfig = HeroImageConfig & { banner_id: number | null };

export type HomepageHero = {
  /** Nationwide homepage pill. */
  eyebrow: string;
  /** City homepage pill ({city} available). */
  city_eyebrow: string;
  /** Empty = the selected banner's name, else the brand ("MediyaHealth in {city}" on city pages). */
  heading: string;
  description: string;
  primary_label: string;
  /** Empty = the built-in destination (Contact Us). */
  primary_url: string;
  secondary_label: string;
  /** Empty = the built-in destination (Doctors). */
  secondary_url: string;
  desktop_image: HeroImageConfig;
  mobile_image: HeroMobileImageConfig;
};

/** The header wordmark, rendered two-tone (`primary` + accent-coloured `accent`) with no gap between them. */
export type HomepageWordmark = { primary: string; accent: string };

export type HomepageSettings = {
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
  /** A Banners row used as the NATIONWIDE hero background. null = the original automatic pick. City homepages always use their own city's banner. */
  hero_banner_id: number | null;
  wordmark: HomepageWordmark;
  hero: HomepageHero;
  /** Every section exactly once, in display order. */
  sections: HomepageSection[];
};

export type HomepageSettingsSource = "draft" | "published" | "defaults";

export type HomepageBannerOption = {
  id: number;
  name: string;
  city_name: string;
  status: "active" | "inactive";
  /** Stored image paths, for the admin previews. */
  image: string;
  mobile_image: string | null;
};
export type HomepagePreviewCity = { name: string; seo_url: string };

/** What the admin GET returns: the working copy plus enough context to render the editor. */
export type HomepageAdminState = {
  settings: HomepageSettings;
  /** Which stored version `settings` was loaded from. */
  source: HomepageSettingsSource;
  has_draft: boolean;
  has_published: boolean;
  /** True when the draft differs from what is published (or nothing is published yet). */
  draft_differs: boolean;
  banner_options: HomepageBannerOption[];
  preview_cities: HomepagePreviewCity[];
};

export const DEFAULT_WHY_CHOOSE_CARDS: WhyChooseCard[] = [
  {
    id: "verified-specialists",
    title: "Verified Specialists",
    description: "Every doctor and hospital listed is reviewed and published through our own admin team, not scraped from elsewhere.",
    enabled: true,
    icon_key: "why_verified_specialists",
    icon: null,
  },
  {
    id: "associated-hospitals",
    title: "Associated Hospitals",
    description: "Care delivered through our network of associated hospitals, close to where you live.",
    enabled: true,
    icon_key: "why_associated_hospitals",
    icon: null,
  },
  {
    id: "transparent-process",
    title: "Transparent Process",
    description: "Clear information about your speciality, treatment, and care team before you ever step in for a consultation.",
    enabled: true,
    icon_key: "why_transparent_process",
    icon: null,
  },
  {
    id: "patient-first-support",
    title: "Patient-First Support",
    description: "Share your details once and our team follows up to help you take the next step, at no cost to you.",
    enabled: true,
    icon_key: "why_patient_first_support",
    icon: null,
  },
];

export const DEFAULT_HOMEPAGE_SETTINGS: HomepageSettings = {
  seo_title: "",
  seo_description: "",
  seo_keywords: "",
  hero_banner_id: null,
  wordmark: { primary: "MEDIYA", accent: "HEALTH" },
  hero: {
    eyebrow: "Available Across Multiple Cities",
    city_eyebrow: "{city}",
    heading: "",
    description: "Book a free consultation and our care team will call you back to confirm your appointment.",
    primary_label: "Book FREE Consultation",
    primary_url: "",
    secondary_label: "Find a Doctor",
    secondary_url: "",
    // Same behaviour as before images were configurable here: the banner (selected below, else the automatic pick).
    desktop_image: { source: "banner", upload: null, url: "" },
    mobile_image: { source: "banner", upload: null, url: "", banner_id: null },
  },
  sections: [
    { key: "stats", enabled: true, metrics: { specialities: true, treatments: true, doctors: true, hospitals: true } },
    {
      key: "specialized_care",
      enabled: true,
      title: "Explore Care That Fits Your Needs",
      description: "Browse our specialities and treatments to find the care that's right for you.",
      tab_specialities: "Specialities",
      tab_treatments: "Treatments",
      limit: null,
    },
    {
      key: "hospitals",
      enabled: true,
      eyebrow: "Our Hospital Network",
      city_eyebrow: "Hospitals in {city}",
      title: "Hospitals You Can\nCount On",
      description: `Explore hospitals associated with ${HOMEPAGE_BRAND_NAME} and access care closer to you.`,
      bullets: ["Associated Hospitals", "Specialist Facilities", "Quality Care"],
      cta_label: "Explore All Hospitals",
      cta_url: "",
      limit: null,
    },
    {
      key: "doctors",
      enabled: true,
      eyebrow: "Our Doctors",
      title: "Meet Our Specialists",
      description: `Find experienced doctors and specialists available through ${HOMEPAGE_BRAND_NAME}.`,
      cta_label: "View All Doctors",
      cta_url: "",
      limit: null,
    },
    {
      key: "why_choose",
      enabled: true,
      eyebrow: "Why Choose Us",
      title: `Why Choose ${HOMEPAGE_BRAND_NAME}`,
      description: "A simpler way to find verified specialists and associated hospitals, built around your care.",
      cards: DEFAULT_WHY_CHOOSE_CARDS,
    },
    { key: "testimonials", enabled: true, title: "What our patients have to say", tag: "#gratitude", limit: null },
    {
      key: "blogs",
      enabled: true,
      eyebrow: "Medical Insights",
      title: `Latest from ${HOMEPAGE_BRAND_NAME}`,
      description: "Helpful information about treatments, procedures, recovery and healthcare.",
      limit: null,
    },
    {
      key: "final_cta",
      enabled: true,
      title: "Ready to Take the Next Step?",
      description:
        "Tell us a little about what you need, and our care team will follow up to help you find the right specialist and hospital.",
    },
    {
      key: "locations",
      enabled: true,
      eyebrow: "Our Locations",
      title: `Find ${HOMEPAGE_BRAND_NAME} Near You`,
      description: "We currently serve the following cities — each with its own associated hospitals, specialists, and treatments.",
    },
    {
      key: "faq",
      enabled: true,
      eyebrow: "Frequently Asked Questions",
      title: "Everything You Need to Know",
      description: "Find answers to common questions about day care procedures, appointments and recovery.",
      limit: null,
    },
  ],
};

export function cloneDefaultHomepageSettings(): HomepageSettings {
  return JSON.parse(JSON.stringify(DEFAULT_HOMEPAGE_SETTINGS)) as HomepageSettings;
}
