# Sonify

Open any file in the browser and hear its raw bytes as sound, like Audacity's
*Import Raw Data*. Everything runs locally in the page; nothing is uploaded.

- **Snap to zero** (on by default): a new selection's edges move to the nearest upward zero
  crossing within 10 ms, so cuts, loops and exports from it are clean.
- **Pads**: cut the selection (or the whole sound) into 8 or 16 slices, at the hits or evenly,
  and play them by tapping, with keys 1–8 and Q–I, or from a MIDI controller (C1 upwards).
  **Record pattern** turns what you play into a new sound and keeps the old one as a take.
- **Scrub**: hold and drag on the spectrogram to play tiny grains (up = faster and higher).
- **Scrub offset**: a fine offset slider and one-byte nudges that re-read the bytes live while
  a loop plays.
- **Generate data**: draws a seeded random picture (Mixed, Tones, Drones or Noise) and
  plays its raw pixels, like the built-in sample. Stripes become pitches, changes down the
  picture become rhythm. **Rhythm** chops random picture bytes into gated slices, CD-skip stutters,
  clicks and crushed noise on a looping, mutating beat, at a tempo you set (or a random one),
  rounded to whole bars so it loops cleanly. The same style, length, tempo and seed always
  give the same data.
- **Record** (on the GitHub Pages site): records from the microphone on a phone or computer,
  or a tab's / the system's audio on desktop Chrome and Edge, with voice processing off. The take
  lands as a 16-bit WAV file, ready to be read as something else and bent. The waveform and
  spectrogram fill in live while it records.
- Read the bytes as 8, 16, 24 or 32-bit PCM, 32/64-bit float, U-Law or A-Law,
  either byte order, mono or stereo, from any start offset and at any sample rate
  (48 kHz by default).
- Safe levels by default: peak normalized to 0.25 (−12 dB), loudness capped at
  −24 dB RMS. A gain slider (−36 to +12 dB) then changes the sound itself:
  the waveform redraws live, clipping shows in red, and exports include it. Also DC offset removal, short fades, and an option
  that silences absurd float values, so random data stays at a sane level.
- Drag on the waveform to select. Stretch the selection ×2, ×4 or ×10 (or shrink it)
  in tape, granular or stutter mode; reverse, delete or crop to it.
  Edits are replayed when you change the import settings.
- A spectrogram under the waveform (log or linear frequency scale) that follows
  every edit; you can select and seek on it too.
- **Presets**: Broken radio, CD skip, Tape death, Beat repeat, Cut-up, Data rot, Frozen and
  Surprise me chain several effects in one press (one Undo takes them back), at the Glitch amount.
- **Rhythmize**: turns a drone, a note or a recording into a 16-step beat at a set tempo, with
  separate controls for how dense the hits are, how much they're chopped (re-triggered or
  jumping around the selection) and how often single hits get glitched.
- **Glitch effects** on the selection: Stutter, Roll (beat-repeat), Shuffle, Chop (rhythmic gate),
  Crush, Tape stop, Skip (skipping CD) and Wobble, with an amount from 1 to 5. They keep the
  selection's length, and each press is a new random take.
- **Extend**: generates new material from the selection (or the whole sound) and adds it right
  after. It cuts the source into pieces (on its beat when it has a steady pulse, short grains
  otherwise) and strings them into a new sequence, following the original order or jumping to
  similar-sounding pieces; higher variation remixes more freely and adds small glitches.
- **Picture → sound**: paints any picture into the spectrogram (bright = loud, top = high). From
  Databender, Send to Sonify "as a spectrogram" does the same. The spectrogram can also be saved
  as a PNG or sent to Databender as a picture.
- **Sound effects**: dub delay and freeze reverb (their tails ring on past the selection),
  spectral freeze, robotize and decay into data.
- Paint on the spectrogram: **Erase** removes the frequencies under the brush, **Boost**
  makes them up to 12 dB louder, **Paint tones** adds new tones where you paint. Each stroke is one undoable edit.
- **Send to Databender** (on the GitHub Pages site): writes the sound back into the file's
  bytes in the same encoding and opens the result as a picture in
  [Databender](https://gdinello.github.io/databender/). Databender's **Send to Sonify** does the
  opposite, so a picture can go out as raw pixels, get stretched, reversed or spectrally
  painted as sound, and come back glitched.
- Export as WAV (16-bit, 24-bit, 32-bit float) or MP3 (320, 192, 128 kbps).

## Running it

It's a single `index.html`. Open it in a browser, or publish it with GitHub Pages:
Settings → Pages → Deploy from a branch → `main` / root.

## Sonify in Ableton Live

The [`max-for-live`](max-for-live/) folder has two Max for Live devices for Live 12.2 or newer: **Sonify Glitch**, an audio effect that glitches any track in time with the song, and **Sonify Loader**, an instrument that turns any dropped file into sound and plays its slices from MIDI notes.
