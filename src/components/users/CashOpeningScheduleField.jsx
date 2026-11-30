const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DEFAULT_WINDOW = { start: '08:00', end: '18:00' };
const DEFAULT_SCHEDULE = Object.fromEntries([1, 2, 3, 4, 5].map(day => [day, DEFAULT_WINDOW]));

export default function CashOpeningScheduleField({ value, onChange }) {
  return (
    <fieldset className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
      <label className="flex items-center justify-between gap-3 text-sm font-bold">
        Agenda de abertura do caixa
        <input type="checkbox" checked={Boolean(value)}
          onChange={event => onChange(event.target.checked ? DEFAULT_SCHEDULE : null)}
          className="h-4 w-4 accent-[var(--market-primary)]" />
      </label>
      {value && (
        <>
          <div className="divide-y divide-border">
            {DAYS.map((day, index) => {
              const window = value[index];
              const changeTime = (field, time) => onChange({ ...value, [index]: { ...window, [field]: time } });
              return (
                <div key={day} className="grid items-center gap-2 py-2 sm:grid-cols-[6rem_1fr]">
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={Boolean(window)}
                      onChange={event => {
                        const next = { ...value };
                        if (event.target.checked) next[index] = DEFAULT_WINDOW;
                        else delete next[index];
                        onChange(next);
                      }} />
                    {day}
                  </label>
                  {window && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-xs font-semibold">
                        Das
                        <input type="time" aria-label={`${day}, horário inicial`} value={window.start}
                          className="field mt-1 min-w-0" onChange={event => changeTime('start', event.target.value)} />
                      </label>
                      <label className="text-xs font-semibold">
                        Até
                        <input type="time" aria-label={`${day}, horário final`} value={window.end}
                          className="field mt-1 min-w-0" onChange={event => changeTime('end', event.target.value)} />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">Horário de Brasília. Fora da agenda, a abertura exige senha.</p>
        </>
      )}
    </fieldset>
  );
}
