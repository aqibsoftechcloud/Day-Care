# 01 — Project Architecture Overview

> Part of the [System Audit](../SYSTEM_AUDIT.md). Describes the system **as implemented** on 2026-11-24 (verified against the repository, not against earlier documentation). Update this file whenever layers, flows or configuration change.

## 1. Technology stack (verified)

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js 16.3.4, App Router (`app/`, no `pages/`) | Server Components for public pages, Route Handlers for the API, one Server Action |
| UI | React 19.2.8, TypeScript 5 (strict), Tailwind CSS 4, shadcn/radix-ui | Admin panel is almost entirely client components |
| Admin client state | TanStack Query, React Hook Form, Zod (client + server) | `lib/api/*.ts` wrap `fetch` (`apiFetch`) |
| Database | MySQL 8.0 (dev server 8.0.42) | Connected through the `mariadb` driver adapter — see below |
| ORM | Prisma 7.10 with `@prisma/adapter-mariadb` | `datasource.provider = "mysql"`; the *driver package* is named "mariadb", the server is MySQL |
| Auth | `jose` JWT (HS256) in an HttpOnly `session` cookie; `bcryptjs` | Session revocation via `users.session_version` |
| Authorization | Custom RBAC (roles → permissions → module + action) | Checked per handler with `requirePermission()` |
| Uploads | `multer` used only as a multipart parser; `StorageProvider` writing to `public/uploads` | `sharp` only for icon validation |
| AI | OpenRouter / Gemini via `fetch`, provider URLs allow-listed | API keys AES-256-GCM encrypted in the DB |
| Rich text safety | DOMPurify + jsdom on save and render | |
| Tests | `node:test` scripts in `tests/` (need a running server + DB) | No unit-test framework |
| Deployment | **None in the repo** (no Docker, CI, process manager) | See DEP-* issues |

## 2. Repository layout

```
app/
  (public)/            public website (Server Components)
    page.tsx           nationwide homepage
    [rootSlug]/        city homepage, generic page, and city-scoped listing/detail routes
    dcg/               "global" speciality/treatment detail routes (nationwide, city-independent)
    preview/home/      admin-only homepage DRAFT preview
  dcs-panel/           admin CMS ("DCS" panel): login + (protected)/<module>/page.tsx
  api/                 Route Handlers (147 route files, 319 method handlers)
  generated/prisma/    generated Prisma client (gitignored)
controllers/           HTTP layer: auth guard, parsing, Zod validation, error → status mapping
services/              business logic + all Prisma access for the admin/API side
validators/            Zod schemas
lib/                   auth, session, storage, upload, rate-limit, sanitisers, api client,
  public/              public-site data layer (reshapes service results into public DTOs)
components/
  admin/               admin UI
  public/              public UI
types/                 shared TypeScript types and built-in defaults
prisma/                schema, migrations, (unwired) seed scripts
tests/                 security + homepage integration suites
docs/                  documentation (this folder)
```

There is **no** `middleware.ts` / `proxy.ts`, no separate backend server and no Express app. "Backend" means Next.js Route Handlers running in the Node.js server process.

## 3. Request flows

### 3.1 Admin (CMS) request
```
Admin page (client component)
  → lib/api/<module>.ts  apiFetch("/api/<module>", { credentials: "include" })
  → app/api/<module>/route.ts            (thin: forwards to a controller function)
  → controllers/<module>.controller.ts   requirePermission(module, action) → parse → Zod validate
  → services/<module>.service.ts         business rules + Prisma
  → MySQL
  ← controller maps errors (Zod → 400, domain errors → 404/409, Prisma P2002 → 409 in 40 of 67 controllers, else 500)
  ← JSON { success, <entityKey> }
```
Uploads use `multipart/form-data` parsed by `lib/upload` (`parseMultipartFields`), then `storageProvider.upload()`.

### 3.2 Public page request
```
Browser → app/(public)/… page.tsx (Server Component, mostly dynamic — no cross-request cache)
  → lib/public/*.ts   (resolve + reshape; many call services/*.service.ts directly)
  → services → Prisma → MySQL
  → React Server Components render HTML
```
The public site never calls `/api/*` for its own page data. The only public-side calls are the search box (`GET /api/search`) and the appointment form, which submits through a Server Action (`components/public/home/appointment-lead-actions.ts`); `POST /api/appointment-leads` is an equivalent public endpoint backed by the same service.

### 3.3 Homepage (CMS-driven, see decisions D-01…D-08)
```
app/(public)/page.tsx            → getPublishedHomepageSettings()  (lib/public/homepage-settings.ts)
app/(public)/[rootSlug]/page.tsx → same settings, with the resolved city
  → components/public/home/HomepageSections.tsx   (order + enabled flags from the settings)
      → HeroBanner / TrustStats / SpecializedCare / Hospitals / Doctors / WhyChoose /
        Reviews / Blogs / ConsultationCTA / OurLocations / FAQ   (each fetches its own items from its own module)
Preview: /preview/home[?city=] renders the DRAFT through the same components (admin permission required, noindex).
```
Items always come from their own modules; Homepage Management only supplies copy, links, visibility, order, limits, hero images, header wordmark and SEO.

### 3.4 Heroes
Every banner-style hero (homepage, city homepage, speciality / treatment / global detail pages, CMS page hero sections) renders through `components/public/shared/HeroShell.tsx` + `HeroBackground.tsx`, so they share one height per breakpoint and one image treatment. The standard (1920 × 600 image, 600/520/480 px heights) is defined in `lib/hero-image.ts` and `app/globals.css`; details and the list of pages in [08-hero-standard.md](08-hero-standard.md).

## 4. Authentication and authorization

1. `POST /api/auth/login` (public): Zod → three DB-backed rate-limit buckets (account+IP, account, IP) → `bcrypt.compare` (dummy hash for unknown users) → `createSession()`.
2. `createSession` signs a JWT containing the **encrypted** user id (`lib/user-id.ts`, CryptoJS AES) and `sv` = `users.session_version`; it is set as the `session` cookie (`HttpOnly`, `Secure` except dev opt-out, `SameSite=lax`, 24 h).
3. Every protected handler calls `requirePermission("<module-slug>", "<action>")` (`lib/auth/authorization.ts`): it verifies the token, re-reads the user (status, role, `session_version`) from the DB, then checks `role_permissions → permissions → modules + actions` **live**. Nothing about permissions is cached or trusted from the token.
4. Logout and password changes bump `session_version`, revoking all sessions of that user.
5. The client (`hooks/usePermission.ts`, `lib/auth/permissions.ts`) uses the permission list from `/api/auth/me` for UX only (menu visibility, disabled buttons).
6. Actions in the database: `view, create, update, delete, publish` (`publish` was added for Homepage Management). Permissions are **module-level only**: there is no city- or hospital-level scoping (see SEC-03).
7. The only unauthenticated mutating endpoints are `POST /api/appointment-leads` (rate-limited public form) and the auth routes.

## 5. Major application modules

| Area | Modules |
|---|---|
| Access | Users, Roles & Permissions (modules/actions/permissions) |
| Location | Cities, Locations, Languages |
| Clinical content | Specialities (city), Treatments (city), Global Specialities, Global Treatments, Doctor Specialities, Doctors, Doctor Pages, Hospitals, Insurance Companies |
| Editorial | Blogs, Blog Categories, Testimonials, General FAQs, Pages, Gallery, Events, News & Media, Health Packages, Google Reviews |
| Site chrome & presentation | Menus, Banners, Homepage Management, Homepage Icons, Footer Settings, Website Appearance, Consultation Form Settings, Contact Page Settings |
| Leads | Appointment leads (public form), Book-a-Form, Feedback, International Patients, Ovulation Calculator |
| Tools | Symptom Checker (parts, symptoms, articles), AI Configurations (content generation), JS Configurations |

Per-module files, tables and consumers: [03-cms-modules.md](03-cms-modules.md).

## 6. Cross-cutting infrastructure

| Concern | Implementation |
|---|---|
| DB connection | One `PrismaClient` in `lib/prisma.ts`, pool of 5, no TLS option |
| Rate limiting | `rate_limit_events` table (login, public lead form); client IP from `X-Forwarded-For` using `TRUSTED_PROXY_HOPS` |
| Sanitisation | `lib/sanitize-html.server.ts` (rich text), `lib/sanitize-svg.ts` |
| Storage | `lib/storage` (`StorageProvider`; only `LocalStorageProvider` implemented) → `public/uploads/<folder>/<uuid>.<ext>` |
| Security headers | `next.config.ts` (CSP with `'unsafe-inline'` scripts, nosniff, frame deny, referrer, permissions; HSTS opt-in via `ENABLE_HSTS`) |
| Caching | None across requests (React `cache()` per request only); homepage is `force-dynamic` |
| Hero standard | One shell + one background component; image standard in `lib/hero-image.ts`, heights in `app/globals.css` — see [08](08-hero-standard.md) |
| Error boundaries | None (`not-found`/`error`/`loading` files do not exist) — FE-01 |
| Logging | `console.error` only (123 sites) |

## 7. Environment variables

`DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME` (the app does **not** read `DATABASE_URL`; `prisma7.config.ts` builds a URL from these), `JWT_SECRET`, `USER_ID_ENCRYPTION_KEY`, `AI_CONFIG_ENCRYPTION_KEY`, `NEXT_PUBLIC_SITE_URL` (build-time), `TRUSTED_PROXY_HOPS`, `ENABLE_HSTS`, `ALLOW_INSECURE_SESSION_COOKIE` (dev only), `NODE_ENV`. No `.env.example` exists (DEP-06).

## 8. How to run Prisma commands

The Prisma config file is named `prisma7.config.ts`, so every CLI call needs it: `npx prisma <cmd> --config prisma7.config.ts`.

## 9. Architectural decisions

Recorded in [SYSTEM_AUDIT.md → Decision log](../SYSTEM_AUDIT.md#decision-log).
