CREATE TABLE `administrator` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`password_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "administrator_is_single" CHECK("administrator"."id" = 1)
);
