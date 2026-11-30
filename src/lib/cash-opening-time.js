const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isValidCashOpeningSchedule(schedule) {
  if (!schedule || typeof schedule !== 'object' || Array.isArray(schedule)) return false;
  const days = Object.entries(schedule);
  return days.length > 0 && days.every(([day, window]) =>
    /^[0-6]$/.test(day) && window &&
    typeof window.start === 'string' && typeof window.end === 'string' &&
    timePattern.test(window.start) && timePattern.test(window.end) && window.start <= window.end);
}

export function cashOpeningScheduleByDay(schedule) {
  if (!Array.isArray(schedule?.days)) return schedule;
  return Object.fromEntries(schedule.days.map(day => [day, { start: schedule.start, end: schedule.end }]));
}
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
  const window = cashOpeningScheduleByDay(schedule)[day];
  return Boolean(window && time >= window.start && time <= window.end);
}
