CREATE TABLE `custom_code` (
	`language` text NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`content` text NOT NULL,
	PRIMARY KEY(`language`, `position`)
);
--> statement-breakpoint
INSERT INTO `custom_code` (`language`, `position`, `name`, `content`)
SELECT 'css', 0, 'CSS 1', `content` FROM `custom_css` WHERE trim(`content`) <> ''
UNION ALL SELECT 'javascript', 0, 'JavaScript 1', `custom_javascript` FROM `settings` WHERE trim(`custom_javascript`) <> '';
