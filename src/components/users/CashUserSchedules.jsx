const WEEKDAYS = [
  ['1', 'Segunda-feira'],
  ['2', 'Terça-feira'],
  ['3', 'Quarta-feira'],
  ['4', 'Quinta-feira'],
  ['5', 'Sexta-feira'],
  ['6', 'Sábado'],
  ['0', 'Domingo'],
];

const DEFAULT_OPENING = { start: '08:00', end: '18:00' };
const DEFAULT_CLOSING = '19:00';

export const defaultCashClosingSchedule = (time = DEFAULT_CLOSING) =>
  Object.fromEntries(WEEKDAYS.map(([day]) => [day, time]));

export function cashClosingScheduleFromUser(user) {
  const schedule = user?.cash_closing_schedule;
  if (schedule && typeof schedule === 'object' && !Array.isArray(schedule) && Object.keys(schedule).length)
    return { ...schedule };
  return defaultCashClosingSchedule(user?.cash_closing_min_time || DEFAULT_CLOSING);
}

export default function CashUserSchedules({ form, setForm, showOpening }) {
  if (form.role !== 'vendedor') return null;

  const opening = showOpening ? form.cash_opening_schedule || {} : {};
  const closing = form.cash_closing_time_enabled ? form.cash_closing_schedule : {};
  const enabled = Boolean((showOpening && form.cash_opening_schedule) || form.cash_closing_time_enabled);

  const updateDay = (day, hours, minimum) => {
    const nextOpening = { ...opening };
    const nextClosing = { ...closing };
    if (hours?.start || hours?.end) nextOpening[day] = hours;
    else delete nextOpening[day];
    if (minimum) nextClosing[day] = minimum;
    else delete nextClosing[day];
    setForm(previous => ({
      ...previous,
      ...(showOpening && { cash_opening_schedule: Object.keys(nextOpening).length ? nextOpening : null }),
      cash_closing_time_enabled: Object.keys(nextClosing).length > 0,
      cash_closing_schedule: nextClosing,
    }));
  };

  const toggleSchedule = checked => {
    setForm(previous => ({
      ...previous,
      ...(showOpening && {
        cash_opening_schedule: checked
          ? Object.fromEntries(WEEKDAYS.slice(0, 5).map(([day]) => [day, DEFAULT_OPENING]))
          : null,
      }),
      cash_closing_time_enabled: checked,
      cash_closing_schedule: checked ? defaultCashClosingSchedule() : {},
    }));
  };

  return (
    <fieldset className="min-w-0 rounded-xl border border-border bg-muted/20 p-3 sm:col-span-2">
      <label className="flex items-center justify-between gap-3 text-sm font-bold">
        Agenda do caixa
        <input type="checkbox" checked={enabled} onChange={event => toggleSchedule(event.target.checked)}
          className="h-4 w-4 accent-[var(--market-primary)]" />
      </label>
      {enabled && (
        <>
          <p className="mt-1 text-xs text-muted-foreground">Horário de Brasília.</p>
          <div className="mt-3 grid gap-1.5">
            {WEEKDAYS.map(([day, label]) => {
              const hours = opening[day];
              const minimum = closing[day];
              const selected = Boolean(hours || minimum);
              return (
                <div key={day} className={`grid items-center gap-2 rounded-lg border p-2 ${selected ? 'border-accent/35 bg-accent/5' : 'border-border bg-background'} ${showOpening ? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]' : 'grid-cols-2'}`}>
                  <label className="flex min-w-0 items-center gap-2 text-xs font-bold">
                    <input type="checkbox" checked={selected}
                      onChange={event => {
                        const checked = event.target.checked;
                        updateDay(day, checked && showOpening ? DEFAULT_OPENING : null, checked ? DEFAULT_CLOSING : '');
                      }}
                      className="h-4 w-4 flex-none accent-[var(--market-primary)]" />
                    {label}
                  </label>
                  {showOpening && (
                    <div className="grid min-w-0 grid-cols-2 gap-1.5">
                      <TimeField label="Abrir das" day={label} value={hours?.start} selected={selected}
                        required={Boolean(hours?.end)} onChange={start => updateDay(day, { ...hours, start }, minimum)} />
                      <TimeField label="Abrir até" day={label} value={hours?.end} selected={selected}
                        required={Boolean(hours?.start)} onChange={end => updateDay(day, { ...hours, end }, minimum)} />
                    </div>
                  )}
                  <TimeField label="Fechar a partir das" day={label} value={minimum} selected={selected}
                    required={!showOpening} onChange={time => updateDay(day, hours, time)} />
                </div>
              );
            })}
          </div>
          {showOpening && form.cash_opening_schedule && (
            <p className="mt-2 text-xs text-muted-foreground">Fora da agenda de abertura, o vendedor pode abrir com senha.</p>
          )}
        </>
      )}
    </fieldset>
  );
}

function TimeField({ label, day, value, selected, required, onChange }) {
  return (
    <label className="grid min-w-0 gap-1 text-xs font-semibold">
      {label}
      <input type="time" aria-label={`${label} em ${day}`} value={value ?? ''}
        disabled={!selected} required={selected && required} onChange={event => onChange(event.target.value)}
        className="h-9 w-full min-w-0 rounded-lg border border-border bg-background px-1.5 text-xs outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-45" />
    </label>
  );
}
