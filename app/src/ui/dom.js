// Small helpers shared by the screens.

/** Builds an element without innerHTML (keeps the person's text safe). */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c);
  return el;
}

// Object URLs for saved images and sounds on the current screen. They are let
// go when the next screen is drawn, so they do not pile up in memory.
let urls = [];   // made while building the next screen
let shown = [];  // used by the screen on display
export function blobUrl(blob) {
  const url = URL.createObjectURL(blob);
  urls.push(url);
  return url;
}

// Route-leave cleanup. A screen being built registers what must stop when it
// is left (a recording, a listener) with onLeave(fn). The functions run once,
// when the next route starts (leaveScreen, called by the router on every
// hash change, including the browser's back button) or, at the latest, when
// the next screen is drawn.
let leaving = [];   // hooks of the screen on display
let building = [];  // hooks registered while building the next screen
export function onLeave(fn) { building.push(fn); }
/** For a screen already on display (after setScreen): runs fn when it is left. */
export function onLeaveShown(fn) { leaving.push(fn); }
/** Runs fn and returns [its result, the leave hooks it registered], for parts shown over a screen (a sheet). */
export function collectLeave(fn) {
  const saved = building;
  building = [];
  try { return [fn(), building]; } finally { building = saved; }
}

/** Runs the leave hooks of the screen on display. Safe to call more than once. */
export function leaveScreen() {
  const fns = leaving;
  leaving = [];
  for (const fn of fns) {
    try { fn(); } catch (err) { console.error(err); }
  }
}

export function setScreen(root, screen, title) {
  for (const u of shown) URL.revokeObjectURL(u);
  shown = urls;
  urls = [];
  leaveScreen();
  leaving = building;
  building = [];
  root.replaceChildren(screen);
  document.title = title ? `${title} - Hither` : 'Hither';
  const focusTarget = screen.querySelector('[data-autofocus]') || screen.querySelector('h1');
  if (focusTarget && location.hash) {
    if (focusTarget.tagName === 'H1') focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus();
  }
}

/**
 * Puts text into a live region (role="status") a moment after the screen is
 * drawn. Screen readers announce changes to a live region that is already on
 * the page, not text that arrives with it, and they first read the focused
 * heading. The text is set after a short pause so it is announced.
 */
export function announceLater(el, text, ms = 400) {
  if (!text) return;
  setTimeout(() => { if (el.isConnected) el.textContent = text; }, ms);
}

export const go = (hash) => { location.hash = hash; };
/** Goes to a screen without leaving the current one in the back history. */
export const replaceWith = (hash) => { location.replace(`#${hash}`); };

export function count(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
