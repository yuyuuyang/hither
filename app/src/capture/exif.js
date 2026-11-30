// A tiny reader for the date and GPS position inside a JPEG photo (spec R4).
//
// Photos store this in an "EXIF" block near the start of the file. We only
// need four things from it, so this is a small hand-written reader instead of
// a library. It never throws: anything it cannot read comes back as null.
//
// Note: iPhones often remove the GPS position when a photo is picked in a
// browser, so `lat` and `lng` are frequently null even for phone photos.
// No browser code in here, so it can be tested with Node.

const TAG_EXIF_IFD = 0x8769;
const TAG_GPS_IFD = 0x8825;
const TAG_DATETIME = 0x0132;
const TAG_DATETIME_ORIGINAL = 0x9003;
const TAG_DATETIME_DIGITIZED = 0x9004;
const TAG_OFFSET_TIME_ORIGINAL = 0x9011;
const TAG_GPS_LAT_REF = 0x0001;
const TAG_GPS_LAT = 0x0002;
const TAG_GPS_LNG_REF = 0x0003;
const TAG_GPS_LNG = 0x0004;

const TYPE_SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

/**
 * Reads the date and position from the start of a JPEG file.
 * @param {ArrayBuffer} buffer The first part of the file (128 KB is plenty).
 * @returns {{time: string|null, lat: number|null, lng: number|null}}
 *   `time` is an ISO string. When the photo has no time zone, its clock time
 *   is read as the phone's own time zone.
 */
export function readExif(buffer) {
  const empty = { time: null, lat: null, lng: null };
  try {
    const tiff = findTiff(new DataView(buffer));
    return tiff ? readTiff(tiff) : empty;
  } catch {
    return empty;
  }
}

function findTiff(view) {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null; // not a JPEG
  let pos = 2;
  while (pos + 4 <= view.byteLength) {
    if (view.getUint8(pos) !== 0xff) return null;
    const marker = view.getUint8(pos + 1);
    if (marker === 0xda || marker === 0xd9) return null; // image data starts: no EXIF
    const length = view.getUint16(pos + 2);
    if (marker === 0xe1 && pos + 10 <= view.byteLength) {
      // "Exif\0\0"
      if (view.getUint32(pos + 4) === 0x45786966 && view.getUint16(pos + 8) === 0) {
        const start = pos + 10;
        const end = Math.min(view.byteLength, pos + 2 + length);
        return new DataView(view.buffer, view.byteOffset + start, end - start);
      }
    }
    pos += 2 + length;
  }
  return null;
}

function readTiff(t) {
  const order = t.getUint16(0);
  if (order !== 0x4949 && order !== 0x4d4d) return { time: null, lat: null, lng: null };
  const le = order === 0x4949; // "II" is little-endian, "MM" big-endian
  if (t.getUint16(2, le) !== 42) return { time: null, lat: null, lng: null };

  const ifd0 = readIfd(t, t.getUint32(4, le), le);
  const exif = ifd0[TAG_EXIF_IFD] != null ? readIfd(t, ifd0[TAG_EXIF_IFD], le) : {};
  const gps = ifd0[TAG_GPS_IFD] != null ? readIfd(t, ifd0[TAG_GPS_IFD], le) : {};

  const dateText = exif[TAG_DATETIME_ORIGINAL] || exif[TAG_DATETIME_DIGITIZED] || ifd0[TAG_DATETIME] || null;
  const time = parseExifDate(dateText, exif[TAG_OFFSET_TIME_ORIGINAL]);

  let lat = toDegrees(gps[TAG_GPS_LAT]);
  let lng = toDegrees(gps[TAG_GPS_LNG]);
  if (lat != null && /^S/i.test(gps[TAG_GPS_LAT_REF] || '')) lat = -lat;
  if (lng != null && /^W/i.test(gps[TAG_GPS_LNG_REF] || '')) lng = -lng;
  const valid = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  return { time, lat: valid ? lat : null, lng: valid ? lng : null };
}

/** Reads one directory of tags into {tag: value}. Only the types we need. */
function readIfd(t, offset, le) {
  const out = {};
  if (!offset || offset + 2 > t.byteLength) return out;
  const count = t.getUint16(offset, le);
  for (let i = 0; i < count; i++) {
    const entry = offset + 2 + i * 12;
    if (entry + 12 > t.byteLength) break;
    const tag = t.getUint16(entry, le);
    const type = t.getUint16(entry + 2, le);
    const n = t.getUint32(entry + 4, le);
    const size = (TYPE_SIZES[type] || 0) * n;
    if (!size) continue;
    const at = size <= 4 ? entry + 8 : t.getUint32(entry + 8, le);
    if (at + size > t.byteLength) continue;
    if (type === 2) {
      let s = '';
      for (let k = 0; k < n; k++) {
        const c = t.getUint8(at + k);
        if (c === 0) break;
        s += String.fromCharCode(c);
      }
      out[tag] = s.trim();
    } else if (type === 5 || type === 10) {
      const vals = [];
      for (let k = 0; k < n; k++) {
        const num = type === 5 ? t.getUint32(at + k * 8, le) : t.getInt32(at + k * 8, le);
        const den = type === 5 ? t.getUint32(at + k * 8 + 4, le) : t.getInt32(at + k * 8 + 4, le);
        vals.push(den ? num / den : NaN);
      }
      out[tag] = vals;
    } else if (type === 4) {
      out[tag] = t.getUint32(at, le);
    } else if (type === 3) {
      out[tag] = t.getUint16(at, le);
    }
  }
  return out;
}

function toDegrees(v) {
  if (!Array.isArray(v) || v.length < 1 || !v.every(Number.isFinite)) return null;
  const [d, m = 0, s = 0] = v;
  return d + m / 60 + s / 3600;
}

/**
 * "2026:04:03 14:05:09" (+ optional "+09:00") to an ISO string, or null.
 * Exported for tests.
 */
export function parseExifDate(text, offset) {
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(text || '');
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m.map(Number);
  if (y < 1990 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  let date;
  if (/^[+-]\d{2}:\d{2}$/.test(offset || '')) {
    const pad = (x) => String(x).padStart(2, '0');
    date = new Date(`${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(s)}${offset}`);
  } else {
    date = new Date(y, mo - 1, d, h, mi, s);
  }
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
