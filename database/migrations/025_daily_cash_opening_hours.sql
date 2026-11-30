UPDATE nexo.users AS operator
SET cash_opening_schedule = (
  SELECT COALESCE(jsonb_object_agg(day.value, jsonb_build_object(
    'start', operator.cash_opening_schedule->>'start',
    'end', operator.cash_opening_schedule->>'end'
  )), '{}'::jsonb)
  FROM jsonb_array_elements_text(operator.cash_opening_schedule->'days') AS day(value)
)
WHERE jsonb_typeof(operator.cash_opening_schedule->'days')='array';
-- statement-breakpoint
CREATE OR REPLACE FUNCTION nexo.open_cash_with_schedule(
  p_market_id uuid, p_user_id uuid, p_code text, p_payload jsonb, p_audit jsonb
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  market nexo.markets%ROWTYPE;
  operator nexo.users%ROWTYPE;
  opening_code nexo.cash_opening_codes%ROWTYPE;
  opened nexo.records%ROWTYPE;
  current_instant timestamptz;
  local_time timestamp;
  opening_window jsonb;
  needs_code boolean;
  attempts integer;
  window_start timestamptz;
BEGIN
  SELECT * INTO market FROM nexo.markets WHERE id=p_market_id FOR UPDATE;
  SELECT * INTO operator FROM nexo.users WHERE id=p_user_id AND market_id=p_market_id AND active FOR UPDATE;
  IF NOT FOUND OR operator.role NOT IN ('admin','gerente','vendedor') OR market.active IS DISTINCT FROM true THEN
    RETURN jsonb_build_object('error','forbidden');
  END IF;

  IF EXISTS (SELECT 1 FROM nexo.records WHERE market_id=p_market_id AND entity='cash_sessions'
             AND data->>'status'='aberto' AND data->>'seller_id'=p_user_id::text) THEN
    RETURN jsonb_build_object('error','already_open');
  END IF;

  current_instant := clock_timestamp();
  local_time := current_instant AT TIME ZONE 'America/Sao_Paulo';
  opening_window := operator.cash_opening_schedule->(EXTRACT(DOW FROM local_time)::int::text);
  needs_code := operator.role='vendedor' AND operator.cash_opening_schedule IS NOT NULL AND NOT COALESCE(
    to_char(local_time,'HH24:MI') BETWEEN (opening_window->>'start') AND (opening_window->>'end'),
    false
  );

  IF needs_code THEN
    IF p_code IS NULL OR p_code !~ '^[0-9]{6}$' THEN
      RETURN jsonb_build_object('error','code_required');
    END IF;
    window_start := operator.cash_opening_attempt_window;
    attempts := operator.cash_opening_attempts;
    IF window_start IS NULL OR current_instant >= window_start + interval '15 minutes' THEN
      window_start := current_instant;
      attempts := 0;
    END IF;
    IF attempts >= 5 THEN
      RETURN jsonb_build_object('error','rate_limited');
    END IF;
    SELECT * INTO opening_code FROM nexo.cash_opening_codes WHERE market_id=p_market_id;
    IF opening_code.code IS DISTINCT FROM p_code
       OR (opening_code.used_on IS NOT NULL AND opening_code.used_on <> local_time::date) THEN
      UPDATE nexo.users SET cash_opening_attempts=attempts+1, cash_opening_attempt_window=window_start WHERE id=p_user_id;
      RETURN jsonb_build_object('error','invalid_code');
    END IF;
  END IF;

  INSERT INTO nexo.records(market_id,entity,data)
  VALUES(p_market_id,'cash_sessions',p_payload || jsonb_build_object('opened_at',current_instant))
  ON CONFLICT DO NOTHING RETURNING * INTO opened;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error','already_open');
  END IF;

  IF needs_code THEN
    IF opening_code.used_on IS NULL THEN
      UPDATE nexo.cash_opening_codes SET used_on=local_time::date WHERE market_id=p_market_id;
    END IF;
    UPDATE nexo.users SET cash_opening_attempts=0, cash_opening_attempt_window=NULL WHERE id=p_user_id;
  END IF;
  INSERT INTO nexo.records(market_id,entity,data)
  VALUES(p_market_id,'general_audits',p_audit || jsonb_build_object(
    'entity_id',opened.id,'details',(p_audit->'details') || jsonb_build_object('opened_with_code',needs_code)
  ));
  RETURN jsonb_build_object('record',to_jsonb(opened));
END;
$$;
