CREATE TABLE `custom_css` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`content` text NOT NULL,
	CONSTRAINT "custom_css_is_single" CHECK("custom_css"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE `settings` ADD `custom_javascript` text DEFAULT '' NOT NULL;