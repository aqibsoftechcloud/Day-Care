# MediyaHealth / Day Care Surgeries — System Audit and Technical Reference

> **This is the master technical reference for the existing system.** It is a living document, not a one-time report. Read the relevant sections **before** changing any module, and update them **in the same change** as the code.
>
> - Audit date: **2026-11-24** · Method: read-only inspection of the repository and the **development** database (no source code, schema or data was changed by the audit).
> - Current state of every issue below: **Open or Under Review** — nothing has been fixed or verified, and implementation awaits explicit approval.

## Contents

| Document | What it covers |
|---|---|
| **This file** | Executive summary, severity totals, prioritized bug list, roadmap summary, decision log, maintenance rules, coverage limits |
| [system/01-architecture.md](system/01-architecture.md) | Actual stack, layers, request flows, auth/RBAC, modules, infrastructure |
| [system/02-database.md](system/02-database.md) | Tables, relationships, constraints, duplicates, data-integrity snapshot, migration notes |
| [system/03-cms-modules.md](system/03-cms-modules.md) | Per-module mapping: admin page, API, controller/service/validator, tables, public consumers, behaviour, issues |
| [system/04-global-vs-city.md](system/04-global-vs-city.md) | **Global vs city reference** — module-by-module rules and how the frontend resolves content |
| [system/05-api-reference.md](system/05-api-reference.md) | Conventions and the full generated endpoint/permission table |
| [system/06-known-issues.md](system/06-known-issues.md) | **Known Issues Registry** (full detail) = audit report sections B–H |
| [system/07-dependencies-roadmap.md](system/07-dependencies-roadmap.md) | Dependency map, business decisions needed, implementation order, regression checklist |
| [system/08-hero-standard.md](system/08-hero-standard.md) | **Hero standard** — image size, responsive heights, which pages use it, CMS image fields, exceptions, tests |
| [system/09-entity-images.md](system/09-entity-images.md) | **Speciality / Treatment images** — Hero, Content and Icon as three independent fields, column / API / UI mapping, migration of existing images, tests |
| [system/09-hospital-assignment.md](system/09-hospital-assignment.md) | **Hospital assignment** — Specialities and Treatments ↔ Hospitals as many-to-many, same-city rule, legacy `hospital_id` mirror, API/UI mapping, migration, tests |
| [security-deployment-checklist.md](security-deployment-checklist.md) | Earlier operator checklist (needs the corrections in DEP-06) |

## A. Executive summary

MediyaHealth is a single Next.js 16 application (App Router) that contains the public website, the admin CMS (`/dcs-panel`) and the API (Route Handlers → controllers → services → Prisma → MySQL). There is no separate backend. The code is consistent and defensive in many places: every handler is permission-checked against live RBAC data, cross-city checks exist for locations and doctor–hospital links, slugs are canonicalised, and the data in the development database is internally consistent (zero cross-city mismatches, zero orphaned parents).

The inconsistencies you have noticed come mainly from **one underlying design gap and a few foundational ones**, not from isolated UI bugs:

1. **No single model for "global vs city" content (GC-01).** Five different representations are in use. Blogs, Pages and Menus have an explicit Global scope; Banners, Doctors, Hospitals, Specialities, Treatments and Testimonials are city-required; global specialities/treatments are separate tables; icons use override rows; settings are single rows. This is the root of the Banners problem (GC-02: a "Global" banner cannot exist, so the nationwide hero borrows a Hyderabad banner), of the **city homepages silently dropping global blogs (GC-03, verified)**, of the empty Mumbai homepage (GC-04) and of the testimonials mismatch (GC-05).
2. **No lifecycle rules for "delete" (DB-03).** Every delete is a soft deactivate with no dependants rule, so parents can be inactive while their content is live; nationwide lists can link into inactive cities.
3. **No slug policy (DB-01).** Twenty of 21 validators accept any string; one live row already has an SEO title as its URL.
4. **The project cannot yet be deployed by someone else (DEP-01..DEP-06):** no bootstrap for roles/first admin, `prisma generate` not in the build, local-disk uploads, no caching, no `.env.example`.
5. **Half-built modules and hardcoded copy:** JS Configurations are never injected, about a dozen CMS modules have no public consumer, city SEO fields have no effect, and everything except the homepage's copy is hardcoded.

**Totals: 1 Critical · 12 High · 24 Medium · 27 Low** (64 issues; evidence: 52 Confirmed, 4 Potential, 8 Needs decision). The one Critical item is the missing bootstrap (DEP-01). The twelve High items are the foundational scope/lifecycle/slug gaps, two security/privacy items and the deployment blockers listed in section I.

**Recommendation:** approve the business decisions in [system/07-dependencies-roadmap.md](system/07-dependencies-roadmap.md) §2 first; then fix foundations in the order DEP-01 → DB-01 → DB-03 → GC-01/GC-02 → GC-03/GC-04, before any module-level repairs. Fixing symptoms (for example adding a "Global" option to the Banner form) before GC-01 is decided would create a sixth scope representation.

## B–H. Audit report by area

The full write-up (issue ID, module, files/APIs/tables, current vs expected behaviour, root cause, severity, fix, dependencies and regression risk) is in the registry, grouped exactly as the report sections:

| Section | Issues | Highlights |
|---|---|---|
| [B. Database architecture](system/06-known-issues.md#b-database-architecture-issues) | DB-01 … DB-13 | slug validation, soft delete, duplicate taxonomies, `updated_at`, orphan files |
| [C. Admin CMS](system/06-known-issues.md#c-admin-cms-issues) | CMS-01 … CMS-10 | JS Configurations inert, modules without a frontend, old brand in content |
| [D. Global vs city](system/06-known-issues.md#d-global-vs-city-architecture-issues) | GC-01 … GC-07 | banners, blogs, fallback, testimonials, slug collisions |
| [E. Backend / API](system/06-known-issues.md#e-backend--api-issues) | API-01 … API-06 | cross-entity checks, error mapping, pagination |
| [F. Frontend / data flow](system/06-known-issues.md#f-frontend--data-flow-issues) | FE-01 … FE-07 | no error pages, hardcoded copy, city SEO, dead code |
| [G. Security and permissions](system/06-known-issues.md#g-security-and-permission-issues) | SEC-01 … SEC-08 | password policy, lead scoping, escalation, audit trail |
| [H. Deployment and migration](system/06-known-issues.md#h-deployment-and-migration-risks) | DEP-01 … DEP-08 | bootstrap, build, storage, caching, uncommitted work |

## I. Prioritized bug list

Ordered by severity, then by area. "Evidence": **Confirmed** = reproduced or read directly; **Potential** = mechanism confirmed, no current instance; **Needs decision** = depends on an undocumented business rule.

| # | ID | Severity | Evidence | Title |
|---|---|---|---|---|
| 1 | [DEP-01](system/06-known-issues.md#dep-01) | Critical | Confirmed | No repeatable way to bootstrap a new environment (first admin, roles, permissions) |
| 2 | [DB-01](system/06-known-issues.md#db-01) | High | Confirmed | seo_url has no format validation; a live row contains spaces, a pipe and capitals |
| 3 | [DB-03](system/06-known-issues.md#db-03) | High | Confirmed | "Delete" is a soft deactivate with no lifecycle rules; deactivating a parent leaves its content active |
| 4 | [GC-01](system/06-known-issues.md#gc-01) | High | Confirmed | There is no single model for "global vs city" content — five different representations |
| 5 | [GC-02](system/06-known-issues.md#gc-02) | High | Confirmed | Banners cannot be global, so the nationwide homepage has no real banner of its own |
| 6 | [GC-03](system/06-known-issues.md#gc-03) | High | Confirmed | City homepages never show global blogs |
| 7 | [GC-04](system/06-known-issues.md#gc-04) | High | Needs decision | City homepages have no global fallback; a city with little content renders an almost empty page |
| 8 | [SEC-01](system/06-known-issues.md#sec-01) | High | Confirmed | No password policy (a one-character password is accepted) |
| 9 | [SEC-03](system/06-known-issues.md#sec-03) | High | Needs decision | RBAC has no row-level scope: a role that can view leads sees every city and hospital's leads |
| 10 | [DEP-02](system/06-known-issues.md#dep-02) | High | Confirmed | prisma generate is not part of install or build |
| 11 | [DEP-03](system/06-known-issues.md#dep-03) | High | Confirmed | Uploads are stored on local disk and served from public/uploads |
| 12 | [DEP-04](system/06-known-issues.md#dep-04) | High | Confirmed | No cross-request caching; every public page hits the database |
| 13 | [GC-08](system/06-known-issues.md#gc-08) | High | Needs decision | The nationwide homepage's automatic hero pick can show a CITY banner |
| 14 | [DB-02](system/06-known-issues.md#db-02) | Medium | Needs decision | seo_url is unique per table across ALL cities, so a second city cannot reuse a slug |
| 15 | [DB-04](system/06-known-issues.md#db-04) | Medium | Confirmed | Three overlapping speciality taxonomies and two treatment tiers with nullable, unenforced links |
| 16 | [DB-05](system/06-known-issues.md#db-05) | Medium | Confirmed | Duplicated sections and FAQ systems, each with its own controller, service, validator and UI |
| 17 | [DB-06](system/06-known-issues.md#db-06) | Medium | Confirmed | language_id is required on 8 tables but the public site effectively ignores it |
| 18 | [CMS-01](system/06-known-issues.md#cms-01) | Medium | Confirmed | JS Configurations are stored but never injected on the public site |
| 19 | [CMS-02](system/06-known-issues.md#cms-02) | Medium | Potential | Several CMS modules have no public-site consumer |
| 20 | [CMS-03](system/06-known-issues.md#cms-03) | Medium | Confirmed | Stored content still uses the old brand name ("Day Care Surgeries") |
| 21 | [GC-05](system/06-known-issues.md#gc-05) | Medium | Needs decision | Testimonials are city-required but the homepage shows every city's reviews on every page |
| 22 | [GC-06](system/06-known-issues.md#gc-06) | Medium | Potential | A new city can collide with an existing page or a reserved route |
| 23 | [API-01](system/06-known-issues.md#api-01) | Medium | Potential | Cross-entity links are validated for existence only, not city or active status |
| 24 | [API-02](system/06-known-issues.md#api-02) | Medium | Confirmed | 67 copies of handleError with inconsistent error mapping |
| 25 | [API-03](system/06-known-issues.md#api-03) | Medium | Confirmed | Admin list endpoints are unpaginated and have inconsistent filters |
| 26 | [FE-01](system/06-known-issues.md#fe-01) | Medium | Confirmed | No error, loading or not-found boundaries anywhere in the app |
| 27 | [FE-02](system/06-known-issues.md#fe-02) | Medium | Confirmed | Most public copy is hardcoded; only the homepage is CMS-managed |
| 28 | [FE-03](system/06-known-issues.md#fe-03) | Medium | Confirmed | City SEO fields are editable but have no effect |
| 29 | [FE-04](system/06-known-issues.md#fe-04) | Medium | Confirmed | SEO coverage gaps: no central SEO module, missing metadata on global detail pages, no sitemap or robots |
| 30 | [SEC-02](system/06-known-issues.md#sec-02) | Medium | Confirmed | Upload type is trusted from the client and the whole body is buffered first |
| 31 | [SEC-04](system/06-known-issues.md#sec-04) | Medium | Confirmed | Delegated admins can escalate privileges |
| 32 | [SEC-05](system/06-known-issues.md#sec-05) | Medium | Confirmed | No audit trail for CMS changes |
| 33 | [SEC-07](system/06-known-issues.md#sec-07) | Medium | Confirmed | Carried-over open items from the pre-deployment audit |
| 34 | [DEP-05](system/06-known-issues.md#dep-05) | Medium | Confirmed | Migrations mix schema and RBAC data and depend on pre-existing rows and a role name |
| 35 | [DEP-06](system/06-known-issues.md#dep-06) | Medium | Confirmed | No .env.example, and the deployment checklist is partly inaccurate |
| 36 | [DEP-08](system/06-known-issues.md#dep-08) | Medium | Confirmed | Most recent work is uncommitted |
| 37 | [FE-08](system/06-known-issues.md#fe-08) | Medium | Needs decision | Doctor, hospital and blog detail headers are not standardised to the hero height |
| 38 | [DB-07](system/06-known-issues.md#db-07) | Low | Confirmed | Inconsistent onDelete rules |
| 39 | [DB-08](system/06-known-issues.md#db-08) | Low | Confirmed | updated_at does not auto-update on 22 of 60 tables |
| 40 | [DB-09](system/06-known-issues.md#db-09) | Low | Confirmed | A stored image path points to a file that does not exist; 3 files are unreferenced |
| 41 | [DB-10](system/06-known-issues.md#db-10) | Low | Confirmed | homepage_custom_icons.recolor is an unused column |
| 42 | [CMS-04](system/06-known-issues.md#cms-04) | Low | Confirmed | Two sources of truth for brand text |
| 43 | [CMS-05](system/06-known-issues.md#cms-05) | Low | Confirmed | banner_url accepts any string |
| 44 | [CMS-06](system/06-known-issues.md#cms-06) | Low | Confirmed | Why Choose Us content is split across two modules |
| 45 | [CMS-07](system/06-known-issues.md#cms-07) | Low | Confirmed | No draft or preview outside Homepage Management; edits go live on save |
| 46 | [GC-07](system/06-known-issues.md#gc-07) | Low | Confirmed | Global and city menus can duplicate each other, increasing admin burden |
| 47 | [API-04](system/06-known-issues.md#api-04) | Low | Confirmed | Permission rows exist that nothing checks |
| 48 | [API-05](system/06-known-issues.md#api-05) | Low | Confirmed | Response envelopes differ by entity |
| 49 | [API-06](system/06-known-issues.md#api-06) | Low | Confirmed | Foreign-key violations (P2003) are never mapped |
| 50 | [FE-05](system/06-known-issues.md#fe-05) | Low | Confirmed | External hero image URLs expose visitors to a third-party host and can break silently |
| 51 | [FE-06](system/06-known-issues.md#fe-06) | Low | Confirmed | Duplicate and dead hero/homepage code |
| 52 | [FE-07](system/06-known-issues.md#fe-07) | Low | Confirmed | Homepage items are the first N rows, with no editorial control |
| 53 | [SEC-06](system/06-known-issues.md#sec-06) | Low | Confirmed | Test accounts and data exist in the development database |
| 54 | [SEC-08](system/06-known-issues.md#sec-08) | Low | Potential | If JS Configurations are ever injected, admin-authored script becomes a site-wide XSS vector |
| 55 | [DEP-07](system/06-known-issues.md#dep-07) | Low | Confirmed | NEXT_PUBLIC_SITE_URL is inlined at build time and an invalid value fails the build |
| 56 | [FE-09](system/06-known-issues.md#fe-09) | Low | Needs decision | Listing pages have no hero, so there is nothing to standardise |
| 57 | [FE-10](system/06-known-issues.md#fe-10) | Low | Confirmed | Below the lg breakpoint the hero's lead form moves under the hero, and the form is mounted twice |
| 58 | [FE-11](system/06-known-issues.md#fe-11) | Low | Confirmed | The city treatment hero has no background image by design |
| 59 | [CMS-08](system/06-known-issues.md#cms-08) | Low | Needs decision | No recommended size is defined for mobile hero images |
| 60 | [DB-11](system/06-known-issues.md#db-11) | Low | Confirmed | Hero image columns now hold either an upload path or an external URL |
| 61 | [DB-12](system/06-known-issues.md#db-12) | Low | Confirmed | Legacy image columns (speciality_logo, image) are kept but no longer read; hero_image/content_images were backfilled from them |
| 62 | [CMS-09](system/06-known-issues.md#cms-09) | Low | Confirmed | SVG icons cannot be uploaded; icon and image uploads accept JPG, PNG, WEBP and GIF only |
| 63 | [CMS-10](system/06-known-issues.md#cms-10) | Low | Confirmed | Content images are uploaded as soon as they are chosen, so cancelling the form leaves unused files |
| 64 | [DB-13](system/06-known-issues.md#db-13) | Low | Confirmed | Legacy single hospital_id columns are kept as a synchronised mirror of the new many-to-many tables |


## J. Recommended implementation roadmap (summary)

Full detail, dependency map and the list of business decisions: [system/07-dependencies-roadmap.md](system/07-dependencies-roadmap.md).

| Phase | Goal | Issues |
|---|---|---|
| 0 | Decisions and a clean baseline | Q1–Q9, DEP-08, SEC-06 |
| 1 | Deployment blockers | DEP-01, DEP-02, DEP-06, DEP-07, DEP-05, DEP-03, SEC-01 |
| 2 | Data and URL foundations | DB-01 → GC-06, DB-03 → API-01, GC-01 → GC-02 → GC-08 |
| 3 | Correct what visitors see | GC-03, GC-04, GC-05, FE-03, FE-04, FE-01, CMS-03, DB-09 |
| 4 | Security and operability | SEC-02/04/05/03/07, DEP-04 |
| 5 | Cleanup and consolidation | CMS-01/02, API-*, DB-02/07/08/10, FE-06, DB-04/05/06 |

## Decision log

Record every architectural decision with its reasoning. Add new entries at the bottom; never delete or rewrite an old one — add a superseding entry instead.

| ID | Date | Decision | Reasoning / source |
|---|---|---|---|
| D-01 | 2026-11 | Homepage CMS uses **draft → preview → publish**; the live site reads only the published row | Admin must see changes before they go live (user-approved) |
| D-02 | 2026-11 | Homepage content is **one global document**; city homepages reuse it with the `{city}` token; no per-city overrides yet | Keeps v1 simple (user-approved); revisit with GC-01 |
| D-03 | 2026-11 | Section/card ordering uses **up/down controls**, no drag-and-drop dependency | Avoid a new dependency (user-approved) |
| D-04 | 2026-11 | The four built-in Why Choose cards keep reading **Homepage Icons** keys; new cards carry their own icon | Existing global and per-city icon overrides must keep working (user-approved) |
| D-05 | 2026-11 | The header **wordmark lives in Homepage Management**; the footer brand stays in Footer Settings | Footer DB row still contains the old brand and would have changed the header immediately; see CMS-04 |
| D-06 | 2026-11 | Hero images (upload / URL / existing banner) apply to the **nationwide** homepage only; each city homepage uses its own city's banner; `banner_url` is kept as an optional banner destination | Prevents leaking an unrelated city's image onto a city page (user-approved) |
| D-07 | 2026-11 | No "featured on homepage" pinning in v1; items are the first N rows | Out of scope of v1; see FE-07 |
| D-08 | 2026-11 | External hero image URLs are allowed (https only, loaded by visitors' browsers, not optimised) | Requested capability; trade-offs in FE-05 |
| D-09 | 2026-11 | Separate `view`, `update`, `publish` permissions; the Super Admin grant is looked up **by role name** after verifying role id 1 | User instruction; do not assume ids |
| D-10 | 2026-11 | Rebrand to MediyaHealth changed code, metadata and docs; **database content, the `/dcs-panel` route, the `dcg` route name and the database name were intentionally not changed** | Avoid breaking routes/tests/data; content is tracked in CMS-03 |
| D-11 | pre-existing | CMS "delete" is a soft deactivate | Found in code (services); consequences in DB-03 |
| D-12 | pre-existing | `seo_url` is unique per table across cities and detail pages redirect to the owning city when the URL city is wrong | Found in code/schema; see DB-02 — decision Q5 pending |
| D-13 | pre-existing | Homepage testimonials are deliberately not city-filtered | Stated in `lib/public/homepage.ts`; see GC-05 — decision pending |
| D-14 | pre-existing | Global content is a separate `/dcg/…` namespace backed by `global_*` tables | Found in code; see GC-01/DB-04 |
| D-15 | 2026-11-24 | This audit is read-only; findings are classified Confirmed / Potential / Needs decision; the development database was the data source | Audit rules |
| D-16 | 2026-11-24 | **Hero standard:** recommended desktop image 1920 × 600 px (16:5); hero height 600 px (≥ 1024), 520 px (768–1023), 480 px minimum (< 768), defined once in `app/globals.css` (`.hero-standard`) and `lib/hero-image.ts` | User requirement; the desktop height equals the recommended image height. Details: [08](system/08-hero-standard.md) |
| D-17 | 2026-11-24 | Banner heroes render through one shared `HeroShell` + `HeroBackground`; below `lg` a hero's lead form is rendered under the hero (`HeroFormBand`) so the hero keeps the standard height | A fixed height cannot contain the ~440 px form on small screens (heroes were 900–1100 px tall there) |
| D-18 | 2026-11-24 | Hero images may be an upload OR an external https URL, stored in the **existing** image column (no new columns or tables); URLs are loaded by visitors' browsers and never fetched by the server | "Do not introduce unnecessary columns"; same rules as Homepage Management (D-08) |
| D-19 | 2026-11-24 | Global and City hero content stay separate: Global/City business logic, banner scope and relationships were not changed by the standard; custom hero images remain nationwide-only (D-06) | Explicit instruction; open consequence recorded as GC-08 |
| D-20 | 2026-11-24 | Doctor, hospital and blog detail headers, and listing pages, are not banner heroes and were left unchanged (FE-08, FE-09); the city treatment hero is standard-height without an image (FE-11) | Profile/content headers have no banner image source; changing them would be a redesign. **Superseded for the treatment hero by D-21: it now shows its own `hero_image`** |
| D-21 | 2026-11-24 | **Three independent images per Speciality / Treatment** (city and global): `hero_image` (banner), `content_images` (JSON ordered list inside the content) and `card_icon` (listing icon) — separate columns, admin fields, API fields and public renderers; none is a fallback for another (FE-11 fixed; DB-12) | User requirement; the single legacy image column served three purposes and caused a content illustration to be managed as a "Hero Image". Details: [09](system/09-entity-images.md) |
| D-22 | 2026-11-24 | Existing images are **copied, never moved**, into the new columns (specialities/global → `hero_image`; specialities and treatments → `content_images[0]`); legacy columns and files are preserved; treatments get no automatic banner | "Do not silently move, overwrite or delete" existing images |
| D-23 | 2026-11-24 | A replaced or removed uploaded file is deleted only if **no** image field (hero, content, icon, or a legacy column) still references it (`deleteUploadIfUnreferenced`) | The same file is legitimately referenced by two fields after the backfill |
| D-24 | 2026-12 | **Specialities and Treatments are assigned to hospitals many-to-many** through `speciality_hospitals` / `treatment_hospitals` (composite PK, FKs cascade); no duplicate records per hospital; speciality and treatment assignments are independent. Details: [09-hospital-assignment](system/09-hospital-assignment.md) | User requirement (one speciality at several hospitals and vice versa); the single `hospital_id` could not express it |
| D-25 | 2026-12 | A speciality/treatment can only be assigned to hospitals **of its own city**, enforced on the server (`HospitalCityMismatchError`) and by the admin picker | The record's URL is city-scoped; user-approved |
| D-26 | 2026-12 | The legacy `hospital_id` columns are **kept for one release** and written in sync (first assigned hospital or NULL); the app reads only the junction tables; dropping them is a later cleanup (DB-13) | Safe rollback and API compatibility; user-approved |
| D-27 | 2026-12 | Speciality/treatment **content stays shared** across hospitals (no hospital-specific overrides or extra content tables); the hero call button is shown only when exactly one hospital is assigned; no "primary hospital" column | One canonical URL/SEO page per record; user-approved |

## Documentation maintenance rules

These are mandatory for everyone (and every AI assistant) working on this project.

1. **Before changing any existing module, read its row in [03](system/03-cms-modules.md), the relevant parts of [02](system/02-database.md), [04](system/04-global-vs-city.md) and [05](system/05-api-reference.md), and the linked issues.**
2. **When you discover a problem, add it to the Known Issues Registry** ([06](system/06-known-issues.md)) with the next free ID (e.g. `FE-08`) and all fields. Do not reuse or renumber IDs.
3. **When a repair is approved,** set the issue to **Approved**; **when implemented,** set **Fixed** and add a History line with the date and the commit/PR.
4. **Mark Verified only after the behaviour was actually tested** (name the test, command or manual check in the History line). Do not mark Fixed/Verified without evidence.
5. **When the database structure, an API, CMS behaviour or a frontend data flow changes, update the affected documents in the same change** (for routes, regenerate the table in 05; for tables, update 02 and 04; for modules, update 03).
6. **Record important architectural decisions and their reasoning** in the Decision log above.
7. **Keep the documentation consistent with the source code,** not with older assumptions. If you find a mismatch, correct the document and note it in the Change log.
8. **Never silently remove a documented issue.** Closed issues stay in the registry with their resolution history.
9. **Keep issue IDs stable** forever.
10. **Do not invent expected behaviour.** If a rule is not documented in code or by the business, label it *Needs decision* and ask.
11. If a document grows too large, split it under `docs/system/` and keep **this file as the index**.

### Status values
**Open** (identified) → **Under Review** (needs a decision or more evidence) → **Approved** (repair approved, not started) → **Fixed** (implemented, evidence recorded, not yet verified) → **Verified** (tested; test recorded).

### Update checklist (copy into the PR description)
- [ ] Registry entry added/updated (ID, status, History line)
- [ ] 02/03/04/05 updated if tables, modules, scope behaviour or routes changed
- [ ] Decision log updated if a design choice was made
- [ ] Change log below updated

## Coverage and limitations of this audit

**Audited:** the repository (schema, 40 migrations, controllers, services, validators, public data layer, admin pages/forms, navigation, RBAC), the development database (read-only integrity queries, RBAC rows, content counts, uploaded-file references), the live behaviour of `/`, `/hyderabad` and `/mumbai` (rendered HTML), and the permission cross-check between code and database.

**Not audited / not verifiable here:**
- The production environment, hosting, proxies, TLS, backups, real production data (all data facts are from the development database).
- Business rules that are not written down (see the Q1–Q9 decisions) — affected issues are labelled **Needs decision**.
- Each admin form in a browser (most modules were audited by code; only Homepage Management and parts of Banners/Footer were exercised in a browser earlier in the project).
- Email/notification delivery (no email integration exists), the OpenRouter/Gemini integrations (not exercised), load/performance testing, `npm audit`, and re-testing of the carried-over security items (SEC-07).
- Whether `next start` serves files added to `public/uploads` after the build (DEP-03).
- Public consumers were detected by service imports; direct SQL or external consumers would not appear (CMS-02).

## Change log

| Date | Change |
|---|---|
| 2026-11-24 | Initial system audit and documentation created (53 issues, 15 decisions). No source code, database or configuration was modified. |
| 2026-11-24 | Hero standard implemented. Added [system/08-hero-standard.md](system/08-hero-standard.md), decisions D-16…D-20, issues GC-08, FE-08…FE-11, CMS-08, DB-11 and history notes on GC-02, FE-02, FE-05, CMS-05; updated 03 and 04. Totals: 60 issues. |
| 2026-11-24 | Speciality / Treatment images separated into Hero, Content and Icon (all four modules). Added [system/09-entity-images.md](system/09-entity-images.md), decisions D-21…D-23, issues DB-12, CMS-09, CMS-10; FE-11 → Fixed; history on DB-11; updated 02, 03, 04, 05, 08. Totals: 63 issues. |
| 2026-12 | Specialities and Treatments ↔ Hospitals made many-to-many (junction tables, backfill, same-city rule, legacy `hospital_id` mirror, multi-select admin UI, public pages). Added [system/09-hospital-assignment.md](system/09-hospital-assignment.md), decisions D-24…D-27, issue DB-13; updated 02, 03, 04, 05; history on API-01. Totals: 64 issues. |
