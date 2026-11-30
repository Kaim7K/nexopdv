import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchesFiadoFilters, matchesFiadoMonth, shiftFiadoMonth } from '../src/lib/fiado-filters.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

test('fiado settlement can be reopened by admin or gerente', () => {
  const api = [
    readFileSync(join(root, 'api', 'index.js'), 'utf8'),
    readFileSync(join(root, 'server', 'entities', 'routes.js'), 'utf8'),
    readFileSync(join(root, 'server', 'sales', 'routes.js'), 'utf8'),
  ].join('\n');
  const fiados = readFileSync(join(root, 'src', 'pages', 'Fiados.jsx'), 'utf8');
  const vendas = [
    readFileSync(join(root, 'src', 'pages', 'Vendas.jsx'), 'utf8'),
    readFileSync(
      join(root, 'src', 'components', 'sales', 'SaleHistory.jsx'),
      'utf8',
    ),
  ].join('\n');

  assert.match(api, /status: 'pendente'/);
  assert.match(api, /fiado_quitacao_desfeita/);
  assert.match(api, /Somente fiados quitados podem ser reabertos/);
  assert.match(api, /data->>'status'='pendente'/);
  assert.match(fiados, /Desfazer quitação/);
  assert.match(fiados, /RotateCcw/);
  assert.match(fiados, /Itens da venda/);
  assert.match(fiados, /sales\.operationalDetail\(settleFiado\.sale_id, \{ fiado_id: settleFiado\.id \}\)/);
  assert.match(fiados, /nexoApi\.fiados\.month\(month\)/);
  assert.match(fiados, /Ver detalhes do fiado/);
  assert.match(fiados, /matchesFiadoFilters/);
  assert.match(vendas, /printSaleReceipt/);
  assert.match(vendas, /Imprimir recibo/);
  assert.match(vendas, /onPrint=\{\(\) => printReceipt\(sale\)\}/);
});

test('o mês atual carrega pendências antigas e a quitação define o mês dos quitados', () => {
  const pending = { status: 'pendente', created_date: '2026-09-01T12:00:00Z' };
  assert.equal(matchesFiadoMonth(pending, '2026-11', '2026-11'), true);
  assert.equal(matchesFiadoMonth(pending, '2026-10', '2026-11'), false);
  assert.equal(matchesFiadoMonth(pending, '2026-09', '2026-11'), true);
  const settled = { ...pending, status: 'quitado', settlement_date: '2026-11-01T02:59:00Z' };
  assert.equal(matchesFiadoMonth(settled, '2026-10', '2026-11'), true);
  assert.equal(matchesFiadoMonth(settled, '2026-11', '2026-11'), false);
  assert.equal(shiftFiadoMonth('2026-01', -1), '2025-12');
});

test('o filtro de pendentes exclui os quitados da lista', () => {
  const filter = { query: 'Ana', status: 'pendente' };
  assert.equal(matchesFiadoFilters({ status: 'pendente', responsible_name: 'Ana' }, filter), true);
  assert.equal(matchesFiadoFilters({ status: 'quitado', responsible_name: 'Ana' }, filter), false);
  assert.equal(matchesFiadoFilters({ status: 'pendente', responsible_name: 'João' }, filter), false);
});
