-- Separate the three image responsibilities of Specialities, Treatments and their Global counterparts:
--   hero_image     -> the banner at the top of the detail page
--   content_images -> ordered images inside the page content (JSON array of /uploads paths or https URLs)
--   card_icon      -> (existing) listing-card icon
-- The legacy columns (specialities/treatments.speciality_logo, global_*.image) are intentionally KEPT, untouched and
-- no longer read by the application: they meant "hero" on some entities and "content illustration" on others.
ALTER TABLE `specialities` ADD COLUMN `hero_image` VARCHAR(500) NULL, ADD COLUMN `content_images` JSON NULL;
ALTER TABLE `treatments` ADD COLUMN `hero_image` VARCHAR(500) NULL, ADD COLUMN `content_images` JSON NULL;
ALTER TABLE `global_specialities` ADD COLUMN `hero_image` VARCHAR(500) NULL, ADD COLUMN `content_images` JSON NULL;
ALTER TABLE `global_treatments` ADD COLUMN `hero_image` VARCHAR(500) NULL, ADD COLUMN `content_images` JSON NULL;

-- Backfill (COPIES only — nothing is moved or deleted) so every page looks exactly as it did before:
-- City specialities showed speciality_logo BOTH as the hero background and as the Overview side image.
UPDATE `specialities`
SET `hero_image` = `speciality_logo`, `content_images` = JSON_ARRAY(`speciality_logo`)
WHERE `speciality_logo` IS NOT NULL AND `speciality_logo` <> '';

-- City treatments showed speciality_logo ONLY in the content (Medical Illustration block); the hero never used it.
UPDATE `treatments`
SET `content_images` = JSON_ARRAY(`speciality_logo`)
WHERE `speciality_logo` IS NOT NULL AND `speciality_logo` <> '';

-- Global specialities/treatments showed `image` as the hero banner only.
UPDATE `global_specialities` SET `hero_image` = `image` WHERE `image` IS NOT NULL AND `image` <> '';
UPDATE `global_treatments` SET `hero_image` = `image` WHERE `image` IS NOT NULL AND `image` <> '';
