# Sonify: handoff notes

Everything a new session (a Claude project, or a new Claude Code session) needs to carry on this work.
Give it this file and the repository. Written at the end of a long Claude Code session; the dates are 2026.

## Who and how

The person builds glitch tools for sound and image, uses Ableton Live 12.2 or newer (so Max 9, scripts inside the device),
and runs workshops. Instructions they gave along the way:

- **Push the web apps to GitHub** (GDinello/sonify, GDinello/databender) and keep their Claude artifacts in step.
  The Max for Live devices stay off GitHub until they are finished and the person is happy with them.
- **Loudness safety comes first.** Generated or decoded sound must never be loud: in the web app the peak is 0.25 and the
  average is capped at -24 dB; devices use soft limiters and fades. Nothing should be able to hurt speakers or ears by mistake.
- **Show drawings before building a new look**, and wait for approval. Call the pictures "drawings", never screenshots, and
  say plainly that a device hasn't run in Live when it hasn't, with one to three things to try.
- Fonts for the web apps: Syne (titles), Instrument Sans (text), DM Mono (numbers). Sonify is green; Databender is blue.
- Plain, short explanations; recommend one option instead of listing many.
- No pull requests unless asked; commits go straight to main.

## The web apps

- **Sonify**: `index.html` in GDinello/sonify, live at https://gdinello.github.io/sonify/. Plays any file's raw bytes as sound
  (like Audacity's raw import): encodings, byte order, channels, offset, rate (default 48000), WAV/MP3 export, waveform and
  paintable spectrogram, select (snaps to zero crossings), stretch x2/x4/x10 and back, crop, cut, extend, glitch effects and
  presets (Pitch madness took Wobble's place, 30 December), Rhythmize (chop and glitch amounts), Generate (with BPM and a Rhythm style), recording with a live view, loop
  all / loop selection, collapsible panels (closed by default), send to and from Databender.
- **Databender**: GDinello/databender, live at https://gdinello.github.io/databender/. The glitch image editor; collapsible
  panels; receives sounds from Sonify and sends pictures back (classic databend round trip through an uncompressed bitmap).
- Both also exist as Claude artifacts (Sonify: f2419591-6814-4378-881f-24d1cb8c222c, Databender:
  00ccab3b-48e6-4696-b262-ca3f6de3e649); the Send buttons only work on GitHub Pages, where both share one address.

## The Max for Live devices (in the project's files, not here)

Since 30 December 2026 they live in the Claude project's shared folder, `/mnt/project-files/max-for-live/`: source, `.amxd` files and
`NOTES.md`, which has the latest state. The final versions come back here later. Older versions are in this repository's history.

Built from Node scripts with the person's two saved skills, **tidy-max-for-live** (layout tools `tidy.js`, tidy commented
patches, right-angle cords, panel sections) and **max-for-live-audio-effects** (gen~ sound, picture controls, dice, testing).
Each device folder has `src/` (build script, gen~ code, scripts, tests), the `.amxd`, a README and drawings.
Rebuild with `node build.js` (must print `tidy`), test with `node test.js`.

**Sonify Glitch** (audio effect, 560 wide, 67 parameters):
- Eight effects with their own amount bars, all playing together while GLITCH is held: Stutter, Roll, Skip, Stop, Crush,
  Wobble, Rhythm (a live Rhythmize on Live's 16ths; it replaced Delay at the person's request), Freeze.
- An ADVANCED button opens a window (`p advanced` via pcontrol, `window.js`): a tab per effect with 2-6 settings, a Chain tab
  with Cascade (drag the order, a Mix fader each) or Parallel (a mixer: Dry, level and pan each). Pink dots mark changes;
  Reset tab / Reset all.
- Dice set one to three amounts; Dice Every (1/4 to 8 bars) rolls by itself while Auto is on.
- `glitch.genexpr` (all sound), `brain.js` (chain order, Rhythm pattern, dice; turns controls via thispatcher `script send`),
  `face.js` + `common.js` (panel pictures), `window.js`. Hidden pattr keep the order and the pattern.

**Sonify Loader** (instrument, 664 wide): drop any file, its bytes become sound read like the web app, cut into 4-32 slices
played from C1 up; Shot / Gate / Loop / Rhythm (a 16-step beat from the slices while Live plays; Hits, Chop, Glitch, Lock).
`loader.js` reads files, `player.genexpr` plays, `beat.js` makes the pattern, `face.js` draws.

## Where the devices stand

The first try in Live (Glitch, commit f542a28) failed: no pictures and no sound. Both devices were repaired on 30 December 2026
from Max's documentation and the simulation; the repaired versions have not run in Live yet. `NOTES.md` in the project's folder
has the causes, the repairs and what to try next.

Lessons so far for gen~ (also in the skill): functions stand before every Param, History and Data; names first used inside `{ }`
are gone after it; avoid names that are gen~ operators or constants (mix, rate, step, gt, e were renamed); a Param can't be written
to. For picture scripts: never call anything `box`, Max owns that name.
