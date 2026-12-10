# 02 — Database Documentation

> Part of the [System Audit](../SYSTEM_AUDIT.md). Source of truth: `prisma/schema.prisma` + `prisma/migrations/` (40 migrations, `0_baseline` first). Snapshot data below was read from the **development** database on 2026-11-24 and will differ in production.

## 1. Overview

- Engine: MySQL (dev 8.0.42, `utf8mb4`; migrations create tables with `utf8mb4_unicode_ci`, the server default is `utf8mb4_0900_ai_ci`).
- 71 Prisma models (60 have `updated_at`), 157 `@@index`, 5 composite uniques, 84 explicit relations (onDelete: 36 Cascade, 18 Restrict, 4 SetNull, 26 unspecified → database default RESTRICT).
- Every model declares a primary key (`@id` or `@@id`). Entity IDs are `INT UNSIGNED AUTO_INCREMENT` (`rate_limit_events` uses `BIGINT`).
- **Deletes are soft** across the CMS: `DELETE` endpoints set `status = 'inactive'` (see DB-03).
- Slugs: `seo_url` columns are `UNIQUE` **per table across all cities** (see DB-02) and have no format validation (DB-01).
- Prisma conventions: model names are the table names (snake_case); relation fields are the lower-case table name (`cities`, `roles`, …).

## 2. Tables by purpose

### Access control
| Table | Purpose |
|---|---|
| `users` | Admin users: name, email (unique), bcrypt `password`, `role_id`, `status`, `session_version` (bumped to revoke sessions) |
| `roles` | Roles (dev: Super Admin id 1, Content Manager 12, Hospital 13) |
| `modules` | Permission modules, hierarchical (`parent_id`); `slug` is unique and is what code passes to `requirePermission` |
| `actions` | `view, create, update, delete, publish` |
| `permissions` | One row per (module, action) — unique together |
| `role_permissions` | Role ↔ permission grants |
| `rate_limit_events` | Rate-limit bucket events (hashed identifiers) |

### Location and language
| Table | Purpose | Notes |
|---|---|---|
| `cities` | Cities served; `seo_url` is the first URL segment (`/{city}`) | `language_id` required; has `meta_title/description/keywords` (unused by the public site — FE-03) |
| `locations` | Areas inside a city | `city_id` required |
| `languages` | Languages | One row in dev; only `lib/public/menu.ts` reads it (DB-06) |

### Clinical content
| Table | Purpose | Scope |
|---|---|---|
| `specialities` | City-level clinical specialities (hierarchical via `parent_id`) | `city_id` required; optional `location_id`, `doctor_speciality_id`, `global_speciality_id`; hospitals via `speciality_hospitals` (many-to-many); `hospital_id` is a **legacy mirror** (DB-13) |
| `treatments` | City-level treatments | `city_id` required; `speciality_id`, optional `location_id`, `global_treatment_id`; hospitals via `treatment_hospitals` (many-to-many); `hospital_id` is a **legacy mirror** (DB-13) |
| `speciality_hospitals`, `treatment_hospitals` | **Many-to-many Speciality ↔ Hospital and Treatment ↔ Hospital** (added 2026-12) | Composite PK (`speciality_id`/`treatment_id`, `hospital_id`), index on `hospital_id`, both FKs `ON DELETE CASCADE`. Source of truth for which hospitals offer a speciality/treatment; every hospital must be in the record's city (enforced in `hospital-assignment.service.ts`). See [09-hospital-assignment.md](09-hospital-assignment.md) |
| `global_specialities`, `global_treatments` | City-independent content served under `/dcg/…`; `global_treatments.global_speciality_id` optional | no city |
| `doctor_specialities` | Doctor taxonomy (nationwide) | no city; `language_id` required |
| `doctors` | Doctors | `city_id` required, optional `location_id` |
| `doctor_hospitals`, `doctor_speciality_mappings` | Doctor ↔ hospital / doctor-speciality mappings | hospital must be in the doctor's city (enforced in `doctor-mapping.service.ts`) |
| `doctor_awards`, `doctor_faqs` | Doctor extras | |
| `doctor_pages` | Doctor landing pages per speciality/city (**no public consumer**, CMS-02) | `city_id` required |
| `hospitals` | Hospitals | `city_id` required, optional `location_id` |
| `hospital_sections`, `hospital_faqs`, `hospital_insurance_companies`, `insurance_companies` | Hospital extras | |
| `speciality_sections/_faqs/_symptoms`, `treatment_sections/_faqs/_symptoms`, `global_speciality_sections/_faqs`, `global_treatment_sections/_faqs` | Content blocks, FAQs, symptom links | duplicated structures (DB-05) |
| `symptoms`, `symptom_parts`, `symptom_articles` | Symptom checker | no public consumer except speciality/treatment symptom links |

### Editorial
| Table | Purpose | Scope |
|---|---|---|
| `blogs`, `blog_categories`, `blog_faqs` + 4 global mapping tables | Blog content; blogs link to global specialities/treatments | **`blogs.city_id` NULL = global** |
| `testimonials` | Patient testimonials | `city_id` required; optional doctor/hospital/speciality/location |
| `general_faqs` | Site FAQs | no city |
| `pages`, `page_sections` | CMS pages at `/{seo_url}` | **`pages.city_id` NULL = global**; `footer_placement` (company/legal/hidden) |
| `gallery`, `events_calendar`, `news_media`, `healthcheck_packs`, `google_reviews` | Media/events/packages/reviews (no public consumer for most) | `gallery.hospital_id` required |

### Site chrome and presentation
| Table | Purpose | Scope |
|---|---|---|
| `menus` | Header/navigation tree (`parent_id`, `placement` primary/secondary, `target_type` none/page/listing/global_speciality/…) | **`city_id` NULL = global**; `language_id` required |
| `banners` | Hero banners (desktop + optional mobile image, link, sort order) | **`city_id` required** (GC-02) |
| `homepage_settings` | Homepage CMS: one row per version `draft`/`published`; SEO columns; `hero_banner_id` FK; JSON `content` {wordmark, hero, sections} | single global document |
| `homepage_icon_settings` | Homepage icon sets (JSON) | `city_id` NULL = global default, otherwise a per-city override (unique) |
| `homepage_custom_icons` | Uploaded icon assets (`recolor` unused) | global library |
| `footer_settings`, `consultation_form_settings`, `contact_page_settings`, `website_theme_settings` | Single-row settings (id 1) | single global row each |

### Leads and tools
`appointment_leads` (public form; `city_id` nullable), `bookaform_data`, `feedback_leads`, `international_patient_leads`, `ovulation_calculator` (no public creation path — CMS-02), `ai_configurations` (encrypted API keys), `js_configurations` (not injected — CMS-01).

## 3. Relationships that matter

```
cities ─< locations
cities ─< doctors, hospitals, specialities, treatments, testimonials, doctor_pages, banners, locations
cities ─< blogs, pages, menus            (nullable → global)
cities ─< homepage_icon_settings         (nullable → global default row)
hospitals ─< gallery, testimonials, doctor_hospitals
hospitals ─< speciality_hospitals >─ specialities ; hospitals ─< treatment_hospitals >─ treatments   (many-to-many; legacy specialities.hospital_id / treatments.hospital_id mirror the first one)
specialities ─< treatments, doctor_pages, testimonials ; specialities >─ global_specialities (SetNull)
treatments  >─ global_treatments (SetNull) ; global_treatments >─ global_specialities (SetNull)
doctors ─< doctor_hospitals >─ hospitals ; doctors ─< doctor_speciality_mappings >─ doctor_specialities
banners ─< homepage_settings.hero_banner_id (SetNull)
roles ─< users ; roles ─< role_permissions >─ permissions >─ modules, actions
```

## 4. Constraints worth knowing

| Constraint | Effect |
|---|---|
| `seo_url UNIQUE` on 21 tables (not per city) | A slug can exist once per table in the whole system |
| `users.email UNIQUE`; `modules.slug UNIQUE`; `(module_id, action_id)` UNIQUE | |
| `homepage_settings.version UNIQUE` | at most one draft and one published row |
| `homepage_icon_settings.city_id UNIQUE` | one icon set per city (and one global row with NULL) |
| Cross-entity city consistency | **Not** database-enforced anywhere; enforced in services only for location↔city (7 services), doctor↔hospital, **speciality/treatment↔hospital (2026-12, `hospital-assignment.service.ts`)** and menu parent/target city — not for treatment→speciality, testimonial→doctor/hospital/speciality (API-01) |

### Hero image values
The hero image columns (`banners.banner_image` / `mobile_banner_image`, `specialities.hero_image`, `treatments.hero_image`, `global_specialities.hero_image`, `global_treatments.hero_image`, and `page_sections.content.image`) hold either an `/uploads/…` path or an external `https://` URL (DB-11).

**Speciality / Treatment images (2026-11-24):** `specialities`, `treatments`, `global_specialities` and `global_treatments` each have three independent image columns — `hero_image` (new), `content_images` (new, `JSON` ordered array) and `card_icon` (existing). The old `speciality_logo` / `image` columns are kept for rollback but are no longer read or written (DB-12); the migration copied their values into the new columns. See [09-entity-images.md](09-entity-images.md). Hero readers use `toHeroImageSrc`; other readers of the same columns (listing cards) still ignore URLs. See [08-hero-standard.md](08-hero-standard.md).

## 5. Duplicate or overlapping structures

See DB-04 (three speciality taxonomies, two treatment tiers), DB-05 (six sections stacks, eight FAQ stacks), CMS-04 (brand text in two places) and [04-global-vs-city.md](04-global-vs-city.md) (five representations of "global").

## 6. Data snapshot and integrity checks (development database, 2026-11-24)

| Item | Result |
|---|---|
| Counts | cities 2, locations 1, banners 2, doctors 3, hospitals 1, specialities 4, treatments 6, global specialities 7, global treatments 6, blogs 2, testimonials 10, pages 2, menus 27, general FAQs 3, users 3 |
| Cross-city mismatches (location, speciality, hospital, doctor↔hospital, testimonial, doctor page) | **0** |
| Active content in inactive cities / active children of inactive parents | **0** |
| Language of entity ≠ language of its city | **0** |
| `seo_url` collisions between cities and pages | **0** |
| `seo_url` values that are not valid slugs | **1** (`treatments.id=11`, DB-01) |
| Global specialities with no city counterpart | 3 of 7; global treatments with none: 4 of 6; city treatments not linked to a global one: 4 of 6 (DB-04) |
| Uploads referenced in DB / present on disk | 56 referenced, **1 missing** (`hospitals.hospital_image`), 3 unreferenced files (DB-09) |
| `updated_at` without `ON UPDATE` | 22 of 60 tables (DB-08) |
| Test/QA data | user `QA Test User` (Super Admin), global speciality `qa-test-speciality` (SEC-06) |
| Old brand text in content | 29 text columns across 15 tables (CMS-03) |

Queries used: read-only `SELECT`s; no data or schema was changed by the audit.

## 7. Migration notes

- `0_baseline` is the starting schema. On an existing database that already has these tables it must be marked as applied (`prisma migrate resolve --applied 0_baseline --config prisma7.config.ts`); on an empty database `migrate deploy` runs all 40.
- The `add_footer_settings` and `add_homepage_settings` migrations also register RBAC rows (see DEP-05).
- Do not run migrations against production from a developer machine without a backup (see the deployment checklist in `docs/security-deployment-checklist.md`, which needs the corrections listed in DEP-06).
