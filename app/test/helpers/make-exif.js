// Builds a tiny JPEG header with an EXIF block, for tests (and the browser check).
// Not shipped with the app.

/**
 * @param {object} o
 * @param {string} [o.date] "YYYY:MM:DD HH:MM:SS"
 * @param {string} [o.offset] "+09:00", written as OffsetTimeOriginal
 * @param {string} [o.offsetTime] "+09:00", written as OffsetTime (the general zone tag)
 * @param {number} [o.lat] decimal degrees (negative = south)
 * @param {number} [o.lng] decimal degrees (negative = west)
 * @param {boolean} [o.bigEndian]
 * @returns {Uint8Array} SOI + APP1(EXIF). Append the rest of a JPEG after it.
 */
export function makeExifHeader({ date, offset, offsetTime, lat, lng, bigEndian = false } = {}) {
  const le = !bigEndian;
  const tiff = new DataView(new ArrayBuffer(1024));
  let end = 8;
  const alloc = (n) => { const at = end; end += n + (n % 2); return at; };
  tiff.setUint16(0, le ? 0x4949 : 0x4d4d);
  tiff.setUint16(2, 42, le);
  tiff.setUint32(4, 8, le);

  const ascii = (s) => { const at = alloc(s.length + 1); [...s].forEach((c, i) => tiff.setUint8(at + i, c.charCodeAt(0))); tiff.setUint8(at + s.length, 0); return at; };
  const rationals = (vals) => { const at = alloc(vals.length * 8); vals.forEach((v, i) => { tiff.setUint32(at + i * 8, Math.round(v * 10000), le); tiff.setUint32(at + i * 8 + 4, 10000, le); }); return at; };

  // Write an IFD: entries = [tag, type, count, valueOrOffset, inline?]
  const writeIfd = (at, entries) => {
    tiff.setUint16(at, entries.length, le);
    entries.forEach(([tag, type, count, value, inline], i) => {
      const e = at + 2 + i * 12;
      tiff.setUint16(e, tag, le); tiff.setUint16(e + 2, type, le); tiff.setUint32(e + 4, count, le);
      if (inline === 'ascii') [...value].forEach((c, k) => tiff.setUint8(e + 8 + k, c.charCodeAt(0)));
      else tiff.setUint32(e + 8, value, le);
    });
    tiff.setUint32(at + 2 + entries.length * 12, 0, le);
  };
  const ifdSize = (n) => 2 + n * 12 + 4;

  const hasGps = Number.isFinite(lat) && Number.isFinite(lng);
  const ifd0Count = (date ? 1 : 0) + (hasGps ? 1 : 0);
  const ifd0 = alloc(ifdSize(ifd0Count));
  const ifd0Entries = [];
  if (date) {
    const exifEntries = [];
    const exif = alloc(ifdSize(1 + (offset ? 1 : 0) + (offsetTime ? 1 : 0)));
    exifEntries.push([0x9003, 2, 20, ascii(date)]);
    if (offsetTime) exifEntries.push([0x9010, 2, 7, ascii(offsetTime)]);
    if (offset) exifEntries.push([0x9011, 2, 7, ascii(offset)]);
    writeIfd(exif, exifEntries);
    ifd0Entries.push([0x8769, 4, 1, exif]);
  }
  if (hasGps) {
    const gps = alloc(ifdSize(4));
    const dms = (v) => { const a = Math.abs(v); const d = Math.floor(a); const m = Math.floor((a - d) * 60); return [d, m, (a - d - m / 60) * 3600]; };
    writeIfd(gps, [
      [1, 2, 2, lat < 0 ? 'S' : 'N', 'ascii'],
      [2, 5, 3, rationals(dms(lat))],
      [3, 2, 2, lng < 0 ? 'W' : 'E', 'ascii'],
      [4, 5, 3, rationals(dms(lng))],
    ]);
    ifd0Entries.push([0x8825, 4, 1, gps]);
  }
  writeIfd(ifd0, ifd0Entries);

  const tiffBytes = new Uint8Array(tiff.buffer, 0, end);
  const out = new Uint8Array(2 + 2 + 2 + 6 + tiffBytes.length);
  const v = new DataView(out.buffer);
  v.setUint16(0, 0xffd8);
  v.setUint16(2, 0xffe1);
  v.setUint16(4, 2 + 6 + tiffBytes.length);
  out.set([0x45, 0x78, 0x69, 0x66, 0, 0], 6);
  out.set(tiffBytes, 12);
  return out;
}
