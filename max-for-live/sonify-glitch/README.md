# Sonify Glitch

An audio effect for Live 12.2 or newer that glitches whatever plays through it, in time with the song. It's Sonify's glitch
effects made playable: hold **GLITCH** (or map it to a pad) and the effect starts on the next 16th note.

![The panel](panel.png)

## Controls

| Section | Control | What it does |
|---|---|---|
| Glitch | **Effect** | Stutter, Roll, Skip, Stop, Crush, Wobble, Delay, Freeze. |
| | **GLITCH** | Engages the effect; press again to let go. Map it to a pad or key. |
| Shape | **Amount** | How hard it goes (see below). |
| | **Mix** | How much of the effect replaces the music, or how loud the echoes are. |
| | **Rate** | The effect's length: 1/32 to 1 bar, following Live's tempo. |
| | **Sync** | On: GLITCH waits for the next 16th. Off (FREE): it starts at once. |
| Auto | **Auto** | Fires short glitches (1 to 4 sixteenths) by itself. |
| | **Chance** | How often Auto fires, per 16th. |
| | **Dice** | Rolls a new effect, amount and rate. It turns the real controls, so you can keep or tweak the result. |

What **Amount** does for each effect:

- **Stutter:** repeats one Rate-long piece; higher amounts chop each repeat shorter.
- **Roll:** a DJ-style beat repeat that halves every second repeat; amount sets how short it gets.
- **Skip:** a skipping CD; amount sets how often and how long it sticks.
- **Stop:** tape stop, from half a Rate to four Rates long.
- **Crush:** from light grit to blocky (fewer bits, lower sample rate).
- **Wobble:** warped tape; depth and speed of the pitch sway.
- **Delay:** dub echoes at the Rate that ring on after you let go; amount is the feedback (darkened and softly saturated, so it can't run away).
- **Freeze:** holds the last Rate as an endless grain loop; amount makes it shimmer instead of loop.

## Safety
With GLITCH off (and Auto off), the music passes through bit for bit untouched. Every engage and release fades over 5 ms, every
cut over about 1.5 ms. A soft limiter rounds off anything above 0.8 instead of clipping, and the delay's limiter only tames
the echoes, never your music.

## Tested
`src/test.js` runs the gen~ code from the built device sample by sample: 84 checks. They cover every effect at amount 0, 50
and 100, untouched pass-through, start on the next 16th, instant start with Live stopped, Auto, tape stop pitch, and peaks
below full scale.

**Not yet run in Live.** Worth trying first:
1. Put it on a drum loop at 120 BPM and press GLITCH on Stutter, 1/16: the repeats should land exactly on the grid.
2. Try Delay with Amount at 100: the echoes should build up but never blow up.

## Files
- `Sonify Glitch.amxd`: the device.
- `src/glitch.genexpr`: all the sound, commented (it is inside the device's gen~; double-click it in Max to read it).
- `src/build.js`: writes the device. `src/tidy.js`: the layout tools. `src/test.js`: the tests.
- `panel.png`, `patch.png`: drawings of the panel and the patch (not screenshots from Live).
