ALTER TABLE `server` ADD `figure_choices` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
UPDATE `server` SET `figure_choices` = json_array(
  json_object('kind', 'processor', 'isShown', json(CASE WHEN instr(`hidden_figures`, '"processor"') THEN 'false' ELSE 'true' END), 'label', '', 'shownAs', NULL, 'hiddenDetails', json(CASE WHEN instr(`hidden_figures`, '"temperature"') THEN '["temperature"]' ELSE '[]' END)),
  json_object('kind', 'memory', 'isShown', json(CASE WHEN instr(`hidden_figures`, '"memory"') THEN 'false' ELSE 'true' END), 'label', '', 'shownAs', NULL, 'hiddenDetails', json('[]')),
  json_object('kind', 'gpu', 'isShown', json(CASE WHEN instr(`hidden_figures`, '"gpu"') THEN 'false' ELSE 'true' END), 'label', '', 'shownAs', NULL, 'hiddenDetails', json(CASE WHEN instr(`hidden_figures`, '"temperature"') THEN '["temperature"]' ELSE '[]' END)),
  json_object('kind', 'disks', 'isShown', json(CASE WHEN instr(`hidden_figures`, '"disks"') THEN 'false' ELSE 'true' END), 'label', '', 'shownAs', NULL, 'hiddenDetails', json('[]')),
  json_object('kind', 'uptime', 'isShown', json(CASE WHEN instr(`hidden_figures`, '"uptime"') THEN 'false' ELSE 'true' END), 'label', '', 'shownAs', NULL, 'hiddenDetails', json('[]'))
);--> statement-breakpoint
ALTER TABLE `server` DROP COLUMN `hidden_figures`;--> statement-breakpoint
ALTER TABLE `server` ADD `layout` text DEFAULT 'grid' NOT NULL;--> statement-breakpoint
ALTER TABLE `server` ADD `almost_full_percent` integer DEFAULT 90;--> statement-breakpoint
ALTER TABLE `server` ADD `url` text;
