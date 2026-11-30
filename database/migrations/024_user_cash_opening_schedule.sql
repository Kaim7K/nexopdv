ALTER TABLE nexo.users ADD COLUMN cash_opening_schedule jsonb;
-- statement-breakpoint
UPDATE nexo.users AS operator
SET cash_opening_schedule=market.cash_opening_schedule
FROM nexo.markets AS market
WHERE operator.market_id=market.id AND operator.role='vendedor'
  AND market.cash_opening_schedule IS NOT NULL;
-- statement-breakpoint
CREATE OR REPLACE FUNCTION nexo.current_cash_opening_code(p_market_id uuid, p_candidate text)
RETURNS TABLE(code text, used_on date) LANGUAGE plpgsql AS $$
DECLARE
  local_date date;
BEGIN
  PERFORM id FROM nexo.markets WHERE id=p_market_id AND active FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  local_date := (clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  RETURN QUERY
  INSERT INTO nexo.cash_opening_codes AS current_code(market_id,code)
  VALUES(p_market_id,p_candidate)
  ON CONFLICT (market_id) DO UPDATE SET
    code=CASE WHEN current_code.used_on < local_date THEN
      CASE WHEN current_code.code=p_candidate THEN lpad(((p_candidate::int+1)%1000000)::text,6,'0') ELSE p_candidate END
      ELSE current_code.code END,
    used_on=CASE WHEN current_code.used_on < local_date THEN NULL ELSE current_code.used_on END
  RETURNING current_code.code,current_code.used_on;
END;
$$;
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
  needs_code := operator.role='vendedor' AND operator.cash_opening_schedule IS NOT NULL AND NOT (
    operator.cash_opening_schedule->'days' @> jsonb_build_array(EXTRACT(DOW FROM local_time)::int)
    AND to_char(local_time,'HH24:MI') BETWEEN (operator.cash_opening_schedule->>'start') AND (operator.cash_opening_schedule->>'end')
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
-- statement-breakpoint
ALTER TABLE nexo.markets DROP COLUMN cash_opening_schedule;
