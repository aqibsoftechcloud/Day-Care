# 06 — Known Issues Registry (and audit report B–H)

> Part of the [System Audit](../SYSTEM_AUDIT.md). Audit date: **2026-11-24** (updated for the Hero standard and Hero / Content / Icon image tasks). Source: read-only inspection of the repository and the development database.
> **Status values:** Open · Under Review · Approved · Fixed · Verified. Nothing is Fixed or Verified yet.
> **Evidence labels:** **Confirmed** = reproduced or read directly in code/data. **Potential** = mechanism confirmed in code but no current data instance or not exercised. **Needs decision** = behaviour depends on a business rule that is not documented.
> **Rules:** IDs are permanent. Never delete an entry — change its status and add a history line. Mark Fixed/Verified only with evidence (commit/test). See the maintenance rules in [SYSTEM_AUDIT.md](../SYSTEM_AUDIT.md#documentation-maintenance-rules).

## Summary

| Severity | Count |
|---|---|
| Critical | 1 |
| High | 12 |
| Medium | 24 |
| Low | 27 |
| **Total** | **64** |

By category: B 13 · C 10 · D 8 · E 6 · F 11 · G 8 · H 8. By evidence: Confirmed 52 · Potential 4 · Needs decision 8.

### Index

| ID | Severity | Evidence | Status | Module | Title |
|---|---|---|---|---|---|
| [DB-01](#db-01) | High | Confirmed | Open | All modules with seo_url | seo_url has no format validation; a live row contains spaces, a pipe and capitals |
| [DB-02](#db-02) | Medium | Needs decision | Under Review | Doctors, Hospitals, Specialities, Treatments,… | seo_url is unique per table across ALL cities, so a second city cannot reuse a slug |
| [DB-03](#db-03) | High | Confirmed | Open | Cities, Hospitals, Doctors, Locations, Langua… | "Delete" is a soft deactivate with no lifecycle rules; deactivating a parent leaves its content active |
| [DB-04](#db-04) | Medium | Confirmed | Open | Specialities, Global Specialities, Doctor Spe… | Three overlapping speciality taxonomies and two treatment tiers with nullable, unenforced links |
| [DB-05](#db-05) | Medium | Confirmed | Open | Sections / FAQs (6 section stacks, 8 FAQ stacks) | Duplicated sections and FAQ systems, each with its own controller, service, validator and UI |
| [DB-06](#db-06) | Medium | Confirmed | Open | Languages (cities, blogs, doctors, treatments… | language_id is required on 8 tables but the public site effectively ignores it |
| [DB-07](#db-07) | Low | Confirmed | Open | Foreign keys | Inconsistent onDelete rules |
| [DB-08](#db-08) | Low | Confirmed | Open | Timestamps (22 tables) | updated_at does not auto-update on 22 of 60 tables |
| [DB-09](#db-09) | Low | Confirmed | Open | Uploads / storage | A stored image path points to a file that does not exist; 3 files are unreferenced |
| [DB-10](#db-10) | Low | Confirmed | Open | Homepage Icons | homepage_custom_icons.recolor is an unused column |
| [CMS-01](#cms-01) | Medium | Confirmed | Open | JS Configurations | JS Configurations are stored but never injected on the public site |
| [CMS-02](#cms-02) | Medium | Potential | Under Review | Doctor Pages, Events, News & Media, Health Pa… | Several CMS modules have no public-site consumer |
| [CMS-03](#cms-03) | Medium | Confirmed | Open | Footer, Pages, Banners, SEO fields, Testimoni… | Stored content still uses the old brand name ("Day Care Surgeries") |
| [CMS-04](#cms-04) | Low | Confirmed | Open | Footer Settings / Homepage Management | Two sources of truth for brand text |
| [CMS-05](#cms-05) | Low | Confirmed | Open | Banners | banner_url accepts any string |
| [CMS-06](#cms-06) | Low | Confirmed | Open | Homepage Icons / Homepage Management | Why Choose Us content is split across two modules |
| [CMS-07](#cms-07) | Low | Confirmed | Open | All modules except Homepage Management | No draft or preview outside Homepage Management; edits go live on save |
| [GC-01](#gc-01) | High | Confirmed | Open | Whole system | There is no single model for "global vs city" content — five different representations |
| [GC-02](#gc-02) | High | Confirmed | Open | Banners / Homepage hero | Banners cannot be global, so the nationwide homepage has no real banner of its own |
| [GC-03](#gc-03) | High | Confirmed | Open | Blogs / City homepage | City homepages never show global blogs |
| [GC-04](#gc-04) | High | Needs decision | Under Review | Homepage (city) | City homepages have no global fallback; a city with little content renders an almost empty page |
| [GC-05](#gc-05) | Medium | Needs decision | Under Review | Testimonials | Testimonials are city-required but the homepage shows every city's reviews on every page |
| [GC-06](#gc-06) | Medium | Potential | Open | Cities / Pages (root URL space) | A new city can collide with an existing page or a reserved route |
| [GC-07](#gc-07) | Low | Confirmed | Open | Menus | Global and city menus can duplicate each other, increasing admin burden |
| [API-01](#api-01) | Medium | Potential | Open | Treatments, Specialities, Testimonials, Docto… | Cross-entity links are validated for existence only, not city or active status |
| [API-02](#api-02) | Medium | Confirmed | Open | Controllers | 67 copies of handleError with inconsistent error mapping |
| [API-03](#api-03) | Medium | Confirmed | Open | All list endpoints | Admin list endpoints are unpaginated and have inconsistent filters |
| [API-04](#api-04) | Low | Confirmed | Open | RBAC data | Permission rows exist that nothing checks |
| [API-05](#api-05) | Low | Confirmed | Open | API conventions | Response envelopes differ by entity |
| [API-06](#api-06) | Low | Confirmed | Open | Controllers | Foreign-key violations (P2003) are never mapped |
| [FE-01](#fe-01) | Medium | Confirmed | Open | Public site | No error, loading or not-found boundaries anywhere in the app |
| [FE-02](#fe-02) | Medium | Confirmed | Open | Public site | Most public copy is hardcoded; only the homepage is CMS-managed |
| [FE-03](#fe-03) | Medium | Confirmed | Open | Cities / SEO | City SEO fields are editable but have no effect |
| [FE-04](#fe-04) | Medium | Confirmed | Open | SEO | SEO coverage gaps: no central SEO module, missing metadata on global detail pages, no sitemap or robots |
| [FE-05](#fe-05) | Low | Confirmed | Open | Homepage hero (external image URL) | External hero image URLs expose visitors to a third-party host and can break silently |
| [FE-06](#fe-06) | Low | Confirmed | Open | Homepage data layer | Duplicate and dead hero/homepage code |
| [FE-07](#fe-07) | Low | Confirmed | Open | Homepage content selection | Homepage items are the first N rows, with no editorial control |
| [SEC-01](#sec-01) | High | Confirmed | Open | Users | No password policy (a one-character password is accepted) |
| [SEC-02](#sec-02) | Medium | Confirmed | Open | Uploads (all modules, including the new homep… | Upload type is trusted from the client and the whole body is buffered first |
| [SEC-03](#sec-03) | High | Needs decision | Under Review | Leads / RBAC | RBAC has no row-level scope: a role that can view leads sees every city and hospital's leads |
| [SEC-04](#sec-04) | Medium | Confirmed | Open | Users / Roles | Delegated admins can escalate privileges |
| [SEC-05](#sec-05) | Medium | Confirmed | Open | All modules | No audit trail for CMS changes |
| [SEC-06](#sec-06) | Low | Confirmed | Open | Development data | Test accounts and data exist in the development database |
| [SEC-07](#sec-07) | Medium | Confirmed | Open | Platform | Carried-over open items from the pre-deployment audit |
| [SEC-08](#sec-08) | Low | Potential | Open | JS Configurations | If JS Configurations are ever injected, admin-authored script becomes a site-wide XSS vector |
| [DEP-01](#dep-01) | Critical | Confirmed | Open | Bootstrap / RBAC | No repeatable way to bootstrap a new environment (first admin, roles, permissions) |
| [DEP-02](#dep-02) | High | Confirmed | Open | Build | prisma generate is not part of install or build |
| [DEP-03](#dep-03) | High | Confirmed | Open | File storage | Uploads are stored on local disk and served from public/uploads |
| [DEP-04](#dep-04) | High | Confirmed | Open | Public site performance | No cross-request caching; every public page hits the database |
| [DEP-05](#dep-05) | Medium | Confirmed | Open | Migrations | Migrations mix schema and RBAC data and depend on pre-existing rows and a role name |
| [DEP-06](#dep-06) | Medium | Confirmed | Open | Configuration | No .env.example, and the deployment checklist is partly inaccurate |
| [DEP-07](#dep-07) | Low | Confirmed | Open | Configuration | NEXT_PUBLIC_SITE_URL is inlined at build time and an invalid value fails the build |
| [DEP-08](#dep-08) | Medium | Confirmed | Open | Source control | Most recent work is uncommitted |
| [GC-08](#gc-08) | High | Needs decision | Under Review | Homepage hero (nationwide) | The nationwide homepage's automatic hero pick can show a CITY banner |
| [FE-08](#fe-08) | Medium | Needs decision | Under Review | Doctors, Hospitals, Blogs (detail pages) | Doctor, hospital and blog detail headers are not standardised to the hero height |
| [FE-09](#fe-09) | Low | Needs decision | Under Review | Listing pages (doctors, hospitals, specialiti… | Listing pages have no hero, so there is nothing to standardise |
| [FE-10](#fe-10) | Low | Confirmed | Open | Homepage, city homepage, speciality detail hero | Below the lg breakpoint the hero's lead form moves under the hero, and the form is mounted twice |
| [FE-11](#fe-11) | Low | Confirmed | Fixed | City Treatments | The city treatment hero has no background image by design |
| [CMS-08](#cms-08) | Low | Needs decision | Under Review | Banners (mobile image) | No recommended size is defined for mobile hero images |
| [DB-11](#db-11) | Low | Confirmed | Open | Banners, Specialities, Treatments, Global Spe… | Hero image columns now hold either an upload path or an external URL |
| [DB-12](#db-12) | Low | Confirmed | Open | Specialities, Treatments, Global Specialities… | Legacy image columns (speciality_logo, image) are kept but no longer read; hero_image/content_images were backfilled from them |
| [DB-13](#db-13) | Low | Confirmed | Open | Specialities, Treatments (hospitals) | Legacy single `hospital_id` columns are kept as a synchronised mirror of the new many-to-many tables |
| [CMS-09](#cms-09) | Low | Confirmed | Open | Specialities, Treatments (icon / image uploads) | SVG icons cannot be uploaded; icon and image uploads accept JPG, PNG, WEBP and GIF only |
| [CMS-10](#cms-10) | Low | Confirmed | Open | Specialities, Treatments (Content Images) | Content images are uploaded as soon as they are chosen, so cancelling the form leaves unused files |

---

## B. Database Architecture Issues

### DB-01
**seo_url has no format validation; a live row contains spaces, a pipe and capitals**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | All modules with seo_url |

- **Affected files / tables / APIs:** validators/*.validator.ts (20 of 21 seo_url schemas are only min(1)/max(255); only global-treatment.validator.ts has a slug regex); every admin form (no slug helper); tables with seo_url (21); live row treatments.id=11.
- **Current behavior:** Any string is accepted. treatments.id=11 has seo_url = "Throat Surgery in Hyderabad | Day Care Surgeries" (an SEO title pasted into the URL field), so its public URL is /hyderabad/treatments/Throat Surgery in Hyderabad | Day Care Surgeries.
- **Expected behavior:** A URL-safe slug, as services/menu.service.ts (slugify) and global-treatment.validator.ts already treat it.
- **Root cause:** No shared slug schema; each validator copy-pasted the generic string rule; admin forms offer no slug generation or hint.
- **Recommended fix:** One shared seoUrlSchema (lowercase letters, digits, single hyphens) used by every validator; admin helper to generate/normalise from the title; separate, approved data cleanup of treatments.id=11.
- **Dependencies / regression risks:** None (foundation). GC-06 reuses the same policy. Risk: changing existing slugs breaks inbound links; audit every stored seo_url before enforcing.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-02
**seo_url is unique per table across ALL cities, so a second city cannot reuse a slug**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Needs decision | Under Review | Doctors, Hospitals, Specialities, Treatments, Testimonials, Doctor Pages, Locations |

- **Affected files / tables / APIs:** prisma/schema.prisma (@unique on seo_url, no composite with city_id); lib/public/{doctors,hospitals,specialities,treatments}.ts (resolvers look up by seo_url alone, then redirect to the owning city).
- **Current behavior:** "general-surgery" exists for Hyderabad; Mumbai cannot create a speciality with the same slug (409) and must invent a suffixed one.
- **Expected behavior:** Unclear: the resolvers deliberately treat the slug as globally unique and canonicalise the city in the URL (wrong-city redirect). Whether same-slug-per-city is a business need is not documented.
- **Root cause:** Global unique constraint plus slug-only lookups (a consistent but unstated design).
- **Recommended fix:** Either document global uniqueness as a rule (and surface it in the admin form hint) or move to (city_id, seo_url) uniqueness and change every resolver.
- **Dependencies / regression risks:** GC-01 (scope model). Large regression surface if per-city uniqueness is chosen.
- **History:** 2026-11-24 — identified in the system audit (status Under Review).

### DB-03
**"Delete" is a soft deactivate with no lifecycle rules; deactivating a parent leaves its content active**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | Cities, Hospitals, Doctors, Locations, Languages, Banners, Specialities (and every DELETE endpoint) |

- **Affected files / tables / APIs:** services/{city,hospital,doctor,location,language,banner}.service.ts (delete* sets status=inactive); services/speciality.service.ts (only ensureNoActiveChildren); lib/public/doctors.ts, lib/public/homepage.ts (no city.status check).
- **Current behavior:** Deactivating a city does not touch its doctors, hospitals, specialities, treatments, banners or testimonials; deactivating a hospital leaves doctors/specialities/treatments that reference it active. Nationwide listings (getDoctorsPage, /hospitals, search) filter only the entity's own status, so they can link into an inactive city whose root page then 404s (getCityBySeoUrl is active-only). The detail resolvers do not check the city status either. No hard delete exists, so slugs stay reserved forever.
- **Expected behavior:** A defined rule for what happens to dependants (block, cascade-deactivate, or hide). Not documented anywhere; only specialities enforce one.
- **Root cause:** Soft delete implemented per service without a shared lifecycle policy.
- **Recommended fix:** Decide the policy (recommended: block deactivating a parent with active dependants, plus public queries that require active parents), then apply it uniformly; add an explicit hard-delete/archive path.
- **Dependencies / regression risks:** API-01 (shared active/same-city validation). Mechanism confirmed in code; no row in the current data exhibits it (all active content is in active cities).
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-04
**Three overlapping speciality taxonomies and two treatment tiers with nullable, unenforced links**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Specialities, Global Specialities, Doctor Specialities, Treatments, Global Treatments |

- **Affected files / tables / APIs:** tables specialities, global_specialities, doctor_specialities (+ speciality_* mappings), treatments, global_treatments; specialities.global_speciality_id, treatments.global_treatment_id (nullable, SetNull).
- **Current behavior:** Live data: 3 of 7 global specialities have no city speciality; 4 of 6 global treatments have no city treatment; 4 of 6 city treatments are not linked to any global treatment. Nothing keeps the layers consistent.
- **Expected behavior:** One documented relationship between global and city content (see GC-01).
- **Root cause:** Global tier added later as a parallel table set instead of a scope on the existing one.
- **Recommended fix:** Do not merge now. Document the intended relationship, add admin-side visibility of unlinked items, and decide long-term consolidation after GC-01.
- **Dependencies / regression risks:** GC-01. Consolidation is a large refactor — last in the roadmap.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-05
**Duplicated sections and FAQ systems, each with its own controller, service, validator and UI**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Sections / FAQs (6 section stacks, 8 FAQ stacks) |

- **Affected files / tables / APIs:** tables page_sections, speciality_sections, treatment_sections, hospital_sections, global_speciality_sections, global_treatment_sections; blog_faqs, doctor_faqs, hospital_faqs, speciality_faqs, treatment_faqs, global_speciality_faqs, global_treatment_faqs, general_faqs.
- **Current behavior:** Near-identical logic (ordering, reorder, image upload, validation) is copied per entity, so fixes and validation rules drift (e.g. different image-path validators, different error mapping).
- **Expected behavior:** One shared implementation per concept.
- **Root cause:** Feature copied per entity.
- **Recommended fix:** Out of scope for stabilisation; extract shared helpers only when a given file is touched for another reason.
- **Dependencies / regression risks:** None; do not start before the foundational fixes.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-06
**language_id is required on 8 tables but the public site effectively ignores it**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Languages (cities, blogs, doctors, treatments, testimonials, menus, pages, doctor_specialities) |

- **Affected files / tables / APIs:** lib/public/menu.ts (uses the first ACTIVE language for every city: languages.find(status === active)); components/public/doctors/DoctorHighlights.tsx; cities.language_id is never used to pick content.
- **Current behavior:** Only one language exists. With a second language, menus would be filtered by whichever language happens to be first, not the visiting city's language.
- **Expected behavior:** Not defined; multi-language support is not implemented on the public site.
- **Root cause:** Language dimension modelled in the schema but never implemented end to end.
- **Recommended fix:** Decide whether multi-language is a requirement. If not, document language as inert; if yes, plan it as a separate project.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-07
**Inconsistent onDelete rules**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Foreign keys |

- **Affected files / tables / APIs:** prisma/schema.prisma — 84 relations: 36 Cascade, 18 Restrict, 4 SetNull, 26 unspecified (database default RESTRICT); e.g. homepage_icon_settings.city_id Cascade vs banners.city_id default.
- **Current behavior:** Because every delete is soft, these rules rarely fire, but they would behave differently if hard delete is ever added.
- **Expected behavior:** A deliberate rule per relation.
- **Root cause:** Rules chosen per feature as it was built.
- **Recommended fix:** Review together with DB-03's lifecycle policy; no change on its own.
- **Dependencies / regression risks:** DB-03.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-08
**updated_at does not auto-update on 22 of 60 tables**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Timestamps (22 tables) |

- **Affected files / tables / APIs:** No @updatedAt anywhere in the schema; tables without ON UPDATE CURRENT_TIMESTAMP: ai_configurations, consultation_form_settings, contact_page_settings, doctor_awards, doctor_faqs, footer_settings, global_specialities, global_speciality_faqs, global_speciality_sections, global_treatment_faqs, global_treatment_sections, global_treatments, homepage_custom_icons, homepage_icon_settings, homepage_settings, hospital_insurance_companies, hospital_sections, insurance_companies, page_sections, speciality_sections, treatment_sections, website_theme_settings.
- **Current behavior:** Older tables (baseline) update automatically; tables added by later migrations rely on each service remembering to set updated_at.
- **Expected behavior:** Consistent maintenance of updated_at.
- **Root cause:** Later migrations were written with only DEFAULT CURRENT_TIMESTAMP.
- **Recommended fix:** Either add ON UPDATE in one migration or use Prisma @updatedAt; verify services that set it manually.
- **Dependencies / regression risks:** None. Low risk.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-09
**A stored image path points to a file that does not exist; 3 files are unreferenced**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Uploads / storage |

- **Affected files / tables / APIs:** hospitals.hospital_image = /uploads/hospital/91/apollo-hospitals-jubilee-hills-hyderabad.jpg.webp (missing on disk; legacy path style /uploads/hospital/<id>/ vs current /uploads/hospitals/<uuid>); unreferenced: uploads/gallery/3a7da906…png, uploads/global-specialities/b0ae5525…jpg, uploads/hospitals/23eadde0…png.
- **Current behavior:** That hospital shows a broken image. Replaced/removed uploads are not cleaned up in most modules (only Banners, Homepage Management and Footer delete old files).
- **Expected behavior:** Every stored path resolves; replaced files are removed.
- **Root cause:** Imported legacy data plus per-module cleanup behaviour.
- **Recommended fix:** Data fix (re-upload) and a one-off orphan report; adopt the Homepage Management cleanup pattern when touching other upload fields.
- **Dependencies / regression risks:** DEP-03 (storage strategy).
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-10
**homepage_custom_icons.recolor is an unused column**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Homepage Icons |

- **Affected files / tables / APIs:** prisma/schema.prisma (documented as unused), components/public/home/HomepageIconGlyph.tsx.
- **Current behavior:** Written but never read.
- **Expected behavior:** No dead columns.
- **Root cause:** Reverted feature left in place to avoid a migration.
- **Recommended fix:** Drop in a future cleanup migration.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DB-11
**Hero image columns now hold either an upload path or an external URL**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Banners, Specialities, Treatments, Global Specialities/Treatments, page hero sections |

- **Affected files / tables / APIs:** banners.banner_image/mobile_banner_image, specialities.hero_image, treatments.hero_image, global_specialities.hero_image, global_treatments.hero_image (VARCHAR(500)); page_sections.content.image. (The Speciality/Treatment hero columns were renamed in effect by the Hero / Content / Icon task — see DB-12.)
- **Current behavior:** No schema change was made: the same column stores /uploads/… or an https URL. Code that reads these columns for other purposes (listing cards use toLocalImageUrl) ignores URLs and falls back to the card icon; the hero readers use toHeroImageSrc. Deleting a URL value is a no-op for storage (only /uploads/ paths are deleted).
- **Expected behavior:** As built (decision D-18).
- **Root cause:** Avoided new columns by design.
- **Recommended fix:** None. If listing cards should also show URL images, switch those readers to toHeroImageSrc and render remote images unoptimised.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified during the Hero standard task (status Open).
- **History:** 2026-11-24 — Speciality/Treatment hero images now live in the new hero_image columns (DB-12); card icons (card_icon) are URL-capable and read with toHeroImageSrc, so listing cards now show URL icons too. Status unchanged.

### DB-12
**Legacy image columns (speciality_logo, image) are kept but no longer read; hero_image/content_images were backfilled from them**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Specialities, Treatments, Global Specialities, Global Treatments (images) |

- **Affected files / tables / APIs:** prisma/schema.prisma; migration 20261125100000_add_hero_and_content_images; specialities.speciality_logo, treatments.speciality_logo, global_specialities.image, global_treatments.image (legacy); new hero_image VARCHAR(500) and content_images JSON on the same four tables.
- **Current behavior:** One column used to hold "the" image of an entity and was shown as the hero on some pages and as a content illustration on others. The migration copied (never moved) each value: specialities and global_* -> hero_image (specialities also -> content_images[0], because their old image was ALSO shown in the Overview); treatments -> content_images[0] only (their old image was a content illustration). The legacy columns and every uploaded file are untouched, and the app no longer reads or writes the legacy columns. Replacing an image never deletes a file that another field (including a legacy column) still references, so backfilled records keep their old files on disk after the admin replaces them.
- **Expected behavior:** Three independent fields per entity (hero_image, content_images, card_icon) — decision D-21.
- **Root cause:** A single image column served three different purposes.
- **Recommended fix:** None needed now. Optionally drop the legacy columns in a later cleanup migration once the new fields have been confirmed in production; deleting them also frees the orphaned files (an orphan check must be run first).
- **Dependencies / regression risks:** Deployment: run prisma migrate deploy before releasing this code (the app selects the new columns).
- **History:** 2026-11-24 — identified during the Hero standard task (status Open).

### DB-13
**Legacy single `hospital_id` columns are kept as a synchronised mirror of the new many-to-many tables**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Specialities, Treatments (hospitals) |

- **Affected files / tables / APIs:** prisma/schema.prisma; migration 20261201100000_add_speciality_treatment_hospitals; specialities.hospital_id, treatments.hospital_id (legacy); speciality_hospitals, treatment_hospitals (new); services/hospital-assignment.service.ts; GET/POST/PUT /api/specialities and /api/treatments.
- **Current behavior:** A speciality or treatment can be assigned to many hospitals through the junction tables (source of truth). The old single `hospital_id` is still written by the application (first assigned hospital, or NULL) and still returned as `hospital_id` / `hospital`, so older readers keep working. Nothing in the app reads it any more.
- **Expected behavior:** After one release the legacy columns and the legacy request/response fields are removed (decision D-26).
- **Root cause:** One hospital per speciality/treatment was modelled as a single nullable FK.
- **Recommended fix:** In a later release, once every consumer uses `hospital_ids` / `hospitals`: stop returning `hospital`, then drop the two columns and their FKs/indexes in a cleanup migration.
- **Dependencies / regression risks:** External API consumers of `hospital_id` see only the first hospital when several are assigned. Dropping the columns must wait for the rollback window to close.
- **History:** 2026-12 — introduced by the many-to-many hospital assignment (status Open). Verified by `npm run test:hospitals` that the mirror stays in sync on create, update, legacy-field writes and clearing.

---

## C. Admin CMS Issues

### CMS-01
**JS Configurations are stored but never injected on the public site**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | JS Configurations |

- **Affected files / tables / APIs:** app/dcs-panel/(protected)/js-configurations, controllers/js-configuration.controller.ts, services/js-configuration.service.ts, table js_configurations; no consumer in lib/public, app/(public), components/public or app/layout.tsx.
- **Current behavior:** The module saves scripts that have no effect. If it is wired up later, the current CSP (script-src 'self' 'unsafe-inline', no third-party hosts) would block most analytics tags.
- **Expected behavior:** Not documented; the module's intended behaviour (analytics/tag injection) is not implemented.
- **Root cause:** Admin half built without the frontend half.
- **Recommended fix:** Decide whether to implement (with CSP and security review) or hide the module.
- **Dependencies / regression risks:** SEC-08.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### CMS-02
**Several CMS modules have no public-site consumer**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Potential | Under Review | Doctor Pages, Events, News & Media, Health Packages, Google Reviews, Ovulation Calculator, Symptom Checker, lead tables |

- **Affected files / tables / APIs:** No import of these services from lib/public, app/(public), components/public: doctor-page, event, news-media, health-package, google-review, ovulation-calculator, symptom, symptom-part, symptom-article, bookaform, feedback-lead, international-patient-lead, ai-configuration (admin-only by design). The lead modules (bookaform_data, feedback_leads, international_patient_leads) have admin viewers but no public creation endpoint; ovulation_calculator has no public form.
- **Current behavior:** Admins can maintain content that never appears on the website, or view leads that nothing creates.
- **Expected behavior:** Unknown — these may be planned/phased features or fed by external systems. Method note: consumers were detected by service imports, so direct SQL use would be missed.
- **Root cause:** Not determinable from the repository.
- **Recommended fix:** Business to confirm which modules are live, planned or legacy; hide or document the rest.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Under Review).

### CMS-03
**Stored content still uses the old brand name ("Day Care Surgeries")**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Footer, Pages, Banners, SEO fields, Testimonials, FAQs, Treatments, Specialities |

- **Affected files / tables / APIs:** Database content: 29 text columns across 15 tables (e.g. footer_settings.brand_primary/description/copyright_text, pages.body/meta_*, specialities/treatments.meta_title, global_speciality_faqs, testimonials.description) and banners.id=1 name "Day Care Surgeries — Hyderabad".
- **Current behavior:** Code was rebranded to MediyaHealth; CMS content was deliberately not changed. The footer row overrides the new code defaults, so the live footer still shows the old name.
- **Expected behavior:** Brand consistent site-wide before go-live.
- **Root cause:** Content is data, not code.
- **Recommended fix:** Edit in the admin or via a reviewed SQL script after the team classifies which occurrences are the brand versus the generic phrase "day care surgery".
- **Dependencies / regression risks:** None. Do before launch.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### CMS-04
**Two sources of truth for brand text**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Footer Settings / Homepage Management |

- **Affected files / tables / APIs:** footer_settings.brand_primary/brand_accent/logo vs homepage_settings.content.wordmark (header).
- **Current behavior:** The header wordmark is edited in Homepage Management; the footer brand is edited in Footer Settings. Neither follows the other (decision D-05).
- **Expected behavior:** One brand definition (decision pending).
- **Root cause:** Header wordmark was added without changing the footer module.
- **Recommended fix:** Optionally make the footer default to the header wordmark.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### CMS-05
**banner_url accepts any string**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Banners |

- **Affected files / tables / APIs:** validators/banner.validator.ts (banner_url: z.string().max(500)); components/public/home/HeroBanner.tsx (validates at render).
- **Current behavior:** javascript:/data: values can be saved. The hero validates before rendering, so there is no current exploit.
- **Expected behavior:** Same safe-link rules as every other CMS link (isValidFooterHref).
- **Root cause:** Field predates the shared link validator.
- **Recommended fix:** Reuse the footer link validator in the banner validator.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).
- **History:** 2026-11-24 — Banner image fields now validate external URLs (https only). banner_url (the banner's link) is still unvalidated. Status unchanged.

### CMS-06
**Why Choose Us content is split across two modules**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Homepage Icons / Homepage Management |

- **Affected files / tables / APIs:** Homepage Icons (global + per-city icon overrides for the four built-in cards) and Homepage Management (text, order, enable/disable, new cards).
- **Current behavior:** Per decision D-04 the four built-in cards keep reading their icons from Homepage Icons. An editor must know to go to two places.
- **Expected behavior:** Documented behaviour (it is, in both admin pages).
- **Root cause:** Backward compatibility requirement.
- **Recommended fix:** None now; revisit when per-city homepage content is considered.
- **Dependencies / regression risks:** GC-01.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### CMS-07
**No draft or preview outside Homepage Management; edits go live on save**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | All modules except Homepage Management |

- **Affected files / tables / APIs:** Footer Settings, Website Appearance, Consultation Form Settings, Contact Page Settings and every content module (only a status flag).
- **Current behavior:** Footer shows "Changes are now live"; theme changes apply immediately. Only the homepage has draft → preview → publish.
- **Expected behavior:** Not specified.
- **Root cause:** Workflow built only for the homepage.
- **Recommended fix:** Apply the draft/publish pattern to other high-impact settings if the team wants it.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### CMS-08
**No recommended size is defined for mobile hero images**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Needs decision | Under Review | Banners (mobile image) |

- **Affected files / tables / APIs:** components/admin/banners/BannerFormDialog.tsx, components/admin/homepage/HeroImageEditor.tsx (mobile image).
- **Current behavior:** Only the desktop image has a documented standard (1920 × 600, 16:5). The mobile image field says it is cropped to the 480 px mobile hero and shows no size warning.
- **Expected behavior:** A decided mobile size/ratio, if one is wanted.
- **Root cause:** The standard was specified for desktop only.
- **Recommended fix:** Decide a mobile recommendation and add it to lib/hero-image.ts.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified during the Hero standard task (status Under Review).

### CMS-09
**SVG icons cannot be uploaded; icon and image uploads accept JPG, PNG, WEBP and GIF only**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Specialities, Treatments (icon / image uploads) |

- **Affected files / tables / APIs:** lib/upload (shared image rules), components/admin/HeroImageField.tsx, components/admin/ContentImagesField.tsx.
- **Current behavior:** The icon field recommends a square 512 × 512 transparent PNG or WebP. The shared upload layer used by the Speciality/Treatment forms accepts raster images only; SVG is accepted only by Homepage Management custom icons, which pass it through lib/sanitize-svg (services/homepage-custom-icon.service.ts). An https URL to an SVG is accepted in the icon field and is loaded by the visitor's browser as an <img>, where scripts do not run.
- **Expected behavior:** SVG icons, if wanted, uploaded safely.
- **Root cause:** The shared upload allow-list was deliberately kept to raster formats.
- **Recommended fix:** Only if SVG is required: route entity icon uploads through the existing lib/sanitize-svg (as the Homepage custom icons do) with a separate icon allow-list; do not widen the shared list.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified during the Hero standard task (status Open).

### CMS-10
**Content images are uploaded as soon as they are chosen, so cancelling the form leaves unused files**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Specialities, Treatments (Content Images) |

- **Affected files / tables / APIs:** components/admin/ContentImagesField.tsx; /api/{specialities,treatments,global-specialities,global-treatments}/section-image.
- **Current behavior:** To reuse the existing upload infrastructure, each content image goes through the module's section-image endpoint immediately and the returned path is saved with the record when the form is submitted. Closing the form without saving, or removing an image before saving, leaves that file on disk. The same happens today with CMS content-section images (DB-09).
- **Expected behavior:** No orphan files.
- **Root cause:** The section-image endpoints store the file before the owning record is saved.
- **Recommended fix:** Periodic orphan-file sweep (files under /uploads not referenced by any column), shared with DB-09.
- **Dependencies / regression risks:** DB-09.
- **History:** 2026-11-24 — identified during the Hero standard task (status Open).

---

## D. Global vs City Architecture Issues

### GC-01
**There is no single model for "global vs city" content — five different representations**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | Whole system |

- **Affected files / tables / APIs:** See docs/system/04-global-vs-city.md. (1) City required, no global: banners, doctors, hospitals, specialities, treatments, testimonials, doctor_pages, locations. (2) city_id NULL = global with an explicit scope field in the API/UI: blogs, pages, menus. (3) Separate global tables: global_specialities, global_treatments. (4) NULL city row = global default plus per-city override rows: homepage_icon_settings. (5) Single global row, no city dimension: homepage_settings, footer_settings, consultation_form_settings, contact_page_settings, website_theme_settings, general_faqs.
- **Current behavior:** Each module answers "what is global?" differently, so admin forms, APIs and the public resolvers behave inconsistently (see GC-02 to GC-07).
- **Expected behavior:** Per module, an explicit, documented rule. Not every module should be global-capable: doctors, hospitals and locations are physical city entities; banners, blogs, pages, menus and homepage content are the cases where scope matters.
- **Root cause:** Features were added incrementally with the scope decision made per feature.
- **Recommended fix:** Make an explicit per-module decision (table in doc 04) and apply the blogs/pages/menus pattern (nullable city_id + scope) only where global is genuinely required.
- **Dependencies / regression risks:** Foundation for GC-02, GC-03, GC-04, GC-05, DB-02 and SEC-03. No code change until the decision is approved.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### GC-02
**Banners cannot be global, so the nationwide homepage has no real banner of its own**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | Banners / Homepage hero |

- **Affected files / tables / APIs:** prisma banners.city_id NOT NULL; validators/banner.validator.ts (city_id positive int, required); components/admin/banners/BannerFormDialog.tsx (city select, no Global option); components/public/home/HeroBanner.tsx; both live banners belong to Hyderabad; Mumbai has none.
- **Current behavior:** A banner named "MediyaHealth - Global" can only be attached to a city. The nationwide homepage either picks the lowest sort-order banner of ANY city (automatic) or the one chosen in Homepage Management, which is itself a Hyderabad banner. Per-device image sources (upload / URL) were added to Homepage Management as a workaround for the missing global banner.
- **Expected behavior:** Banners should support a Global scope like blogs/pages/menus (nullable city_id + explicit scope), with the nationwide homepage using global banners and a city homepage using its own city banner, falling back to a global one.
- **Root cause:** city_id modelled as required when the Banners module was built; the homepage was added later.
- **Recommended fix:** Add scope (global/city) to Banners following the blogs/pages pattern; make the Homepage hero selector list global banners; keep city banners for city homepages.
- **Dependencies / regression risks:** GC-01 decision; migration changing banners.city_id to nullable; GC-04 (fallback); Homepage Management hero (hero_banner_id semantics). Regression risk: existing hero resolution, banner listing filters, Homepage Management preview.
- **History:** 2026-11-24 — identified in the system audit (status Open).
- **History:** 2026-11-24 — Hero standard task: heroes were standardised (see docs/system/08-hero-standard.md) and hero images can now be uploaded or given as a URL. Banner scope (city required, no Global) was deliberately NOT changed; status stays Open.

### GC-03
**City homepages never show global blogs**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | Blogs / City homepage |

- **Affected files / tables / APIs:** lib/public/homepage.ts getHomepageBlogs → services/blog.service.ts getBlogs({ city_id }); components/public/home/BlogsSection.tsx; blogs table (both active blogs have city_id NULL).
- **Current behavior:** Verified by rendering: /hyderabad and /mumbai contain no #blogs-heading, while / does. getHomepageBlogs filters city_id = <city>, which excludes global (NULL) blogs.
- **Expected behavior:** Blogs now have an explicit global scope (blog.service derives scope from city_id NULL). A city homepage should plausibly show global blogs plus that city's blogs — the homepage query was not updated when global blogs were introduced. Needs confirmation of the exact rule.
- **Root cause:** Global scope was added to blogs without updating this consumer.
- **Recommended fix:** Change the query to (city_id = cityId OR city_id IS NULL) once the rule is confirmed.
- **Dependencies / regression risks:** GC-01. Regression risk: ordering and the section limit when both kinds are present.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### GC-04
**City homepages have no global fallback; a city with little content renders an almost empty page**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Needs decision | Under Review | Homepage (city) |

- **Affected files / tables / APIs:** lib/public/homepage.ts (city branches of getHomepageSpecializedCare/Doctors/Hospitals/Blogs); components/public/home/HeroBanner.tsx.
- **Current behavior:** Verified: /mumbai renders only Why Choose, testimonials, FAQ, final CTA and Locations — no hero image (no Mumbai banner), no specialities, doctors, hospitals or blogs. The nationwide homepage shows global specialities/treatments while a city shows only its own rows.
- **Expected behavior:** Business rule not documented. Options: show global content when the city has none, or show an explicit "coming soon" state.
- **Root cause:** Each section was built for either nationwide or city context, with no fallback policy.
- **Recommended fix:** Decide the policy, then implement it once in lib/public/homepage.ts.
- **Dependencies / regression risks:** GC-01, GC-02, GC-03.
- **History:** 2026-11-24 — identified in the system audit (status Under Review).

### GC-05
**Testimonials are city-required but the homepage shows every city's reviews on every page**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Needs decision | Under Review | Testimonials |

- **Affected files / tables / APIs:** testimonials.city_id NOT NULL; lib/public/homepage.ts getHomepageReviews() (deliberately takes no cityId); components/public/home/ReviewsSection.tsx.
- **Current behavior:** /mumbai shows 10 reviews that all belong to Hyderabad.
- **Expected behavior:** The code states this is intentional; whether a city page should show only that city's reviews is a business decision.
- **Root cause:** Documented design choice in the data layer.
- **Recommended fix:** Confirm the rule; if per-city, filter by cityId with a global fallback.
- **Dependencies / regression risks:** GC-01, GC-04.
- **History:** 2026-11-24 — identified in the system audit (status Under Review).

### GC-06
**A new city can collide with an existing page or a reserved route**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Potential | Open | Cities / Pages (root URL space) |

- **Affected files / tables / APIs:** services/page.service.ts (checks reserved slugs and existing cities); services/city.service.ts + validators/city.validator.ts (no reserved-slug or page check); lib/public/root-resolver.ts (city is resolved before page, so a clashing page becomes unreachable).
- **Current behavior:** The protection is one-directional: creating a page checks cities and reserved slugs; creating a city does not check pages or reserved paths (e.g. blogs, api).
- **Expected behavior:** Both entities share the root URL space, so both need the same check.
- **Root cause:** Check added only on the page side.
- **Recommended fix:** Apply isReservedRootSlug and a page-collision check in the city service.
- **Dependencies / regression risks:** DB-01 (slug policy). Not observed in current data (no collision).
- **History:** 2026-11-24 — identified in the system audit (status Open).

### GC-07
**Global and city menus can duplicate each other, increasing admin burden**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Menus |

- **Affected files / tables / APIs:** menus table (27 rows: 17 global, 7 Hyderabad, 3 Mumbai); lib/public/menu.ts merges both sets; seeded duplicates such as menu-for-patients (Hyderabad) and for-patients-global.
- **Current behavior:** The merge rules are intricate (documented in code) and server-side guards exist (ParentMenuCityMismatchError, MenuTargetCityMismatchError). No duplicate rendering was observed on /hyderabad.
- **Expected behavior:** Not specified.
- **Root cause:** Global menus were added alongside pre-existing per-city menus.
- **Recommended fix:** Document the rules (done in doc 04); consider a read-only "effective menu" preview in admin.
- **Dependencies / regression risks:** GC-01.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### GC-08
**The nationwide homepage's automatic hero pick can show a CITY banner**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Needs decision | Under Review | Homepage hero (nationwide) |

- **Affected files / tables / APIs:** components/public/home/HeroBanner.tsx (nationwide branch with no custom image and no banner selected: lowest sort-order active banner of ANY city); prisma banners.city_id NOT NULL (no global banners).
- **Current behavior:** With nothing configured in Homepage Management the Global homepage renders whichever city's banner has the lowest sort order. This conflicts with the stated rule that a City hero must not appear on the Global page. The Hero standard task deliberately did not change it (instruction: do not change Global/City business logic).
- **Expected behavior:** Global and City hero content kept completely separate, with no automatic cross-over: the Global homepage uses only a Global hero (an uploaded image, an image URL or an explicitly selected banner); a city homepage uses only its own city's banner.
- **Root cause:** Banners have no Global scope (GC-02), so the nationwide page borrows a city banner by default.
- **Recommended fix:** After GC-01/GC-02: remove the automatic cross-city pick and render the Global hero from Global sources only (or none). Until then, always configure the nationwide hero image explicitly in Homepage Management (upload / URL / selected banner).
- **Dependencies / regression risks:** GC-01, GC-02. Regression risk: the nationwide hero would have no image until one is configured.
- **History:** 2026-11-24 — identified during the Hero standard task (status Under Review).

---

## E. Backend / API Issues

### API-01
**Cross-entity links are validated for existence only, not city or active status**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Potential | Open | Treatments, Specialities, Testimonials, Doctor Pages |

- **Affected files / tables / APIs:** services/treatment.service.ts (ensureSpecialityExists, ensureHospitalExists), services/speciality.service.ts (ensureHospitalExists), services/testimonial.service.ts (ensureDoctor/Hospital/SpecialityExists), services/doctor-page.service.ts (ensureSpecialityExists). Location↔city IS enforced (LocationCityMismatchError in 7 services) and doctor↔hospital city is enforced (HospitalCityMismatchError).
- **Current behavior:** An API caller can link a Mumbai treatment to a Hyderabad speciality or hospital, or to an inactive one. The admin UI filters options, so current data is consistent (checked: zero mismatches), but the server does not enforce it.
- **Expected behavior:** Same rule as location/doctor-hospital.
- **Root cause:** Rule applied to the first relations and not extended.
- **Recommended fix:** Add same-city and active checks to those ensure* helpers.
- **Dependencies / regression risks:** DB-03 (lifecycle policy).
- **History:** 2026-11-24 — identified in the system audit (status Open). 2026-12 — **partially addressed:** speciality → hospitals and treatment → hospitals are now same-city enforced on the server (`hospital-assignment.service.ts`, covered by `npm run test:hospitals`); treatment → speciality, testimonial → doctor/hospital/speciality and doctor-page → speciality are still existence-only, and active status is still not checked. Status stays Open.

### API-02
**67 copies of handleError with inconsistent error mapping**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Controllers |

- **Affected files / tables / APIs:** controllers/*.controller.ts — 40 of 67 map Prisma known errors (P2002 → 409); 27 do not (e.g. footer, website-theme, homepage settings, sections, role-permission).
- **Current behavior:** The same database error yields 409 in one module and a generic 500 in another.
- **Expected behavior:** One consistent mapping.
- **Root cause:** Each controller owns its own handler.
- **Recommended fix:** Extract a shared error mapper; migrate controllers opportunistically.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### API-03
**Admin list endpoints are unpaginated and have inconsistent filters**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | All list endpoints |

- **Affected files / tables / APIs:** GET /api/* list routes; only 5 services implement skip/take (public listings); e.g. banners list has no filters while doctors supports language, city, location, status.
- **Current behavior:** The full table is returned and filtered in the browser.
- **Expected behavior:** Pagination and consistent filters (scope/city/status).
- **Root cause:** Built for small datasets.
- **Recommended fix:** Add pagination and a common filter contract (city_id, scope, status) as modules are touched.
- **Dependencies / regression risks:** GC-01 for the scope filter.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### API-04
**Permission rows exist that nothing checks**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | RBAC data |

- **Affected files / tables / APIs:** blog-faqs.view/create/update/delete (controllers/blog-faq.controller.ts actually requires blogs.*); module insurance-claim-leads has no permissions and no code.
- **Current behavior:** The Content Manager role holds blog-faqs.* grants that have no effect.
- **Expected behavior:** Grants map to real checks.
- **Root cause:** Module rows seeded ahead of or apart from the code.
- **Recommended fix:** Either check blog-faqs.* or remove the rows; remove or implement insurance-claim-leads.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### API-05
**Response envelopes differ by entity**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | API conventions |

- **Affected files / tables / APIs:** All controllers: { success, <entityKey> } with a different key per route (doctor, blog, settings, path, sections, …) and optional message.
- **Current behavior:** Clients must know each key.
- **Expected behavior:** Not specified.
- **Root cause:** No shared response helper.
- **Recommended fix:** Document (done in doc 05); standardise only if a client SDK is introduced.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### API-06
**Foreign-key violations (P2003) are never mapped**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Controllers |

- **Affected files / tables / APIs:** No controller handles P2003 (0 of 67).
- **Current behavior:** A race or direct API call that references a missing row returns a generic 500 instead of a 400/409.
- **Expected behavior:** A clear client error.
- **Root cause:** Relies on ensure*Exists pre-checks.
- **Recommended fix:** Include P2003 in the shared mapper from API-02.
- **Dependencies / regression risks:** API-02.
- **History:** 2026-11-24 — identified in the system audit (status Open).

---

## F. Frontend / Data Flow Issues

### FE-01
**No error, loading or not-found boundaries anywhere in the app**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Public site |

- **Affected files / tables / APIs:** No loading.tsx, error.tsx, not-found.tsx or global-error.tsx under app/.
- **Current behavior:** notFound() renders Next's default unbranded 404; an unexpected exception on a public page shows the framework default error.
- **Expected behavior:** A branded 404 and a graceful error page.
- **Root cause:** Never created.
- **Recommended fix:** Add app/not-found.tsx, app/error.tsx and global-error.tsx; add loading states only where it helps.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### FE-02
**Most public copy is hardcoded; only the homepage is CMS-managed**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Public site |

- **Affected files / tables / APIs:** Brand-name literals in 19 public files; listing pages (doctors, hospitals, specialities, treatments, search, city listings), mobile menu, metadata descriptions, breadcrumb labels, CTA labels.
- **Current behavior:** Changing these requires a code change and deployment.
- **Expected behavior:** Decide which strings must be editable.
- **Root cause:** Homepage Management covers the homepage only.
- **Recommended fix:** Inventory the strings that need editorial control; extend the settings-document pattern selectively.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).
- **History:** 2026-11-24 — Hero heights are now defined once (app/globals.css .hero-standard) instead of per component; the copy inside the heroes is still hardcoded outside the homepage. Status unchanged.

### FE-03
**City SEO fields are editable but have no effect**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Cities / SEO |

- **Affected files / tables / APIs:** validators/city.validator.ts and components/admin/cities/CityFormDialog.tsx expose meta_title/meta_description/meta_keywords; app/(public)/[rootSlug]/page.tsx generateMetadata returns {} for the city branch.
- **Current behavior:** Verified: /hyderabad and /mumbai both render <title>MediyaHealth</title>.
- **Expected behavior:** The city's saved meta values (the page branch already does this).
- **Root cause:** Comment in code states city SEO was out of scope at the time.
- **Recommended fix:** Use the city meta fields in generateMetadata with the same fallback as pages.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### FE-04
**SEO coverage gaps: no central SEO module, missing metadata on global detail pages, no sitemap or robots**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | SEO |

- **Affected files / tables / APIs:** app/(public)/dcg/[seoUrl]/page.tsx and dcg/[seoUrl]/[treatmentSeoUrl]/page.tsx (no generateMetadata); no app/sitemap.ts or robots.ts; SEO is per-entity meta_* columns only.
- **Current behavior:** Two public page types fall back to the site default title; search engines get no sitemap.
- **Expected behavior:** Metadata on every public page type plus sitemap/robots.
- **Root cause:** Built page by page.
- **Recommended fix:** Add metadata to the two routes; add sitemap and robots (needs NEXT_PUBLIC_SITE_URL, see DEP-07).
- **Dependencies / regression risks:** DEP-06/07.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### FE-05
**External hero image URLs expose visitors to a third-party host and can break silently**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Homepage hero (external image URL) |

- **Affected files / tables / APIs:** components/public/home/HeroBannerView.tsx (unoptimized remote image, error fallback), validators/homepage-settings.validator.ts (isValidHeroImageUrl).
- **Current behavior:** The browser loads the image directly from the other site (IP/referrer visible to that host, no optimisation); a broken URL shows no image. The admin preview warns about unloadable URLs.
- **Expected behavior:** Accepted trade-off of the approved feature (D-08).
- **Root cause:** By design.
- **Recommended fix:** Prefer uploads; optionally restrict to an allow-list of hosts.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).
- **History:** 2026-11-24 — External image URLs are now also accepted for Banners, Specialities, Treatments, Global Specialities/Treatments and CMS page hero sections (same rules: https only, loaded by the visitor's browser). Status unchanged.

### FE-06
**Duplicate and dead hero/homepage code**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Homepage data layer |

- **Affected files / tables / APIs:** lib/public/banners.ts getHeroBanner and lib/public/homepage.ts getHomepageBanner (no callers; HeroBanner.tsx has its own inline Prisma query); getHomepageCityAreas (no callers).
- **Current behavior:** Two implementations of hero banner selection exist; only the inline one runs.
- **Expected behavior:** One implementation.
- **Root cause:** Hero component bypassed the data-layer helper.
- **Recommended fix:** Remove the dead helpers or make HeroBanner use one shared resolver.
- **Dependencies / regression risks:** GC-02 (hero resolution will change).
- **History:** 2026-11-24 — identified in the system audit (status Open).

### FE-07
**Homepage items are the first N rows, with no editorial control**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Homepage content selection |

- **Affected files / tables / APIs:** lib/public/homepage.ts; nationwide hospitals = first listing page sorted by name; doctors/FAQs/testimonials follow service order.
- **Current behavior:** No "featured on homepage" flag, so admins cannot choose which doctors or hospitals appear (decision D-07 deferred this).
- **Expected behavior:** Not required so far.
- **Root cause:** Out of scope of Homepage Management v1.
- **Recommended fix:** Add pinning/featured flags only if requested.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### FE-08
**Doctor, hospital and blog detail headers are not standardised to the hero height**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Needs decision | Under Review | Doctors, Hospitals, Blogs (detail pages) |

- **Affected files / tables / APIs:** components/public/doctors/DoctorHero.tsx (portrait card, 405 px desktop / 647 px mobile), components/public/hospitals/HospitalHero.tsx (16:9–21:9 image card + form, 604 / 1148 px), components/public/blogs/BlogHero.tsx (title + featured-image card + form, 600 / 989 px).
- **Current behavior:** They are profile/content headers (a portrait, a hospital photo or a featured image in a card, beside the text and the lead form), not full-width banners, and none of their records has a banner-style image field. Forcing the 1920 × 600 banner standard on them would require a redesign and new image sources, so they were left unchanged and reported as exceptions.
- **Expected behavior:** Needs a business decision: keep them as profile headers, or give them banner heroes (which needs an image source per entity).
- **Root cause:** Different page types with different header designs.
- **Recommended fix:** Decide; if banner heroes are wanted, add a hero image field per entity (or reuse an existing one) and render them through HeroShell.
- **Dependencies / regression risks:** GC-01 if any of them should support Global content.
- **History:** 2026-11-24 — identified during the Hero standard task (status Under Review).

### FE-09
**Listing pages have no hero, so there is nothing to standardise**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Needs decision | Under Review | Listing pages (doctors, hospitals, specialities, treatments, blogs, search, contact) |

- **Affected files / tables / APIs:** components/public/{doctors,hospitals,specialities,treatments,blogs,search}/…ListingPage.tsx and app/(public)/contact-us — a plain title block (breadcrumb, h1, description), no image or banner.
- **Current behavior:** They were named in the Hero standard request, but they contain no hero/banner section. They were not changed.
- **Expected behavior:** Unknown: add a banner hero (which needs an image source — these pages have no CMS record to hold one) or keep the plain heading.
- **Root cause:** Listing pages were designed as headings, not banners.
- **Recommended fix:** Decide; a hero here would need a new image source (a settings record or reuse of Homepage Management).
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified during the Hero standard task (status Under Review).

### FE-10
**Below the lg breakpoint the hero's lead form moves under the hero, and the form is mounted twice**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Homepage, city homepage, speciality detail hero |

- **Affected files / tables / APIs:** components/public/shared/HeroShell.tsx (HeroFormBand), components/public/home/HeroBannerView.tsx, components/public/specialities/SpecialityHero.tsx.
- **Current behavior:** To keep the hero at the standard height on tablet and mobile (it used to grow to 900–1100 px with the form inside), the AppointmentLeadForm is rendered directly below the hero on the same background; from lg it sits inside the hero. Two instances are mounted (one hidden by CSS at each size), like the existing hero + final-CTA pair. Anchors: #hero-consultation-form (lg+) / #hero-consultation-form-mobile, #speciality-appointment-form / #speciality-appointment-form-mobile.
- **Expected behavior:** Documented behaviour of the standard (decision D-17).
- **Root cause:** A fixed hero height cannot contain a 440 px form on small screens.
- **Recommended fix:** None required. If a single instance is preferred, move the form with CSS grid placement instead.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified during the Hero standard task (status Open).

### FE-11
**The city treatment hero has no background image by design**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Fixed | City Treatments |

- **Affected files / tables / APIs:** components/public/treatments/TreatmentHero.tsx; treatments.hero_image (banner) and treatments.content_images (page content); legacy treatments.speciality_logo (no longer read).
- **Current behavior:** Originally the treatment hero had no background image and the single admin "Hero Image" field (treatments.speciality_logo) was shown as a content illustration (the reported mix-up). Now the hero shows treatments.hero_image and content images are their own field; existing treatments keep their old image as a content image and have no banner until one is uploaded (see DB-12).
- **Expected behavior:** Either as built, or the image also used as the hero background (which would show it twice) — decision pending.
- **Root cause:** Pre-existing page design.
- **Recommended fix:** None unless the design changes.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified during the Hero standard task (status Fixed).
- **History:** 2026-11-24 — Fixed in the Hero / Content / Icon image task: the city treatment hero now renders treatments.hero_image through HeroBackground (components/public/treatments/TreatmentHero.tsx); the treatment's content images are a separate field shown in the page content. Evidence: tests/entity-images (npm run test:images, City Treatment scenarios) and tests/hero/hero-layout (all heroes 600/520/480 px).

---

## G. Security and Permission Issues

### SEC-01
**No password policy (a one-character password is accepted)**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | Users |

- **Affected files / tables / APIs:** validators/user.validator.ts (password: z.string().min(1)); validators/auth.validator.ts.
- **Current behavior:** Re-verified in this audit: unchanged.
- **Expected behavior:** A real minimum.
- **Root cause:** Never specified.
- **Recommended fix:** Enforce a minimum length on create/update.
- **Dependencies / regression risks:** None. (Carried over from the pre-deployment audit as S1.)
- **History:** 2026-11-24 — identified in the system audit (status Open).

### SEC-02
**Upload type is trusted from the client and the whole body is buffered first**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Uploads (all modules, including the new homepage image endpoint) |

- **Affected files / tables / APIs:** lib/upload/index.ts (fileFilter on declared MIME, runMulter reads request.arrayBuffer() before the size limit applies); services/storage.
- **Current behavior:** Declared Content-Type decides the stored extension; only the icon service verifies content with sharp.
- **Expected behavior:** Magic-byte or re-encode validation and an early size rejection.
- **Root cause:** Shared parser design.
- **Recommended fix:** Verify content with sharp and reject oversized Content-Length early.
- **Dependencies / regression risks:** None. (Carried over as S2; applies to POST /api/homepage-settings/image.)
- **History:** 2026-11-24 — identified in the system audit (status Open).

### SEC-03
**RBAC has no row-level scope: a role that can view leads sees every city and hospital's leads**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Needs decision | Under Review | Leads / RBAC |

- **Affected files / tables / APIs:** users table has only role_id (no city or hospital); controllers/appointment-lead.controller.ts and the other lead controllers check module permissions only; the live "Hospital" role holds view on book-an-appointment, book-a-form-data, feedback-leads and international-patients-leads.
- **Current behavior:** The user Altaf Hussain (Hospital role) can read all leads, which contain names and phone numbers.
- **Expected behavior:** Likely only the user's own hospital or city, but that rule is not documented and users cannot be linked to a hospital.
- **Root cause:** Module-level permissions only.
- **Recommended fix:** Business to confirm; then add a hospital/city assignment to users and scope the lead queries.
- **Dependencies / regression risks:** GC-01.
- **History:** 2026-11-24 — identified in the system audit (status Under Review).

### SEC-04
**Delegated admins can escalate privileges**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Users / Roles |

- **Affected files / tables / APIs:** services/user.service.ts updateUser (any role_id), services/role-permission.service.ts syncRolePermissions; deleteUser can deactivate the last admin or oneself.
- **Current behavior:** users.update lets a user assign themselves any role; roles.update lets a role grant itself anything.
- **Expected behavior:** A protected Super Admin and no self-escalation.
- **Root cause:** No guard rails.
- **Recommended fix:** Block self role changes and protect the Super Admin role.
- **Dependencies / regression risks:** None. (Carried over as S3/S10.)
- **History:** 2026-11-24 — identified in the system audit (status Open).

### SEC-05
**No audit trail for CMS changes**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | All modules |

- **Affected files / tables / APIs:** No audit, history or log table exists; only created_at/updated_at.
- **Current behavior:** Nobody can tell who published the homepage, deleted a record or changed a role.
- **Expected behavior:** At least who/when for publish, delete and permission changes.
- **Root cause:** Not built.
- **Recommended fix:** Add an append-only audit table written by the controllers/services for sensitive actions.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### SEC-06
**Test accounts and data exist in the development database**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Development data |

- **Affected files / tables / APIs:** users.id=2 "QA Test User" (Super Admin, active); global_specialities.id=5 qa-test-speciality.
- **Current behavior:** Must not be carried to production.
- **Expected behavior:** Clean production data.
- **Root cause:** QA left in dev data.
- **Recommended fix:** Remove or disable before production seeding.
- **Dependencies / regression risks:** DEP-01.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### SEC-07
**Carried-over open items from the pre-deployment audit**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Platform |

- **Affected files / tables / APIs:** CSP script-src 'unsafe-inline' (next.config.ts); unauthenticated /api/search with no rate limit; no TLS option and allowPublicKeyRetrieval=true in lib/prisma.ts; TRUSTED_PROXY_HOPS default; no Origin check on mutating routes; bcrypt cost 10; no startup env validation; AI generation not rate limited.
- **Current behavior:** Not re-tested in this audit beyond confirming the code is unchanged for the items above.
- **Expected behavior:** See the pre-deployment audit recommendations.
- **Root cause:** Open.
- **Recommended fix:** Track individually when scheduled.
- **Dependencies / regression risks:** DEP-01..DEP-04.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### SEC-08
**If JS Configurations are ever injected, admin-authored script becomes a site-wide XSS vector**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Potential | Open | JS Configurations |

- **Affected files / tables / APIs:** js_configurations content; CSP.
- **Current behavior:** Not injected today (CMS-01).
- **Expected behavior:** Restricted, reviewed injection.
- **Root cause:** Feature by design.
- **Recommended fix:** Design with a CSP nonce/allow-list and a dedicated permission before enabling.
- **Dependencies / regression risks:** CMS-01.
- **History:** 2026-11-24 — identified in the system audit (status Open).

---

## H. Deployment and Migration Risks

### DEP-01
**No repeatable way to bootstrap a new environment (first admin, roles, permissions)**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Critical | Confirmed | Open | Bootstrap / RBAC |

- **Affected files / tables / APIs:** prisma/seed-*.ts and bootstrap-super-admin-permissions.ts (marked "PROPOSED — NOT YET RUN", not wired to any script, run with npx tsx but tsx is not a dependency); no script creates roles or the first user.
- **Current behavior:** Re-verified. On an empty database nobody can log in. The footer migration registers its RBAC rows only if the parent module already exists and grants to role id 1; the homepage migration creates its parent module and grants to the role named "Super Admin" — on a database without those rows, nothing is granted.
- **Expected behavior:** A documented, idempotent bootstrap.
- **Root cause:** Seeds written for the original dev database.
- **Recommended fix:** Write one idempotent bootstrap (modules, actions, permissions, Super Admin role, first admin from environment input).
- **Dependencies / regression risks:** Blocks DEP-05 and every fresh deployment. (Carried over as C1.)
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DEP-02
**prisma generate is not part of install or build**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | Build |

- **Affected files / tables / APIs:** package.json scripts; app/generated/prisma is gitignored but imported everywhere; Prisma config is prisma7.config.ts (CLI needs --config).
- **Current behavior:** A clean checkout cannot build until generate is run manually.
- **Expected behavior:** Reproducible build.
- **Root cause:** Not scripted.
- **Recommended fix:** Add a postinstall/prebuild generate step; document --config.
- **Dependencies / regression risks:** None. (Carried over as H1.)
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DEP-03
**Uploads are stored on local disk and served from public/uploads**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | File storage |

- **Affected files / tables / APIs:** lib/storage/local-storage-provider.ts; folders under public/uploads (now also homepage/).
- **Current behavior:** Not safe for multi-instance deployments or ephemeral disks; whether next start serves files added after the build is unverified in this repository.
- **Expected behavior:** Persistent shared storage with backups.
- **Root cause:** Only the local provider is implemented (the interface allows another).
- **Recommended fix:** Choose storage before go-live; implement the provider; verify runtime serving.
- **Dependencies / regression risks:** DB-09. (Carried over as H3.)
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DEP-04
**No cross-request caching; every public page hits the database**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| High | Confirmed | Open | Public site performance |

- **Affected files / tables / APIs:** app/(public)/page.tsx (force-dynamic); lib/public/* use React cache() only (per request); connectionLimit 5 in lib/prisma.ts.
- **Current behavior:** Every visit runs the section queries plus the new homepage-settings read.
- **Expected behavior:** ISR/tag-based caching with revalidate on publish.
- **Root cause:** Dynamic by default.
- **Recommended fix:** Introduce caching with revalidation hooks on admin saves.
- **Dependencies / regression risks:** FE-01. (Carried over as H4.)
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DEP-05
**Migrations mix schema and RBAC data and depend on pre-existing rows and a role name**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Migrations |

- **Affected files / tables / APIs:** prisma/migrations/20261014160000_add_footer_settings and 20261124100000_add_homepage_settings (INSERT … modules/actions/permissions/role_permissions).
- **Current behavior:** On a database without the expected parent rows they silently insert nothing for part of the data; the baseline 0_baseline must be marked applied on an existing database.
- **Expected behavior:** Deterministic outcome on every database.
- **Root cause:** RBAC registration done inside migrations.
- **Recommended fix:** Move RBAC registration into the DEP-01 bootstrap; keep migrations schema-only.
- **Dependencies / regression risks:** DEP-01.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DEP-06
**No .env.example, and the deployment checklist is partly inaccurate**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Configuration |

- **Affected files / tables / APIs:** Repository root (no .env.example); docs/security-deployment-checklist.md says code reads DATABASE_URL (it does not — DB_* variables are used).
- **Current behavior:** Deployers must discover the variables.
- **Expected behavior:** Accurate variable list.
- **Root cause:** Not maintained.
- **Recommended fix:** Add .env.example (names only) and correct the checklist.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DEP-07
**NEXT_PUBLIC_SITE_URL is inlined at build time and an invalid value fails the build**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Low | Confirmed | Open | Configuration |

- **Affected files / tables / APIs:** app/layout.tsx (new URL(siteBaseUrl)), lib/public/seo.ts.
- **Current behavior:** A typo in the variable breaks next build; changing it needs a rebuild.
- **Expected behavior:** Clear failure message.
- **Root cause:** No validation.
- **Recommended fix:** Validate with a clear error.
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).

### DEP-08
**Most recent work is uncommitted**

| Severity | Evidence | Status | Module |
|---|---|---|---|
| Medium | Confirmed | Open | Source control |

- **Affected files / tables / APIs:** git: branch feature/dcs-application has 2 commits; 65 changed/untracked paths including prisma/migrations/20261124100000_add_homepage_settings and all rebrand, Homepage Management and hero-image work.
- **Current behavior:** None of it is in version control history.
- **Expected behavior:** Reviewed commits.
- **Root cause:** Work is awaiting review.
- **Recommended fix:** Commit and review in logical groups when the team is ready (not done in this audit).
- **Dependencies / regression risks:** None.
- **History:** 2026-11-24 — identified in the system audit (status Open).
