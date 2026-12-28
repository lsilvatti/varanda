CREATE TABLE `identity` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`name` text NOT NULL,
	`logo_id` text,
	`favicon_id` text,
	FOREIGN KEY (`logo_id`) REFERENCES `image`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`favicon_id`) REFERENCES `image`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "identity_is_single" CHECK("identity"."id" = 1)
);
