# 09 — Hospital assignment: Specialities and Treatments ↔ Hospitals (many-to-many)

> Part of the [System Audit](../SYSTEM_AUDIT.md). Added 2026-12. Applies to **City Specialities and City Treatments**. Global specialities/treatments have no hospital link and were not changed.

## 1. The rule

One speciality (or treatment) can be offered at **several hospitals**, and one hospital can offer **many** specialities and treatments. There is still exactly **one** speciality/treatment record — no copies per hospital — so its URL, SEO fields, FAQs, sections and images are shared by all of its hospitals.

- Speciality ↔ hospital and treatment ↔ hospital are **independent**: assigning a speciality to a hospital does not assign its treatments (the data already treated them separately).
- **Same city only.** A speciality/treatment belongs to one city (its URL is `/{city}/…`), so only hospitals of that city can be assigned. Enforced on the server (`HospitalCityMismatchError`, HTTP 400) and in the admin form (the picker lists only the selected city's hospitals).
- Content stays **shared**; there are no hospital-specific overrides and no extra content tables (user-approved).

## 2. Database

Migration `20261201100000_add_speciality_treatment_hospitals` (additive — nothing is dropped or altered):

| Table | Columns | Constraints |
|---|---|---|
| `speciality_hospitals` | `speciality_id`, `hospital_id` (both `INT UNSIGNED`), `created_at` | composite PK (`speciality_id`, `hospital_id`); index `idx_speciality_hospitals_hospital_id`; FKs to `specialities` and `hospitals`, both `ON DELETE CASCADE` |
| `treatment_hospitals` | `treatment_id`, `hospital_id`, `created_at` | composite PK; index `idx_treatment_hospitals_hospital_id`; FKs to `treatments` and `hospitals`, both `ON DELETE CASCADE` |

**Backfill (in the same migration, idempotent `INSERT IGNORE`):** every existing `specialities.hospital_id` / `treatments.hospital_id` that is not `NULL` becomes one junction row. On the dev database: 3 speciality rows and 4 treatment rows, matching the old single assignments exactly; no speciality, treatment or hospital row was created, changed or removed.

**Legacy mirror (one release).** `specialities.hospital_id` and `treatments.hospital_id` are kept and written by the application: the value is the **first assigned hospital** (the current one is kept while it is still assigned), or `NULL` when none. The junction table is the source of truth — nothing in the app reads the legacy column any more (DB-13).

## 3. How the code maps

| Layer | What |
|---|---|
| Rules | `services/hospital-assignment.service.ts` — `resolveRequestedHospitalIds`, `validateHospitalAssignment` (every hospital exists → 404, belongs to the city → 400), `legacyHospitalId`, `createAssignments` / `replaceAssignments` (Prisma nested writes, so the record and its assignments are saved in one transaction) |
| Validators | `validators/hospital-ids.validator.ts` (`hospital_ids`: one JSON text field → de-duplicated positive ints) added to both create schemas; the legacy `hospital_id` is unchanged |
| Services | `speciality.service.ts`, `treatment.service.ts`: create/update write the junction + legacy mirror; list filter `hospital_id` matches through the junction; responses add `hospital_ids` / `hospitals` and keep `hospital_id` / `hospital` |
| Controllers | map `HospitalCityMismatchError` → 400 and `HospitalNotFoundError` → 404 |
| Admin | `SpecialityFormDialog` / `TreatmentFormDialog`: the old **Hospital** dropdown became **Hospitals**, the existing searchable `SearchableMultiSelect` (checkbox rows, search box, removable chips) filtered to the selected city; changing the city drops assigned hospitals of the old city; tables and view dialogs list every hospital |
| Public | hospital page (`lib/public/hospitals.ts`) lists every speciality/treatment assigned to it (via the filter above); speciality/treatment pages (`lib/public/specialities.ts`, `treatments.ts`) show **every active assigned hospital** as `HospitalCard`s (`SpecialityHospital`, `TreatmentHospital`); inactive hospitals are skipped |
| Hero call button | `SpecialityHero` shows "Call <number>" **only when exactly one hospital** is shown and it has a phone number; with several hospitals the button is hidden (user-approved; no "primary hospital" column) |

## 4. Update semantics

- `hospital_ids` present on create/update → the whole set is **replaced**. `"[]"` (or `""`) clears it.
- `hospital_ids` absent and the legacy `hospital_id` present → `[id]` (or `[]` for `null`/`""`).
- Both absent → assignments unchanged. If only `city_id` changes, the existing assignments are re-validated against the new city (a mismatch is rejected, nothing is written).

## 5. Compatibility

| Concern | Status |
|---|---|
| Public URLs / SEO slugs | Unchanged (`seo_url` and the `/{city}/…` routes were not touched) |
| Existing API consumers | `hospital_id` and `hospital` are still returned and accepted; `hospital_ids` / `hospitals` are additions. `?hospital_id=N` now matches every record assigned to N. A consumer that relied on the *only* hospital will see the *first* one when several are assigned |
| Doctor ↔ hospital (`doctor_hospitals`) and doctor-speciality mappings | Not touched (verified unchanged by test) |
| Hospital delete | Hospitals are only deactivated by the app; a hard delete cascades to its assignments |
| Deployment | Run `prisma migrate deploy` **before** releasing this code (the app selects the new tables), then regenerate the client (`prisma generate`) |
| Rollback | Safe: the legacy `hospital_id` columns are still maintained, so the previous code keeps working (it just sees one hospital per record) |

## 6. Tests

| Command | What it proves |
|---|---|
| `npm run test:hospitals` | Backfill complete with no duplicates; one speciality/treatment assigned to several hospitals appears on each hospital's page and on its own page; removing one assignment removes it from that hospital only; clearing works; the hero call button follows the one-hospital rule; a hospital from another city is rejected on create and update (nothing written); an unknown hospital is 404; moving a record to another city needs a matching hospital; legacy `hospital_id` / `hospital` still work and stay in sync; malformed `hospital_ids` are rejected; existing records and doctor-hospital links unchanged; existing public pages still resolve |
| Browser (Playwright, desktop and mobile) | The admin forms load existing hospitals as chips, offer only the city's hospitals, add and remove chips and save correctly |

## 7. Known limits

- The legacy `hospital_id` columns remain (DB-13); dropping them is a later, optional cleanup.
- Active status of an assigned hospital is not enforced on the server (inactive hospitals are simply not shown publicly).
- Treatment → parent speciality and testimonial links are still existence-only (API-01).
