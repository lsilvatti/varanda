ALTER TABLE `theme` ADD `group_surface` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `theme` ADD `service_surface` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `theme` ADD `server_surface` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
UPDATE `theme` SET `header_surface` = CASE WHEN `header_surface` = '{}' THEN `block_surface` ELSE `header_surface` END, `group_surface` = `block_surface`, `service_surface` = `block_surface`, `server_surface` = `block_surface` WHERE `block_surface` != '{}';
