CREATE TABLE `server` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`columns` integer NOT NULL,
	`surface` text NOT NULL,
	`address` text NOT NULL,
	`username` text NOT NULL,
	`password` text,
	`accepts_invalid_certificate` integer NOT NULL,
	`hidden_figures` text NOT NULL,
	`disks` text NOT NULL,
	`position` integer NOT NULL
);
