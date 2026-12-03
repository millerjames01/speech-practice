# Conversation Trainer — Catalan

A local, single-user web app for practising spoken Catalan. Each unit moves from
listening, to scripted speaking, to open conversation.

Its defining trait is **strictness**: it never charitably guesses what you meant.
Wrong words always fail, in code. Shaky pronunciation is flagged separately, and
when the app is not sure, it says *unclear* rather than guessing in your favour.

Everything runs in the browser. No backend, no database, no accounts.

## Setup

```bash
npm install
npm run dev          # http://localhost:5173
```

Open Settings and paste your keys:

| Key | Used for |
| --- | --- |
| ElevenLabs | Text-to-speech, Scribe transcription, forced alignment |
| Text LLM | Free-form counterpart replies and the correction report |

Pick **OpenRouter** (BYOK) or **Anthropic** (direct) as the LLM provider.

Keys are held in a module-level variable for the life of the page. They are
never written to `.env`, `localStorage`, logs or the audio cache. The "remember
for this tab" checkbox — off by default — copies them to `sessionStorage`, which
dies with the tab.

If a call is blocked by CORS, tick **route calls through the dev proxy** in
Settings. That uses the Vite dev-server proxy in `vite.config.ts`; it is still
not a real backend.

Before practising, replace the `REPLACE_WITH_VOICE_ID` placeholders in
`curriculum.json` and in each file under `units/` with ElevenLabs voice ids.

## Speedrun mode — Castellano → Català

**Use it:** https://trainer.jimmiller.dev/#speedrun (behind the Homestead login)

- **Moving from the old address.** It used to live at
  `millerjames01.github.io/speech-practice/`. The new address starts empty: on
  each device, open the old one → *Sync devices* → put the progress in a link,
  then open or paste that link at the new address. Reinstall the home-screen
  app from the new address.

- **Install it.** On iPhone: open the link in Safari → Share → *Add to Home
  Screen*. On Android: Chrome menu → *Install app*. It opens full-screen.
- **Offline.** After the first visit everything works without a connection:
  lessons, checking, Today, progress, export. ElevenLabs needs a connection,
  except for lines already played, which are cached.
- **A Catalan voice.** Without ElevenLabs, audio uses the browser's voices,
  which come from the device, so quality varies a lot. The app picks the best
  Catalan voice it finds (Edge's natural voices, then Apple Premium/Enhanced,
  then Google, then the compact default), offers a *Voice* picker at the bottom
  of the map when there is more than one, and shows a tip for your platform
  when only a basic voice is available.
  - Mac (Chrome or Safari): System Settings → Accessibility → Spoken Content →
    System voice → Manage Voices… → Catalan → Montse (Enhanced or Premium),
    then quit and reopen the browser. Chrome has no Catalan voice of its own;
    it uses these.
  - iPhone/iPad: Settings → Accessibility → Spoken Content → Voices → Catalan →
    Montse (Enhanced or Premium).
  - Any desktop: Microsoft Edge streams natural Catalan voices (Joana, Enric)
    for free, the best option short of ElevenLabs.
  - Android: Settings → Text-to-speech → Speech services by Google → install
    Català.
- **Automatic sync through Homestead.** At trainer.jimmiller.dev, progress
  syncs by itself: on opening the app, on coming back to it, and a few seconds
  after each answer. Each device keeps one snapshot on Homestead
  (`progress/<device id>` in the `trainer` app) and merges the others' with the
  same newest-answer-wins rule as sync codes, so devices converge whatever the
  order and nothing overwrites anything. Preferences stay per device. The
  status line under the map's buttons and *Sync devices → Automatic* say when
  it last synced; offline, it waits; signed out, it says to reload. Anywhere
  else (localhost, the old GitHub Pages copy) it stays off. Code:
  `src/speedrun/cloud.ts`.
- **Backups and restore stay.** *Export progress* downloads a file; *Import
  progress* replaces this device's progress with one. With automatic sync on,
  your other devices' progress merges back in at the next sync, so a restore
  or reset only ever changes this device.
- **Sync between phone and PC, no account.** *Sync devices* (bottom of the
  map) → *Get sync code* on one device shows a code like `AU4-DFN-HWN`; type it
  under *Receive* on the other. Progress merges — for each item the newest
  answer wins — so sync once in each direction to make both identical. Codes
  live for 24 hours on [dpaste.com](https://dpaste.com), a free public paste
  service that allows browser requests; they hold only lesson ids, scores and
  review dates.
  - *Offline or without a third party:* the same panel can put the progress
    inside a link instead. Send it however you like (AirDrop, Messages, Notes)
    and open it, or paste it, on the other device. On iPhone a link may open
    in Safari rather than the home-screen app, which keeps separate storage;
    paste it into the app there.
- **Backups.** *Export progress* saves a file; *Import progress* replaces
  this device's progress with one.
- **Deploys automatically** from `main` (`.github/workflows/deploy.yml`: test,
  build, publish to a Cloudflare Worker, check it is not public).


A second, written mode for Castellano speakers: a speedrun to C1 built on the
80/20 rule. It skips topic word lists (no fruit, animals, weather or jobs) and
drills the small set of words and patterns that make up most of real speech:
the core verbs in every tense, weak pronouns, function words, connectors and
the most frequent nouns and adverbs. Open it with **Speedrun** in the
header, or go to `/#speedrun`. It needs no keys.

**103 bite-sized lessons**, about five minutes each:

| Level | Lessons | Focus |
| --- | --- | --- |
| A2 | 34 | conversation glue, core nouns, cognate rules, gender flips, ser/estar/tenir, the -ar/-re/-ir families, fer/anar/poder/voler/saber/venir/dir/veure, both pasts, imperfect, future, haver de / cal, imperative |
| B1 | 30 | weak pronouns (el, li, en, hi, ho and their pairs), anar-se'n, conditional, present subjunctive, por/para, core verb forms, tot/mateix/algun, frequent prepositions, Castilianisms, verbs that diverge |
| B2 | 21 | imperfect subjunctive, si-clauses, compound moods, deure, periphrases, Castellano *lo*, en + infinitive, prepositions that drop or change, idiomatic verbs |
| C1 | 18 | passat simple, formal register, el qual, pronoun clusters and dislocation, high-frequency adverbs, common idioms, subtle Castilianisms, academic writing |

Each lesson is a short concept note with clickable conjugation tables, then
10–14 Castellano sentences to type in Catalan. A miss goes back into the queue
three items later, so every lesson ends on the right answer; the score counts
first tries only. Lessons record a best time and first-try accuracy.

**Daily practice: Today and lesson reviews.** Every item you meet enters a
spaced-repetition ladder (`src/speedrun/srs.ts`): a first-try hit moves it to
the next interval (1, 3, 7, 14, 30, 60 days; gaps of a week or more get ±15%
jitter so a lesson's items drift apart), a miss sends it back to tomorrow.
*Today* takes the weakest due items first (days overdue + 3 × lapses, capped at
30), interleaved so neighbours come from different lessons, plus a few early
items; then it offers the next lesson, or another review round when more than
30 are due. *Review this lesson* (on a finished lesson's page) runs everything
of that lesson that is due, topped up with its weakest items. Items shown early
never get pushed further out by a hit, and re-running a lesson for time
doesn't either.

**Progress: one source of truth.** Stars, level percentages and due counts are
all read off the review cards (`src/speedrun/mastery.ts`), so every mode feeds
the same numbers:
- ★ lesson finished · ★★ every item recalled after a week · ★★★ every item
  held at a month. Stars fade when items slip. Counts only include stars that
  are open yet: ★★ opens 4 days after first finishing a lesson and ★★★ after
  25 (the fewest days the review ladder needs), so a new level reads "17/34",
  not "17/102".
- **Perfect runs**: a lesson run with every item right first time earns a
  100% mark on its card and counts in the course overview; it is a badge, not
  another progress bar.
- **Level %** is the headline: how much of the level is held long-term (an
  item earns full credit at the month step).
- **Side-track ratings** use the same A2–C1 scale, so they read against the
  course: *Conjugation* (every form of each level's tenses, credited after two
  right answers in a row in the sprint) and *Vocab* (each level's words,
  credited like lesson items). A rating sits at the first level not yet 80%
  held; the map says whether a track is at or behind your course level.
- **Course overview** (bottom of the map): the hero stays on your current
  level, and this section shows the whole course: lessons, conjugation and
  vocab held per level and overall, plus lessons done, stars, XP and run time.
- **XP** (10 per first-try answer, 2 per retry, 5 per vocab word, 2 per sprint
  form) feeds a daily streak and never moves a level %.

**Side tracks.**
- The *conjugation sprint* is 60 seconds of translation: the Castellano form
  ("nosotros tendremos") to the Catalan one ("tindrem"), over 45 core verbs and
  12 tenses (`speedrun/conjugation/verbs.json`). Each tense opens with the lesson
  that teaches it (present from the start, passat at A2-21, futur at A2-28,
  subjunctive at B1-14, and so on) and each verb with its level: the 19 verbs
  the A2 lessons teach, then 12 everyday verbs at B1, 8 spelling-shift verbs at
  B2 (començar → comencés) and 6 irregular ones at C1. A form counts in the
  rating at the higher of its verb's and its tense's level. Misses come back
  next round; right answers rest 1, 4 and then 10 days; new forms are mixed
  from a working set of the five most common verbs not yet fully seen, across
  every open tense, never the same verb twice running, and due reviews are
  mixed in among them. The
  Catalan forms come from the Softcatalà conjugator (Central variant; other
  standard variants are accepted) and the Castellano from conjugacion.es, via
  `scripts/build-conjugation.py`.
- The *vocab builder* holds 2,000 words (`speedrun/vocab/words.json`) in topic
  sets that follow the certificate exams: 400 at A2, 500 at B1 and B2, 600 at
  C1. No verbs (the sprint has them) and no transparent cognates (the cognate
  rules give those away): different roots, false friends, gender flips. Each
  level's sets unlock when the course reaches that level, and they review on
  their own schedule, separate from Today. *Practice* runs a mixed round of 20
  (due words first, then new ones); tap any unlocked set to practise just that
  set.

**Older progress** converts once, on first open: lessons and cards carry over
unchanged (stars and percentages come straight from them), XP and streak are
backfilled from when each item was last answered, conjugation progress moves
onto the translation sprint's forms (matched by answer; forms from lessons
already at ★★ start with one right answer), and vocab reviews move to the same
word in the topic list when it is still there.

Suggested routine, about 25 minutes a day: press Today, do the new lesson it
offers, then a sprint or a vocab round if you have five minutes more. Skip the new lesson on days when more than 30 items are
due. Don't move on from a level until its boss lesson clears at 90% first try.
Pair it with real Catalan input (TV3/3Cat, podcasts) — this course builds
accurate production of the core; listening hours build the ear.

**Voice answers.** A toggle on the map (shown when the browser has speech
recognition: Chrome and Edge on desktop and Android, Safari where it supports
Catalan) lets you say the answer instead of typing it, in lessons, Today,
lesson reviews and vocab. Tap Speak (or Alt+M) and say it: the words show as
they are heard, and it stops on a pause, or tap Done (or Check). The
recogniser's guesses are all checked and any right one counts. Phones that
never end a recognition by themselves settle within a few seconds of Done,
using what was heard. What is heard shows under the prompt with each word
underlined against the answer (green match, yellow one sound off, grey not
in it); words the recogniser spells differently but that sound the same in
Central Catalan (nadar/nedar, veus/beus, comte/compte) count. As soon as the
whole answer is heard right it turns green and is accepted, no tap needed.

**Listening options** (under Voice; on by default). The mic stays on: one
continuous recognition runs for the whole session, through pauses and from
phrase to phrase (each new phrase just starts a fresh attempt), and it ignores
what it hears while the app itself is speaking. It pauses only when you tap it
off, choose to type, or say nothing for a minute. Nothing is decided while you
speak: every word restarts the clock. After a silence
whose length depends on where the attempt stands, the app decides: right,
0.6 s then accept; right so far but unfinished (thinking), 3 s; a wrong word,
1.5 s, then *Try again*, the words clear and it listens again without a tap
(about a minute per item, then it waits for a tap). Starting the sentence
again ("som professors… som estudiants") is read as a fresh start. With
nothing said yet the mic stays open up to 10 s.

**Auto-start.** With voice answers on, a second toggle starts the mic by
itself one second after each new phrase appears (after the Catalan audio, in
dictation). Tapping the mic starts it at once; Type instead cancels it.
Together with auto-advance, practice runs hands-free.

**Auto-advance.** A toggle on the map: after a perfect answer, Continue counts
down 3 seconds and moves on by itself (replaying the audio stops it). If none is right, the box shows what was heard so you can try again,
correct it, or show the answer. Typing takes over at any time. Recognition is
done by the browser's speech service; the app stores nothing.

**Dictation.** A toggle on the map switches every drill to *hear the Catalan,
write it*: the Castellano stays hidden (one click reveals it), Play and 0.75×
replay sit above the box, and Alt+L / Alt+S replay while typing. The meaning
shows after you answer. It needs a decent voice, so set up ElevenLabs or a
ca-ES system voice first.

Progress lives in `localStorage`.

**Checking.** Words are never forgiven: a wrong, missing or extra word fails.
Spelling is lenient: accents, ç, l·l and hyphens that are off still pass, but
as a *spelling slip* that marks the word. A leading subject pronoun is
accepted, as are pre-2017 diacritics (*sóc, dóna, vénen*) and the long
perifràstic forms (*vàrem, varen*).

**Listening.** Every answer, table cell and core word plays on click, with a
slow option and auto-play after each check (toggle on the map). Audio uses
ElevenLabs with the `narrator` voice from `curriculum.json` when a key is set,
cached like the rest of the app; otherwise it falls back to the browser's
Catalan voice (quality depends on the OS).

**80/20 audit.** `npm run coverage -- path/to/ca_50k.txt` measures the course
against a word-frequency list (one `word count` per line, such as
[FrequencyWords](https://github.com/hermitdave/FrequencyWords)' `ca_50k.txt`,
built from subtitles; not committed). It reports what share of running speech
the course's words cover, which top-ranked words it never uses, and which of
its words are rare. Use it before adding content: a new word should earn its
place by frequency.

**Content.** Lessons live in `speedrun/*.json`, one file per level half,
validated on load by `src/speedrun/schema.ts`. Answers are patterns, so one
line lists every correct phrasing: `(x)` is optional and `[a|b]` picks an
alternative, for example `(Ella) [vaig menjar|he menjat] pa.` The canonical
answer (shown and spoken) drops optional words and takes the first
alternative. Like the units, every file is marked `reviewed: false`: it follows
the IEC norm for Central Catalan but has not been checked by a Catalan speaker
yet, and the app says so.

## The three phases

1. **Guided conversation.** The counterpart's line plays; you see an English cue
   (the target Catalan is behind a toggle, off by default) and record. A turn
   passes only when it matches. After three failures the answer is shown, and
   one clean repeat is still required.
2. **Monologue.** You deliver a longer script in one take, judged per sentence.
   Failed sentences are replayed and redone individually, then the full take
   again. Three passes of fading support: full text, every other sentence
   hidden, then English cues only.
3. **Free form.** Open conversation with the LLM counterpart, in Catalan, on
   theme. Nothing is corrected during the conversation. At the end you get one
   report, grouped by grammar, vocabulary, Castilianisms and pronunciation, with
   playback of the correct version and a slice of your own audio.

## The correction engine

`src/judge/` combines four independent signals, so no single model gets to decide
what you meant:

| Signal | Source | Catches |
| --- | --- | --- |
| Word diff | Scribe transcript vs the turn's `accept` list | Wrong, missing, extra words |
| Alignment loss | `POST /v1/forced-alignment` vs the expected text | Mispronounced *correct* words |
| Word logprob | Scribe, per word | Words it was unsure it heard |
| Language drift | Sampled second Scribe pass with auto-detect | Castilian accent, code-switching |

Scribe answers *what did you say*; forced alignment answers *how well did your
audio match what you should have said*. Both calls run in parallel per attempt.

**The hard floor lives in code.** `applyHardFloor` in `src/judge/index.ts` fails
any wrong, missing or extra word whatever the judge said, and refuses a
vocabulary verdict on a word that was right. Judges decide pronunciation; they
never forgive vocabulary. Verdicts below the confidence cutoff are shown as
unclear rather than guessed.

### Judges

The shipping judge is the deterministic threshold rule
(`src/judge/threshold.ts`), behind a `WordJudge` interface. `src/judge/jev.ts`
is a stub for the per-word classifier the design calls for; it is **not
registered**, because its endpoint and response shape could not be verified.
Wiring it in means implementing one interface and calling `setJudge` — and
running both side by side is how you answer whether a classifier actually beats
the threshold rule on borderline words.

Every attempt's per-word loss and logprob goes to IndexedDB
(`src/calibration.ts`). Over a few sessions this shows which words you
consistently miss, and gives you real numbers to tune the thresholds in
`src/config.ts` against your own voice and mic.

## The spike

Run this before trusting any pronunciation feedback. It answers whether Scribe
transcribes your Catalan faithfully *including your errors*, whether alignment
loss separates correct words from mispronounced ones, whether per-word logprobs
come back at all, and whether the endpoints are reachable.

```bash
ELEVENLABS_API_KEY=... npm run spike -- ./recordings
```

`./recordings` needs your audio files and an `expected.json`:

```json
[
  { "file": "01.webm",
    "text": "Un quilo de tomàquets, si us plau",
    "deliberateErrors": ["tomàquets"] }
]
```

Record ten sentences including deliberate mistakes and Castilian-sounding
vowels. `deliberateErrors` is what makes the result readable: the script
compares alignment loss on those words against the rest and tells you whether
the two separate. If they do not, pronunciation feedback should degrade to
confidence flags only — and the UI should say so rather than implying a
precision it does not have.

## Units and generation

One JSON file per unit in `units/`, loaded at startup. No audio is committed:
it is generated lazily from the text and cached in IndexedDB, keyed by
`hash(voice + model + text)`, so each scripted line is paid for once and
survives reloads.

`curriculum.json` fixes what each unit teaches — its type, situation, grammar
targets and new vocabulary. Generation only writes the dialogues, monologue and
free-form brief:

```bash
OPENROUTER_API_KEY=... npm run generate -- a1-05
ANTHROPIC_API_KEY=...  npm run generate -- a1-05 --provider anthropic
```

The script sends the unit spec plus every word taught in earlier units, so new
units build on old ones and never introduce vocabulary out of order. Output is
validated against the schema in `scripts/schema.ts`, and invalid output is
**retried, not patched** — a silently repaired unit is how wrong Catalan gets in.

### Review gate

Generated units are written with `reviewed: false`, and the app shows a warning
until you change it. This is not a formality: wrong Catalan in an `accept` list
would actively train errors. **The three A1 units in this repo are hand-written
and also marked `reviewed: false`** — they have not been checked by a Catalan
speaker. Read them before practising them.

Target variety is Central Catalan with a Girona-leaning lexical preference; the
generation prompt forbids Castilianisms explicitly.

## Tests

```bash
npm test     # vitest
npm run build
```

The tests cover the pure logic, which is where the strictness lives: accents are
never stripped (`setanta` fails against `setenta`), the closest `accept` variant
is chosen without forgiving wrong words, the hard floor overrides any judge, and
the unit schema rejects malformed content.

## Known limits

- **STT auto-correction.** Scribe may output the correct word for one you
  mispronounced. Run the spike to find out how much this happens to you; the
  word diff cannot catch what Scribe silently fixes.
- **No true pronunciation scoring.** Alignment loss is a word-level proxy, not
  phoneme grading. It will not reliably separate subtle vowel errors. The UI
  labels these words *unclear*, not *wrong*, for that reason.
- The conversation trainer is desktop Chrome only, with no accounts, no spaced
  repetition and no progress history beyond the calibration data. The speedrun
  works on mobile and keeps its own progress in `localStorage`.
