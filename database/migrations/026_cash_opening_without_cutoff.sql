UPDATE nexo.users AS operator
SET cash_opening_schedule = (
  SELECT jsonb_object_agg(day.key, jsonb_set(day.value, '{end}', '"23:59"'::jsonb))
  FROM jsonb_each(operator.cash_opening_schedule) AS day
)
WHERE cash_opening_schedule IS NOT NULL AND cash_opening_schedule <> '{}'::jsonb;
