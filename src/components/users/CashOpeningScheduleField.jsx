import CashScheduleDay, { CashScheduleTime, WEEKDAYS } from './CashScheduleDay';

const DEFAULT_WINDOW = { start: '08:00', end: '18:00' };
const DEFAULT_SCHEDULE = Object.fromEntries([1, 2, 3, 4, 5].map(day => [day, DEFAULT_WINDOW]));

export default function CashOpeningScheduleField({ value, onChange }) {
  return (
    <fieldset className="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
      <label className="flex items-center justify-between gap-3 text-sm font-bold">
        Agenda de abertura do caixa
        <input type="checkbox" checked={Boolean(value)}
          onChange={event => onChange(event.target.checked ? DEFAULT_SCHEDULE : null)}
          className="h-4 w-4 accent-[var(--market-primary)]" />
      </label>
      {value && (
        <>
          <p className="mt-1 text-xs text-muted-foreground">Horário de Brasília.</p>
          <div className="mt-3 space-y-1.5">
            <p className="text-xs text-muted-foreground">Defina o início e o fim da abertura de cada dia.</p>
            {WEEKDAYS.map(([day, label]) => {
              const window = value[day];
              const selected = Boolean(window);
              const changeTime = (field, time) => onChange({ ...value, [day]: { ...window, [field]: time } });
              return (
                <CashScheduleDay key={day} label={label} selected={selected} onToggle={checked => {
                  const next = { ...value };
                  if (checked) next[day] = DEFAULT_WINDOW;
                  else delete next[day];
                  onChange(next);
                }}>
                  <div className="grid min-w-0 grid-cols-2 gap-1">
                    <CashScheduleTime label={`Horário inicial de ${label}`} selected={selected}
                      value={window?.start ?? DEFAULT_WINDOW.start} onChange={time => changeTime('start', time)} />
                    <CashScheduleTime label={`Horário final de ${label}`} selected={selected}
                      value={window?.end ?? DEFAULT_WINDOW.end} onChange={time => changeTime('end', time)} />
                  </div>
                </CashScheduleDay>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Fora da agenda, a abertura exige senha.</p>
        </>
      )}
    </fieldset>
  );
}
