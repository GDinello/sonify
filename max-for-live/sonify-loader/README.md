# Sonify Loader

An instrument for Live 12.2 or newer: drop any file onto it and its raw bytes become sound, read exactly the way the Sonify
web app reads them. The sound is cut into slices that you play from MIDI notes, starting at C1 (like Sonify's pads), or that **Rhythm** plays as a beat
in time with Live, like Rhythmize in the web app.

![The panel](panel.png)

In Rhythm mode:

![The panel in Rhythm mode](panel-rhythm.png)

## Controls

| Section | Control | What it does |
|---|---|---|
| File | **Drop zone** | Drop any file anywhere on the picture: a photo, a PDF, a program, a ZIP. The set remembers it. |
| | Picture | The file's first bytes, name and kind; the waveform with a pink line where each slice starts; under it a keyboard strip showing which key plays which slice; the sounding slice lit green. |
| | **Slices / Cut** | 4, 8, 16 or 32 slices; cut at the Hits (where the sound jumps up) or Even. |
| Read | Bytes → numbers | The first 8 bytes at the offset, and the numbers the encoding makes of them. |
| | **Encoding** | unsigned 8 · signed 8, 16, 24, 32 · float 32, 64 · µ-law · A-law (default signed 16, as in the web app). |
| | **LE / BE, 1CH / 2CH** | Byte order; mono or stereo. |
| | Where in the file | The whole file as a bar, the part that is read in pink. Click or drag it to move the offset. |
| | **Offset / Length** | Where reading starts, in bytes (drag to scrub); the most seconds to read (default 30). |
| | **Rate / Reload** | Samples per second (default 48000); read the file again. |
| Pads | Pads | 16 pads with a picture of each slice, numbered from the bottom left. Click one to hear it; the sounding one is lit. |
| | **Shot / Gate / Loop / Rhythm** | Shot plays the whole slice; Gate stops on release; Loop repeats while held; Rhythm plays the slices as a 16-step beat while Live plays. |
| | **Pitch / Level / Rev** | Semitones (±24), loudness in dB, backwards. |
| | **Hits / Chop / Glitch** | Rhythm: more hits and shorter ones; how often a step re-hits the slice before it or jumps anywhere in the file; how often a hit is reversed, ratcheted, or an octave up or down. |
| | **Lock** | Rhythm: keeps the pattern instead of changing it every bar. |

C1 plays the first slice and each key up plays the next; they repeat up and down the keyboard.

**Rhythm:** the pads turn into the 16 steps of the beat. Each step shows how hard it hits and which slice it plays, and the one
playing lights up. The beats (steps 1, 5, 9, 13) always hit; other steps by chance. At the end of each bar the next one is
made, now and then as a new pattern, otherwise with a few steps changed, unless Lock is on. The pattern is saved with the set.
It plays only while Live plays; MIDI notes still play slices on top.
The pictures are drawn by `src/face.js`, one script told which part to draw. The real Live controls stay underneath
or beside them, so mapping, automation and saved sets work as usual.

It plays one slice at a time: a new note crossfades from the old one in a few milliseconds, so fast rolls don't click.

## Safety
The same as the web app: DC offset removed, peak set to 0.25, average level capped at −24 dB, float values beyond ±4
silenced, and 10 ms fades at both ends. The output has a soft limiter. Changing a reading setting reloads in the
background, without touching the audio timing.

## Tested
`src/test.js` runs the scripts and the gen~ code from the built device, with stand-ins for Max's File and buffer~: 50 checks, plus 15 for the pictures (each paints in Shot and Rhythm mode; dragging the window sets the offset; pads play and release their notes, and don't in Rhythm mode).
- **Decoding:** a 16-bit sine decodes back to the same sine, and 54 reads of real files in every encoding never give NaN, a
  peak above 0.25, or an average above −24 dB.
- **Slicing:** Hits cuts within 64 samples of each burst.
- **Playing:** the right slice for each key, Shot/Gate/Loop, reverse, pitch, velocity.
- **Clicks and silence:** fast retriggers don't click, and a note with nothing loaded is silent.
- **Rhythm:** with Live's bar at 120 BPM, each step plays its slice at its strength and is silent where there's no hit; an
  added step sounds; more Hits means shorter hits; silent while Live is stopped; Glitch at 5 for four bars stays below full
  scale. The beat script keeps the beats, makes a new bar at each last 16th, holds with Lock, and brings a saved pattern back.

**Not yet run in Live.** It is the first instrument built with these tools, so please check first that Live loads it as an
instrument, then:
1. Drop a PNG or PDF on it and play C1 to D#2, or click the pads: each should play a different slice and light up.
2. Drag across Where in the file: the sound and the pictures should change as it reloads.
3. Choose Rhythm and press play in Live: the steps should light up in time and the slices play as a beat.

Two parts depend on Max details I couldn't check here: the gen~ finding its buffers by message (`snd <name>`), and the
drop zone sending the file's path. The drop zone is made see-through so the picture shows behind it; if Live still draws a box there, tell me. If you hear
nothing after dropping a file, tell me what the two lines at the bottom left of the File section say.

## Files
- `Sonify Loader.amxd`: the device.
- `src/loader.js`: reads and decodes the file (inside the device; double-click it in Max to read it).
- `src/player.genexpr`: the slice player, with Rhythm. `src/beat.js`: Rhythm's pattern. `src/face.js`: the panel's pictures.
- `src/build.js`: writes the device. `src/tidy.js`: the layout tools. `src/test.js`: the tests.
- `panel.png`, `panel-rhythm.png`: the panel with a file loaded, drawn by its own picture code in a browser (Live's own numbers and tabs drawn roughly); `patch.png`: a drawing of the patch. Not screenshots from Live.
