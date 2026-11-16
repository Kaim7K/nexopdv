const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const currencyInputFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const numberFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 2,
});
const dateFormatter = new Intl.DateTimeFormat('pt-BR');
const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const shortDateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short', timeStyle: 'short',
});

export const roundCurrency = value =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const PAYMENT_METHODS = [
  { method: 'dinheiro', label: 'Dinheiro', color: 'bg-green-100 text-green-800 border-green-300' },
  { method: 'debito', label: 'Cartão de Débito', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  { method: 'credito', label: 'Cartão de Crédito', color: 'bg-purple-100 text-purple-800 border-purple-300' },
  { method: 'pix', label: 'Pix', color: 'bg-teal-100 text-teal-800 border-teal-300' },
  { method: 'outros', label: 'Outros', color: 'bg-gray-100 text-gray-800 border-gray-300' },
  { method: 'fiado', label: 'Venda Fiado', color: 'bg-orange-100 text-orange-800 border-orange-300' },
];
const paymentLabels = new Map(PAYMENT_METHODS.map(({ method, label }) => [method, label]));

export const formatCurrency = value => {
  const number = Number(value);
  return currencyFormatter.format(Number.isFinite(number) ? number : 0);
};

export const formatNumber = value => {
  const number = Number(value);
  return numberFormatter.format(Number.isFinite(number) ? number : 0);
};

export const parseCurrencyDigits = value => {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return 0;
  return Number(digits) / 100;
};

export const formatCurrencyInput = value => {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number')
    return currencyInputFormatter.format(
      Number.isFinite(value) ? value : 0,
    );
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return currencyInputFormatter.format(Number(digits) / 100);
};

export const formatDate = date => {
  if (!date) return '';
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? '' : dateFormatter.format(parsed);
};

export const formatDateTime = date => {
  if (!date) return '';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  return dateTimeFormatter.format(parsed);
};

export const formatShortDateTime = value => value ? shortDateTimeFormatter.format(new Date(value)) : '-';

export const formatAuditDetails = details => {
  if (!details) return '';

  let value = details;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';
    try { value = JSON.parse(trimmed); } catch { return trimmed; }
  }

  if (Array.isArray(value)) {
    return value.map(item => formatAuditDetails(item)).filter(Boolean).join(' · ');
  }

  if (value && typeof value === 'object') {
    const labels = {
      reason: 'Motivo',
      total: 'Total',
      old: 'Anterior',
      new: 'Novo',
      sale_number: 'Venda',
      method: 'Forma',
    };
    return Object.entries(value)
      .filter(([, item]) => item !== null && item !== undefined && item !== '')
      .map(([key, item]) => `${labels[key] || key.replaceAll('_', ' ')}: ${typeof item === 'object' ? formatAuditDetails(item) : item}`)
      .join(' · ');
  }

  return String(value);
};

export const formatDiscount = sale => {
  const raw = Math.max(0, Number(sale?.discount_value) || 0);
  if (sale?.discount_type === 'percentual') return `${Math.min(raw, 100).toLocaleString('pt-BR')}%`;
  return formatCurrency(raw);
};

export const generateInternalCode = () => `NX${Date.now().toString().slice(-8)}`;

export const getPaymentLabel = method => (
  paymentLabels.get(method) || method
);

export const calculateSaleTotals = sale => {
  const items = sale.items || [];
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0),
  );
  let discount = Math.max(0, Number(sale.discount_value) || 0);

  if (sale.discount_type === 'percentual') {
    discount = roundCurrency(subtotal * (Math.min(discount, 100) / 100));
  }

  discount = roundCurrency(Math.min(discount, subtotal));
  const total = roundCurrency(Math.max(0, subtotal - discount));
  const totalItems = roundCurrency(
    items.reduce(
      (sum, item) =>
        sum + (Number(item.quantity) || Number(item.weight) || 0),
      0,
    ),
  );

  return { subtotal, discount, total, totalItems };
};
