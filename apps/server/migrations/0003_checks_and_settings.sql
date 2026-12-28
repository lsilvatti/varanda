CREATE TABLE `service_status` (
	`service_id` text PRIMARY KEY NOT NULL,
	`address` text NOT NULL,
	`state` text NOT NULL,
	`since` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`check_interval_in_seconds` integer NOT NULL,
	CONSTRAINT "settings_are_single" CHECK("settings"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE `service` ADD `is_checked` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `service` ADD `check_address` text;--> statement-breakpoint
ALTER TABLE `service` ADD `accepts_invalid_certificate` integer DEFAULT false NOT NULL;