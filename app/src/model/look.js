// How a Moment looks (ticket 10): its palette mood from the AI reading of its words and photos when there is one,
// otherwise from the time of day (the on-device fallback, spec R19).
/** The on-device fallback: the time of day picks the palette mood. */
const BY_TIME = { morning: 'fresh', afternoon: 'calm', evening: 'warm', night: 'blue' };
export const moodFor = (timeOfDay) => BY_TIME[timeOfDay] || 'calm';

/** The fragments of a Moment that have been read by the AI. */
export const readOf = (moment) => moment.fragments.map((f) => f.aiResult).filter(Boolean);

/**
 * 'warm' | 'blue' | 'fresh' | 'calm'. Warmth decides first (warm, close and golden, or cool and distant), then energy
 * (lively and bright, or still).
 */
export function moodOfMoment(moment, timeOfDay) {
  const read = readOf(moment);
  if (!read.length) return moodFor(timeOfDay);
  const avg = (k) => read.reduce((s, r) => s + (Number.isFinite(r[k]) ? r[k] : 0.5), 0) / read.length;
  const warmth = avg('warmth'), energy = avg('energy');
  if (warmth >= 0.62) return 'warm';
  if (warmth <= 0.35) return 'blue';
  if (energy >= 0.6) return 'fresh';
  return 'calm';
}

/** The image descriptions the AI wrote, as text alternatives (spec R23). */
export const photoDescriptions = (moment) => moment.fragments.filter((f) => f.type === 'image' && f.aiResult?.description).map((f) => f.aiResult.description);
