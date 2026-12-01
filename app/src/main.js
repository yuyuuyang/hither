import './fonts.js';
import './style.css';
import { startApp } from './ui/app.js';

// Home with the trip list, "Start a new trip" and the trip page (ticket 02).
// Trips are stored on the phone in IndexedDB (src/store/db.js).
// Development only: ?demo adds a demo trip (src/dev/demo.js) and opens it.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('demo')) {
  import('./dev/demo.js').then(async ({ addDemoTrip }) => {
    const trip = await addDemoTrip();
    history.replaceState(null, '', `${location.pathname}#/trip/${encodeURIComponent(trip.id)}`);
    startApp(document.getElementById('app'));
  });
} else {
  startApp(document.getElementById('app'));
}

// Build check: three.js and the papercraft kit are bundled from local files
// (spec R30). They are loaded as a separate chunk so the home screen stays
// light; later tickets load them only when a card is opened.
// Open the page with ?kitcheck to confirm they load (see README).
if (new URLSearchParams(location.search).has('kitcheck')) {
  import('./kit-check.js').then(({ kitCheck }) => {
    const result = kitCheck();
    console.log('[kitcheck]', result);
    document.body.dataset.kitcheck = result.ok ? 'ok' : 'failed';
  });
}
