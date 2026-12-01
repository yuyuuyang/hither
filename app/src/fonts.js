// The type: EB Garamond for text, Cormorant Garamond for big titles (after the journal prototype).
// Bundled with the app (latin only), so they work offline. ?font=old switches back to Georgia to compare
// (remembered on this phone, so the scene page follows); ?font=new switches again.
import '@fontsource/eb-garamond/latin-400.css';
import '@fontsource/eb-garamond/latin-400-italic.css';
import '@fontsource/eb-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-400.css';          // titles at the regular weight: thin, as in the journal prototype
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@fontsource/jost/latin-200.css';                         // action buttons: Jost ExtraLight
import '@fontsource/jost/latin-300.css';                         // the fan cards' labels: Jost Light

const asked = new URLSearchParams(location.search).get('font');
try { if (asked === 'old' || asked === 'new') localStorage.setItem('hither-font', asked); } catch { /* private mode: this page only */ }
let chosen = asked;
try { chosen = chosen || localStorage.getItem('hither-font'); } catch { /* ignore */ }
export const OLD_FONT = chosen === 'old';
if (OLD_FONT) document.documentElement.dataset.font = 'old';

/** The family names to use in canvas and SVG text. */
export const TEXT_FONT = OLD_FONT ? 'Georgia, serif' : '"EB Garamond", Georgia, serif';
export const TITLE_FONT = OLD_FONT ? 'Georgia, serif' : '"Cormorant Garamond", "EB Garamond", Georgia, serif';
/** Waits until the fonts are ready (for text drawn into a canvas, which cannot swap fonts later). */
export const fontsReady = () => OLD_FONT ? Promise.resolve() : Promise.all(['400 20px "EB Garamond"', 'italic 400 20px "EB Garamond"', '400 20px "Cormorant Garamond"'].map((f) => document.fonts.load(f))).catch(() => {});
