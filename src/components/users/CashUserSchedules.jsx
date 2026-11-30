import CashOpeningScheduleField from './CashOpeningScheduleField';
import CashClosingScheduleField from './CashClosingScheduleField';

export default function CashUserSchedules({ form, setForm, showOpening }) {
  if (form.role !== 'vendedor') return null;

  return (
    <div className={`grid items-start gap-3 sm:col-span-2 ${showOpening ? 'md:grid-cols-2' : ''}`}>
      {showOpening && (
        <CashOpeningScheduleField value={form.cash_opening_schedule}
          onChange={cash_opening_schedule => setForm(previous => ({ ...previous, cash_opening_schedule }))} />
      )}
      <fieldset className="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
        <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-bold">
          Agenda de fechamento do caixa
          <input type="checkbox" checked={form.cash_closing_time_enabled}
            onChange={event => setForm(previous => ({ ...previous, cash_closing_time_enabled: event.target.checked }))}
            className="h-4 w-4 flex-none accent-[var(--market-primary)]" />
        </label>
        {form.cash_closing_time_enabled && (
          <>
            <p className="mt-1 text-xs text-muted-foreground">Horário de Brasília.</p>
            <CashClosingScheduleField value={form.cash_closing_schedule}
              onChange={cash_closing_schedule => setForm(previous => ({ ...previous, cash_closing_schedule }))} />
          </>
        )}
      </fieldset>
    </div>
  );
}
