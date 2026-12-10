-- Many-to-many Speciality <-> Hospital and Treatment <-> Hospital.
-- Additive only: no column or table is dropped or altered. `specialities.hospital_id` / `treatments.hospital_id`
-- stay as a legacy mirror (kept in sync by the application for one release).

-- CreateTable
CREATE TABLE `speciality_hospitals` (
    `speciality_id` INTEGER UNSIGNED NOT NULL,
    `hospital_id` INTEGER UNSIGNED NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_speciality_hospitals_hospital_id`(`hospital_id`),
    PRIMARY KEY (`speciality_id`, `hospital_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `treatment_hospitals` (
    `treatment_id` INTEGER UNSIGNED NOT NULL,
    `hospital_id` INTEGER UNSIGNED NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_treatment_hospitals_hospital_id`(`hospital_id`),
    PRIMARY KEY (`treatment_id`, `hospital_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `speciality_hospitals` ADD CONSTRAINT `fk_speciality_hospitals_speciality` FOREIGN KEY (`speciality_id`) REFERENCES `specialities`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `speciality_hospitals` ADD CONSTRAINT `fk_speciality_hospitals_hospital` FOREIGN KEY (`hospital_id`) REFERENCES `hospitals`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `treatment_hospitals` ADD CONSTRAINT `fk_treatment_hospitals_treatment` FOREIGN KEY (`treatment_id`) REFERENCES `treatments`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `treatment_hospitals` ADD CONSTRAINT `fk_treatment_hospitals_hospital` FOREIGN KEY (`hospital_id`) REFERENCES `hospitals`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- Backfill: every existing single-hospital assignment becomes one junction row (INSERT IGNORE = idempotent, no duplicates).
INSERT IGNORE INTO `speciality_hospitals` (`speciality_id`, `hospital_id`)
SELECT `id`, `hospital_id` FROM `specialities` WHERE `hospital_id` IS NOT NULL;

INSERT IGNORE INTO `treatment_hospitals` (`treatment_id`, `hospital_id`)
SELECT `id`, `hospital_id` FROM `treatments` WHERE `hospital_id` IS NOT NULL;
