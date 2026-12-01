// Development only (never in the built app): ?demo adds a demo trip so the route, the landing and the postcards
// have something to show. The evening moment uses the student's own savannah entry; the other words are marked
// as samples. Each visit with ?demo adds a fresh copy.
import { makeTrip, makeFragment } from '../model/records.js';
import * as db from '../store/db.js';
import { saveFragment } from '../store/save.js';
import { sealDue } from '../store/seal.js';

const TZ = 120; // South Africa, UTC+2
const at = (day, hh, mm) => `2026-11-${String(day).padStart(2, '0')}T${String(hh - 2).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00.000Z`;

export async function addDemoTrip() {
  // earlier copies were called "Savannah (demo)": give them the plain name too
  const trips = await db.listTrips();
  for (const t of trips) if (t.name === 'Savannah (demo)') await db.putTrip({ ...t, name: 'Savannah', demo: true });
  // Clear out extra demo copies, keeping one (the newest that is marked as the demo). A trip counts as a demo copy
  // only if it is called Savannah and holds the demo's "[Sample words]" lines, so a real trip is never removed.
  const copies = [];
  for (const t of trips) {
    if (!/^Savannah( \(demo\))?$/.test(t.name)) continue;
    if ((await db.listFragments(t.id)).some((f) => (f.text || '').startsWith('[Sample'))) copies.push(t);
  }
  copies.sort((a, b) => (b.demo ? 1 : 0) - (a.demo ? 1 : 0) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const [keep, ...extra] = copies;
  for (const t of extra) await db.deleteTripAndContents(t.id);
  if (extra.length) console.info(`[demo] cleared ${extra.length} old demo ${extra.length === 1 ? 'copy' : 'copies'}`);
  // ?demo opens the demo trip already on this phone (its pictures are kept); ?demo=new makes a fresh copy
  // the demo's moments are all in the past: sealed, with no reveal
  if (keep && new URLSearchParams(location.search).get('demo') !== 'new') { if (!keep.demo) await db.putTrip({ ...keep, demo: true }); await sealDue(keep.id, { quietAll: true }); return keep; }
  if (keep) await db.deleteTripAndContents(keep.id);   // ?demo=new replaces it
  const trip = { ...makeTrip({ name: 'Savannah' }), demo: true };
  await db.putTrip(trip);
  const gate = { lat: -25.0412, lng: 31.4823, name: 'The park gate' };
  const river = { lat: -24.9874, lng: 31.6018, name: 'The river bank' };
  const plain = { lat: -25.1206, lng: 31.7302, name: 'The misty plain' };
  const hostel = { lat: -25.0501, lng: 31.4402, name: 'The hostel' };
  const F = [
    { type: 'reflection', text: '[Sample words] The first morning, dust on everything.', place: gate, time: at(12, 7, 10) },
    { type: 'sense', senseKind: 'smell', text: '[Sample] diesel and dry grass', place: gate, time: at(12, 7, 20) },
    { type: 'reflection', text: 'swallowing a red sun every day taught me about myself. i don’t know how or why i’m here but i can find meaning in a sundowning savannah because among this low-lying terrain i am untamed, i am changed, i am changing. i am changing, in the evening light.', place: river, time: at(12, 18, 20) },
    { type: 'quote', text: 'i am changing, in the evening light.', speaker: 'E.', place: river, time: at(12, 18, 30) },
    { type: 'sense', senseKind: 'temperature', text: 'hot', place: river, time: at(12, 18, 35) },
    { type: 'sense', senseKind: 'smell', text: 'fresh grass', place: river, time: at(12, 18, 40) },
    { type: 'reflection', text: '[Sample words] Zebras in the mist, not moving at all.', place: plain, time: at(13, 8, 5) },
    { type: 'quote', text: '[Sample] Look, they are watching us too.', speaker: 'E.', place: hostel, time: at(13, 20, 15) },
    { type: 'reflection', text: '[Sample words] The sky that day was enormous, and the plain ran all the way to the mountains.', place: plain, time: at(14, 13, 0) },
  ];
  for (const f of F) await saveFragment(makeFragment({ tripId: trip.id, tzOffsetMinutes: TZ, ...f }));
  await sealDue(trip.id, { quietAll: true });
  return trip;
}
