import CashScheduleDay, { CashScheduleTime, WEEKDAYS } from './CashScheduleDay';

export const defaultCashClosingSchedule = (time = '19:00') =>
  Object.fromEntries(WEEKDAYS.map(([day]) => [day, time]));

export function cashClosingScheduleFromUser(user) {
  const schedule = user?.cash_closing_schedule;
  if (
    schedule &&
    typeof schedule === 'object' &&
    !Array.isArray(schedule) &&
    Object.keys(schedule).length
  )
    return { ...schedule };
  return defaultCashClosingSchedule(user?.cash_closing_min_time || '19:00');
}

export default function CashClosingScheduleField({ value, onChange }) {
  const schedule = value || {};

  const toggleDay = (day, checked) => {
    const next = { ...schedule };
    if (checked) next[day] = next[day] || '19:00';
    else delete next[day];
    onChange(next);
  };

  return (
    <div className="mt-3 space-y-1.5">
      <p className="text-xs text-muted-foreground">
        Selecione os dias permitidos e defina o horário mínimo de cada dia.
      </p>
      <div className="grid gap-1.5">
        {WEEKDAYS.map(([day, label]) => {
          const selected = Object.hasOwn(schedule, day);
          return (
            <CashScheduleDay key={day} label={label} selected={selected} onToggle={checked => toggleDay(day, checked)}>
              <CashScheduleTime label={`Horário mínimo de ${label}`} selected={selected}
                value={schedule[day] || '19:00'}
                onChange={time => onChange({ ...schedule, [day]: time })}
              />
            </CashScheduleDay>
          );
        })}
      </div>
      {!Object.keys(schedule).length && (
        <p className="text-xs font-semibold text-destructive">
          Selecione pelo menos um dia.
        </p>
      )}
    </div>
  );
}
