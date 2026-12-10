# 07 — Implementation Dependencies and Recommended Order

> Part of the [System Audit](../SYSTEM_AUDIT.md). **Nothing here is approved or started.** Implementation begins only after explicit approval of a phase. Update the Status column in [06-known-issues.md](06-known-issues.md) as each item moves (Open → Under Review → Approved → Fixed → Verified).

## 1. Dependency map

```
DB-01 slug policy ─────────────┬─► GC-06 city/page/reserved slug check
                               └─► FE-04 (sitemap, canonical URLs use clean slugs)

GC-01 scope-model decision ────┬─► GC-02 Banners get a Global scope ─┬─► GC-04 city fallback policy ─► (Homepage hero: FE-06 cleanup)
                               │                                      └─► GC-08 remove the automatic cross-city hero pick
  (no code until approved)     ├─► GC-03 city homepage includes global blogs
                               ├─► GC-05 testimonials scope rule
                               ├─► DB-02 slug uniqueness (global vs per city)
                               ├─► SEC-03 row-level scoping (city/hospital) for leads
                               └─► API-03 common list filter contract (scope/city/status)

DB-03 lifecycle policy ────────┬─► API-01 same-city + active checks on cross-entity links
                               └─► DB-07 FK onDelete review

DEP-01 bootstrap ──────────────┬─► DEP-05 move RBAC out of migrations
                               └─► SEC-06 remove dev/test accounts before seeding

DEP-02 prisma generate ── independent        DEP-06 .env.example + checklist ── independent
DEP-03 storage strategy ───────► DB-09 orphan/missing files cleanup
FE-01 error/not-found boundaries ► DEP-04 caching (safe to cache once failures are handled)
API-02 shared error mapper ────► API-06 (P2003)
CMS-01 JS configurations decision ─► SEC-08

Independent, any time: DB-08, DB-10, CMS-03 (content rebrand), CMS-05, FE-03, FE-05, FE-07, SEC-01, SEC-02, SEC-04, SEC-05, DEP-07, DEP-08
Last (large refactors): DB-04, DB-05, DB-06
```

## 2. Decisions needed from the business (blockers)

| # | Decision | Unblocks |
|---|---|---|
| Q1 | For each module, which of the five scope representations applies (see [04](04-global-vs-city.md) §1)? In particular: should **Banners** have a Global scope (the stated requirement), and should anything else besides blogs/pages/menus/banners be global-capable? | GC-01 → GC-02, GC-05, DB-02 |
| Q2 | What should a city homepage show when the city has no content: global content, a "coming soon" message, or nothing? | GC-04 |
| Q3 | Should a city homepage show **global blogs** together with the city's own? Should it show only that city's testimonials? | GC-03, GC-05 |
| Q4 | Should deactivating a city/hospital be blocked while it has active dependants, cascade, or hide them publicly? | DB-03 |
| Q5 | Should a slug be unique across the whole system (current) or per city? | DB-02 |
| Q6 | Which leads may a "Hospital" user see — all, their city, or their hospital? How are users linked to a hospital? | SEC-03 |
| Q7 | Which of Doctor Pages, Events, News & Media, Health Packages, Google Reviews, Ovulation Calculator, Symptom Checker and JS Configurations are live, planned or legacy? | CMS-02, CMS-01 |
| Q8 | Which public strings must be editable by admins (beyond the homepage)? | FE-02 |
| Q9 | Is multi-language a requirement? | DB-06 |
| Q10 | Should doctor, hospital and blog detail pages, and the listing pages, get banner heroes (which need an image source) or keep their current headers? | FE-08, FE-09 |
| Q11 | Should the city treatment hero also use the treatment image as its background? Is a mobile hero image size wanted? | FE-11, CMS-08 |

## 3. Recommended order

### Phase 0 — Decisions and safety net (no behaviour change)
1. Business answers Q1–Q9 (record them in the Decision log).
2. Commit the current working tree in reviewed groups (DEP-08) so every later change has a clean baseline.
3. Remove test/dev accounts from any environment that will become production (SEC-06).

### Phase 1 — Deployment blockers (needed before any go-live)
1. **DEP-01** idempotent bootstrap (modules, actions, permissions, Super Admin role, first admin).
2. **DEP-02** `prisma generate` in the build; **DEP-06** `.env.example` and corrected checklist; **DEP-07** env validation.
3. **DEP-05** move RBAC registration out of migrations (after DEP-01).
4. **DEP-03** choose and implement persistent storage; verify runtime file serving.
5. **SEC-01** password policy (cheap, high value).

### Phase 2 — Data and URL foundations
1. **DB-01** shared slug schema (+ approved cleanup of `treatments.id=11`), then **GC-06**.
2. **DB-03** lifecycle policy, then **API-01** cross-entity checks.
3. **GC-01** scope model (approved decision) → **GC-02** Banners Global scope → **GC-08** (drop the automatic cross-city hero pick) → Homepage hero selector for global banners.

### Phase 3 — Correct what visitors see
1. **GC-03** global blogs on city homepages; **GC-04** fallback policy; **GC-05** testimonials rule.
2. **FE-03** city SEO; **FE-04** metadata, sitemap, robots; **FE-01** error/not-found pages.
3. **CMS-03** content rebrand (data), **DB-09** missing hospital image.

### Phase 4 — Security and operability
**SEC-02, SEC-04, SEC-05** (audit trail), **SEC-03** (after Q6), **SEC-07** items, **DEP-04** caching with revalidate-on-publish.

### Phase 5 — Cleanup and consolidation (only after the above)
**CMS-01/02** (implement or hide modules), **API-02/03/04/05/06**, **DB-02** outcome, **DB-07/08/10**, **FE-06**, **DB-04/05/06** consolidation.

## 4. Regression checklist for any change touching these areas

| Area touched | Re-test |
|---|---|
| Banners / hero | Nationwide and city homepages (hero image, banner link), Homepage Management preview, banner admin list; `npm run test:hero` (heights 600/520/480 on every page) |
| Scope fields | Blogs/Pages/Menus admin forms and public merge, city homepage sections, `/dcg/*` routes |
| Slugs | Every `/{city}/…` and `/dcg/…` URL, redirects (`wrong-city`), search results, menu targets |
| Permissions | Roles dialog (action columns), `GET /api/auth/me`, sidebar visibility, each affected API with an unprivileged user |
| Migrations | `prisma migrate status`, `prisma migrate diff` (no drift), fresh-database bootstrap |
| Homepage | `npm run test:homepage`, then the security suites |

Run order for verification: `npm run lint`, type-check, `npm run build`, `npm run test:security*`, `npm run test:homepage`.
