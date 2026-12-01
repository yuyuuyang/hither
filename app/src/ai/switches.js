// Switches for trying things on this phone (kept on the phone only).
//   ?pieces=custom   the AI may also draw one new paper piece per fragment (on-the-fly pieces)
//   ?pieces=library  only the drawn library of pieces (the default)
const KEY = 'hither-pieces';
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('pieces');
try { if (asked === 'custom' || asked === 'library') localStorage.setItem(KEY, asked); } catch { /* private mode */ }
export function customPieces() { try { return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === 'custom'; } catch { return asked === 'custom'; } }
