import { createHttpClient } from '@/api/http/http-client';
import { mockNexoApi } from '@/api/mockNexoApi';
import { createQueryParams } from '@/api/query-params';

const httpClient = createHttpClient();
const request = httpClient.request;

const ENTITY_LIST_CACHE_TTL = {
  SystemConfig: 45_000,
  Product: 20_000,
};

const entity = (name) => ({
  list: (sort = '-created_date', limit = 500) =>
    request(
      `/entities/${name}?sort=${encodeURIComponent(sort)}&limit=${limit}`,
      {
        cacheTTL: ENTITY_LIST_CACHE_TTL[name] || 8_000,
      },
    ),
  filter: (filters, sort = '-created_date', limit = 500) =>
    request(
      `/entities/${name}?filters=${encodeURIComponent(JSON.stringify(filters))}&sort=${encodeURIComponent(sort)}&limit=${limit}`,
      { cacheTTL: name === 'SystemConfig' ? 45_000 : 8_000 },
    ),
  get: (id) => request(`/entities/${name}/${id}`, { cacheTTL: 10_000 }),
  create: (data) =>
    request(`/entities/${name}`, { method: 'POST', body: data }),
  update: (id, data) =>
    request(`/entities/${name}/${id}`, { method: 'PATCH', body: data }),
  delete: (id) => request(`/entities/${name}/${id}`, { method: 'DELETE' }),
});

const entityNames = [
  'Product',
  'Sale',
  'FiadoRecord',
  'GeneralAudit',
  'ProductAudit',
  'SystemConfig',
  'User',
  'Market',
];

const realNexoApi = {
  entities: Object.fromEntries(entityNames.map((name) => [name, entity(name)])),
  cache: httpClient.cache,
  auth: {
    me: () => request('/auth/me', { cacheTTL: 15_000 }),
    login: (email, password, remember = true) =>
      request('/auth/login', { method: 'POST', body: { email, password, remember } }),
    logout: async (redirect) => {
      await request('/auth/logout', { method: 'POST' });
      if (redirect) window.location.href = redirect;
    },
  },
  system: {
    reloadStatus: () => request('/system/reload'),
  },
  users: {
    create: (data) => request('/users', { method: 'POST', body: data }),
    setSalesHistoryAccess: (data) =>
      request('/users/sales-history', { method: 'PATCH', body: data }),
  },
  markets: {
    list: () => request('/markets', { cacheTTL: 15_000 }),
    create: (data) => request('/markets', { method: 'POST', body: data }),
    update: (id, data) =>
      request(`/markets/${id}`, { method: 'PATCH', body: data }),
    detail: (id) => request(`/markets/${id}`, { cacheTTL: 5_000 }),
    close: (id, reason) =>
      request(`/markets/${id}`, { method: 'DELETE', body: { reason } }),
  },
  products: {
    catalog: (limit = 1000) =>
      request(`/products/catalog?limit=${limit}`, { cacheTTL: 20_000 }),
    lookupBarcode: (barcode) =>
      request(
        `/products/barcode-lookup?barcode=${encodeURIComponent(barcode)}`,
        { cacheTTL: 86_400_000 },
      ),
    quickCreate: (barcode, name, salePrice) =>
      request('/products/quick', {
        method: 'POST',
        body: {
          barcode,
          name,
          sale_price: salePrice,
        },
        timeout: 60_000,
      }),
    trash: (page = 1) => request(`/products/trash?page=${page}`, { cacheTTL: 0 }),
    restore: (id) => request(`/products/trash/${encodeURIComponent(id)}/restore`, { method: 'POST', body: {} }),
    previewInactive: () => request('/products/inactive-cleanup', { cacheTTL: 0 }),
    deleteInactive: (products) =>
      request('/products/inactive-cleanup', {
        method: 'POST',
        body: { confirmation: 'LIXEIRA_SEM_VENDA_3_MESES', products },
        timeout: 60_000,
      }),
  },
  stock: {
    bulkUpdate: (products, existingMode = 'update', operation = 'import') =>
      request('/stock/import', {
        method: 'POST',
        body: { products, existing_mode: existingMode, operation },
        timeout: 60_000,
      }),
  },
  stockAlerts: {
    settings: () => request('/stock-alerts/settings', { cacheTTL: 10_000 }),
    updateSettings: (settings) =>
      request('/stock-alerts/settings', { method: 'PATCH', body: settings }),
    preview: () => request('/stock-alerts/preview'),
    addRecipient: (data) =>
      request('/stock-alerts/recipients', { method: 'POST', body: data }),
    updateRecipient: (id, data) =>
      request(`/stock-alerts/recipients/${id}`, {
        method: 'PATCH',
        body: data,
      }),
    removeRecipient: (id) =>
      request(`/stock-alerts/recipients/${id}`, { method: 'DELETE' }),
    test: (email) =>
      request('/stock-alerts/test', {
        method: 'POST',
        body: { email },
        timeout: 60_000,
      }),
  },
  maintenance: {
    reset: (target, confirmation) =>
      request('/maintenance/reset', {
        method: 'POST',
        body: { target, confirmation },
        timeout: 60_000,
      }),
  },
  cash: {
    current: () => request('/cash/current', { cacheTTL: 5_000 }),
    openingSchedule: () => request('/cash/opening-schedule'),
    updateOpeningSchedule: (schedule) =>
      request('/cash/opening-schedule', { method: 'PATCH', body: { schedule } }),
    openingCode: () => request('/cash/opening-code', { method: 'POST' }),
    open: (openingAmount, openingCode = '') =>
      request('/cash/open', {
        method: 'POST',
        body: { opening_amount: openingAmount, opening_code: openingCode || undefined },
      }),
    update: (id, data) =>
      request(`/cash/${id}`, {
        method: 'PATCH',
        body: data,
      }),
    reopen: (id) =>
      request(`/cash/${id}`, {
        method: 'PATCH',
        body: { status: 'aberto' },
      }),
    close: (
      closingAmount,
      closingExpense = null,
      closingEntry = null,
      cashSessionId = null,
    ) =>
      request('/cash/close', {
        method: 'POST',
        body: {
          closing_amount: closingAmount,
          closing_expense: closingExpense,
          closing_entry: closingEntry,
          ...(cashSessionId ? { cash_session_id: cashSessionId } : {}),
        },
      }),
    updateSettings: (requireCashRegister) =>
      request('/cash/settings', {
        method: 'PATCH',
        body: { require_cash_register: requireCashRegister },
      }),
    history: ({
      page = 1,
      pageSize = 20,
      from = '',
      to = '',
      operatorId = '',
      status = '',
      unitId = '',
      situation = '',
    } = {}) => {
      const params = createQueryParams(
        { page, page_size: pageSize },
        {
          from,
          to,
          operator_id: operatorId,
          status,
          unit_id: unitId,
          situation,
        },
      );
      return request(`/cash/history?${params}`, {
        cacheTTL: 5_000,
        latestKey: 'cash:history',
      });
    },
    detail: (id) => request(`/cash/${id}`, { cacheTTL: 5_000 }),
    review: (id, version) => request(`/cash/${id}/review`, { method: 'POST', body: { version } }),
    unreview: (id, reviewedAt) => request(`/cash/${id}/review`, { method: 'DELETE', body: { reviewed_at: reviewedAt } }),
    remove: (id) =>
      request(`/cash/${id}`, {
        method: 'DELETE',
      }),
    addMovement: (id, data) =>
      request(`/cash/${id}/movements`, {
        method: 'POST',
        body: {
          ...data,
          operation_id: data.operation_id || crypto.randomUUID(),
        },
        timeout: 60_000,
      }),
  },
  sales: {
    operationalDetail: (id, scope) =>
      request(`/entities/Sale/${id}?${createQueryParams(scope)}`),
    complete: (data) =>
      request('/sales/complete', { method: 'POST', body: data }),
    nextNumber: () => request('/sales/next', { cacheTTL: 3_000 }),
    productHistory: (productId) =>
      request(
        `/sales/product-history?product_id=${encodeURIComponent(productId)}`,
        { cacheTTL: 10_000 },
      ),
    list: ({
      page = 1,
      pageSize = 20,
      search = '',
      sellerId = '',
      payment = '',
      status = '',
      from = '',
      to = '',
      includeSellers = false,
    } = {}) => {
      const params = createQueryParams(
        { page, page_size: pageSize },
        {
          search,
          seller_id: sellerId,
          payment,
          status,
          from,
          to,
          include_sellers: includeSellers ? '1' : '',
        },
      );
      return request(`/sales/list?${params.toString()}`, {
        cacheTTL: 5_000,
        latestKey: 'sales:list',
      });
    },
    report: ({ from, to, sellerId = '', payment = '' }) => {
      const params = createQueryParams(
        { from, to },
        { seller_id: sellerId, payment },
      );
      return request(`/sales/report?${params.toString()}`, { cacheTTL: 5_000 });
    },
    cancel: (id, reason) =>
      request(`/sales/${id}/cancel`, { method: 'POST', body: { reason } }),
    delete: (id) => request(`/sales/${id}`, { method: 'DELETE' }),
  },
  finance: {
    bootstrap: () => request('/finance/bootstrap', { cacheTTL: 20_000 }),
    products: () => request('/finance/products', { cacheTTL: 30_000 }),
    dashboard: (filters) =>
      request(`/finance/dashboard?${new URLSearchParams(filters || {})}`, {
        cacheTTL: 8_000,
      }),
    ledger: (filters) =>
      request(`/finance/ledger?${new URLSearchParams(filters || {})}`, {
        cacheTTL: 8_000,
        latestKey: 'finance:ledger',
      }),
    receivables: (filters) =>
      request(`/finance/receivables?${new URLSearchParams(filters || {})}`, {
        cacheTTL: 8_000,
        latestKey: 'finance:receivables',
      }),
    reconciliation: (filters) =>
      request(`/finance/reconciliation?${new URLSearchParams(filters || {})}`, {
        cacheTTL: 8_000,
        latestKey: 'finance:reconciliation',
      }),
    history: (limit) =>
      request(`/finance/history?limit=${limit || 100}`, { cacheTTL: 8_000 }),
    transactions: {
      list: (filters) =>
        request(`/finance/transactions?${new URLSearchParams(filters || {})}`, {
          cacheTTL: 5_000,
          latestKey: 'finance:transactions',
        }),
      detail: (id) =>
        request(`/finance/transactions/${id}`, { cacheTTL: 5_000 }),
      create: (data) =>
        request('/finance/transactions', {
          method: 'POST',
          body: data,
          timeout: 60_000,
        }),
      update: (id, data) =>
        request(`/finance/transactions/${id}`, {
          method: 'PATCH',
          body: data,
          timeout: 60_000,
        }),
      pay: (id, data) =>
        request(`/finance/transactions/${id}/pay`, {
          method: 'POST',
          body: data,
          timeout: 60_000,
        }),
      cancel: (id, reason) =>
        request(`/finance/transactions/${id}/cancel`, {
          method: 'POST',
          body: { reason },
          timeout: 60_000,
        }),
      duplicate: (id) =>
        request(`/finance/transactions/${id}/duplicate`, {
          method: 'POST',
          timeout: 60_000,
        }),
      batch: (data) =>
        request('/finance/transactions/batch', {
          method: 'POST',
          body: data,
          timeout: 60_000,
        }),
    },
    categories: {
      create: (data) =>
        request('/finance/categories', { method: 'POST', body: data }),
      update: (id, data) =>
        request(`/finance/categories/${id}`, { method: 'PATCH', body: data }),
      remove: (id) =>
        request(`/finance/categories/${id}`, { method: 'DELETE' }),
    },
    suppliers: {
      create: (data) =>
        request('/finance/suppliers', { method: 'POST', body: data }),
      update: (id, data) =>
        request(`/finance/suppliers/${id}`, { method: 'PATCH', body: data }),
      remove: (id) => request(`/finance/suppliers/${id}`, { method: 'DELETE' }),
    },
    accounts: {
      create: (data) =>
        request('/finance/accounts', { method: 'POST', body: data }),
      update: (id, data) =>
        request(`/finance/accounts/${id}`, { method: 'PATCH', body: data }),
    },
    recurring: {
      create: (data) =>
        request('/finance/recurring', { method: 'POST', body: data }),
      update: (id, data) =>
        request(`/finance/recurring/${id}`, { method: 'PATCH', body: data }),
    },
    purchases: {
      list: () => request('/finance/purchases', { cacheTTL: 5_000 }),
      create: (data) =>
        request('/finance/purchases', {
          method: 'POST',
          body: data,
          timeout: 60_000,
        }),
      confirm: (id) =>
        request(`/finance/purchases/${id}/confirm`, {
          method: 'POST',
          timeout: 60_000,
        }),
      cancel: (id, reason) =>
        request(`/finance/purchases/${id}/cancel`, {
          method: 'POST',
          body: { reason },
          timeout: 60_000,
        }),
    },
    goals: {
      create: (data) =>
        request('/finance/goals', { method: 'POST', body: data }),
      update: (id, data) =>
        request(`/finance/goals/${id}`, { method: 'PATCH', body: data }),
      remove: (id) => request(`/finance/goals/${id}`, { method: 'DELETE' }),
    },
    settings: {
      update: (data) =>
        request('/finance/settings', { method: 'PATCH', body: data }),
    },
    permissions: {
      update: (userId, data) =>
        request(`/finance/permissions/${userId}`, {
          method: 'PATCH',
          body: data,
        }),
    },
  },
  admin: {
    overview: () => request('/admin/overview', { cacheTTL: 15_000 }),
    plans: {
      list: () => request('/admin/plans', { cacheTTL: 15_000 }),
      create: (data) => request('/admin/plans', { method: 'POST', body: data }),
      update: (id, data) =>
        request(`/admin/plans/${id}`, { method: 'PATCH', body: data }),
      delete: (id) => request(`/admin/plans/${id}`, { method: 'DELETE' }),
    },
    subscriptions: {
      list: () => request('/admin/subscriptions', { cacheTTL: 10_000 }),
      update: (id, data) =>
        request(`/admin/subscriptions/${id}`, { method: 'PATCH', body: data }),
    },
    payments: {
      list: (subscriptionId) =>
        request(
          `/admin/payments${subscriptionId ? `?subscription_id=${encodeURIComponent(subscriptionId)}` : ''}`,
          { cacheTTL: 10_000 },
        ),
      create: (data) =>
        request('/admin/payments', { method: 'POST', body: data }),
    },
    reports: (filters) => {
      const params = new URLSearchParams(filters || {});
      return request(`/admin/reports?${params}`, { cacheTTL: 15_000 });
    },
    logs: () => request('/admin/logs', { cacheTTL: 10_000 }),
    settings: {
      get: () => request('/admin/settings', { cacheTTL: 15_000 }),
      update: (data) =>
        request('/admin/settings', { method: 'PATCH', body: data }),
    },
    reloadAll: () => request('/system/reload', { method: 'POST' }),
  },
};

export const nexoApi =
  import.meta.env.VITE_MOCK_API === 'true' ? mockNexoApi : realNexoApi;
