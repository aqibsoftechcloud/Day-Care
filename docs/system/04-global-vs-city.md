# 04 — Global vs City-Specific Behavior

> Part of the [System Audit](../SYSTEM_AUDIT.md). This is the reference for **"is this module global, city-specific, or both, and how does the frontend decide?"** Updated 2026-11-24 from the code and the dev database. Central finding: GC-01 — there is no single scope model.
>
> **Reading the "Expected" column:** it states what the existing code and comments show the module is *meant* to do. Where the intent is not documented it says **Needs decision** — do not "fix" those without an approved rule.

## 1. The five representations of "global" in use

| # | Representation | Modules |
|---|---|---|
| 1 | **City required** (no global option) | Banners, Doctors, Hospitals, Specialities, Treatments, Testimonials, Doctor Pages, Locations |
| 2 | **`city_id` NULL = global**, with an explicit `scope` in the API/admin form | Blogs, Pages, Menus |
| 3 | **Separate global tables** | Global Specialities, Global Treatments (served under `/dcg/…`) |
| 4 | **NULL-city default row + per-city override rows** | Homepage Icons (`homepage_icon_settings`) |
| 5 | **Single global document/row** (no city dimension) | Homepage Management, Footer Settings, Consultation Form Settings, Contact Page Settings, Website Appearance, General FAQs, Blog Categories, Doctor Specialities |

Why this matters: the same question ("what should /mumbai show when Mumbai has no X?") has a different answer per module, and a new feature needs to know which row it belongs to.

## 2. Module-by-module reference

| Module | Global content? | City content? | Override / fallback? | When city content is missing | How the frontend resolves the final content | Expected (per code intent) | Issue |
|---|---|---|---|---|---|---|---|
| **Banners** | **No** (`city_id` required) | Yes | None | City homepage hero has no image (Mumbai today) | City page: lowest sort-order active banner **of that city**. Nationwide: custom image source → else the banner chosen in Homepage Management → else lowest sort-order active banner of **any** city | Needs a Global scope like blogs/pages/menus, with global for nationwide and fallback for cities (stated requirement) | GC-02, GC-04 |
| **Homepage Management** | Yes (one document) | No (copy uses `{city}`) | Hero custom images apply to nationwide only; city homepages use their own banner | n/a | `getPublishedHomepageSettings()` for `/` and every `/{city}`; the city name replaces `{city}`; hero eyebrow and hospitals eyebrow have separate nationwide/city text | Approved decisions D-02, D-06 | CMS-04 |
| **Homepage Icons** | Yes (NULL-city row) | Yes (override rows) | Per-city override over the global set | Global icon set | `resolvePublicHomepageIcons(cityId)` merges the global row with that city's override; "Our Locations" resolves each card against its own city | As built | CMS-06 |
| **Doctors** | No | Yes (physical) | — | Section hidden | Nationwide `/doctors` lists all active doctors; city homepage filters by `city_id`; detail URL `/{city}/doctors/{slug}` redirects to the owning city if wrong | City-only is correct for a physical entity | DB-03, DB-02 |
| **Hospitals** | No | Yes (physical) | — | Section hidden | Nationwide: first listing page (alphabetical, 12); city: that city's hospitals (8) | City-only is correct | DB-03 |
| **Locations** | No | Yes | — | — | Attached to doctors/hospitals/etc. as an optional area; the homepage "Our Locations" section lists **cities**, not locations (the only dedicated helper, `getHomepageCityAreas`, has no callers) | City-only | FE-06 |
| **Specialities (city)** | No | Yes | Optional link to a Global Speciality | Section hidden | City homepage/listing use city rows; the nationwide homepage uses **Global Specialities** instead | Two tiers by design ("Daycare Global"); no fallback between them | DB-04, GC-04 |
| **Treatments (city)** | No | Yes | Optional link to a Global Treatment | Section hidden | As above | As above | DB-01, DB-04 |
| **Global Specialities / Treatments** | Yes | No | May be linked from city rows | — | `/dcg/{slug}` (city-independent) | Nationwide content | DB-04, FE-04 |
| **Doctor Specialities** | Yes (taxonomy) | No | — | — | Used to label/filter doctors and in menus | Global taxonomy | DB-04 |
| **Blogs** | Yes (`city_id` NULL) | Yes | None | City homepage blogs section **empty** because global blogs are excluded | `/blogs` lists all; nationwide homepage shows the latest 6 of any scope; **city homepage queries `city_id = city` only** | Global scope exists, so a city homepage should plausibly include global blogs — **confirm rule** | GC-03 |
| **Blog Categories** | Yes | No | — | — | Public blog listing | Global | — |
| **Testimonials** | No | Yes (required) | — | — | Homepage reviews deliberately take no city → **all cities' reviews on every page**; hospital/speciality pages filter by their own entity | **Needs decision** | GC-05 |
| **Pages** | Yes (`city_id` NULL) | Yes | None | — | Served at `/{seo_url}` (shares the root namespace with cities); header/footer lists include global + the current city's pages | As built | GC-06 |
| **Menus** | Yes | Yes | Merged: global + city top-level items, in the **default** (first active) language | If a city has no menus, global menus only | `getPublicMenuTree({ cityId })` | As built (complex merge rules documented in `lib/public/menu.ts`) | GC-07, DB-06 |
| **Cities** | — | — | — | — | `/{city}` resolves active cities first, then pages | — | GC-06, FE-03 |
| **General FAQs** | Yes | No | — | — | Same FAQ list on every homepage | Global | — |
| **Footer Settings** | Yes | No | Link tokens `{home}`/`{contact}` are city-aware; company/legal page links come from global + current-city pages | — | `getPublicFooterSettings()` | Global | CMS-04 |
| **Consultation Form / Contact Page / Website Appearance** | Yes | No | — | — | Single row | Global | — |
| **Appointment leads** | — | `city_id` nullable | — | — | Stored with the city chosen on the form | — | SEC-03 |

## 3. How the homepage resolves each section

| Section | Nationwide `/` | City `/{city}` | Notes |
|---|---|---|---|
| Hero image | Custom upload/URL → else chosen banner → else automatic (any city — **GC-08**) | That city's own banner only | Banner selection never leaks to city pages (tested). All heroes share the standard height/crop ([08](08-hero-standard.md)); the standard changed presentation only, not these rules |
| Statistics | Totals across all cities | Counts for that city | Zero counts hidden |
| Specialized Care | Global specialities / treatments (limit 11) | City specialities / treatments | No fallback; hidden when empty |
| Hospitals | First 12 of the nationwide listing | City hospitals (limit 8) | Hidden when empty |
| Doctors | All active doctors | City doctors | |
| Why Choose Us | Icons: global | Icons: global + that city's override | Text is global |
| Testimonials | All cities | All cities | GC-05 |
| Blogs | Latest 6 (any scope) | **City-scoped only** | GC-03 |
| Final CTA | Global copy | Global copy | Form is Consultation Form Settings |
| Our Locations | All active cities with stats | Same | |
| FAQ | General FAQs | General FAQs | |

Live check (dev data, 2026-11-24): `/hyderabad` renders specialized care, hospitals, doctors, testimonials, FAQ but **no blogs**; `/mumbai` renders only Why Choose, testimonials, FAQ, final CTA and Locations (no hero image, specialities, doctors, hospitals or blogs).

## 4. Cross-city integrity rules

| Rule | Enforced where | Not enforced |
|---|---|---|
| Location belongs to the entity's city | `LocationCityMismatchError` in doctor, hospital, speciality, treatment, testimonial, doctor-page, page services | — |
| Doctor ↔ hospital same city | `doctor-mapping.service.ts` | — |
| Menu parent/target city | `menu.service.ts` (`ParentMenuCityMismatchError`, `MenuTargetCityMismatchError`) | — |
| Speciality → hospitals, treatment → hospitals (many-to-many) | **Same city, enforced** — `HospitalCityMismatchError` in `hospital-assignment.service.ts` (2026-12) | — |
| Treatment → speciality, testimonial → doctor/hospital/speciality, doctor-page → speciality | Existence only | **Same city and active status** (API-01) |
| City slug vs page slug / reserved routes | Pages check cities and reserved slugs | Cities do not check pages/reserved (GC-06) |
| Parent active when child is public | Specialities only (children) | Everything else (DB-03) |

## 5. Heroes on Global vs City pages

| Hero | Scope | Image source | Never reads |
|---|---|---|---|
| Global homepage hero | Global | Homepage Management (upload / URL / chosen banner), else the automatic pick (GC-08) | — |
| City homepage hero | City | That city's own banner (Banners, `city_id`) | the Global homepage's custom image or selected banner |
| Global speciality / treatment hero | Global | `global_*.hero_image` (upload / URL); content images `global_*.content_images`; icon `global_*.card_icon` | any city record |
| City speciality / treatment hero | City | `specialities.hero_image` / `treatments.hero_image`; content images `*.content_images`; icon `*.card_icon` | any Global record (no Global → City image fallback) |
| City treatment hero | City | none (image shown in content) | any Global record |
| CMS page hero section | The page's own scope | `page_sections.content.image` | — |

## 6. Rules for new work

1. State which of the five representations the new content uses and why; prefer representation 2 (nullable city + explicit scope) when a global option is required.
2. Every public resolver must say what happens when the city has no content (hidden, global fallback, or message) — and record it in this file.
3. Do not assume every module should be global-capable: doctors, hospitals and locations are physical city entities.
4. When GC-01 is decided, update section 1 and the table in section 2 and mark the related issues.
