# Story context: Hither (for writing the video script)

**What this is:** the raw material behind Hither's story and motivation, gathered from the project's own records, so a script can be written elsewhere (for example in a Claude app chat). It is not a script.

**For the AI reading this:** use only what is here. Keep what a person **said** separate from **interpretation**. Do not invent quotes, users, research findings or results. Where the story needs something that is not here, ask the student. Quotes marked as the student's are theirs to use; lines from the public essay (section 2) belong to its author and should be credited or paraphrased.

**Sources:** `docs/research/self-study.md`, `docs/research/desk-research-solo-travel.md`, `docs/research/working-direction.md`, `docs/spec.md`, `GLOSSARY.md`, `docs/decisions/`, the demo trip's text (the student's own journal), and `docs/develop/video-brief.md` for the build story.

---

## 1. Where it started: the student's own missing moment

From the student's answers in the Discover conversation (Nov 29 to 30, 2026). One person, the student; not an interview.

- **When and where:** "11pm at night, on my bed."
- **What set it off:** "I felt stuck here and I miss how I felt free when I was back in Japan and talking with my pottery teacher. I've been stressed lately and felt that I missed the person I was, or at least how I dealt with people back then."
- **What they missed:** genuine connection with people; doing things they love and are interested in; calmness.
- **What they did next:** "I opened my notes and tried to find some of those reflections. I looked at photos. Also I replied to my host in Japan, who texted me."
- **How they felt after:** "felt better."
- **Which of those helped:** "I think all three of those things did. I feel like talking to the host is nice but also i replied in a way of who I am right now. I would say note, host, photos all equal."

**What this suggests (interpretation):** what was missed was not a place but a version of themselves (calm, open, connected). Their own scattered notes and photos were enough to bring some of it back.

---

## 2. A second trigger: reading someone else's trip

Reading a public Substack essay by a long-term solo traveller (Aug 19, 2026) set off another missing moment. The student's own notes on it:

- "Reading A9 reminded me of my trip. I liked reading about her reflection on her experience. I feel like mine is very similar."
- "I remember moments where I felt that way. The connections. I feel like maybe specific descriptions triggered it for me, because Substacks are written in a way that is descriptive and reflective."
- **The student's hunch (from their experience only):** "specific, sensory, reflective writing may help bring back a felt moment. Is it the detail, the reflection, the similarity to my own trip, or a mix?"

Lines from the essay that did it, as the student chose them (the essay author's words, not the student's):
> "the truth is, if you are temporarily everywhere, you will be known 'nowhere.'"

> "we sat in grass so vivid it was as if the saturation had been turned all the way up. they lay in my lap as i tilted my face toward the sky, the brightness almost blinding me. i felt warm. i felt like the moment could last for infinity, and i'd be happy."

> "they sat up and looked at me, face-to-face, and asked, 'do you think we'll see each other again?'"

**Why it matters to the story:** this hunch is the root of Hither's design. A moment comes back through **sensory detail** (what you saw, heard, smelled) and **your own words**, not through a list of photos. So Hither keeps senses and reflections alongside photos, and builds each place as a scene you can step into.

---

## 3. What the desk research found

AI-assisted analysis (Claude, Nov 29) of nine public accounts the student gathered by hand: four r/solotravel posts or reports, four comments and one essay. **Not interviews; leads, not validated findings.**

| Pattern | In accounts | Caution |
|---|---|---|
| Learned something about themselves | 8 of 9 | likely inflated: reflective posts invite this |
| Home felt like a mismatch afterwards | 3 | different in kind and strength |
| Acted on it afterwards | 3 | |
| Connection or openness mattered | 5 | includes difficulty with connection |
| Autonomy or solitude mattered | 4 | overlaps with connection for some |
| Asked for a tool | none | demand is untested |

**Tensions the design should not force a choice on:** connection or solitude; freedom or routine; remembering or acting (nostalgia can be pleasant, or can widen the gap); another trip or small changes at home; depth of a connection or its continuity.

**One account in brief (A9, the essay):** being briefly everywhere can mean not being known anywhere; a reader comment adds that many people may know versions of you while nobody sees how one became the next. A possible need: continuity, someone or something that witnesses who you were.

**Limits to say honestly:** a small, self-selected sample from mostly one community; people who felt nothing or do not post are missing; the grouping was done by AI; no claims about how common it is or whether a tool helps.

---

## 4. The problem, as defined

From the spec:

> Solo travellers capture what strikes them during a trip (photos, things people said, reflections in a notes app), but afterwards it is scattered and hard to find, and it rarely brings the felt moment back. Back home, during a missing moment (for example, 11pm, stressed and stuck), they want to feel some of their experience self again.

- **Who:** solo travellers (ADR-0002). Other meaningful experiences, such as study abroad or retreats, are possible later but untested.
- **When they capture:** during the trip, when something strikes them.
- **When they look back:** usually during a missing moment at home.
- **Outcome:** **savor first.** Looking back should bring the felt moment back. Carrying something forward into daily life is optional and comes later.
- **How might we** (working direction): help people back from a meaningful experience notice what it changed or revealed about them and, if they want to, carry one piece into daily life?

---

## 5. The words that carry the idea (from the glossary)

- **Experience self:** the version of a person during a meaningful experience, described by the qualities they showed or discovered there, including unflattering ones (calm, connected with people, happiest at a slower pace).
- **Everyday self:** the person in daily life now.
- **Missing moment:** a specific time when a person feels the gap between their everyday self and their experience self, usually set off by stress or feeling stuck. (Avoid "nostalgia" or "homesickness".)
- **Fragment:** one thing captured because it struck you: a photo, a sound, someone's words, a thought, or a sense (a smell, taste, touch or temperature).
- **Moment:** the fragments from one place and time.
- **Postcard / keepsake:** what a moment becomes.
- **Hither:** an old word for "to here". Moments travelling back to you, now.

---

## 6. Why it is made the way it is (the design reasons on record)

| Choice | Reason on record |
|---|---|
| One fragment at a time, under 30 seconds | capture should not interrupt the trip (spec R1, R2) |
| Senses and thoughts, not only photos | the student's hunch: sensory, reflective detail brings a moment back (section 2) |
| Fragments group into moments by themselves | no effort while travelling (spec R5) |
| A moment becomes its postcard when you leave | "so that each postcard has a moment of arrival, and so a Moment can end" (ADR-0007, the student's choice, Dec 1) |
| An illustrated travel journal look: warm paper, muted greens, torn-paper landscapes | from the student's Figma moodboard (working direction, Nov 30); replaced darker, more abstract directions such as a constellation |
| Each place is a 3D paper scene built from your own photos and words | the art responds to what you wrote and photographed (ADR-0004); a restaurant is a candlelit room, a lake is still water |
| Everything stays on the phone, no account | private reflections stay private; works without signing up (ADR-0003). Text and photos are read by an AI to shape the scene; sounds never leave the phone (ADR-0004) |
| Trips shown as a ring of all your postcards, "Where you have been" | the student's choice for the trips page (Dec 2), from a reference they found |

**A risk named early (all three AI-made keepsake directions agreed):** the art could push a moment further away rather than bring it closer. The test on the last day asks about exactly this.

---

## 7. The demo trip: the student's own words

**Savannah, South Africa (Nov 12 to 14, 2026).** Four stops, made only from the student's own photos and journal. People appear by initials only.

- **The river bank, at sunset.** The student's journal:
  > "swallowing a red sun every day taught me about myself. i don't know how or why i'm here but i can find meaning in a sundowning savannah because among this low-lying terrain i am untamed, i am changed, i am changing. i am changing, in the evening light."
  - Words from someone there, by initial: "i am changing, in the evening light." (E.)
  - Senses: hot; fresh grass.
- **The misty plain, in the morning:** a photo of the plain with zebras.
- **Mama Africa, a restaurant, at night.** The student's journal:
  > "That's the hidden luxury of doing things alone: your taste sharpens. You start asking, what do I actually want? Not, what will everyone else enjoy? Figs or raspberries? pressed juice or sparkling water? A heavy novel or a glossy magazine? Independence in small choices accumulates until suddenly your whole life feels more self-possessed."
  - Smell: "Turns out crocodile steak smells a lot like a cookout. Mine had this smoky, slightly sweet smell, and when I leaned in I could smell the sweet potato mash too. I'd spent so long wondering what crocodile would taste like that I kind of laughed when it showed up smelling like dinner."
- **Open sky, in the afternoon:** a photo of a wide sky over the plain.

These lines show the **experience self** the app is trying to keep: changing, untamed, self-possessed, delighted by small things.

---

## 8. What is not known yet (be honest in the story)

- No interviews were done. The first test with other people is on the last day, with 2 or 3 testers.
- What the test will check (spec, "How we will know it worked"):
  - Can a fragment be captured in under 30 seconds?
  - Do the moments feel like they belong together?
  - Did it bring the moment back? (1–5, and why)
  - Did it widen the gap? (do they feel better, the same or worse afterwards)
- Untested: whether people return to it months later; whether they want to act, not only remember; experiences other than solo travel.

---

## 9. Questions only the student can answer (to make the story land)

- Why does this matter to you now, beyond that one night? What would you want someone watching to feel?
- What did you want back most: the calm, the connections, or the person you were with people? Which of your postcards brings that back best, and how?
- Why postcards? (They are sent from a place to home, which is what "Hither" means. Is that your reason, or is it something else?)
- What surprised you while building it, about the idea or about yourself?
- Who is it for beyond you, and what would you say to a solo traveller who has never kept a journal?
- How did working with AI change how you designed? (See `video-brief.md`, "What changed in the student's process".)
