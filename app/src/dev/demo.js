// Development only (never in the built app): ?demo opens the demo trip, made only from the student's own savannah
// material (words from their journal, photos from app/public/demo/, kept out of git). ?demo=new makes it again.
import { makeTrip, makeFragment } from '../model/records.js';
import * as db from '../store/db.js';
import { saveFragment } from '../store/save.js';
import { sealDue } from '../store/seal.js';

const TZ = 120; // South Africa, UTC+2
const at = (day, hh, mm) => `2026-11-${String(day).padStart(2, '0')}T${String(hh - 2).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00.000Z`;

const DEMO_VERSION = 2;   // 2: the student's own savannah moment and photos, no sample words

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
  const [sunset, zebras, skyPhoto] = await Promise.all(['sunset.jpg', 'zebras.jpg', 'sky.jpg'].map(photo));
  // the student's own words and photos (docs/develop/samples/); nothing here is invented
  const F = [
    sunset && { type: 'image', imageKind: 'scene', file: sunset, place: river, time: at(12, 18, 15) },
    { type: 'reflection', text: 'swallowing a red sun every day taught me about myself. i don’t know how or why i’m here but i can find meaning in a sundowning savannah because among this low-lying terrain i am untamed, i am changed, i am changing. i am changing, in the evening light.', place: river, time: at(12, 18, 20) },
    { type: 'quote', text: 'i am changing, in the evening light.', speaker: 'E.', place: river, time: at(12, 18, 30) },
    { type: 'sense', senseKind: 'temperature', text: 'hot', place: river, time: at(12, 18, 35) },
    { type: 'sense', senseKind: 'smell', text: 'fresh grass', place: river, time: at(12, 18, 40) },
    zebras && { type: 'image', imageKind: 'scene', file: zebras, place: plain, time: at(13, 7, 50) },
    skyPhoto && { type: 'image', imageKind: 'scene', file: skyPhoto, place: sky, time: at(14, 12, 40) },
  ].filter(Boolean);
  for (const f of F) await saveFragment(makeFragment({ tripId: trip.id, tzOffsetMinutes: TZ, ...f }));
  await sealDue(trip.id, { quietAll: true });
  return trip;
}
