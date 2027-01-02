ALTER TABLE `administrator` ADD `editing_password_hash` text;--> statement-breakpoint
ALTER TABLE `settings` ADD `hides_editing_button` integer DEFAULT false NOT NULL;