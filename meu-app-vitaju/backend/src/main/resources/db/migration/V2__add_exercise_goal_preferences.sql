ALTER TABLE user_preferences
    ADD COLUMN exercise_goal VARCHAR(20) NOT NULL DEFAULT 'GENERAL_ACTIVITY';

ALTER TABLE exercises
    ADD COLUMN focus VARCHAR(10) NOT NULL DEFAULT 'MOBILITY';

UPDATE exercises
SET focus = CASE id
    WHEN 'bracos' THEN 'MOBILITY'
    WHEN 'inclinacao_lateral' THEN 'MOBILITY'
    WHEN 'marcha' THEN 'BALANCE'
    WHEN 'elevacao_lateral_perna' THEN 'STRENGTH'
    WHEN 'agachamento_parcial' THEN 'STRENGTH'
    ELSE 'MOBILITY'
END;
