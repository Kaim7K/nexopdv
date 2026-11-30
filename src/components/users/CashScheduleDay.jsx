export const WEEKDAYS = [
  ['1', 'Segunda-feira'],
  ['2', 'Terça-feira'],
  ['3', 'Quarta-feira'],
  ['4', 'Quinta-feira'],
  ['5', 'Sexta-feira'],
  ['6', 'Sábado'],
  ['0', 'Domingo'],
];

export default function CashScheduleDay({ label, selected, onToggle, children }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-2 rounded-lg border px-2.5 py-2 ${selected ? 'border-accent/35 bg-accent/5' : 'border-border bg-background'}`}>
      <label className="flex min-w-0 cursor-pointer items-center gap-1.5 text-xs font-bold">
        <input type="checkbox" checked={selected} onChange={event => onToggle(event.target.checked)}
          className="h-4 w-4 flex-none accent-[var(--market-primary)]" />
        <span className="break-words">{label}</span>
      </label>
      {children}
    </div>
  );
}

export function CashScheduleTime({ label, value, selected, onChange }) {
  return (
    <input type="time" aria-label={label} required={selected} disabled={!selected} value={value}
      onChange={event => onChange(event.target.value)}
      className="h-9 w-full min-w-0 rounded-lg border border-border bg-background px-1.5 text-xs outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-45" />
  );
}
