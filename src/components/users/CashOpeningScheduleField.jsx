const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DEFAULT_SCHEDULE = { days: [1, 2, 3, 4, 5], start: '08:00', end: '18:00' };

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
          <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <legend className="mb-1.5 text-xs font-semibold">Dias permitidos para abrir</legend>
            {DAYS.map((day, index) => (
              <label key={day} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={value.days.includes(index)}
                  onChange={event => onChange({
                    ...value,
                    days: event.target.checked ? [...value.days, index].sort() : value.days.filter(item => item !== index),
                  })} />
                {day}
              </label>
            ))}
          </fieldset>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold">
              Abertura a partir das
              <input type="time" value={value.start} className="field mt-1"
                onChange={event => onChange({ ...value, start: event.target.value })} />
            </label>
            <label className="text-xs font-semibold">
              Abertura até as
              <input type="time" value={value.end} className="field mt-1"
                onChange={event => onChange({ ...value, end: event.target.value })} />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">Horário de Brasília. Fora da agenda, a abertura exige senha.</p>
        </>
      )}
    </fieldset>
  );
}
