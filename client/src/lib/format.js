const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// 135 minutes -> "2h 15m", 26 hours -> "1d 2h". Shows the two largest units only.
export function formatDuration(ms) {
  if (ms === null || ms === undefined) return '-';
  if (ms < MINUTE) return '< 1m';

  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  const minutes = Math.floor((ms % HOUR) / MINUTE);

  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${minutes}m`;
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export function formatRelative(value, now = Date.now()) {
  const diff = new Date(value).getTime() - now;
  const abs = Math.abs(diff);

  if (abs < MINUTE) return 'just now';
  if (abs < HOUR) return relativeFormatter.format(Math.round(diff / MINUTE), 'minute');
  if (abs < DAY) return relativeFormatter.format(Math.round(diff / HOUR), 'hour');
  return relativeFormatter.format(Math.round(diff / DAY), 'day');
}

// "2026-12-10" -> "Thu 10". Parsed as UTC because the server groups days in UTC.
export function formatDayLabel(dayKey) {
  const date = new Date(`${dayKey}T00:00:00Z`);
  const weekday = date.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' });
  return `${weekday} ${date.getUTCDate()}`;
}
