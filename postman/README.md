# MediyaHealth — Postman Collection

This is the official API reference and testing collection for the MediyaHealth CMS backend (Next.js 16 App Router + Prisma 7 + MySQL). It was generated directly from the actual implementation — route handlers, controllers, services, Zod validators, and the RBAC authorization layer — so every request corresponds to a real, implemented endpoint. Nothing here is invented.

Files in this folder:
- `MediyaHealth-API.postman_collection.json` — the collection (209 requests across 46 folders)
- `MediyaHealth-Local.postman_environment.json` — a starter environment for local development
- `README.md` — this file

## 1. Importing

1. Open Postman.
2. **Import** → select both `MediyaHealth-API.postman_collection.json` and `MediyaHealth-Local.postman_environment.json` (or drag-and-drop them onto the Postman window).
3. In the top-right environment selector, choose **"MediyaHealth - Local"**.

## 2. Configuring `base_url` and credentials

The collection never contains real credentials, secrets, or database data — you must supply your own.

In the **environment** (not the collection), set:
- `base_url` — defaults to `http://localhost:3000`; change it if your dev server runs elsewhere.
- `admin_email` — the email of a real, active user in your local database.
- `admin_password` — that user's real password. Left blank in both the collection and the environment file on purpose — never commit a real value here.

Every request in the collection uses `{{base_url}}/api/...` — nothing is hardcoded to `localhost`.

## 3. How authentication works

Auth is **session-cookie based**, not a bearer token you paste into headers:

1. Run **Authentication → Login**. It POSTs `{{admin_email}}` / `{{admin_password}}` to `/api/auth/login`.
2. On success, the server sets an `HttpOnly` `session` cookie containing a signed JWT (24h expiry). Postman's cookie jar stores this automatically — you don't need to copy anything anywhere.
3. Every subsequent request in this collection that targets `{{base_url}}` will automatically send that cookie, as long as you're using the same Postman cookie jar (default behavior — no extra setup needed).
4. **Authentication → Get Current User (Me)** confirms who you're logged in as and what role you have — useful for sanity-checking your session at any point.
5. **Authentication → Logout** clears the cookie server-side. Run it when you're done, or to switch users (login again with different credentials afterward).

The JWT itself is never returned in any JSON response body, and is never stored as a Postman variable — it only ever lives in the HttpOnly cookie.

## 4. How RBAC permissions work

Almost every endpoint in this collection requires **both**:
1. A valid session (from step 3 above) — missing/invalid/expired → **401**.
2. The specific permission listed in that request's description — missing → **403**.

Each request's **Description** tab states its exact requirement, e.g.:
```
Authentication:
Required (session cookie set by POST /api/auth/login).

Permission:
hospitals.create
```
These are copied directly from the actual `requirePermission("hospitals", "create")` call in the corresponding controller — never guessed from the module name. If your logged-in user's role doesn't have a given permission, you'll get a 403 with a message like `"You do not have permission to create hospitals"`.

A few endpoints are genuinely public (Login) or only require a valid session without a specific permission (Me, Logout) — their descriptions say **"Not required (public endpoint)"** accordingly.

**RBAC-definition endpoints** (Modules, Actions, Permissions CRUD) are protected using the `roles` module's permissions (`roles.view` / `roles.create` / `roles.update` / `roles.delete`) — there's no dedicated module for "manage RBAC definitions itself" in the current schema, so these reuse the closest existing one rather than inventing a new one.

## 5. Folder organization

Folders mirror the backend's actual module boundaries. A few things worth knowing:
- **Roles & Permissions**: Roles CRUD, the Role↔Permission sync endpoint, and the RBAC-definition CRUD (Modules/Actions/Permissions) all live together here.
- **Doctor → Hospital / Speciality Mappings**: nested sub-resources of Doctors (`/api/doctors/:id/hospitals`, `/api/doctors/:id/specialities`) — full-replace sync endpoints, not per-item add/remove.
- **Symptom Checker**: three independent CRUD modules (Parts, Symptoms, Articles) forming a shallow hierarchy.
- Several FAQ/Symptom sub-entities (Hospital FAQs, Speciality FAQs, Speciality Symptoms, Treatment FAQs, Treatment Symptoms) have **no dedicated RBAC module** of their own — they're protected under their parent's permission (e.g. Hospital FAQs uses `hospitals.*`). This is called out in each such folder's request descriptions.
- **Doctor Specialities** is a separate master list from the general **Specialities** module, and **Patient Specialities**/**Patient Treatments** are separate again from **Specialities**/**Treatments** — don't confuse them; they're genuinely different tables.

## 6. Read-only vs. mutating APIs

**Read-only** (GET only — no create/update/delete endpoints exist for these, by design, since they're lead/submission logs, not manageable CMS content):
- Leads → Appointment Leads, Feedback Leads, International Patient Leads, Book-a-Form Data
- Ovulation Calculator

Everything else that has a "Create"/"Update"/"Delete" request in its folder is a real, implemented mutation endpoint.

**Soft delete everywhere**: every "Delete" request deactivates a record (sets its status column to `inactive`) — it is never physically removed from the database. A handful of parent/child modules (Menus, Specialities, Blog Categories, Symptom Parts, Symptoms) will return **409** on delete if active children still reference the record, instead of silently orphaning them.

## 7. Safely testing CRUD endpoints

This collection was generated from source-code inspection — the example responses were **not** captured by executing requests against a real database. Before you run mutating requests yourself:

- **Use a local/dev database only.** Never point `base_url` at a shared or production environment when exercising POST/PUT/DELETE requests.
- **Check your prerequisites.** Most create endpoints reference other records by ID (`city_id`, `language_id`, etc.) — make sure those rows actually exist in your local DB first (create them via their own endpoints if needed), or you'll get a 404 for the referenced entity, not a generic failure.
- **Multipart/file-upload endpoints** (Banners, Testimonials, Treatments, Speciality Symptoms, Treatment Symptoms, Health Packages, News & Media, Doctors, Blogs) need a real file attached to the file field in Postman's form-data editor — the collection ships the field configured but with no file selected (Postman doesn't support embedding a real file in an exported collection, and no production assets are included here).
- **RBAC bootstrap**: if you've just set up a fresh database, remember that authorization checks depend on `role_permissions` actually being populated for your login's role — an otherwise-correct request will 403 if your role has no permissions granted yet.
- GET requests are always safe to run freely.

## 8. Running the collection locally, end to end

1. Start the backend: `npm run dev` (from the project root).
2. Import both files into Postman (§1) and select the local environment.
3. Fill in `admin_email` / `admin_password` in the environment with a real local user's credentials.
4. Run **Authentication → Login**.
5. Run **Authentication → Get Current User (Me)** to confirm you're authenticated and see your role.
6. Explore any folder — GET requests will immediately reflect your actual local data; mutating requests will succeed once your logged-in role has the relevant permission (see §4/§7).
7. Run **Authentication → Logout** when finished, or before switching to a different test user.
