-- Preserve existing cash allocations while correcting the status of unpaid sales.
UPDATE nexo.records sale
SET data=sale.data || jsonb_build_object('status','pendente'), updated_date=now()
WHERE sale.entity='sales' AND sale.data->>'status'='concluida'
  AND EXISTS (
    SELECT 1 FROM nexo.records fiado
    WHERE fiado.market_id=sale.market_id AND fiado.entity='fiado_records'
      AND fiado.data->>'sale_id'=sale.id::text AND fiado.data->>'status'='pendente'
  );

-- statement-breakpoint
-- Retain the original recipient and cash for existing initial payments.
UPDATE nexo.records sale
SET data=sale.data || jsonb_build_object('payment_history',COALESCE((
  SELECT jsonb_agg(payment || jsonb_build_object(
    'operator_id',sale.data->>'seller_id','operator_name',sale.data->>'seller_name',
    'cash_session_id',sale.data->>'cash_session_id','created_at',sale.created_date,
    'origin','venda','status','ativo'
  )) FROM jsonb_array_elements(COALESCE(sale.data->'payments','[]'::jsonb)) payment
  WHERE payment->>'method'<>'fiado'
),'[]'::jsonb))
WHERE sale.entity='sales' AND sale.data->>'sale_type'='fiado' AND NOT (sale.data ? 'payment_history');

-- statement-breakpoint
-- Add legacy settlements only where their original metadata exists.
UPDATE nexo.records sale
SET data=sale.data || jsonb_build_object('payment_history',COALESCE(sale.data->'payment_history','[]'::jsonb) || jsonb_build_array(jsonb_build_object(
  'id','legacy:' || sale.id::text,'amount',fiado.data->'total_amount',
  'method',fiado.data->>'settlement_method','operator_id',fiado.data->>'settled_by_id',
  'operator_name',fiado.data->>'settled_by_name','cash_session_id',fiado.data->>'settlement_cash_session_id',
  'created_at',fiado.data->>'settlement_date','origin','fiado','status','ativo'
)))
FROM nexo.records fiado
WHERE sale.entity='sales' AND fiado.entity='fiado_records' AND sale.market_id=fiado.market_id
  AND fiado.data->>'sale_id'=sale.id::text AND fiado.data->>'status'='quitado'
  AND fiado.data->>'settlement_date' IS NOT NULL AND NOT (fiado.data ? 'payment_history')
  AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(sale.data->'payment_history','[]'::jsonb)) payment WHERE payment->>'origin'='fiado');
