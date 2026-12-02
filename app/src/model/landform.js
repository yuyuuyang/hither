// What kind of land a Moment is in, so its scene and its stop on the route take that shape (not always mountains).
// Until the AI reading names it (ticket 10: a `setting` read from photos and words), it is guessed from the place's
// name and the Moment's words; anything unclear is rolling hills.
export const LANDFORMS = ['mountains', 'hills', 'plain', 'plain-mountains', 'water', 'beach', 'town', 'city', 'indoors'];

// landscape words come before building words, so "the park gate" is a park, "the river bank" is water
const WORDS = [
  ['beach', /\b(beach|sea|seaside|coast|shore|ocean|surf|bay|island|sand|dunes?)\b/],
  ['water', /\b(river|riverbank|bank|lake|harbou?r|pier|canal|waterfall|port)\b/],
  ['mountains', /\b(mountains?|mount|mt|peaks?|summit|alps|ridges?|cliffs?|volcano|glaciers?|pass)\b/],
  ['plain', /\b(plain|plains|savann?ah|field|fields|meadow|prairie|steppe|desert|grassland|farm|park)\b/],
  ['hills', /\b(hill|hills|valley|forest|wood|woods|vineyard|garden)\b/],
  ['indoors', /\b(studio|caf[eé]|restaurant|bar|home|kitchen|room|hostel|hotel|museum|gallery|library|class|classroom|workshop|pottery|inside|indoors|dinner|lunch|breakfast|brunch|meal|steak|menu|dish|plate|waiter|table|kitchen|bakery|pub|dining)\b/],
  ['city', /\b(city|downtown|skyline|skyscrapers?|neon|tower|nightlife|metropolis)\b/],
  ['town', /\b(station|street|market|town|village|house|shop|temple|shrine|church|square|airport|alley)\b/],
];

/** @param {{place?: {name?: string}, fragments: object[]}} moment */
export function landformFor(moment, { fixed = false } = {}) {
  // fixed: from the place's name and words only, so a new reading cannot reshape it (the rehearsed demo trip)
  const read = fixed ? null : moment.fragments.map((f) => f.aiResult?.setting).find((s) => LANDFORMS.includes(s));
  if (read) return read === 'plain' ? 'plain-mountains' : read;
  const name = (moment.place?.name || '').toLowerCase();
  const words = moment.fragments.map((f) => f.text || '').join(' ').toLowerCase();
  const said = (form) => WORDS.find(([f]) => f === form)[1];
  // a plain with mountains behind it, when the place or the words name both
  if ((said('plain').test(name) || said('plain').test(words)) && (said('mountains').test(name) || said('mountains').test(words))) return 'plain-mountains';
  // a plain is drawn as a plain with a mountain range on its horizon (the student's choice, 2026-12-01)
  const asDrawn = (form) => (form === 'plain' ? 'plain-mountains' : form);
  for (const [form, re] of WORDS) if (re.test(name)) return asDrawn(form);   // the place's own name decides first
  for (const [form, re] of WORDS) if (re.test(words)) return asDrawn(form);
  return 'hills';
}
