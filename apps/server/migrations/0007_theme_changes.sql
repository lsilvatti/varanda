CREATE TABLE `theme_change` (
	`starts_at` text PRIMARY KEY NOT NULL,
	`theme_id` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `theme_change` (`starts_at`, `theme_id`)
SELECT '06:00', `morning_theme_id` FROM `theme_choice`
UNION ALL SELECT '12:00', `afternoon_theme_id` FROM `theme_choice`
UNION ALL SELECT '18:00', `night_theme_id` FROM `theme_choice`;--> statement-breakpoint
ALTER TABLE `theme_choice` DROP COLUMN `morning_theme_id`;--> statement-breakpoint
ALTER TABLE `theme_choice` DROP COLUMN `afternoon_theme_id`;--> statement-breakpoint
ALTER TABLE `theme_choice` DROP COLUMN `night_theme_id`;