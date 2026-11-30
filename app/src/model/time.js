// Times for Fragments. Stored times are always full ISO strings in UTC
// ("2026-04-03T05:00:00.000Z"). Each Fragment also keeps `tzOffsetMinutes`:
// the time zone it was captured in, as minutes east of UTC (Japan is 540).
// The date-and-time picker (an <input type="datetime-local">) shows and
// takes clock time in that zone, so a time captured in Kyoto still reads as
// Kyoto time when it is corrected at home. No browser code: tested in Node.

const ZONELESS = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?$/;

/** The phone's current zone, in minutes east of UTC. */
export function phoneOffsetMinutes(date = new Date()) {
  return -date.getTimezoneOffset();
}

/**
 * The time zone a trip was last known to be in: the zone of its most recent
 * Fragment (latest `time`) that has one, or `fallback` when none has. Used
 * for a photo whose file gives a clock time but no zone: during a trip the
 * phone may still be on home time, so the trip's own zone is a better guess.
 * @param {object[]} tripFragments
 * @param {number} fallback minutes east of UTC (the phone's zone)
 */
export function lastKnownZone(tripFragments, fallback = phoneOffsetMinutes()) {
  let best = null;
  for (const f of tripFragments || []) {
    if (!f || !Number.isFinite(f.tzOffsetMinutes)) continue;
    const t = Date.parse(f.time);
    if (!Number.isFinite(t)) continue;
    if (!best || t > best.t) best = { t, tz: f.tzOffsetMinutes };
  }
  return best ? best.tz : fallback;
}

/** "UTC+9", "UTC-3:30", "UTC+0" for minutes east of UTC. */
export function zoneLabel(tzOffsetMinutes) {
  const a = Math.abs(tzOffsetMinutes);
  const mins = a % 60 ? `:${String(a % 60).padStart(2, '0')}` : '';
  return `UTC${tzOffsetMinutes < 0 ? '-' : '+'}${Math.floor(a / 60)}${mins}`;
}

/**
 * Any time the app is given, as a full UTC ISO string.
 * A clock time with no zone ("2026-04-03T14:00") is read in `tzOffsetMinutes`
 * when given, otherwise in the phone's zone. Throws on a time it cannot read.
 */
export function normaliseTime(value, tzOffsetMinutes) {
  if (value instanceof Date) value = value.toISOString();
  const text = String(value || '').trim();
  const m = ZONELESS.exec(text);
  let ms;
  if (m && Number.isFinite(tzOffsetMinutes)) {
    const [, y, mo, d, h, mi, s = '0', frac = '0'] = m;
    ms = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s, +frac.padEnd(3, '0')) - tzOffsetMinutes * 60000;
  } else {
    ms = Date.parse(text); // zone-less text is read as the phone's local time here
  }
  if (!Number.isFinite(ms)) throw new Error(`Not a time: ${value}`);
  return new Date(ms).toISOString();
}

/** A stored time as the value for <input type="datetime-local">, in the given zone. */
export function toLocalInputValue(iso, tzOffsetMinutes) {
  const offset = Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : phoneOffsetMinutes(new Date(iso));
  const shifted = new Date(Date.parse(iso) + offset * 60000);
  return shifted.toISOString().slice(0, 16); // "YYYY-MM-DDTHH:mm"
}

/** The value of a datetime-local input, read in the given zone, as a UTC ISO string. */
export function fromLocalInputValue(value, tzOffsetMinutes) {
  const offset = Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : phoneOffsetMinutes();
  return normaliseTime(value, offset);
}

/**
 * Formats a stored time as clock time in its own zone, e.g. "3 April 2026, 14:05".
 * @param {object} opts Intl.DateTimeFormat options.
 */
export function formatInZone(iso, tzOffsetMinutes, opts) {
  const offset = Number.isFinite(tzOffsetMinutes) ? tzOffsetMinutes : phoneOffsetMinutes(new Date(iso));
  const shifted = new Date(Date.parse(iso) + offset * 60000);
  return shifted.toLocaleString(undefined, { ...opts, timeZone: 'UTC' });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A date-and-time field's value ("2026-11-30T15:02") in a few words for the
 * folded place-and-time line: "3:02 pm" today, "29 Nov, 3:02 pm" another day,
 * "29 Nov 2025, 3:02 pm" another year. `today` is now, in the same form.
 */
export function shortWhen(value, today = '') {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value || '');
  if (!m) return 'No time';
  const [, y, mo, d, hh, mm] = m;
  const hour = Number(hh);
  const clock = `${hour % 12 || 12}:${mm} ${hour < 12 ? 'am' : 'pm'}`;
  if (today.slice(0, 10) === `${y}-${mo}-${d}`) return clock;
  const day = `${Number(d)} ${MONTHS[Number(mo) - 1]}`;
  return today.slice(0, 4) === y ? `${day}, ${clock}` : `${day} ${y}, ${clock}`;
}
