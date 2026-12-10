# 05 — API Reference

> Part of the [System Audit](../SYSTEM_AUDIT.md). The endpoint table at the end is **generated from the source tree on 2026-11-24** (route handler → controller handler → `requirePermission` calls found in that handler). Regenerate it when routes change; do not edit it by hand.

## 1. Conventions (verified)

| Topic | Behaviour |
|---|---|
| Base | Same-origin Route Handlers under `/api/*`; cookie auth (`session`, HttpOnly); no API keys |
| Success body | `{ "success": true, "<entityKey>": … }` — the key differs per route (`doctor`, `doctors`, `settings`, `sections`, `path`, …); optional `message` (API-05) |
| Error body | `{ "success": false, "message": string, "errors"?: { field: string[] } }` |
| Status codes | 400 validation (Zod `flatten().fieldErrors`) · 401 unauthenticated · 403 missing permission · 404 not found · 409 conflict (unique slug, in-use) · 413 body too large (public lead form) · 429 rate limited (with `Retry-After`) · 500 unexpected (generic message; details logged with `console.error`) |
| Prisma errors | `P2002` (unique) → 409 in 40 of 67 controllers; `P2003` never mapped (API-02, API-06) |
| Validation | Zod schema per module in `validators/`; query params parsed per list handler; multipart endpoints send non-file fields as strings and parse them with Zod |
| Speciality / Treatment hospitals | `POST/PUT /api/specialities` and `/api/treatments` accept `hospital_ids` (one JSON text field, e.g. `"[3,7]"`; `"[]"` or `""` clears) which **replaces the whole assignment set**. The legacy single `hospital_id` still works (`id` → `[id]`, `null`/`""` → `[]`; `hospital_ids` wins if both are sent). Every hospital must exist (404) and belong to the record's city (400). Responses keep `hospital_id` / `hospital` (legacy mirror = first assigned hospital) and add `hospital_ids` / `hospitals`. `GET …?hospital_id=N` matches every record assigned to hospital N. See [09-hospital-assignment.md](09-hospital-assignment.md). |
| Speciality / Treatment images | The four entity endpoints (`/api/specialities`, `/api/treatments`, `/api/global-specialities`, `/api/global-treatments`, POST and PUT) take three independent multipart fields: `hero_image` (file · https URL · `""` remove), `card_icon` (same) and `content_images` (one JSON text field, `[]` = clear). Each module's existing `…/section-image` endpoint uploads one content image and returns its path. See [09-entity-images.md](09-entity-images.md). |
| Uploads | `multipart/form-data` via `lib/upload` (JPG/PNG/WEBP/GIF ≤ 5 MB; icons allow SVG ≤ 1 MB, sanitised); stored by `storageProvider` as `/uploads/<folder>/<uuid>.<ext>`; **hero image fields** (Banners, Specialities, Treatments, Global Specialities/Treatments) also accept an `https://` URL as a text part with the same field name, and `""` removes the image (see [08](08-hero-standard.md) §5); some modules upload through a separate `…/section-image` endpoint and then save the returned `path` |
| Pagination | Admin lists: none (API-03). Public listings paginate in the service layer, not via `/api` |
| Delete | `DELETE` deactivates (`status = inactive`) except where noted (e.g. draft discard, homepage custom icons) |
| Authorization | Per handler: `requirePermission("<module-slug>", "<view|create|update|delete|publish>")`; the permission must exist in `permissions` (checked: all 150 code-required permissions exist) |
| Public endpoints | `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/appointment-leads` (rate-limited, 16 KB body cap) and `GET /api/search`, `GET /api/auth/me` (session-aware) |

## 2. Important endpoints

| Purpose | Endpoint | Notes |
|---|---|---|
| Log in / out / who am I | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | login rate-limited (5/acct+IP, 20/acct, 20/IP per 15 min); `me` returns user + permission slugs |
| Public search | `GET /api/search?q=&city=&limit=` | unauthenticated, limit ≤ 25, no rate limit (SEC-07) |
| Consultation lead (public) | `POST /api/appointment-leads` | validated against Consultation Form Settings; duplicate detection; 429 on abuse |
| Homepage CMS | `GET/PUT /api/homepage-settings` (draft), `POST …/publish`, `DELETE …/draft`, `POST …/image` | permissions: view / update / **publish** / update / update |
| Homepage icons | `/api/homepage-icon-settings/*` (global, per-city, reset, custom icon upload) | permission module `homepage-icons` |
| Blogs / Pages / Menus | `/api/blogs`, `/api/pages`, `/api/menus` | accept `scope` (global/city) — the only modules with it (GC-01) |
| Banners | `/api/banners` | multipart; `city_id` required (GC-02) |
| Global content | `/api/global-specialities`, `/api/global-treatments` (+ sections, FAQs, section-image) | |
| RBAC | `/api/roles`, `/api/roles/:id/permissions`, `/api/permissions`, `/api/modules`, `/api/actions`, `/api/users` | `roles.*` guards actions/modules/permissions too |

## 3. Full endpoint table (generated)

| Method | Path | Controller handler | Required permission |
|---|---|---|---|
| GET | `/api/actions` | `action.controller.ts` · `listActions` | roles.view |
| POST | `/api/actions` | `action.controller.ts` · `createActionHandler` | roles.create |
| DELETE | `/api/actions/:id` | `action.controller.ts` · `deleteActionHandler` | roles.delete |
| GET | `/api/actions/:id` | `action.controller.ts` · `getActionHandler` | roles.view |
| PUT | `/api/actions/:id` | `action.controller.ts` · `updateActionHandler` | roles.update |
| GET | `/api/ai-configurations` | `ai-configuration.controller.ts` · `listAIConfigurationsHandler` | ai-configurations.view |
| POST | `/api/ai-configurations` | `ai-configuration.controller.ts` · `createAIConfigurationHandler` | ai-configurations.create |
| DELETE | `/api/ai-configurations/:id` | `ai-configuration.controller.ts` · `deleteAIConfigurationHandler` | ai-configurations.delete |
| GET | `/api/ai-configurations/:id` | `ai-configuration.controller.ts` · `getAIConfigurationHandler` | ai-configurations.view |
| PUT | `/api/ai-configurations/:id` | `ai-configuration.controller.ts` · `updateAIConfigurationHandler` | ai-configurations.update |
| PUT | `/api/ai-configurations/:id/activate` | `ai-configuration.controller.ts` · `activateAIConfigurationHandler` | ai-configurations.update |
| POST | `/api/ai/generate` | `ai-generation.controller.ts` · `generateContentHandler` | specialities.update |
| GET | `/api/appointment-leads` | `appointment-lead.controller.ts` · `listAppointmentLeadsHandler` | book-an-appointment.view |
| POST | `/api/appointment-leads` | `appointment-lead.controller.ts` · `createAppointmentLeadHandler` | PUBLIC |
| DELETE | `/api/appointment-leads/:id` | `appointment-lead.controller.ts` · `deleteAppointmentLeadHandler` | book-an-appointment.delete |
| GET | `/api/appointment-leads/:id` | `appointment-lead.controller.ts` · `getAppointmentLeadHandler` | book-an-appointment.view |
| PUT | `/api/appointment-leads/:id` | `appointment-lead.controller.ts` · `updateAppointmentLeadHandler` | book-an-appointment.update |
| POST | `/api/auth/login` | `auth.controller.ts` · `loginHandler` | PUBLIC |
| POST | `/api/auth/logout` | `auth.controller.ts` · `logoutHandler` | PUBLIC |
| GET | `/api/auth/me` | `auth.controller.ts` · `meHandler` | session only |
| GET | `/api/banners` | `banner.controller.ts` · `listBanners` | banners.view |
| POST | `/api/banners` | `banner.controller.ts` · `createBannerHandler` | banners.create |
| DELETE | `/api/banners/:id` | `banner.controller.ts` · `deleteBannerHandler` | banners.delete |
| GET | `/api/banners/:id` | `banner.controller.ts` · `getBannerHandler` | banners.view |
| PUT | `/api/banners/:id` | `banner.controller.ts` · `updateBannerHandler` | banners.update |
| GET | `/api/blog-categories` | `blog-category.controller.ts` · `listBlogCategoriesHandler` | blog-categories.view |
| POST | `/api/blog-categories` | `blog-category.controller.ts` · `createBlogCategoryHandler` | blog-categories.create |
| DELETE | `/api/blog-categories/:id` | `blog-category.controller.ts` · `deleteBlogCategoryHandler` | blog-categories.delete |
| GET | `/api/blog-categories/:id` | `blog-category.controller.ts` · `getBlogCategoryHandler` | blog-categories.view |
| PUT | `/api/blog-categories/:id` | `blog-category.controller.ts` · `updateBlogCategoryHandler` | blog-categories.update |
| GET | `/api/blog-faqs` | `blog-faq.controller.ts` · `listBlogFaqsHandler` | blogs.view |
| POST | `/api/blog-faqs` | `blog-faq.controller.ts` · `createBlogFaqHandler` | blogs.create |
| DELETE | `/api/blog-faqs/:id` | `blog-faq.controller.ts` · `deleteBlogFaqHandler` | blogs.delete |
| GET | `/api/blog-faqs/:id` | `blog-faq.controller.ts` · `getBlogFaqHandler` | blogs.view |
| PUT | `/api/blog-faqs/:id` | `blog-faq.controller.ts` · `updateBlogFaqHandler` | blogs.update |
| GET | `/api/blogs` | `blog.controller.ts` · `listBlogsHandler` | blogs.view |
| POST | `/api/blogs` | `blog.controller.ts` · `createBlogHandler` | blogs.create |
| DELETE | `/api/blogs/:id` | `blog.controller.ts` · `deleteBlogHandler` | blogs.delete |
| GET | `/api/blogs/:id` | `blog.controller.ts` · `getBlogHandler` | blogs.view |
| PUT | `/api/blogs/:id` | `blog.controller.ts` · `updateBlogHandler` | blogs.update |
| PUT | `/api/blogs/:id/related-content` | `blog.controller.ts` · `setBlogRelatedContentHandler` | blogs.update |
| GET | `/api/bookaform-data` | `bookaform.controller.ts` · `listBookaformDataHandler` | book-a-form-data.view |
| DELETE | `/api/bookaform-data/:id` | `bookaform.controller.ts` · `deleteBookaformDataHandler` | book-a-form-data.delete |
| GET | `/api/bookaform-data/:id` | `bookaform.controller.ts` · `getBookaformDataHandler` | book-a-form-data.view |
| PUT | `/api/bookaform-data/:id` | `bookaform.controller.ts` · `updateBookaformDataHandler` | book-a-form-data.update |
| GET | `/api/cities` | `city.controller.ts` · `listCities` | cities.view |
| POST | `/api/cities` | `city.controller.ts` · `createCityHandler` | cities.create |
| DELETE | `/api/cities/:id` | `city.controller.ts` · `deleteCityHandler` | cities.delete |
| GET | `/api/cities/:id` | `city.controller.ts` · `getCityHandler` | cities.view |
| PUT | `/api/cities/:id` | `city.controller.ts` · `updateCityHandler` | cities.update |
| GET | `/api/consultation-form-settings` | `consultation-form-settings.controller.ts` · `getConsultationFormSettingsHandler` | consultation-form-settings.view |
| PUT | `/api/consultation-form-settings` | `consultation-form-settings.controller.ts` · `updateConsultationFormSettingsHandler` | consultation-form-settings.update |
| GET | `/api/contact-page-settings` | `contact-page-settings.controller.ts` · `getContactPageSettingsHandler` | contact-page-settings.view |
| PUT | `/api/contact-page-settings` | `contact-page-settings.controller.ts` · `updateContactPageSettingsHandler` | contact-page-settings.update |
| GET | `/api/doctor-awards` | `doctor-award.controller.ts` · `listDoctorAwardsHandler` | doctors.view |
| POST | `/api/doctor-awards` | `doctor-award.controller.ts` · `createDoctorAwardHandler` | doctors.create |
| DELETE | `/api/doctor-awards/:id` | `doctor-award.controller.ts` · `deleteDoctorAwardHandler` | doctors.delete |
| GET | `/api/doctor-awards/:id` | `doctor-award.controller.ts` · `getDoctorAwardHandler` | doctors.view |
| PUT | `/api/doctor-awards/:id` | `doctor-award.controller.ts` · `updateDoctorAwardHandler` | doctors.update |
| GET | `/api/doctor-faqs` | `doctor-faq.controller.ts` · `listDoctorFaqsHandler` | doctors.view |
| POST | `/api/doctor-faqs` | `doctor-faq.controller.ts` · `createDoctorFaqHandler` | doctors.create |
| DELETE | `/api/doctor-faqs/:id` | `doctor-faq.controller.ts` · `deleteDoctorFaqHandler` | doctors.delete |
| GET | `/api/doctor-faqs/:id` | `doctor-faq.controller.ts` · `getDoctorFaqHandler` | doctors.view |
| PUT | `/api/doctor-faqs/:id` | `doctor-faq.controller.ts` · `updateDoctorFaqHandler` | doctors.update |
| GET | `/api/doctor-pages` | `doctor-page.controller.ts` · `listDoctorPages` | doctor-pages.view |
| POST | `/api/doctor-pages` | `doctor-page.controller.ts` · `createDoctorPageHandler` | doctor-pages.create |
| DELETE | `/api/doctor-pages/:id` | `doctor-page.controller.ts` · `deleteDoctorPageHandler` | doctor-pages.delete |
| GET | `/api/doctor-pages/:id` | `doctor-page.controller.ts` · `getDoctorPageHandler` | doctor-pages.view |
| PUT | `/api/doctor-pages/:id` | `doctor-page.controller.ts` · `updateDoctorPageHandler` | doctor-pages.update |
| GET | `/api/doctor-specialities` | `doctor-speciality.controller.ts` · `listDoctorSpecialitiesHandler` | doctor-specialities.view |
| POST | `/api/doctor-specialities` | `doctor-speciality.controller.ts` · `createDoctorSpecialityHandler` | doctor-specialities.create |
| DELETE | `/api/doctor-specialities/:id` | `doctor-speciality.controller.ts` · `deleteDoctorSpecialityHandler` | doctor-specialities.delete |
| GET | `/api/doctor-specialities/:id` | `doctor-speciality.controller.ts` · `getDoctorSpecialityHandler` | doctor-specialities.view |
| PUT | `/api/doctor-specialities/:id` | `doctor-speciality.controller.ts` · `updateDoctorSpecialityHandler` | doctor-specialities.update |
| GET | `/api/doctors` | `doctor.controller.ts` · `listDoctorsHandler` | doctors.view |
| POST | `/api/doctors` | `doctor.controller.ts` · `createDoctorHandler` | doctors.create |
| DELETE | `/api/doctors/:id` | `doctor.controller.ts` · `deleteDoctorHandler` | doctors.delete |
| GET | `/api/doctors/:id` | `doctor.controller.ts` · `getDoctorHandler` | doctors.view |
| PUT | `/api/doctors/:id` | `doctor.controller.ts` · `updateDoctorHandler` | doctors.update |
| GET | `/api/doctors/:id/hospitals` | `doctor-mapping.controller.ts` · `getDoctorHospitalsHandler` | doctors.view |
| PUT | `/api/doctors/:id/hospitals` | `doctor-mapping.controller.ts` · `syncDoctorHospitalsHandler` | doctors.update |
| GET | `/api/doctors/:id/specialities` | `doctor-mapping.controller.ts` · `getDoctorSpecialitiesHandler` | doctors.view |
| PUT | `/api/doctors/:id/specialities` | `doctor-mapping.controller.ts` · `syncDoctorSpecialitiesHandler` | doctors.update |
| GET | `/api/events` | `event.controller.ts` · `listEventsHandler` | events-and-calendar.view |
| POST | `/api/events` | `event.controller.ts` · `createEventHandler` | events-and-calendar.create |
| DELETE | `/api/events/:id` | `event.controller.ts` · `deleteEventHandler` | events-and-calendar.delete |
| GET | `/api/events/:id` | `event.controller.ts` · `getEventHandler` | events-and-calendar.view |
| PUT | `/api/events/:id` | `event.controller.ts` · `updateEventHandler` | events-and-calendar.update |
| GET | `/api/feedback-leads` | `feedback-lead.controller.ts` · `listFeedbackLeadsHandler` | feedback-leads.view |
| DELETE | `/api/feedback-leads/:id` | `feedback-lead.controller.ts` · `deleteFeedbackLeadHandler` | feedback-leads.delete |
| GET | `/api/feedback-leads/:id` | `feedback-lead.controller.ts` · `getFeedbackLeadHandler` | feedback-leads.view |
| PUT | `/api/feedback-leads/:id` | `feedback-lead.controller.ts` · `updateFeedbackLeadHandler` | feedback-leads.update |
| GET | `/api/footer-settings` | `footer-settings.controller.ts` · `getFooterSettingsHandler` | footer-settings.view |
| PUT | `/api/footer-settings` | `footer-settings.controller.ts` · `updateFooterSettingsHandler` | footer-settings.update |
| GET | `/api/gallery` | `gallery.controller.ts` · `listGalleryHandler` | gallery.view |
| POST | `/api/gallery` | `gallery.controller.ts` · `createGalleryHandler` | gallery.create |
| DELETE | `/api/gallery/:id` | `gallery.controller.ts` · `deleteGalleryHandler` | gallery.delete |
| GET | `/api/gallery/:id` | `gallery.controller.ts` · `getGalleryHandler` | gallery.view |
| PUT | `/api/gallery/:id` | `gallery.controller.ts` · `updateGalleryHandler` | gallery.update |
| GET | `/api/general-faqs` | `general-faq.controller.ts` · `listGeneralFaqsHandler` | general-faqs.view |
| POST | `/api/general-faqs` | `general-faq.controller.ts` · `createGeneralFaqHandler` | general-faqs.create |
| DELETE | `/api/general-faqs/:id` | `general-faq.controller.ts` · `deleteGeneralFaqHandler` | general-faqs.delete |
| GET | `/api/general-faqs/:id` | `general-faq.controller.ts` · `getGeneralFaqHandler` | general-faqs.view |
| PUT | `/api/general-faqs/:id` | `general-faq.controller.ts` · `updateGeneralFaqHandler` | general-faqs.update |
| GET | `/api/global-specialities` | `global-speciality.controller.ts` · `listGlobalSpecialitiesHandler` | global-specialities.view |
| POST | `/api/global-specialities` | `global-speciality.controller.ts` · `createGlobalSpecialityHandler` | global-specialities.create |
| DELETE | `/api/global-specialities/:id` | `global-speciality.controller.ts` · `deleteGlobalSpecialityHandler` | global-specialities.delete |
| GET | `/api/global-specialities/:id` | `global-speciality.controller.ts` · `getGlobalSpecialityHandler` | global-specialities.view |
| PUT | `/api/global-specialities/:id` | `global-speciality.controller.ts` · `updateGlobalSpecialityHandler` | global-specialities.update |
| GET | `/api/global-specialities/:id/navigation` | `global-speciality.controller.ts` · `getGlobalSpecialityNavigationHandler` | global-specialities.view, menu-management.view |
| PUT | `/api/global-specialities/:id/navigation` | `global-speciality.controller.ts` · `setGlobalSpecialityNavigationHandler` | global-specialities.update, menu-management.update |
| GET | `/api/global-specialities/:id/sections` | `global-speciality-section.controller.ts` · `listGlobalSpecialitySectionsHandler` | global-specialities.view |
| POST | `/api/global-specialities/:id/sections` | `global-speciality-section.controller.ts` · `createGlobalSpecialitySectionHandler` | global-specialities.update |
| DELETE | `/api/global-specialities/:id/sections/:sectionId` | `global-speciality-section.controller.ts` · `deleteGlobalSpecialitySectionHandler` | global-specialities.update |
| PUT | `/api/global-specialities/:id/sections/:sectionId` | `global-speciality-section.controller.ts` · `updateGlobalSpecialitySectionHandler` | global-specialities.update |
| PUT | `/api/global-specialities/:id/sections/reorder` | `global-speciality-section.controller.ts` · `reorderGlobalSpecialitySectionsHandler` | global-specialities.update |
| POST | `/api/global-specialities/section-image` | `global-speciality-section.controller.ts` · `uploadGlobalSpecialitySectionImageHandler` | global-specialities.update |
| GET | `/api/global-speciality-faqs` | `global-speciality-faq.controller.ts` · `listGlobalSpecialityFaqsHandler` | global-specialities.view |
| POST | `/api/global-speciality-faqs` | `global-speciality-faq.controller.ts` · `createGlobalSpecialityFaqHandler` | global-specialities.update |
| DELETE | `/api/global-speciality-faqs/:id` | `global-speciality-faq.controller.ts` · `deleteGlobalSpecialityFaqHandler` | global-specialities.update |
| GET | `/api/global-speciality-faqs/:id` | `global-speciality-faq.controller.ts` · `getGlobalSpecialityFaqHandler` | global-specialities.view |
| PUT | `/api/global-speciality-faqs/:id` | `global-speciality-faq.controller.ts` · `updateGlobalSpecialityFaqHandler` | global-specialities.update |
| GET | `/api/global-treatment-faqs` | `global-treatment-faq.controller.ts` · `listGlobalTreatmentFaqsHandler` | global-treatments.view |
| POST | `/api/global-treatment-faqs` | `global-treatment-faq.controller.ts` · `createGlobalTreatmentFaqHandler` | global-treatments.update |
| DELETE | `/api/global-treatment-faqs/:id` | `global-treatment-faq.controller.ts` · `deleteGlobalTreatmentFaqHandler` | global-treatments.update |
| GET | `/api/global-treatment-faqs/:id` | `global-treatment-faq.controller.ts` · `getGlobalTreatmentFaqHandler` | global-treatments.view |
| PUT | `/api/global-treatment-faqs/:id` | `global-treatment-faq.controller.ts` · `updateGlobalTreatmentFaqHandler` | global-treatments.update |
| GET | `/api/global-treatments` | `global-treatment.controller.ts` · `listGlobalTreatmentsHandler` | global-treatments.view |
| POST | `/api/global-treatments` | `global-treatment.controller.ts` · `createGlobalTreatmentHandler` | global-treatments.create |
| DELETE | `/api/global-treatments/:id` | `global-treatment.controller.ts` · `deleteGlobalTreatmentHandler` | global-treatments.delete |
| GET | `/api/global-treatments/:id` | `global-treatment.controller.ts` · `getGlobalTreatmentHandler` | global-treatments.view |
| PUT | `/api/global-treatments/:id` | `global-treatment.controller.ts` · `updateGlobalTreatmentHandler` | global-treatments.update |
| GET | `/api/global-treatments/:id/sections` | `global-treatment-section.controller.ts` · `listGlobalTreatmentSectionsHandler` | global-treatments.view |
| POST | `/api/global-treatments/:id/sections` | `global-treatment-section.controller.ts` · `createGlobalTreatmentSectionHandler` | global-treatments.update |
| DELETE | `/api/global-treatments/:id/sections/:sectionId` | `global-treatment-section.controller.ts` · `deleteGlobalTreatmentSectionHandler` | global-treatments.update |
| PUT | `/api/global-treatments/:id/sections/:sectionId` | `global-treatment-section.controller.ts` · `updateGlobalTreatmentSectionHandler` | global-treatments.update |
| PUT | `/api/global-treatments/:id/sections/reorder` | `global-treatment-section.controller.ts` · `reorderGlobalTreatmentSectionsHandler` | global-treatments.update |
| POST | `/api/global-treatments/section-image` | `global-treatment-section.controller.ts` · `uploadGlobalTreatmentSectionImageHandler` | global-treatments.update |
| GET | `/api/google-reviews` | `google-review.controller.ts` · `listGoogleReviewsHandler` | google-reviews.view |
| POST | `/api/google-reviews` | `google-review.controller.ts` · `createGoogleReviewHandler` | google-reviews.create |
| DELETE | `/api/google-reviews/:id` | `google-review.controller.ts` · `deleteGoogleReviewHandler` | google-reviews.delete |
| GET | `/api/google-reviews/:id` | `google-review.controller.ts` · `getGoogleReviewHandler` | google-reviews.view |
| PUT | `/api/google-reviews/:id` | `google-review.controller.ts` · `updateGoogleReviewHandler` | google-reviews.update |
| GET | `/api/health-packages` | `health-package.controller.ts` · `listHealthPackagesHandler` | packages.view |
| POST | `/api/health-packages` | `health-package.controller.ts` · `createHealthPackageHandler` | packages.create |
| DELETE | `/api/health-packages/:id` | `health-package.controller.ts` · `deleteHealthPackageHandler` | packages.delete |
| GET | `/api/health-packages/:id` | `health-package.controller.ts` · `getHealthPackageHandler` | packages.view |
| PUT | `/api/health-packages/:id` | `health-package.controller.ts` · `updateHealthPackageHandler` | packages.update |
| GET | `/api/homepage-icon-settings` | `homepage-icon-settings.controller.ts` · `getGlobalHomepageIconsHandler` | homepage-icons.view |
| PUT | `/api/homepage-icon-settings` | `homepage-icon-settings.controller.ts` · `updateGlobalHomepageIconsHandler` | homepage-icons.update |
| GET | `/api/homepage-icon-settings/cities/:cityId` | `homepage-icon-settings.controller.ts` · `getCityHomepageIconOverridesHandler` | homepage-icons.view |
| PUT | `/api/homepage-icon-settings/cities/:cityId` | `homepage-icon-settings.controller.ts` · `updateCityHomepageIconOverridesHandler` | homepage-icons.update |
| POST | `/api/homepage-icon-settings/cities/:cityId/reset` | `homepage-icon-settings.controller.ts` · `resetCityHomepageIconOverridesHandler` | homepage-icons.update |
| GET | `/api/homepage-icon-settings/custom-icons` | `homepage-custom-icon.controller.ts` · `listHomepageCustomIconsHandler` | homepage-icons.view |
| POST | `/api/homepage-icon-settings/custom-icons` | `homepage-custom-icon.controller.ts` · `createHomepageCustomIconHandler` | homepage-icons.update |
| DELETE | `/api/homepage-icon-settings/custom-icons/:id` | `homepage-custom-icon.controller.ts` · `deleteHomepageCustomIconHandler` | homepage-icons.update |
| POST | `/api/homepage-icon-settings/reset` | `homepage-icon-settings.controller.ts` · `resetGlobalHomepageIconsHandler` | homepage-icons.update |
| GET | `/api/homepage-settings` | `homepage-settings.controller.ts` · `getHomepageSettingsHandler` | homepage-management.view |
| PUT | `/api/homepage-settings` | `homepage-settings.controller.ts` · `saveHomepageDraftHandler` | homepage-management.update |
| DELETE | `/api/homepage-settings/draft` | `homepage-settings.controller.ts` · `discardHomepageDraftHandler` | homepage-management.update |
| POST | `/api/homepage-settings/image` | `homepage-settings.controller.ts` · `uploadHomepageImageHandler` | homepage-management.update |
| POST | `/api/homepage-settings/publish` | `homepage-settings.controller.ts` · `publishHomepageHandler` | homepage-management.publish |
| GET | `/api/hospital-faqs` | `hospital-faq.controller.ts` · `listHospitalFaqsHandler` | hospitals.view |
| POST | `/api/hospital-faqs` | `hospital-faq.controller.ts` · `createHospitalFaqHandler` | hospitals.create |
| DELETE | `/api/hospital-faqs/:id` | `hospital-faq.controller.ts` · `deleteHospitalFaqHandler` | hospitals.delete |
| GET | `/api/hospital-faqs/:id` | `hospital-faq.controller.ts` · `getHospitalFaqHandler` | hospitals.view |
| PUT | `/api/hospital-faqs/:id` | `hospital-faq.controller.ts` · `updateHospitalFaqHandler` | hospitals.update |
| GET | `/api/hospitals` | `hospital.controller.ts` · `listHospitals` | hospitals.view |
| POST | `/api/hospitals` | `hospital.controller.ts` · `createHospitalHandler` | hospitals.create |
| DELETE | `/api/hospitals/:id` | `hospital.controller.ts` · `deleteHospitalHandler` | hospitals.delete |
| GET | `/api/hospitals/:id` | `hospital.controller.ts` · `getHospitalHandler` | hospitals.view |
| PUT | `/api/hospitals/:id` | `hospital.controller.ts` · `updateHospitalHandler` | hospitals.update |
| GET | `/api/hospitals/:id/insurance` | `hospital-insurance.controller.ts` · `listHospitalInsuranceCompaniesHandler` | hospitals.view |
| POST | `/api/hospitals/:id/insurance` | `hospital-insurance.controller.ts` · `addHospitalInsuranceCompanyHandler` | hospitals.update |
| PUT | `/api/hospitals/:id/insurance` | `hospital-insurance.controller.ts` · `reorderHospitalInsuranceCompaniesHandler` | hospitals.update |
| DELETE | `/api/hospitals/:id/insurance/:insuranceCompanyId` | `hospital-insurance.controller.ts` · `removeHospitalInsuranceCompanyHandler` | hospitals.update |
| GET | `/api/hospitals/:id/sections` | `hospital-section.controller.ts` · `listHospitalSectionsHandler` | hospitals.view |
| POST | `/api/hospitals/:id/sections` | `hospital-section.controller.ts` · `createHospitalSectionHandler` | hospitals.update |
| DELETE | `/api/hospitals/:id/sections/:sectionId` | `hospital-section.controller.ts` · `deleteHospitalSectionHandler` | hospitals.update |
| PUT | `/api/hospitals/:id/sections/:sectionId` | `hospital-section.controller.ts` · `updateHospitalSectionHandler` | hospitals.update |
| PUT | `/api/hospitals/:id/sections/reorder` | `hospital-section.controller.ts` · `reorderHospitalSectionsHandler` | hospitals.update |
| POST | `/api/hospitals/section-image` | `hospital-section.controller.ts` · `uploadHospitalSectionImageHandler` | hospitals.update |
| GET | `/api/insurance-companies` | `insurance-company.controller.ts` · `listInsuranceCompaniesHandler` | insurance-companies.view |
| POST | `/api/insurance-companies` | `insurance-company.controller.ts` · `createInsuranceCompanyHandler` | insurance-companies.create |
| DELETE | `/api/insurance-companies/:id` | `insurance-company.controller.ts` · `deleteInsuranceCompanyHandler` | insurance-companies.delete |
| GET | `/api/insurance-companies/:id` | `insurance-company.controller.ts` · `getInsuranceCompanyHandler` | insurance-companies.view |
| PUT | `/api/insurance-companies/:id` | `insurance-company.controller.ts` · `updateInsuranceCompanyHandler` | insurance-companies.update |
| GET | `/api/international-patient-leads` | `international-patient-lead.controller.ts` · `listInternationalPatientLeadsHandler` | international-patients-leads.view |
| DELETE | `/api/international-patient-leads/:id` | `international-patient-lead.controller.ts` · `deleteInternationalPatientLeadHandler` | international-patients-leads.delete |
| GET | `/api/international-patient-leads/:id` | `international-patient-lead.controller.ts` · `getInternationalPatientLeadHandler` | international-patients-leads.view |
| PUT | `/api/international-patient-leads/:id` | `international-patient-lead.controller.ts` · `updateInternationalPatientLeadHandler` | international-patients-leads.update |
| GET | `/api/js-configurations` | `js-configuration.controller.ts` · `listJsConfigurationsHandler` | js-configurations.view |
| POST | `/api/js-configurations` | `js-configuration.controller.ts` · `createJsConfigurationHandler` | js-configurations.create |
| DELETE | `/api/js-configurations/:id` | `js-configuration.controller.ts` · `deleteJsConfigurationHandler` | js-configurations.delete |
| GET | `/api/js-configurations/:id` | `js-configuration.controller.ts` · `getJsConfigurationHandler` | js-configurations.view |
| PUT | `/api/js-configurations/:id` | `js-configuration.controller.ts` · `updateJsConfigurationHandler` | js-configurations.update |
| GET | `/api/languages` | `language.controller.ts` · `listLanguages` | languages.view |
| POST | `/api/languages` | `language.controller.ts` · `createLanguageHandler` | languages.create |
| DELETE | `/api/languages/:id` | `language.controller.ts` · `deleteLanguageHandler` | languages.delete |
| GET | `/api/languages/:id` | `language.controller.ts` · `getLanguageHandler` | languages.view |
| PUT | `/api/languages/:id` | `language.controller.ts` · `updateLanguageHandler` | languages.update |
| GET | `/api/locations` | `location.controller.ts` · `listLocations` | locations.view |
| POST | `/api/locations` | `location.controller.ts` · `createLocationHandler` | locations.create |
| DELETE | `/api/locations/:id` | `location.controller.ts` · `deleteLocationHandler` | locations.delete |
| GET | `/api/locations/:id` | `location.controller.ts` · `getLocationHandler` | locations.view |
| PUT | `/api/locations/:id` | `location.controller.ts` · `updateLocationHandler` | locations.update |
| GET | `/api/menus` | `menu.controller.ts` · `listMenus` | menu-management.view |
| POST | `/api/menus` | `menu.controller.ts` · `createMenuHandler` | menu-management.create |
| DELETE | `/api/menus/:id` | `menu.controller.ts` · `deleteMenuHandler` | menu-management.delete |
| GET | `/api/menus/:id` | `menu.controller.ts` · `getMenuHandler` | menu-management.view |
| PUT | `/api/menus/:id` | `menu.controller.ts` · `updateMenuHandler` | menu-management.update |
| GET | `/api/modules` | `module.controller.ts` · `listModules` | roles.view |
| POST | `/api/modules` | `module.controller.ts` · `createModuleHandler` | roles.create |
| DELETE | `/api/modules/:id` | `module.controller.ts` · `deleteModuleHandler` | roles.delete |
| GET | `/api/modules/:id` | `module.controller.ts` · `getModuleHandler` | roles.view |
| PUT | `/api/modules/:id` | `module.controller.ts` · `updateModuleHandler` | roles.update |
| GET | `/api/news-media` | `news-media.controller.ts` · `listNewsMediaHandler` | news-and-media.view |
| POST | `/api/news-media` | `news-media.controller.ts` · `createNewsMediaHandler` | news-and-media.create |
| DELETE | `/api/news-media/:id` | `news-media.controller.ts` · `deleteNewsMediaHandler` | news-and-media.delete |
| GET | `/api/news-media/:id` | `news-media.controller.ts` · `getNewsMediaHandler` | news-and-media.view |
| PUT | `/api/news-media/:id` | `news-media.controller.ts` · `updateNewsMediaHandler` | news-and-media.update |
| GET | `/api/ovulation-calculator` | `ovulation-calculator.controller.ts` · `listOvulationCalculatorSubmissionsHandler` | submissions.view |
| GET | `/api/ovulation-calculator/:id` | `ovulation-calculator.controller.ts` · `getOvulationCalculatorSubmissionHandler` | submissions.view |
| GET | `/api/pages` | `page.controller.ts` · `listPages` | pages.view |
| POST | `/api/pages` | `page.controller.ts` · `createPageHandler` | pages.create |
| DELETE | `/api/pages/:id` | `page.controller.ts` · `deletePageHandler` | pages.delete |
| GET | `/api/pages/:id` | `page.controller.ts` · `getPageHandler` | pages.view |
| PUT | `/api/pages/:id` | `page.controller.ts` · `updatePageHandler` | pages.update |
| GET | `/api/pages/:id/sections` | `page-section.controller.ts` · `listPageSectionsHandler` | pages.view |
| POST | `/api/pages/:id/sections` | `page-section.controller.ts` · `createPageSectionHandler` | pages.update |
| DELETE | `/api/pages/:id/sections/:sectionId` | `page-section.controller.ts` · `deletePageSectionHandler` | pages.update |
| GET | `/api/pages/:id/sections/:sectionId` | `page-section.controller.ts` · `getPageSectionHandler` | pages.view |
| PUT | `/api/pages/:id/sections/:sectionId` | `page-section.controller.ts` · `updatePageSectionHandler` | pages.update |
| POST | `/api/pages/:id/sections/:sectionId/duplicate` | `page-section.controller.ts` · `duplicatePageSectionHandler` | pages.update |
| PUT | `/api/pages/:id/sections/reorder` | `page-section.controller.ts` · `reorderPageSectionsHandler` | pages.update |
| POST | `/api/pages/section-image` | `page-section.controller.ts` · `uploadPageSectionImageHandler` | pages.update |
| GET | `/api/permissions` | `permission.controller.ts` · `listPermissions` | roles.view |
| POST | `/api/permissions` | `permission.controller.ts` · `createPermissionHandler` | roles.create |
| DELETE | `/api/permissions/:id` | `permission.controller.ts` · `deletePermissionHandler` | roles.delete |
| GET | `/api/permissions/:id` | `permission.controller.ts` · `getPermissionHandler` | roles.view |
| PUT | `/api/permissions/:id` | `permission.controller.ts` · `updatePermissionHandler` | roles.update |
| GET | `/api/roles` | `role.controller.ts` · `listRoles` | roles.view |
| POST | `/api/roles` | `role.controller.ts` · `createRoleHandler` | roles.create |
| DELETE | `/api/roles/:id` | `role.controller.ts` · `deleteRoleHandler` | roles.delete |
| GET | `/api/roles/:id` | `role.controller.ts` · `getRoleHandler` | roles.view |
| PUT | `/api/roles/:id` | `role.controller.ts` · `updateRoleHandler` | roles.update |
| GET | `/api/roles/:id/permissions` | `role-permission.controller.ts` · `getRolePermissionsHandler` | roles.view |
| PUT | `/api/roles/:id/permissions` | `role-permission.controller.ts` · `syncRolePermissionsHandler` | roles.update |
| GET | `/api/search` | route handler (inline) | PUBLIC (no session required) |
| GET | `/api/specialities` | `speciality.controller.ts` · `listSpecialitiesHandler` | specialities.view |
| POST | `/api/specialities` | `speciality.controller.ts` · `createSpecialityHandler` | specialities.create |
| DELETE | `/api/specialities/:id` | `speciality.controller.ts` · `deleteSpecialityHandler` | specialities.delete |
| GET | `/api/specialities/:id` | `speciality.controller.ts` · `getSpecialityHandler` | specialities.view |
| PUT | `/api/specialities/:id` | `speciality.controller.ts` · `updateSpecialityHandler` | specialities.update |
| GET | `/api/specialities/:id/sections` | `speciality-section.controller.ts` · `listSpecialitySectionsHandler` | specialities.view |
| POST | `/api/specialities/:id/sections` | `speciality-section.controller.ts` · `createSpecialitySectionHandler` | specialities.update |
| DELETE | `/api/specialities/:id/sections/:sectionId` | `speciality-section.controller.ts` · `deleteSpecialitySectionHandler` | specialities.update |
| PUT | `/api/specialities/:id/sections/:sectionId` | `speciality-section.controller.ts` · `updateSpecialitySectionHandler` | specialities.update |
| PUT | `/api/specialities/:id/sections/reorder` | `speciality-section.controller.ts` · `reorderSpecialitySectionsHandler` | specialities.update |
| POST | `/api/specialities/section-image` | `speciality-section.controller.ts` · `uploadSpecialitySectionImageHandler` | specialities.update |
| GET | `/api/speciality-faqs` | `speciality-faq.controller.ts` · `listSpecialityFaqsHandler` | specialities.view |
| POST | `/api/speciality-faqs` | `speciality-faq.controller.ts` · `createSpecialityFaqHandler` | specialities.create |
| DELETE | `/api/speciality-faqs/:id` | `speciality-faq.controller.ts` · `deleteSpecialityFaqHandler` | specialities.delete |
| GET | `/api/speciality-faqs/:id` | `speciality-faq.controller.ts` · `getSpecialityFaqHandler` | specialities.view |
| PUT | `/api/speciality-faqs/:id` | `speciality-faq.controller.ts` · `updateSpecialityFaqHandler` | specialities.update |
| GET | `/api/speciality-symptoms` | `speciality-symptom.controller.ts` · `listSpecialitySymptomsHandler` | specialities.view |
| POST | `/api/speciality-symptoms` | `speciality-symptom.controller.ts` · `createSpecialitySymptomHandler` | specialities.create |
| DELETE | `/api/speciality-symptoms/:id` | `speciality-symptom.controller.ts` · `deleteSpecialitySymptomHandler` | specialities.delete |
| GET | `/api/speciality-symptoms/:id` | `speciality-symptom.controller.ts` · `getSpecialitySymptomHandler` | specialities.view |
| PUT | `/api/speciality-symptoms/:id` | `speciality-symptom.controller.ts` · `updateSpecialitySymptomHandler` | specialities.update |
| GET | `/api/symptom-articles` | `symptom-article.controller.ts` · `listSymptomArticlesHandler` | articles.view |
| POST | `/api/symptom-articles` | `symptom-article.controller.ts` · `createSymptomArticleHandler` | articles.create |
| DELETE | `/api/symptom-articles/:id` | `symptom-article.controller.ts` · `deleteSymptomArticleHandler` | articles.delete |
| GET | `/api/symptom-articles/:id` | `symptom-article.controller.ts` · `getSymptomArticleHandler` | articles.view |
| PUT | `/api/symptom-articles/:id` | `symptom-article.controller.ts` · `updateSymptomArticleHandler` | articles.update |
| GET | `/api/symptom-parts` | `symptom-part.controller.ts` · `listSymptomPartsHandler` | parts.view |
| POST | `/api/symptom-parts` | `symptom-part.controller.ts` · `createSymptomPartHandler` | parts.create |
| DELETE | `/api/symptom-parts/:id` | `symptom-part.controller.ts` · `deleteSymptomPartHandler` | parts.delete |
| GET | `/api/symptom-parts/:id` | `symptom-part.controller.ts` · `getSymptomPartHandler` | parts.view |
| PUT | `/api/symptom-parts/:id` | `symptom-part.controller.ts` · `updateSymptomPartHandler` | parts.update |
| GET | `/api/symptoms` | `symptom.controller.ts` · `listSymptomsHandler` | symptoms.view |
| POST | `/api/symptoms` | `symptom.controller.ts` · `createSymptomHandler` | symptoms.create |
| DELETE | `/api/symptoms/:id` | `symptom.controller.ts` · `deleteSymptomHandler` | symptoms.delete |
| GET | `/api/symptoms/:id` | `symptom.controller.ts` · `getSymptomHandler` | symptoms.view |
| PUT | `/api/symptoms/:id` | `symptom.controller.ts` · `updateSymptomHandler` | symptoms.update |
| GET | `/api/testimonials` | `testimonial.controller.ts` · `listTestimonialsHandler` | testimonials.view |
| POST | `/api/testimonials` | `testimonial.controller.ts` · `createTestimonialHandler` | testimonials.create |
| DELETE | `/api/testimonials/:id` | `testimonial.controller.ts` · `deleteTestimonialHandler` | testimonials.delete |
| GET | `/api/testimonials/:id` | `testimonial.controller.ts` · `getTestimonialHandler` | testimonials.view |
| PUT | `/api/testimonials/:id` | `testimonial.controller.ts` · `updateTestimonialHandler` | testimonials.update |
| GET | `/api/treatment-faqs` | `treatment-faq.controller.ts` · `listTreatmentFaqsHandler` | treatments.view |
| POST | `/api/treatment-faqs` | `treatment-faq.controller.ts` · `createTreatmentFaqHandler` | treatments.create |
| DELETE | `/api/treatment-faqs/:id` | `treatment-faq.controller.ts` · `deleteTreatmentFaqHandler` | treatments.delete |
| GET | `/api/treatment-faqs/:id` | `treatment-faq.controller.ts` · `getTreatmentFaqHandler` | treatments.view |
| PUT | `/api/treatment-faqs/:id` | `treatment-faq.controller.ts` · `updateTreatmentFaqHandler` | treatments.update |
| GET | `/api/treatment-symptoms` | `treatment-symptom.controller.ts` · `listTreatmentSymptomsHandler` | treatments.view |
| POST | `/api/treatment-symptoms` | `treatment-symptom.controller.ts` · `createTreatmentSymptomHandler` | treatments.create |
| DELETE | `/api/treatment-symptoms/:id` | `treatment-symptom.controller.ts` · `deleteTreatmentSymptomHandler` | treatments.delete |
| GET | `/api/treatment-symptoms/:id` | `treatment-symptom.controller.ts` · `getTreatmentSymptomHandler` | treatments.view |
| PUT | `/api/treatment-symptoms/:id` | `treatment-symptom.controller.ts` · `updateTreatmentSymptomHandler` | treatments.update |
| GET | `/api/treatments` | `treatment.controller.ts` · `listTreatmentsHandler` | treatments.view |
| POST | `/api/treatments` | `treatment.controller.ts` · `createTreatmentHandler` | treatments.create |
| DELETE | `/api/treatments/:id` | `treatment.controller.ts` · `deleteTreatmentHandler` | treatments.delete |
| GET | `/api/treatments/:id` | `treatment.controller.ts` · `getTreatmentHandler` | treatments.view |
| PUT | `/api/treatments/:id` | `treatment.controller.ts` · `updateTreatmentHandler` | treatments.update |
| GET | `/api/treatments/:id/sections` | `treatment-section.controller.ts` · `listTreatmentSectionsHandler` | treatments.view |
| POST | `/api/treatments/:id/sections` | `treatment-section.controller.ts` · `createTreatmentSectionHandler` | treatments.update |
| DELETE | `/api/treatments/:id/sections/:sectionId` | `treatment-section.controller.ts` · `deleteTreatmentSectionHandler` | treatments.update |
| PUT | `/api/treatments/:id/sections/:sectionId` | `treatment-section.controller.ts` · `updateTreatmentSectionHandler` | treatments.update |
| PUT | `/api/treatments/:id/sections/reorder` | `treatment-section.controller.ts` · `reorderTreatmentSectionsHandler` | treatments.update |
| POST | `/api/treatments/section-image` | `treatment-section.controller.ts` · `uploadTreatmentSectionImageHandler` | treatments.update |
| GET | `/api/users` | `user.controller.ts` · `listUsers` | users.view |
| POST | `/api/users` | `user.controller.ts` · `createUserHandler` | users.create |
| DELETE | `/api/users/:id` | `user.controller.ts` · `deleteUserHandler` | users.delete |
| GET | `/api/users/:id` | `user.controller.ts` · `getUserHandler` | users.view |
| PUT | `/api/users/:id` | `user.controller.ts` · `updateUserHandler` | users.update |
| GET | `/api/website-theme` | `website-theme.controller.ts` · `getWebsiteThemeHandler` | website-appearance.view |
| PUT | `/api/website-theme` | `website-theme.controller.ts` · `updateWebsiteThemeHandler` | website-appearance.update |
| POST | `/api/website-theme/reset` | `website-theme.controller.ts` · `resetWebsiteThemeHandler` | website-appearance.update |
