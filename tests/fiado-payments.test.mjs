import assert from 'node:assert/strict';
import test from 'node:test';
import { handleEntityRequest } from '../server/entities/routes.js';
import { buildCashSessionSummary } from '../server/cash-summary.js';
import { fiadoPayments } from '../server/fiado-payments.js';

const debtId = '11111111-1111-4111-8111-111111111111';
async function receive({ method = 'pix', amount = 20, pending = 60, role = 'vendedor', status = 'quitado', open = true, history = [], debtStatus = 'pendente', operation = 'op' } = {}) {
  let mutation;
  const current = { id: debtId, data: { sale_id: 'sale', seller_id: 'maria', total_amount: 60, pending_amount: pending, status: debtStatus, payment_history: history } };
  const sql = async (strings, ...values) => {
    if (strings.join('').includes('WITH updated AS')) {
      const update = JSON.parse(values[0]);
      const movement = values.map(value => { try { return JSON.parse(value); } catch { return null; } }).find(value => value?.type === 'entrada');
      mutation = { query: strings.join('?'), values, update, movement };
      return [{ ...current, data: { ...current.data, ...update } }];
    }
    return [current];
  };
  const res = { getHeader() {}, setHeader() {}, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return body; } };
  await handleEntityRequest({ req: { method: 'PATCH', body: { status, amount, settlement_method: method, operation_id: operation } }, res, sql,
    user: { id: 'aline', role, market_id: 'market', full_name: 'Aline' }, path: ['entities', 'FiadoRecord', debtId] }, {
    ENTITIES: { FiadoRecord: 'fiado_records' }, isUuid: () => true, text: value => String(value || ''),
    findOpenCashSession: async (_sql, market, user) => { assert.equal(user, 'aline'); return open ? { id: 'cash-aline' } : null; },
  });
  return { res, mutation };
}

test('another seller receives each supported method into their own cash, preserving the original allocation', async () => {
  for (const method of ['dinheiro', 'pix', 'debito', 'credito', 'outros']) {
    const { res, mutation } = await receive({ method });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, 'pendente');
    assert.equal(res.body.pending_amount, 40);
    assert.equal(mutation.movement.amount, 20);
    assert.equal(mutation.movement.payment_method, method);
    assert.equal(mutation.movement.operator_id, 'aline');
    assert.equal(mutation.movement.cash_session_id, 'cash-aline');
    assert.match(mutation.query, /FROM updated WHERE/);
    assert.match(mutation.query, /AND data=\?::jsonb/); // A stale concurrent update creates no receipt.
    assert.doesNotMatch(mutation.query.split('sale_updated AS (')[1].split('), audit AS')[0], /'cash_session_id',/); // Sale's original cash is never transferred.
  }
});

test('last payment completes sale and records the settling cash and recipient', async () => {
  const { res, mutation } = await receive({ amount: 60 });
  assert.equal(res.body.status, 'quitado');
  assert.equal(res.body.pending_amount, 0);
  assert.equal(res.body.settled_by_name, 'Aline');
  assert.equal(res.body.settlement_cash_session_id, 'cash-aline');
  assert.ok(res.body.settlement_date);
  assert.match(mutation.query, /'settlement_cash_session_id'/);
  assert.ok(mutation.values.includes('concluida'));
});

test('invalid payments and missing cash cannot mutate financial records', async () => {
  for (const amount of [0, -1, 60.01, NaN, Infinity]) {
    const { res, mutation } = await receive({ amount });
    assert.equal(res.statusCode, 400);
    assert.equal(mutation, undefined);
  }
  const { res, mutation } = await receive({ open: false });
  assert.equal(res.statusCode, 409);
  assert.equal(mutation, undefined);
});

test('retries of partial and final receipts do not duplicate the movement', async () => {
  for (const debtStatus of ['pendente', 'quitado']) {
    const { res, mutation } = await receive({ history: [{ operation_id: 'op', amount: 20 }], debtStatus });
    assert.equal(res.statusCode, 200);
    assert.equal(mutation, undefined);
  }
});

test('reopening reverses only the final receipt and restores its balance', async () => {
  const history = [{ id: 'first', amount: 20, status: 'ativo' }, { id: 'last', amount: 40, status: 'ativo' }];
  const { res, mutation } = await receive({ status: 'pendente', pending: 0, debtStatus: 'quitado', role: 'gerente', history });
  assert.equal(res.body.pending_amount, 40);
  assert.equal(res.body.payment_history[0].status, 'ativo');
  assert.equal(res.body.payment_history[1].status, 'estornado');
  assert.equal(mutation.movement.amount, 0);
  assert.ok(mutation.values.includes('last'));
});

test('Maria keeps her initial payment and Aline gets only subsequent receipts, including electronic methods', () => {
  const session = { opening_amount: 10, opened_at: '2026-11-16T12:00:00Z', status: 'aberto' };
  const sale = { status: 'pendente', total: 100, payments: [{ method: 'dinheiro', amount: 40 }, { method: 'fiado', amount: 60 }] };
  const maria = buildCashSessionSummary(session, [sale], []);
  assert.equal(maria.total, 40);
  assert.equal(maria.sales_count, 0);
  assert.equal(maria.fiado_sales, 60);
  assert.equal(maria.expected_cash, 50);
  const aline = buildCashSessionSummary(session, [], [
    { origin: 'fiado', type: 'entrada', amount: 20, payment_method: 'pix' },
    { origin: 'fiado', type: 'entrada', amount: 40, payment_method: 'dinheiro' },
    { origin: 'fiado', type: 'entrada', amount: 99, payment_method: 'dinheiro', status: 'estornado' },
  ]);
  assert.equal(aline.fiado_received, 60);
  assert.equal(aline.expected_cash, 50);
  assert.equal(aline.total, 0);
  sale.status = 'concluida';
  sale.paid_amount = 100;
  assert.equal(buildCashSessionSummary(session, [sale], []).total, 40);
});

test('finance counts each partial receipt once and preserves legacy settlements', () => {
  assert.equal(fiadoPayments({ status: 'pendente', payment_history: [{ amount: 20 }, { amount: 40, status: 'estornado' }] }).reduce((sum, payment) => sum + payment.amount, 0), 20);
  assert.equal(fiadoPayments({ status: 'quitado', total_amount: 60, settlement_date: '2026-11-16', settlement_method: 'pix' })[0].amount, 60);
});
