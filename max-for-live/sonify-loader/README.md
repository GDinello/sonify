# Sonify Loader

An instrument for Live 12.2 or newer: drop any file onto it and its raw bytes become sound, read exactly the way the Sonify
web app reads them. The sound is cut into slices that you play from MIDI notes, starting at C1 (like Sonify's pads).

![The panel](panel.png)

## Controls

| Section | Control | What it does |
|---|---|---|
| File | **Drop zone** | Drop any file: a picture, a PDF, a program, a ZIP. The set remembers it. |
| | Picture | The waveform, a pink line where each slice starts, the sounding slice lit in green. |
| Read | **Encoding** | u8, s8, s16, s24, s32, f32, f64, µ-law, A-law (default s16, as in the web app). |
| | **Order / Channels** | Little or big-endian; mono or stereo. |
| | **Offset** | Where reading starts, in bytes. Drag it to scrub through the file. |
| | **Rate / Length** | Samples per second (default 48000); the most seconds to read (default 30). |
| | **Reload** | Reads the file again. |
| Pads | **Slices** | 4, 8, 16 or 32. C1 plays the first, each key up the next; they repeat up and down the keyboard. |
| | **Cut** | Hits cuts where the sound jumps up (the web app's pad rule); Even cuts equal pieces. |
| | **Play** | Shot plays the whole slice; Gate stops on release; Loop repeats while held. |
| | **Pitch / Level / Rev** | Semitones (±24), loudness in dB, backwards. |

It plays one slice at a time: a new note crossfades from the old one in a few milliseconds, so fast rolls don't click.

## Safety
The same as the web app: DC offset removed, peak set to 0.25, average level capped at −24 dB, float values beyond ±4
silenced, and 10 ms fades at both ends. The output has a soft limiter. Changing a reading setting reloads in the
background, without touching the audio timing.

## Tested
`src/test.js` runs the script and the gen~ code from the built device, with stand-ins for Max's File and buffer~: 32 checks.
- **Decoding:** a 16-bit sine decodes back to the same sine, and 54 reads of real files in every encoding never give NaN, a
  peak above 0.25, or an average above −24 dB.
- **Slicing:** Hits cuts within 64 samples of each burst.
- **Playing:** the right slice for each key, Shot/Gate/Loop, reverse, pitch, velocity.
- **Clicks and silence:** fast retriggers don't click, and a note with nothing loaded is silent.

**Not yet run in Live.** It is the first instrument built with these tools, so please check first that Live loads it as an
instrument, then:
1. Drop a PNG or PDF on it and play C1 to D#2: each key should play a different slice, and the picture should light it up.
2. Drag Offset slowly: the sound (and picture) should change as it reloads.

Two parts depend on Max details I couldn't check here: the gen~ finding its buffers by message (`snd <name>`), and the
drop zone sending the file's path. If you hear nothing at all after dropping a file, tell me what the status line under
the picture says.

## Files
- `Sonify Loader.amxd`: the device.
- `src/loader.js`: reads and decodes the file (inside the device; double-click it in Max to read it).
- `src/player.genexpr`: the slice player. `src/wave.js`: the picture.
- `src/build.js`: writes the device. `src/tidy.js`: the layout tools. `src/test.js`: the tests.
- `panel.png`, `patch.png`: drawings of the panel and the patch (not screenshots from Live).
