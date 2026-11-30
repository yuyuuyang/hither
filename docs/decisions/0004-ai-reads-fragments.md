---
status: accepted
amends: 0003
---

# AI reads text and image fragments to shape their visuals

Text **Fragments** (reflections, quotes, **Sense notes**) and image **Fragments** (scenes and objects) are sent to an AI model, which returns visual settings (for example mood, warmth, energy and the **Conditions** it finds), a short description of each image, and any place or date written on an object. The visual is still drawn on the phone from those settings. This replaces ADR-0003's "nothing leaves the device" for text and images: sounds never leave the phone, and nothing is stored off the phone. The student wants the art to respond to what was written and photographed, which fixed on-device rules cannot read.

## Considered Options

- Fixed on-device rules only (ADR-0003 as is): private and offline, but cannot read meaning.
- Text only: keeps photos private, but loses image descriptions and place or date read from tickets.
- AI image generation: slow, costly, generic-looking, and replaces the person's own material.

## Consequences

- A small server function holds the AI key and forwards requests; the app never contains the key. The student pays the AI cost; people using the app do not.
- Images are shrunk on the phone before sending.
- Photos can show other people. Any image can be marked "Keep this one private": it is never sent and uses on-device colours only.
- The app says what leaves the phone before the first send; testers are told before testing.
- Place or date read from an object is only a suggestion the person confirms.
- Image descriptions also serve as alt text for screen readers.
- Without a connection, visuals use on-device fallback settings and update once read; results are saved and never recalculated.
- The person can correct what the AI read (part of curating).
- **Replies** are not sent to the AI.
- Amended 2026-11-30: when a moment has a place name but no map point, the place name alone (never photos or words) may be sent to look up its approximate coordinates, shown as a suggestion the person confirms.
- Later list: cutting objects out of their background.
- Still no accounts, logins or payments for people using the app.
