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

export function setScreen(root, screen, title) {
  for (const u of shown) URL.revokeObjectURL(u);
  shown = urls;
  urls = [];
  root.replaceChildren(screen);
  document.title = title ? `${title} - Hither` : 'Hither';
  const focusTarget = screen.querySelector('[data-autofocus]') || screen.querySelector('h1');
  if (focusTarget && location.hash) {
    if (focusTarget.tagName === 'H1') focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus();
  }
}

export const go = (hash) => { location.hash = hash; };
/** Goes to a screen without leaving the current one in the back history. */
export const replaceWith = (hash) => { location.replace(`#${hash}`); };

export function count(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
