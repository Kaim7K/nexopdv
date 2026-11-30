import { useState } from 'react';
import { ClipboardPaste, Copy, X } from 'lucide-react';

const WEEKDAYS = [
  ['1', 'Segunda-feira'],
  ['2', 'Terça-feira'],
  ['3', 'Quarta-feira'],
  ['4', 'Quinta-feira'],
  ['5', 'Sexta-feira'],
  ['6', 'Sábado'],
  ['0', 'Domingo'],
];

const OPENING_END = '23:59';
const DEFAULT_OPENING = { start: '08:00', end: OPENING_END };
const DEFAULT_CLOSING = '19:00';
const UNRESTRICTED_START = '00:00';

export const defaultCashClosingSchedule = (time = DEFAULT_CLOSING) =>
  Object.fromEntries(WEEKDAYS.map(([day]) => [day, time]));

export function cashClosingScheduleFromUser(user) {
  const schedule = user?.cash_closing_schedule;
  if (schedule && typeof schedule === 'object' && !Array.isArray(schedule) && Object.keys(schedule).length)
    return { ...schedule };
  return defaultCashClosingSchedule(user?.cash_closing_min_time || DEFAULT_CLOSING);
}

export default function CashUserSchedules({ form, setForm, showOpening }) {
  const [copiedDay, setCopiedDay] = useState(null);
  if (form.role !== 'vendedor') return null;

  const opening = showOpening ? form.cash_opening_schedule || {} : {};
  const closing = form.cash_closing_time_enabled ? form.cash_closing_schedule : {};
  const enabled = Boolean((showOpening && form.cash_opening_schedule) || form.cash_closing_time_enabled);

  const updateDay = (day, hours, minimum) => {
    const nextOpening = { ...opening };
    const nextClosing = { ...closing };
    if (hours?.start) nextOpening[day] = { start: hours.start, end: OPENING_END };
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
    setCopiedDay(null);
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
          <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
            {copiedDay ? `Horários copiados de ${copiedDay.label}.` : 'Horário de Brasília.'}
          </p>
          <div className="mt-3 grid gap-1.5">
            {WEEKDAYS.map(([day, label]) => {
              const hours = opening[day];
              const minimum = closing[day];
              const selected = Boolean(hours || minimum);
              const unrestricted = minimum === UNRESTRICTED_START &&
                (!showOpening || (hours?.start === UNRESTRICTED_START && hours?.end === OPENING_END));
              return (
                <div key={day} className={`grid grid-cols-2 items-center gap-2 rounded-lg border p-2 ${selected ? 'border-accent/35 bg-accent/5' : 'border-border bg-background'} ${showOpening ? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]' : 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]'}`}>
                  <label className="col-span-2 flex min-w-0 items-center gap-2 text-xs font-bold sm:col-span-1">
                    <input type="checkbox" checked={selected}
                      onChange={event => {
                        const checked = event.target.checked;
                        updateDay(day, checked && showOpening ? DEFAULT_OPENING : null, checked ? DEFAULT_CLOSING : '');
                      }}
                      className="h-4 w-4 flex-none accent-[var(--market-primary)]" />
                    {label}
                  </label>
                  {showOpening && (
                    <TimeField label="Abrir a partir das" day={label} value={hours?.start} selected={selected}
                      required={false} onChange={start => updateDay(day, { start }, minimum)} />
                  )}
                  <TimeField label="Fechar a partir das" day={label} value={minimum} selected={selected}
                    required={!showOpening} onChange={time => updateDay(day, hours, time)} />
                  <div className="col-span-2 flex flex-wrap justify-end gap-1 sm:col-span-1">
                    <button type="button" aria-label={`Liberar horários de ${label}`} disabled={unrestricted}
                      onClick={() => updateDay(day, showOpening ? { start: UNRESTRICTED_START } : null, UNRESTRICTED_START)}
                      className={`min-h-9 rounded-lg border px-2 text-xs font-semibold ${unrestricted ? 'border-accent/35 bg-accent/10 text-accent' : 'border-border hover:bg-muted'}`}>
                      Sem limite
                    </button>
                    <button type="button" aria-label={`Copiar horários de ${label}`} title="Copiar horários" disabled={!selected}
                      onClick={() => setCopiedDay({ day, label, hours, minimum })}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted disabled:opacity-45">
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copiar
                    </button>
                    <button type="button" aria-label={`Colar horários em ${label}`} title="Colar horários"
                      disabled={!copiedDay || copiedDay.day === day}
                      onClick={() => updateDay(day, copiedDay.hours, copiedDay.minimum)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted disabled:opacity-45">
                      <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" /> Colar
                    </button>
                  </div>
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
    <div className="flex min-w-0 items-end gap-1">
      <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold">
        {label}
        <input type="time" aria-label={`${label} em ${day}`} value={value ?? ''}
          disabled={!selected} required={selected && required} onChange={event => onChange(event.target.value)}
          className="h-9 w-full min-w-0 rounded-lg border border-border bg-background px-1.5 text-xs outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-45" />
      </label>
      <button type="button" aria-label={`Limpar horário — ${label}, ${day}`}
        title="Deixar sem horário definido" disabled={!value} onClick={() => onChange('')}
        className="grid h-9 w-8 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-45">
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
