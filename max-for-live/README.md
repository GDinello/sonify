# Sonify for Ableton Live

Two Max for Live devices that bring Sonify into Live 12.2 or newer. Each folder holds the device (`.amxd`), drawings of its
panel and patch, and `src/` with everything it is built from.

| Device | Type | What it does |
|---|---|---|
| [Sonify Glitch](sonify-glitch/) | Audio effect | Glitches any track in time with Live: stutter, roll, skip, tape stop, crush, wobble, dub delay, freeze. |
| [Sonify Loader](sonify-loader/) | Instrument | Drop any file and its raw bytes become sound, cut into slices you play from MIDI notes. |

**Install:** drag the `.amxd` file onto a track in Live (Glitch onto an audio or group track, Loader onto an empty MIDI track),
or put both in `User Library/Presets/Audio Effects/Max Audio Effect` and `.../Instruments/Max Instrument`.

**Rebuild** after changing the source: `cd sonify-glitch/src && node build.js && node test.js` (the same for the Loader).
The build checks the patch's layout; the test runs the sound code sample by sample in Node, without Max.

Both devices were tested only in that simulation. They have not run in Live yet.
