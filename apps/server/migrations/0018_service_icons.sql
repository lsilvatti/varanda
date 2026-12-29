CREATE TABLE `icon_list` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`icons` text NOT NULL,
	`fetched_at` integer NOT NULL,
	CONSTRAINT "icon_list_is_single" CHECK("icon_list"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE `service` ADD `icon_image_id` text REFERENCES image(id);--> statement-breakpoint
ALTER TABLE `service` ADD `icon_on_dark_image_id` text REFERENCES image(id);--> statement-breakpoint
ALTER TABLE `service` ADD `has_icon_background` integer DEFAULT false NOT NULL;