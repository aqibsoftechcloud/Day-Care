-- CreateTable: Homepage Management CMS. One row per version ('draft' / 'published'); no row = the built-in
-- default homepage, so this migration changes nothing visible until an admin publishes.
CREATE TABLE `homepage_settings` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `version` ENUM('draft', 'published') NOT NULL,
    `seo_title` VARCHAR(255) NULL,
    `seo_description` VARCHAR(500) NULL,
    `seo_keywords` VARCHAR(500) NULL,
    `hero_banner_id` INTEGER UNSIGNED NULL,
    `content` JSON NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_homepage_settings_version`(`version`),
    INDEX `idx_homepage_settings_banner`(`hero_banner_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey: deleting the selected banner falls back to the automatic hero pick.
ALTER TABLE `homepage_settings` ADD CONSTRAINT `fk_homepage_settings_banner` FOREIGN KEY (`hero_banner_id`) REFERENCES `banners`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- RBAC (idempotent; every statement is a no-op when the row already exists). Same approach as the
-- footer-settings migration, plus a new "publish" action so publishing can be granted separately from editing.
INSERT INTO `actions` (`name`, `slug`)
SELECT 'View', 'view' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `actions` WHERE `slug` = 'view');
INSERT INTO `actions` (`name`, `slug`)
SELECT 'Update', 'update' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `actions` WHERE `slug` = 'update');
INSERT INTO `actions` (`name`, `slug`)
SELECT 'Publish', 'publish' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `actions` WHERE `slug` = 'publish');

INSERT INTO `modules` (`parent_id`, `name`, `slug`, `sorting_order`, `status`)
SELECT NULL, 'Website Content Management', 'website-content-management',
       (SELECT COALESCE(MAX(m.`sorting_order`), 0) + 1 FROM `modules` m WHERE m.`parent_id` IS NULL), 'active'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `modules` WHERE `slug` = 'website-content-management');

INSERT INTO `modules` (`parent_id`, `name`, `slug`, `sorting_order`, `status`)
SELECT p.`id`, 'Homepage Management', 'homepage-management', 0, 'active'
FROM `modules` p WHERE p.`slug` = 'website-content-management'
  AND NOT EXISTS (SELECT 1 FROM `modules` WHERE `slug` = 'homepage-management');

INSERT INTO `permissions` (`module_id`, `action_id`, `name`)
SELECT m.`id`, a.`id`, CONCAT('Homepage Management - ', a.`name`)
FROM `modules` m JOIN `actions` a ON a.`slug` IN ('view', 'update', 'publish')
WHERE m.`slug` = 'homepage-management'
  AND NOT EXISTS (SELECT 1 FROM `permissions` x WHERE x.`module_id` = m.`id` AND x.`action_id` = a.`id`);

-- Grant to the Super Admin role, looked up by name (not by assumed id). No-op if that role doesn't exist yet.
INSERT INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p ON 1 = 1
JOIN `modules` m ON m.`id` = p.`module_id`
WHERE r.`name` = 'Super Admin' AND m.`slug` = 'homepage-management'
  AND NOT EXISTS (SELECT 1 FROM `role_permissions` rp WHERE rp.`role_id` = r.`id` AND rp.`permission_id` = p.`id`);
