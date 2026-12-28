CREATE TABLE `page` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`width` text NOT NULL,
	CONSTRAINT "page_is_single" CHECK("page"."id" = 1)
);
