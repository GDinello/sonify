# Sonify Glitch

An audio effect for Live 12.2 or newer that glitches whatever plays through it, in time with the song. It's Sonify's glitch
effects made playable: give the effects you want an amount, hold **GLITCH** (or map it to a pad), and they all start on the next 16th note.

![The panel](panel.png)

While it glitches, with Rhythm, Stutter, Skip and Crush together:

![The panel while glitching](panel-glitching.png)

## The panel

| Section | Control | What it does |
|---|---|---|
| Glitch | **Eight amount bars** | Stutter, Roll, Skip, Stop, Crush, Wobble, Rhythm, Freeze. Drag a bar to set how hard that effect goes; double-click to turn it off. Every effect above 0 plays together. |
| | **GLITCH** | Engages them; press again to let go. Map it to a pad or key. While on it shows the chain, e.g. "rhythm 55 → stutter 70 → skip 45". |
| Shape | **Rate** | The length the effects follow (1/32 to 1 bar, in Live's tempo), unless an effect's own Length says otherwise. |
| | **Mix** | How much of the glitched sound replaces the music. |
| | **Sync** | On: GLITCH waits for the next 16th. Off (FREE): it starts at once. |
| | **ADVANCED** | Opens the Advanced window. "n changed" says how many of its settings differ from their start values. |
| Auto | **Dice** | Gives one to three effects a new amount and turns the others off. It turns the real controls, so you can keep or tweak the result. |
| | **Every** | With Auto on, the dice roll by themselves this often: 1/4, 1/2, 1, 2, 4 or 8 bars, on Live's grid. |
| | **Auto / Chance** | Auto fires short glitches (1 to 4 sixteenths) by itself; Chance is how often, per 16th. |

## The Advanced window

A tab for each effect and one for the chain. A pink dot marks a tab or card that was changed; RESET TAB and RESET ALL put the start values back. Drag a card up or down, double-click it to reset it.

![Stutter's tab](window-stutter.png)

- **Stutter:** Amount, Length, Gate, Pitch step (each repeat higher or lower), Reverse (how many repeats play backwards), Fade.
- **Roll:** Amount, Length, Rise (the pitch bends up as it rolls), Gate.
- **Skip:** Amount, Chunk (the longest chunk that sticks), Back (how often it jumps backwards).
- **Stop:** Amount, Length, Curve, Direction (Stop slows to a halt; Start speeds up from one).
- **Crush:** Amount, Drive, Tone.
- **Wobble:** Amount, Speed (free, or one sway per note length), Shape (sine, square, random), Width (left and right apart).
- **Rhythm:** cuts what plays into a 16-step beat on Live's grid, like Rhythmize in the web app. Hits (more and shorter), Chop (re-hits and jumps back into the recorded bars), Glitch (hits reversed, ratcheted, crushed, an octave up or down, stuttered), and how many bars it records. The step grid shows the beat as it plays: click a step to add or take away a hit, drag it for the accent. LOCK THIS BAR keeps the pattern; NEW PATTERN makes one now. Otherwise the pattern changes a little each bar.
- **Freeze:** Amount, Length, Pitch.

![Rhythm's tab](window-rhythm.png)

**Chain:** how the effects are combined.
- **Cascade:** one after the other. Drag the tiles to change the order (Rhythm comes first, so the others play on its beat). Each has a Mix fader: how much of it replaces what reaches it.
- **Parallel:** every effect hears the music, and a mixer blends them: Dry (the untouched music), and a level and pan for each effect.

![Cascade](window-cascade.png)
![Parallel](window-parallel.png)

Every setting in the window is a real Live parameter, hidden from the panel: you can map and automate them, and they are saved with the set. The chain order and Rhythm's pattern are kept in hidden pattr, so they come back with the set too. About 67 parameters in all.

## Safety
With GLITCH off (and Auto off), the music passes through bit for bit untouched. Every engage and release fades over 5 ms, and
switching between Cascade and Parallel dips the effects for 10 ms so it doesn't click. A soft limiter rounds off anything
above 0.8 instead of clipping.

## Tested
`src/test.js` runs the code from the built device: 72 checks.
- **Sound** (the gen~ code, sample by sample): untouched when off; each effect at two amounts changes the sound, stays below
  full scale and lets go cleanly; 46 advanced settings at both ends stay safe; Pitch step rises, tape stop falls, tape start
  rises, Tone darkens; Rhythm hits on its steps and is silent between, and an added step sounds; order matters in Cascade;
  Parallel differs, pans and lets Dry through; switching modes doesn't click; start on the next 16th; Auto.
- **The script** (`brain.js`): orders are checked, patterns change each bar but keep the beats, Lock holds, edited steps lock,
  the dice set one to three amounts, Every rolls once per bar.
- **The pictures and the window:** every picture and all nine tabs paint; dragging cards, faders and tiles sends the right values; reset works.

**Not yet run in Live.** Worth trying first:
1. On a drum loop, raise Stutter and Skip, open ADVANCED and drag Rhythm's tile to the front of the chain. Hold GLITCH: Rhythm
   should cut the loop into a beat and Stutter repeat its hits, on the grid.
2. Switch to Parallel with GLITCH held, and pan two effects apart: no click, and the sides should split.
3. Check that the ADVANCED button opens the window, and whether any text in it is cut short in Live's font.

## Files
- `Sonify Glitch.amxd`: the device.
- `src/glitch.genexpr`: all the sound, commented (inside the device's gen~; double-click it in Max to read it).
- `src/brain.js`: chain order, Rhythm's pattern and the dice. `src/window.js`: the Advanced window. `src/face.js`: the panel's pictures. `src/common.js`: what the pictures share.
- `src/build.js`: writes the device. `src/tidy.js`: the layout tools. `src/test.js`: the tests.
- `panel.png`, `panel-glitching.png` and `window-*.png`: drawn by the device's own picture code in a browser (Live's own controls drawn roughly); `patch.png`: a drawing of the patch. Not screenshots from Live.
