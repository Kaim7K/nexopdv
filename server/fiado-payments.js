/** Active receipts, including settlements recorded before payment history existed. */
export function fiadoPayments(record = {}) {
  if (Array.isArray(record.payment_history)) return record.payment_history.filter(payment => payment.status !== 'estornado');
  return record.status === 'quitado' && record.settlement_date ? [{
    id: `legacy:${record.sale_id}`, status: 'ativo',
    amount: Number(record.total_amount || 0), method: record.settlement_method,
    created_at: record.settlement_date, operator_name: record.settled_by_name,
    cash_session_id: record.settlement_cash_session_id,
  }] : [];
}
