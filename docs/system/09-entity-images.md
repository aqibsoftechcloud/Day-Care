# 09 — Speciality / Treatment images: Hero, Content and Icon

> Part of the [System Audit](../SYSTEM_AUDIT.md). Added 2026-11-24. Applies to **City Specialities, City Treatments, Global Specialities and Global Treatments** alike.

## 1. The rule

Every Speciality and Treatment has **three completely independent images**. They have their own database column, their own admin field, their own API field and their own public renderer. Changing one never changes another, and none is ever used as a fallback for another.

| | Hero / Banner image | Content images | Speciality / Treatment icon |
|---|---|---|---|
| Admin field | **Hero / Banner Image** | **Content Images** | **Speciality Icon** / **Treatment Icon** |
| Column | `hero_image` `VARCHAR(500)` | `content_images` `JSON` (ordered array of strings) | `card_icon` `VARCHAR(500)` (existing) |
| Count | 1 | 0 – 10, ordered | 1 |
| Sources | upload · https URL | upload · https URL (add, reorder, remove) | upload · https URL |
| Recommended | 1920 × 600 px, 16:5 (cropped, never stretched) | any size; wide images look best | 512 × 512 px, square; transparent PNG or WebP |
| Warning (never blocks) | size/ratio differs from the hero standard | — | not roughly square, or smaller than 128 px |
| API field (multipart) | `hero_image` — file · `https://…` · `""` = remove · absent = unchanged | `content_images` — one JSON text field (`["/uploads/…","https://…"]`), `[]` = clear, absent = unchanged | `card_icon` — same contract as `hero_image` |
| Public: where | The standard hero (`HeroShell` + `HeroBackground`) only | Inside the page content: city speciality Overview (first image in the side panel, the rest in a grid under the text), city treatment "medical illustration" block under the Overview, Global pages directly after the description | Listing cards, homepage Specialized Care tabs, related-treatment cards, hospital treatment chips |
| Never shown | in the content or on cards | in the hero or on cards | in the hero or in the content |

Never any automatic fallback: no hero → plain hero colour (not the first content image); no icon → the card's default glyph (not the hero); no content images → no image block.

## 2. Database and the migration of existing images

Migration `20261125100000_add_hero_and_content_images` adds `hero_image` and `content_images` to `specialities`, `treatments`, `global_specialities` and `global_treatments`, then **copies** (never moves) the legacy values:

| Table | Legacy column (kept, now unused) | → `hero_image` | → `content_images` | Why |
|---|---|---|---|---|
| `specialities` | `speciality_logo` | copy | `[speciality_logo]` | the old image was the hero **and** the Overview side image |
| `treatments` | `speciality_logo` | — (stays `NULL`) | `[speciality_logo]` | the old "Hero Image" was only ever shown as a content illustration — the reported mix-up |
| `global_specialities` | `image` | copy | — | it was only the hero |
| `global_treatments` | `image` | copy | — | it was only the hero |

- Nothing was moved, overwritten or deleted: every legacy value, every `card_icon` and every uploaded file is untouched (verified on the dev database: 4/4 city specialities, 4/4 city treatments, 6/6 + 2/2 global rows copied; 15 card icons unchanged).
- Existing city treatments therefore keep showing their old image **in the page content** (as before) and have **no banner image** until an admin uploads one. This is deliberate: the old image is not silently promoted to a banner.
- Rollback is safe: the old code reads the legacy columns, which are still intact.
- The app no longer reads or writes the legacy columns (DB-12). Dropping them is an optional later cleanup.
- Deployment: run `prisma migrate deploy` **before** releasing this code.

## 3. How the code maps

| Layer | Hero | Content images | Icon |
|---|---|---|---|
| Prisma | `*.hero_image` | `*.content_images` | `*.card_icon` |
| Validators | (file/URL part, resolved in the controller) | `validators/content-images.validator.ts` → `contentImagesSchema` (JSON → ≤ 10 × upload path or https URL, de-duplicated) added to the four create schemas | (file/URL part) |
| Controllers | `resolveHeroImageField(…, "hero_image")` | parsed by the schema | `resolveHeroImageField(…, "card_icon")` (the icon now accepts a URL too) |
| Services | `storeImageInput` → `hero_image` | `content_images` (normalised by `parseContentImages`) | `storeImageInput` → `card_icon` |
| File cleanup | `lib/storage/referenced-images.ts` → `deleteUploadIfUnreferenced` after every replace/remove, for **all three** fields | same | same |
| Types / API wrappers | `hero_image`, `HeroImageInput` | `content_images: string[]` (`CreateXInput`, sent as one JSON field) | `card_icon`, `HeroImageInput` |
| Admin UI | `HeroImageField` | `ContentImagesField` (uploads through the module's existing `section-image` endpoint — no second upload system) | `HeroImageField guidance="icon"` |
| Public DTO | `heroImageUrl` | `contentImages` | listing DTOs' `imageUrl` (icon only) |
| Public components | `SpecialityHero`, `TreatmentHero`, `GlobalHero` → `HeroBackground` | `SpecialityOverview`, `TreatmentMedicalIllustration`, `GlobalContent` → `ContentImages` | `SpecialityCard`, `TreatmentCard`, `SpecializedCareTabs`, … |

Shared pure helpers: `lib/entity-images.ts` (icon guidance/check, `MAX_CONTENT_IMAGES`, `isValidContentImage`, `parseContentImages`), `lib/hero-image.ts` (hero standard, URL rules, `toHeroImageSrc`).

**Reference-aware deletion.** One uploaded file can legitimately be referenced twice (after the migration, `hero_image` and `content_images[0]` of a city speciality share a file, and the legacy column still points at it). `deleteUploadIfUnreferenced` checks every image column of all four tables (including the legacy ones) before deleting, so replacing the hero never deletes a file a content image, an icon or a legacy column still uses. A file is removed only when nothing references it.

## 4. Global vs City

Images belong to the record they are set on. The four tables are separate; a City record's image fields are never read from, copied from or written to its linked Global record, and the public pages read only the record they render (tested: a City speciality linked to a Global speciality with all three images shows none of them; setting the City images leaves the Global images unchanged, and vice-versa). No Global → City fallback exists and none was added.

## 5. What an admin sees

Each of the four forms has one clearly separated block of three fields — **Hero / Banner Image** (with the 1920 × 600 guidance and a size warning), **Content Images** (list with preview, move up/down, remove; add by upload or URL; max 10), and **Speciality / Treatment Icon** (square guidance and a small preview). The three fields use three different state variables and three different request fields.

## 6. Tests

| Command | What it proves |
|---|---|
| `npm run test:images` | For all four kinds: hero only in the banner; several content images only in the content area, in order; icon only on listing cards; replacing the hero / a content image / the icon leaves the other two unchanged; URLs and uploads; removal; validation (bad URL, `javascript:`, path traversal, non-JSON, > 10 images) changes nothing; unsafe stored JSON is never rendered; Global and City independent with no fallback; a file shared by two fields is kept until unreferenced; existing (backfilled) records still show their image in the hero |
| `npm run test:hero` | The hero standard (heights, URL rules, hero API) — field names updated to `hero_image` |

## 7. Known limits

- SVG icons cannot be uploaded through these forms (CMS-09).
- Content images are uploaded when chosen, so cancelling the form leaves unused files (CMS-10, DB-09).
- Legacy columns remain in the schema (DB-12).
