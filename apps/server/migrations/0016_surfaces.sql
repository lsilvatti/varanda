ALTER TABLE `group` ADD `background` text;--> statement-breakpoint
ALTER TABLE `group` ADD `has_name_background` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `group` ADD `service_surface` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `service` ADD `surface` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `theme` ADD `block_surface` text DEFAULT '{}' NOT NULL;