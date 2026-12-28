CREATE TABLE `image` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`content` blob NOT NULL
);
--> statement-breakpoint
CREATE TABLE `theme` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`scheme` text NOT NULL,
	`primary_color` text NOT NULL,
	`accent_color` text NOT NULL,
	`background_color` text,
	`image_id` text,
	`blur_in_pixels` integer NOT NULL,
	FOREIGN KEY (`image_id`) REFERENCES `image`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `theme_choice` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`theme_id` text NOT NULL,
	`changes_with_time` integer NOT NULL,
	`morning_theme_id` text NOT NULL,
	`afternoon_theme_id` text NOT NULL,
	`night_theme_id` text NOT NULL,
	CONSTRAINT "theme_choice_is_single" CHECK("theme_choice"."id" = 1)
);
