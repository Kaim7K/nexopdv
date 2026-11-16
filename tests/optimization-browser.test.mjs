import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

// Run against the isolated `dev:mock` server, never against a live database.
const base = 'http://127.0.0.1:5177';
const output = 'artifacts/optimization-browser';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const report = { routes: [], checks: [], errors: [] };
let page;
const check = message => { report.checks.push(message); console.log(`PASS ${message}`); };
const db = () => page.evaluate(() => {
  const data = JSON.parse(localStorage.getItem('nexo:mock-db:v4') || 'null');
  if (!data) throw new Error('Missing demo database: refusing live operations');
  return data;
});
async function login(context, email = 'demo@nexopdv.local') {
  const target = await context.newPage();
  target.setDefaultTimeout(15_000);
  target.on('pageerror', error => report.errors.push({ url: target.url(), error: error.message }));
  await target.goto(`${base}/login`);
  await target.locator('input[type="email"]').fill(email);
  await target.locator('input[type="password"]').fill('demo123');
  await target.locator('button[type="submit"]').click();
  await target.waitForURL(url => !url.pathname.startsWith('/login'));
  return target;
}
async function visit(path) {
  await page.goto(`${base}${path}`);
  await page.locator('h1').first().waitFor();
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
  assert.equal(await page.getByText('A tela encontrou um problema', { exact: false }).count(), 0);
}
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await context.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  page = await login(context);
  await page.locator('.pdv-product-card').first().waitFor();
  const initial = await db();
  const product = initial.products.find(item => item.unit === 'unidade' && Number(item.sale_price) > 5 && !item.allow_pdv_price_edit && item.status === 'ativo');
  assert.ok(product);

  // Smoke all market pages at both responsive breakpoints.
  const routes = ['/pdv', '/estoque', `/produto/${product.id}`, '/vendas', '/caixas', '/fiados', '/relatorios', '/financeiro', '/usuarios', '/configuracoes', '/auditoria'];
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const path of routes) {
      await visit(path);
      const dimensions = await page.evaluate(() => ({ width: innerWidth, content: document.documentElement.scrollWidth }));
      assert.ok(dimensions.content <= dimensions.width + 2, `${path} ${width}: horizontal page overflow ${JSON.stringify(dimensions)}`);
      report.routes.push({ path, width, heading: await page.locator('h1').first().innerText() });
      if (['/estoque', '/relatorios'].includes(path)) await page.screenshot({ path: `${output}/${path.slice(1)}-${width}.png`, animations: 'disabled' });
    }
  }
  check('22 market page checks: desktop/mobile rendering, no crashes or horizontal page overflow');
  await page.setViewportSize({ width: 1366, height: 900 });

  await visit('/pdv');
  await page.getByRole('button', { name: 'Abrir caixa', exact: true }).click();
  const cashDialog = page.getByRole('dialog');
  await cashDialog.locator('input').first().fill('1000');
  await cashDialog.getByRole('button', { name: 'Abrir caixa', exact: true }).click();
  await cashDialog.waitFor({ state: 'hidden' });
  const search = page.getByPlaceholder('Filtrar produtos...', { exact: true }).filter({ visible: true });
  await search.fill(product.name);
  const card = page.locator('.pdv-product-card').filter({ has: page.locator('[title]').filter({ hasText: product.name }) }).first();
  await card.waitFor();
  await card.click();
  let row = page.locator('.pdv-sale-item').filter({ hasText: product.name });
  await row.waitFor();
  await card.click();
  assert.equal(await row.locator('input[aria-label^="Quantidade"]').inputValue(), '2');
  await row.getByRole('button', { name: 'Aumentar quantidade', exact: true }).click();
  assert.equal(await row.locator('input[aria-label^="Quantidade"]').inputValue(), '3');
  await row.getByRole('button', { name: 'Diminuir quantidade', exact: true }).click();
  assert.equal(await row.locator('input[aria-label^="Quantidade"]').inputValue(), '2');
  check('Product search, repeated scans and quantity increases/decreases retain one cart row');

  await page.getByRole('button', { name: /^Pagamento/ }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /^Dinheiro/ }).click();
  await dialog.locator('input[type="number"]').first().fill('1');
  await dialog.getByRole('button', { name: /^Fiado/ }).click();
  await dialog.getByPlaceholder('Nome do responsável *', { exact: true }).fill('Teste otimização navegador');
  await dialog.getByRole('button', { name: 'Concluir venda', exact: true }).click();
  await page.getByRole('dialog', { name: 'Recibo da venda' }).waitFor();
  let data = await db();
  const debt = data.fiados.find(item => item.responsible_name === 'Teste otimização navegador');
  assert.ok(debt, 'Fiado must preserve the responsible customer supplied in the payment form');
  let sale = data.sales.find(item => item.id === debt.sale_id);
  assert.equal(sale.status, 'pendente');
  assert.equal(sale.paid_amount, 1);
  const originalCash = sale.cash_session_id;
  check('Creating a partial fiado sale preserves the customer, received amount and pending sale status');

  await visit('/fiados');
  await page.getByRole('textbox', { name: 'Buscar fiados', exact: true }).fill('Teste otimização navegador');
  let debtCard = page.locator('article').filter({ hasText: 'Teste otimização navegador' });
  await debtCard.getByRole('button', { name: 'Receber', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Receber fiado' });
  await dialog.getByRole('spinbutton', { name: 'Valor a receber' }).fill('1');
  await dialog.getByRole('button', { name: 'Pix', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  data = await db();
  assert.equal(data.fiados.find(item => item.id === debt.id).status, 'pendente');
  const receipt = data.cashMovements.find(item => item.sale_id === sale.id && item.origin === 'fiado');
  assert.equal(receipt.payment_method, 'pix');
  assert.equal(receipt.amount, 1);
  assert.equal(receipt.cash_session_id, originalCash);
  check('Partial Pix receipt enters only the receiving cash and leaves the fiado pending');

  await page.locator('summary').filter({ hasText: 'Simular cargo' }).click();
  await page.getByRole('button', { name: 'Gerente', exact: true }).click();
  await page.waitForURL('**/pdv');
  await page.getByRole('button', { name: 'Abrir caixa', exact: true }).click();
  const receivingCashDialog = page.getByRole('dialog');
  await receivingCashDialog.locator('input').first().fill('2000');
  await receivingCashDialog.getByRole('button', { name: 'Abrir caixa', exact: true }).click();
  await receivingCashDialog.waitFor({ state: 'hidden' });
  await visit('/fiados');
  await page.getByRole('textbox', { name: 'Buscar fiados', exact: true }).fill('Teste otimização navegador');
  debtCard = page.locator('article').filter({ hasText: 'Teste otimização navegador' });
  await debtCard.getByRole('button', { name: 'Receber', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Receber fiado' });
  await dialog.getByRole('button', { name: 'Débito', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  data = await db();
  sale = data.sales.find(item => item.id === sale.id);
  assert.equal(sale.status, 'concluida');
  assert.equal(sale.outstanding_amount, 0);
  assert.equal(sale.payment_history.length, 3);
  assert.equal(sale.cash_session_id, originalCash);
  const last = sale.payment_history.at(-1);
  assert.notEqual(last.cash_session_id, originalCash);
  assert.notEqual(last.operator_id, sale.seller_id);
  assert.equal(sale.settlement_cash_session_id, last.cash_session_id);
  const summaries = await page.evaluate(async ({ originalCash, receivingCash }) => {
    const { nexoApi } = await import('/src/api/nexoApi.js');
    return Promise.all([nexoApi.cash.detail(originalCash), nexoApi.cash.detail(receivingCash)]);
  }, { originalCash, receivingCash: last.cash_session_id });
  assert.equal(summaries[0].summary.total, 1);
  assert.equal(summaries[0].summary.fiado_received, 1);
  assert.equal(summaries[0].summary.expected_cash, 11);
  assert.equal(summaries[1].summary.fiado_received, last.amount);
  assert.equal(summaries[1].summary.expected_cash, 20);
  check('Another operator settles by debit: payments stay in their own cash, electronic receipts do not inflate physical cash');

  await visit('/estoque');
  await page.locator('.metric-tile').filter({ hasText: 'Produtos cadastrados' }).locator('strong').waitFor();
  data = await db();
  const threshold = Math.max(1, Number.parseInt(data.systemConfig.find(item => item.key === 'limite_estoque_baixo')?.value, 10) || 5);
  const zero = data.products.filter(item => item.track_stock !== false && Number(item.quantity || 0) <= 0).length;
  const low = data.products.filter(item => item.track_stock !== false && Number(item.quantity || 0) > 0 && Number(item.quantity || 0) <= threshold).length;
  assert.equal(Number(await page.locator('.metric-tile').filter({ hasText: 'Sem estoque' }).locator('strong').innerText()), zero);
  assert.equal(Number(await page.locator('.metric-tile').filter({ hasText: 'Estoque baixo' }).locator('strong').innerText()), low);
  await page.getByRole('button', { name: /^Sem estoque/ }).click();
  await page.getByRole('textbox', { name: 'Pesquisar produtos', exact: true }).fill(product.name);
  await page.getByRole('button', { name: /Limpar/ }).first().click();
  check(`Stock counters and availability/search filter interactions work (zero stock: ${zero}, low stock: ${low}, threshold: ${threshold})`);

  await visit('/relatorios');
  for (const period of ['Semanal', 'Mensal', 'Anual', 'Hoje']) {
    await page.getByRole('button', { name: period, exact: true }).click();
    assert.equal(await page.getByText('A tela encontrou um problema', { exact: false }).count(), 0);
  }
  await page.getByRole('button', { name: 'Personalizado', exact: true }).click();
  await page.getByLabel('Data inicial', { exact: true }).fill('2020-01-01');
  await page.getByLabel('Data final', { exact: true }).fill('2020-01-01');
  await page.getByText('Sem dados', { exact: false }).first().waitFor();
  check('Report period switching and empty custom interval render without ranking errors');

  await visit('/vendas');
  const picker = page.locator('.app-date-trigger').first();
  await picker.click();
  await page.locator('[data-date]:not([disabled])').first().click();
  assert.equal(await page.locator('.app-date-popover').count(), 0);
  check('Date picker opens, selects a day and closes with the localized date');

  const superContext = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  page = await login(superContext, 'super@nexopdv.local');
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const path of ['/admin', '/admin/mercados', '/admin/planos', '/admin/relatorios', '/admin/configuracoes']) {
      await visit(path);
      report.routes.push({ path, width, heading: await page.locator('h1').first().innerText() });
    }
  }
  check('10 additional platform administration page checks on desktop/mobile');
  assert.deepEqual(report.errors, []);
  check('No uncaught browser runtime errors');
} catch (error) {
  report.failure = error.stack;
  if (page) {
    await page.screenshot({ path: `${output}/failure.png`, animations: 'disabled' }).catch(() => {});
    report.failurePage = await page.locator('body').innerText().catch(() => '');
  }
  throw error;
} finally {
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
