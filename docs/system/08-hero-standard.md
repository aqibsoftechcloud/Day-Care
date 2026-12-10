# 08 — Hero Standard

> Part of the [System Audit](../SYSTEM_AUDIT.md). Implemented 2026-11-24 (decisions D-16 … D-20). **Read this before touching any hero, hero image field or hero height.** Keep it in step with `lib/hero-image.ts`, `app/globals.css` and `components/public/shared/Hero*.tsx`.

## 1. The standard

| Item | Value | Defined in |
|---|---|---|
| Recommended desktop hero image | **1920 × 600 px**, aspect ratio **16:5** (3.2 : 1) | `lib/hero-image.ts` → `HERO_IMAGE` |
| Hero height — desktop (≥ 1024 px, Tailwind `lg`) | **600 px** (exact; equals the recommended image height) | `app/globals.css` → `--hero-height-desktop` |
| Hero height — tablet (768–1023 px, `md`) | **520 px** (exact) | `--hero-height-tablet` |
| Hero height — mobile (< 768 px) | **480 px minimum** (grows only if the text cannot fit; headings and descriptions are line-clamped to 3 lines so it normally stays 480 px) | `--hero-height-mobile` |
| Image rendering | `object-fit: cover`, focal point `center 30%` — cropped, never stretched or distorted | `HERO_IMAGE.objectPosition`, `HeroBackground` |
| Size mismatch | Non-blocking warning (ratio deviates > 12 % or width < 1280 px); uploads are never rejected for size | `checkHeroImageDimensions` |
| Overlay (text legibility) | Two variants: `light` (homepage/city — lets the photo read) and `strong` (detail pages) | `HeroBackground` |

The heights are defined **once** (CSS variables + the `.hero-standard` class). To change them, edit only those three variables (and keep the desktop value equal to `HERO_IMAGE.height`, and the expected values in `tests/hero/hero-layout.test.mjs`).

## 2. Components

| File | Role |
|---|---|
| `components/public/shared/HeroShell.tsx` | The single banner-hero layout: standard height, background slot, optional top row (breadcrumb), vertically centred content. Also exports `HeroFormBand` (see §4). |
| `components/public/shared/HeroBackground.tsx` | The single hero background: desktop + optional mobile image, standard crop, overlay, external-URL support (unoptimised), broken-image fallback. |
| `lib/hero-image.ts` | The image standard, `isValidHeroImageUrl`, `toHeroImageSrc` (upload path or https URL, else null), `checkHeroImageDimensions`. Pure — used by admin, validators and public code. |
| `app/globals.css` | `--hero-height-*` and `.hero-standard`. |
| `components/admin/HeroImageField.tsx` | The single admin field for a hero image (see §5). |

## 3. Which pages use it

Heights measured in a real browser (Chromium) on 2026-11-24, desktop 1920/1280/1024 · tablet 768 · mobile 390.

| Page / route | Component | Before (desktop → mobile) | After |
|---|---|---|---|
| Global homepage `/` | `HeroBannerView` | 720 → 971 px | **600 / 520 / 480** ✅ |
| City homepages `/{city}` (Hyderabad, Mumbai) | `HeroBannerView` (same component) | 720 → 971 px | **600 / 520 / 480** ✅ |
| City speciality detail `/{city}/specialities/{slug}` | `SpecialityHero` | 587 → 801 px | **600 / 520 / 480** ✅ |
| City treatment detail `/{city}/treatments/{slug}` | `TreatmentHero` | 500 → 420 px | **600 / 520 / 480** ✅ |
| Global speciality `/dcg/speciality/{slug}` | `GlobalHero` | 471 → 465 px | **600 / 520 / 480** ✅ |
| Global treatment `/dcg/treatment/{slug}` | `GlobalHero` | 471 → 465 px | **600 / 520 / 480** ✅ |
| CMS pages with a hero section `/{slug}` | `PageHeroSection` | 672 → 573 px | **600 / 520 / 480** ✅ |

All seven page types report identical heights at every breakpoint (automated: `npm run test:hero:layout`, which also asserts there is no horizontal scrolling).

### Exceptions (not standardised — see the issues)

| Page | Why | Issue |
|---|---|---|
| Doctor detail (`DoctorHero`, 405 → 647 px) | A profile header: a portrait card beside the text, not a banner. No banner image field exists on doctors. | FE-08 |
| Hospital detail (`HospitalHero`, 604 → 1148 px) | A card image (16:9 / 21:9) beside the text and the lead form; hospital image is a URL-only field. | FE-08 |
| Blog detail (`BlogHero`, 600 → 989 px) | Title, author and a featured-image card beside the form. | FE-08 |
| Listing pages (doctors, hospitals, specialities, treatments, blogs, search) and `/contact-us` | They have **no hero** — a plain title block. Nothing to standardise; a hero would need a new image source. | FE-09 |
| City treatment hero | Standard height but no background image **by design**: the treatment's image is shown in the page content (Medical Illustration). | FE-11 |

## 4. Responsive behaviour

- Heights per breakpoint are in §1; the hero content is vertically centred between the optional breadcrumb row and the bottom.
- The homepage, city homepage and speciality heroes contain the lead form. It is ~440 px tall, so it sits **inside the hero from `lg`** (right column) and **directly below the hero below `lg`** (`HeroFormBand`, same background colour) — otherwise the hero grew to 900–1100 px on tablet/mobile. Two instances of the form are mounted (one hidden by CSS); anchors: `#hero-consultation-form` / `#hero-consultation-form-mobile`, `#speciality-appointment-form` / `#speciality-appointment-form-mobile` (FE-10).
- Headings and descriptions are line-clamped (3 lines) so content never overflows the fixed height. The homepage banner link (clickable hero background) is preserved and still passes clicks through to the buttons and form.

## 5. CMS: hero image fields

Every hero image field has the same two sources — **Upload image** or **Image URL** — a preview, replace/remove, and (for full-width heroes) the guidance line *"Recommended: 1920 × 600 px (16:5). Other sizes are cropped to fit, never stretched."* plus a non-blocking warning when the previewed image differs.

| Where the admin sets it | Field (column) | Sources | Size guidance / warning | Shown on |
|---|---|---|---|---|
| Banners → Banner Image | `banners.banner_image` (required) | upload · URL | ✅ desktop | Homepage / city homepage hero |
| Banners → Mobile Banner Image | `banners.mobile_banner_image` (optional, can be removed) | upload · URL | none (decision pending, CMS-08) | Same hero on phones; falls back to the desktop image |
| Homepage Management → Hero images | `homepage_settings.content.hero.desktop_image / mobile_image` | upload · URL · existing banner | ✅ desktop | **Global** homepage only |
| Specialities → Hero / Banner Image | `specialities.hero_image` | upload · URL | ✅ | City speciality hero |
| Global Specialities → Hero / Banner Image | `global_specialities.hero_image` | upload · URL | ✅ | Global speciality hero |
| Global Treatments → Hero / Banner Image | `global_treatments.hero_image` | upload · URL | ✅ | Global treatment hero |
| Treatments → Hero / Banner Image | `treatments.hero_image` | upload · URL (removable) | ✅ | City treatment hero (it used to show no image; its old image is now a separate content image — see [09](09-entity-images.md)) |
| Pages → hero section → Hero Image | `page_sections.content.image` | upload · URL | ✅ | CMS page hero |

### How it works (so it is not rebuilt differently next time)
- **No new columns or tables.** The same column holds an `/uploads/…` path or an `https://` URL (DB-11).
- **API contract (multipart):** the hero field is a file part (upload), a text part with an `https://` URL, an empty text part (`""` = remove), or absent (= unchanged). Resolved by `lib/upload/hero-image-field.ts` → `resolveHeroImageField`; stored by `lib/storage/image-input.ts` → `storeImageInput` (uploads through the shared `storageProvider`, a URL is stored as-is). The banner's desktop image can be replaced but never removed; an invalid value returns 400 and changes nothing.
- **Validation:** `isValidHeroImageUrl` — https only, a real hostname, no `localhost`/IP/`.local`/`.internal`, no embedded credentials, ≤ 500 characters. Upload type/size rules are the existing ones (JPG/PNG/WEBP/GIF, ≤ 5 MB), checked in the browser for instant feedback and again on the server. A CMS page hero `image` must be an upload path or a valid https URL (`validators/page-section.validator.ts`).
- **Cleanup:** replacing or removing an upload deletes the old file (`StorageProvider.delete` ignores anything that is not an `/uploads/` path, so URL values need no special case).
- **Public rendering:** hero readers use `toHeroImageSrc` (an upload path or a valid https URL, anything else = no image); external images are rendered unoptimised by the visitor's browser; a broken image falls back to the hero colour. Speciality / Treatment listing cards read their own `card_icon` column with the same helper (see [09-entity-images.md](09-entity-images.md)); the other hero image columns are read only by heroes.
- **Admin form state:** switching between Upload and URL never loses the other value; the submit value is a `File`, a URL string, `null` (remove) or `undefined` (unchanged) — see `heroImageSubmitValue`.

## 6. Global and City separation

The standard changed **presentation only**. No record, scope, ownership or relationship was merged or altered, and no Global/City business logic changed:

- A **Global** hero (global speciality/treatment pages, the nationwide homepage) is rendered from Global sources only; a **City** hero (city homepage, city speciality/treatment pages) from that city's own records. The custom hero images set in Homepage Management apply to the nationwide homepage only; a banner chosen there never appears on a city page (tested: `tests/homepage/*`).
- The shared components take their image as a prop; they never read a city or fall back between Global and City.
- **Open consequence (not changed, per instruction): GC-08** — with nothing configured, the nationwide homepage's *automatic* hero pick still uses the lowest sort-order active banner of **any** city. Configure the nationwide hero explicitly (upload / URL / selected banner) to avoid it; the permanent fix depends on GC-01/GC-02 (Banners have no Global scope).

## 7. Tests

| Command | What it proves |
|---|---|
| `npm run test:hero:unit` | The standard values; URL validation; `toHeroImageSrc`; the dimension warning rules |
| `npm run test:hero:api` | Banners, Specialities, Treatments, Global Specialities/Treatments and CMS page heroes: URL / upload / replace / remove, invalid values rejected, old files cleaned up, unsafe stored values never rendered, the standard hero in the HTML (needs the dev server + DB) |
| `npm run test:hero:layout` | Every standard hero is exactly 600 / 520 / 480 px at the five tested widths on Global and City pages, with no horizontal overflow (needs Playwright's Chromium) |
| `npm run test:hero` | All three, in order |

## 8. Changing the standard

1. Heights: edit `--hero-height-*` in `app/globals.css`; update `tests/hero/hero-layout.test.mjs` and §1 here.
2. Image size/ratio/tolerance/focal point: edit `HERO_IMAGE` in `lib/hero-image.ts` (the admin guidance and warnings follow automatically); update §1 here and the unit test.
3. A new banner-style hero: build it with `HeroShell` + `HeroBackground` — never set a height, a background image or an object-position in the page component. Add its image field with `HeroImageField`, resolve it with `toHeroImageSrc`, and add the page to the table in §3 and to `tests/hero/hero-layout.test.mjs`.
