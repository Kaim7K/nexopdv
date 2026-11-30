function containsQuery(item, query) {
  const normalized = String(query).trim().toLowerCase();
  if (!normalized) return true;
  return [item.responsible_name, item.phone, item.sale_number].some((value) =>
    String(value || '').toLowerCase().includes(normalized),
  );
}

export function matchesFiadoFilters(item, { query = '', status = '' } = {}) {
  return (!status || item.status === status) && containsQuery(item, query);
}

const monthFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  month: '2-digit',
  year: 'numeric',
});

export function fiadoMonth(value = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = monthFormatter.formatToParts(date);
  return `${parts.find(part => part.type === 'year').value}-${parts.find(part => part.type === 'month').value}`;
}

export function shiftFiadoMonth(month, offset) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1, 12)).toISOString().slice(0, 7);
}

export function matchesFiadoMonth(item, month, currentMonth = fiadoMonth()) {
  if (item.status === 'pendente' && month === currentMonth) return true;
  if (item.status === 'quitado')
    return fiadoMonth(item.settlement_date || item.updated_date || item.created_date) === month;
  return fiadoMonth((item.status === 'cancelado' && item.updated_date) || item.created_date) === month;
}
