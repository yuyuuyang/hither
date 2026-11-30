---
status: accepted, amended by 0004 (text and images are sent to an AI model; everything is still stored only on the phone)
---

# Mobile web app, everything stays on the device

v1 is a phone-sized web app opened from a link (and addable to the home screen), with no accounts and no server: **Fragments**, **Moments** and **Keepsakes** are stored only in the phone's browser. Capturing during a trip needs a phone's camera, microphone and location; a web app is the only option buildable in a day that testers can open without installing anything, and keeping data on the device keeps the no-logins rule and keeps private reflections private.

## Considered Options

- Native iOS or Android app: better camera and location, too slow to build and hard for testers to install. A native iOS version is planned as a later, final stage, after v1 is tested.
- Desktop web app: easiest to build, but cannot be used to capture during a trip.

## Consequences

- No syncing, backup or sharing. Losing or replacing the phone, or clearing the browser's data, loses the trip.
- Browsers can delete stored data for sites that go unused for a while (Safari on iPhone is the strictest). Adding the app to the home screen reduces this risk; v1 accepts it, and a real release would need export or backup.
- Photos and sounds take space on the phone; v1 keeps them small.
- Testers use the app on their own phones, or in a phone-sized browser window.
