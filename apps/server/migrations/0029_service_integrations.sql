CREATE TABLE `service_integration` (
	`service_id` text PRIMARY KEY NOT NULL,
	`integration_id` text NOT NULL,
	`key` text,
	`is_key_missing` integer DEFAULT false NOT NULL,
	`extra_fields` text NOT NULL,
	`hidden_figures` text NOT NULL,
	`hides_list` integer NOT NULL,
	FOREIGN KEY (`service_id`) REFERENCES `service`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `settings` ADD `integration_interval_in_seconds` integer DEFAULT 30 NOT NULL;