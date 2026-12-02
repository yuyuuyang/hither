// Development only (never in the built app): ?demo opens the demo trip, made only from the student's own savannah
// material (words from their journal, photos from app/public/demo/, kept out of git). ?demo=new makes it again.
import { makeTrip, makeFragment } from '../model/records.js';
import * as db from '../store/db.js';
import { saveFragment } from '../store/save.js';
import { sealDue } from '../store/seal.js';

const TZ = 120; // South Africa, UTC+2
const at = (day, hh, mm) => `2026-11-${String(day).padStart(2, '0')}T${String(hh - 2).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00.000Z`;

const DEMO_VERSION = 4;   // 4: Mama Africa at night

/** The photos live in app/public/demo/ (kept out of git); a missing one is skipped. */
async function photo(name) {
  try { const res = await fetch(`/demo/${name}`); if (!res.ok) return null; const b = await res.blob(); return b.type.startsWith('image/') ? b : null; } catch { return null; }
}

export async function addDemoTrip() {
  const trips = await db.listTrips();
  // demo copies: marked as the demo, or older ones holding the sample lines. A trip without either is never touched.
  const copies = [];
  for (const t of trips) {
    if (t.demo) { copies.push(t); continue; }
    if (/^Savannah( \(demo\))?$/.test(t.name) && (await db.listFragments(t.id)).some((f) => (f.text || '').startsWith('[Sample'))) copies.push(t);
  }
  copies.sort((a, b) => (b.demoVersion === DEMO_VERSION) - (a.demoVersion === DEMO_VERSION) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const [keep, ...extra] = copies;
  for (const t of extra) await db.deleteTripAndContents(t.id);
  if (keep && keep.demoVersion === DEMO_VERSION && new URLSearchParams(location.search).get('demo') !== 'new') {
    await sealDue(keep.id, { quietAll: true });
    return keep;
  }
  if (keep) await db.deleteTripAndContents(keep.id);   // an older demo, or ?demo=new: replaced

  const trip = { ...makeTrip({ name: 'Savannah' }), demo: true, demoVersion: DEMO_VERSION };
  await db.putTrip(trip);
  const river = { lat: -24.9874, lng: 31.6018, name: 'The river bank' };
  const plain = { lat: -25.1206, lng: 31.7302, name: 'The misty plain' };
  const sky = { lat: -25.0501, lng: 31.4402, name: 'Open sky' };
  const mama = { lat: null, lng: null, name: 'Mama Africa' };
  const [sunset, zebras, skyPhoto, mamaPhoto, steak] = await Promise.all(['sunset.jpg', 'zebras.jpg', 'sky.jpg', 'mama-africa.jpg', 'crocodile-steak.jpg'].map(photo));
  // the student's own words and photos (docs/develop/samples/); nothing here is invented
  const F = [
    sunset && { type: 'image', imageKind: 'scene', file: sunset, place: river, time: at(12, 18, 15) },
    { type: 'reflection', text: 'swallowing a red sun every day taught me about myself. i don’t know how or why i’m here but i can find meaning in a sundowning savannah because among this low-lying terrain i am untamed, i am changed, i am changing. i am changing, in the evening light.', place: river, time: at(12, 18, 20) },
    { type: 'quote', text: 'i am changing, in the evening light.', speaker: 'E.', place: river, time: at(12, 18, 30) },
    { type: 'sense', senseKind: 'temperature', text: 'hot', place: river, time: at(12, 18, 35) },
    { type: 'sense', senseKind: 'smell', text: 'fresh grass', place: river, time: at(12, 18, 40) },
    zebras && { type: 'image', imageKind: 'scene', file: zebras, place: plain, time: at(13, 7, 50) },
    // Mama Africa, at night (docs/develop/samples/mama africa/moment.md; the day is a guess, Nov 13)
    mamaPhoto && { type: 'image', imageKind: 'scene', file: mamaPhoto, place: mama, time: at(13, 21, 30) },
    steak && { type: 'image', imageKind: 'object', file: steak, place: mama, time: at(13, 21, 40) },
    { type: 'reflection', text: 'That\u2019s the hidden luxury of doing things alone: your taste sharpens. You start asking, what do I actually want? Not, what will everyone else enjoy? Figs or raspberries? pressed juice or sparkling water? A heavy novel or a glossy magazine? Independence in small choices accumulates until suddenly your whole life feels more self-possessed.', place: mama, time: at(13, 21, 50) },
    { type: 'sense', senseKind: 'smell', text: 'Turns out crocodile steak smells a lot like a cookout. Mine had this smoky, slightly sweet smell, and when I leaned in I could smell the sweet potato mash too. I\u2019d spent so long wondering what crocodile would taste like that I kind of laughed when it showed up smelling like dinner.', place: mama, time: at(13, 21, 55) },
    skyPhoto && { type: 'image', imageKind: 'scene', file: skyPhoto, place: sky, time: at(14, 12, 40) },
  ].filter(Boolean);
  for (const f of F) await saveFragment(makeFragment({ tripId: trip.id, tzOffsetMinutes: TZ, ...f }));
  await sealDue(trip.id, { quietAll: true });
  return trip;
}
