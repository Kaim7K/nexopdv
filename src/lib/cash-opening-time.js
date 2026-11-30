const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function cashOpeningClock(now = new Date()) {
  const parts = Object.fromEntries(clock.formatToParts(now).map(({ type, value }) => [type, value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    day: weekdays.indexOf(parts.weekday),
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function isCashOpeningAllowed(schedule, now = new Date()) {
  if (!schedule) return true;
  const { day, time } = cashOpeningClock(now);
  return schedule.days.includes(day) && time >= schedule.start && time <= schedule.end;
}
