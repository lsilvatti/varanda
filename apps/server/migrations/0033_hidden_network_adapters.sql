-- Hidden, so that a finished Page stays as it was, and before the uptime, wherever that was moved to.
UPDATE `server` SET `figure_choices` = (
  SELECT json_group_array(json(`choice`)) FROM (
    SELECT `value` AS `choice`, `key` AS `place` FROM json_each(`server`.`figure_choices`)
    UNION ALL
    SELECT
      json_object('kind', 'adapters', 'isShown', json('false'), 'label', '', 'shownAs', NULL, 'hiddenDetails', json('[]')),
      coalesce((SELECT `key` FROM json_each(`server`.`figure_choices`) WHERE json_extract(`value`, '$.kind') = 'uptime'), 1000) - 0.5
    ORDER BY `place`
  )
);
