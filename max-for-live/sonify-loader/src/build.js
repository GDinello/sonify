// Builds Sonify Loader (Live 12.2 or newer): node build.js
// Sound: player.genexpr (one gen~). Reading files: loader.js (v8). Picture: wave.js (v8ui). This file lays out the patch and panel.
const fs = require('fs'), T = require('./tidy.js');
const GREEN = '#3ee07f', PINK = '#ff4fd8', AMBER = '#ffc773', GREY = '#8f90a6', TEAL = '#45e6d6';
const read = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8');
const ENC = ['u8', 's8', 's16', 's24', 's32', 'f32', 'f64', 'µ-law', 'A-law']; // keep in step with ENC in loader.js; add new ones at the end

// the patcher inside gen~: in 1 into the codebox, its three outputs to out 1-3
function genPatcher(code) {
  const box = (id, b) => ({ box: { id, ...b } }), io = (id, text, x, y, ins, outs) => box(id, { maxclass: 'newobj', text, numinlets: ins, numoutlets: outs, outlettype: Array(outs).fill(''), patching_rect: [x, y, 40, 22] });
  return {
    fileversion: 1, appversion: { major: 9, minor: 0, revision: 0, architecture: 'x64', modernui: 1 }, classnamespace: 'dsp.gen', rect: [80, 100, 760, 640],
    boxes: [
      box('obj-1', { maxclass: 'codebox', code: code.replace(/\r?\n/g, '\r\n'), fontface: 0, fontname: '<Monospaced>', fontsize: 12, numinlets: 1, numoutlets: 3, outlettype: ['', '', ''], patching_rect: [20, 60, 700, 500] }),
      io('obj-2', 'in 1', 20, 20, 0, 1), io('obj-3', 'out 1', 20, 590, 1, 0), io('obj-4', 'out 2', 360, 590, 1, 0), io('obj-5', 'out 3', 680, 590, 1, 0),
    ],
    lines: [['obj-2', 0, 'obj-1', 0], ['obj-1', 0, 'obj-3', 0], ['obj-1', 1, 'obj-4', 0], ['obj-1', 2, 'obj-5', 0]].map(([a, ao, b, bi]) => ({ patchline: { source: [a, ao], destination: [b, bi] } })),
  };
}

function build() {
  const p = new T.Patch('Sonify Loader', 'Drop any file and hear its raw bytes as sound, like the Sonify web app. It is cut into slices that you play from MIDI notes, starting at C1.', { old: false, type: 'instrument' });
  p.card('File', GREEN, 250); p.card('Read', PINK, 150); p.card('Pads', AMBER, 140);

  // 1. start
  p.block('Start', 'When Live is ready: empty the buffers, tell the script and the gen~ the buffer names (--- makes them private to this copy), then bring back the file saved with the set.', 30, 90, 600, 270, GREY);
  const td = p.obj('live.thisdevice', 50, 175, { w: 120, note: 'Live is ready' });
  const t3 = p.obj('t b b b', 50, 210, { w: 340, note: 'right to left: empty, names, file' });
  p.wire(td, 0, t3); p.wire(t3, 2, p.obj('s ---clear', p.under(t3, 2), 250));
  const tt = p.obj('t ---cuts ---snd', p.under(t3, 1), 250, { w: 160, io: [1, 2] }); p.say('names', 140, 251);
  p.wire(t3, 1, tt);
  const pc = p.obj('prepend cuts', p.under(tt, 0), 290, { w: 90 }), ps = p.obj('prepend snd', p.under(tt, 1), 290, { w: 90 });
  p.wire(tt, 0, pc); p.wire(tt, 1, ps);
  p.wire(pc, 0, p.obj('s ---names', p.under(tt, 0), 325)); p.wire(ps, 0, p.obj('s ---names', p.under(tt, 1), 325));
  p.wire(t3, 0, p.obj('s ---recall', 50, 250));

  // 2. buffers
  p.block('Buffers', 'Where the sound and the slice starts live. The script fills them; the gen~ reads them.', 30, 380, 600, 230, GREY);
  const rcl = p.obj('r ---clear', 50, 455), clr = p.msg('clear', 50, 490, { note: 'empty at the start' });
  const bs = p.obj('buffer~ ---snd 1000 2', 50, 530, { w: 150, io: [1, 2], note: 'the sound, 2 channels' }), bc = p.obj('buffer~ ---cuts 1 1', 400, 530, { w: 150, io: [1, 2] });
  p.say('slice starts', 400, 556);
  p.chain(rcl, clr); p.wire(clr, 0, bs); p.wire(clr, 0, bc);

  // 3. the file
  p.block('File', 'The drop zone on the panel. The path is kept in a hidden parameter, so the set opens with the same file. Live may ask to collect it with the set.', 30, 630, 600, 290, GREEN);
  const drop = p.add({ maxclass: 'live.drop', varname: 'drop', numinlets: 1, numoutlets: 2, outlettype: ['', ''], patching_rect: [50, 705, 227, 30], presentation: 1, panel: ['File', [19, 5, 227, 30], 0], parameter_enable: 0, annotation: 'Drop any file here: its bytes become the sound.', annotation_name: 'Drop' });
  p.say('drop any file', 285, 706);
  const rr = p.obj('r ---recall', 450, 750), path = p.obj('pattr path', 330, 800, { w: 120, io: [1, 3], more: { parameter_enable: 1, saved_attribute_attributes: { valueof: { parameter_longname: 'File Path', parameter_shortname: 'File', parameter_type: 3, parameter_invisible: 1 } } } });
  p.say('remembers the path', 458, 801);
  const pset = p.obj('prepend set', 330, 750, { w: 80 }); p.wire(drop, 0, pset); p.wire(pset, 0, path); p.wire(rr, 0, path);
  const pf1 = p.obj('prepend file', 50, 840, { w: 90 }), pf2 = p.obj('prepend file', 330, 840, { w: 90 });
  p.wire(drop, 0, pf1); p.wire(path, 0, pf2);
  p.wire(pf1, 0, p.obj('s ---load', 50, 875)); p.wire(pf2, 0, p.obj('s ---load', 330, 875));

  // 4. notes
  p.block('Notes', 'Each note becomes three settings for the gen~: which key, how hard, and a new count that says "now". Releases count too, for Gate and Loop.', 30, 940, 600, 300, AMBER);
  const ni = p.obj('notein', 50, 1015, { w: 120, note: 'pitch, velocity, channel' }), pk = p.obj('pack 0 0', 50, 1050, { w: 120, note: 'key and velocity together' });
  const tb = p.obj('t b l', 50, 1085, { w: 240, note: 'right first: key and velocity, then the count' });
  p.wire(ni, 0, pk, 0); p.wire(ni, 1, pk, 1); p.chain(pk, tb);
  const up = p.obj('unpack 0 0', p.under(tb, 1), 1120, { w: 120, note: 'key, velocity' }), cnt = p.obj('counter', 50, 1120, { w: 60, io: [3, 4], note: 'a new number' });
  p.wire(tb, 1, up); p.wire(tb, 0, cnt);
  const pkk = p.obj('prepend key', p.under(tb, 1), 1160, { w: 80 }), pkv = p.obj('prepend vel', p.under(up, 1), 1160, { w: 80 }), pg = p.obj('prepend go', 50, 1160, { w: 80 });
  p.wire(up, 0, pkk); p.wire(up, 1, pkv); p.wire(cnt, 0, pg);
  const sp1 = p.obj('s ---play', 50, 1195), sp2 = p.obj('s ---play', p.under(tb, 1), 1195), sp3 = p.obj('s ---play', p.under(up, 1), 1195);
  p.wire(pg, 0, sp1); p.wire(pkk, 0, sp2); p.wire(pkv, 0, sp3);

  // 5. the sound
  p.block('Sound', 'One gen~ plays the slices from the buffers (double-click it to read the commented code). Its third output says which slice sounds, for the picture.', 650, 90, 600, 330, GREY);
  const rp = p.obj('r ---play', 670, 165), rn = p.obj('r ---names', 790, 165);
  const gen = p.obj('gen~', 670, 225, { w: 440, io: [1, 3], note: 'the player', more: { patcher: genPatcher(read('player.genexpr')) } });
  p.wire(rp, 0, gen); p.wire(rn, 0, gen);
  const pout = p.obj('plugout~', 670, 300, { w: 220, note: 'to Live' });
  p.wire(gen, 0, pout, 0); p.wire(gen, 1, pout, 1);
  const snap = p.obj('snapshot~ 30', p.under(gen, 2), 265, { io: [2, 1], w: 90, note: 'every 30 ms' }), ch = p.obj('change', p.under(gen, 2), 300, { w: 90, note: 'only news' });
  const pl = p.obj('prepend lit', p.under(gen, 2), 335, { w: 90 }), sw = p.obj('s ---wave', p.under(gen, 2), 370);
  p.wire(gen, 2, snap); p.chain(snap, ch, pl, sw);

  // 6. the script
  p.block('Reading', 'The script reads the file, decodes the bytes, makes them safe to hear, fills the buffers and cuts the slices. Double-click it to read the commented code.', 650, 440, 600, 290, PINK);
  const rl = p.obj('r ---load', 670, 515), rn2 = p.obj('r ---names', 790, 515);
  const js = p.script('loader.js', read('loader.js'), 670, 575, 440, 50, { io: [1, 3] });
  p.wire(rl, 0, js); p.wire(rn2, 0, js);
  const ss = p.obj('s ---status', 670, 685, { note: 'what was loaded' }), sp = p.obj('s ---play', p.under(js, 1), 685, { note: 'length and speed' }), sw2 = p.obj('s ---wave', p.under(js, 2), 685, { note: 'the picture' });
  p.wire(js, 0, ss); p.wire(js, 1, sp); p.wire(js, 2, sw2);

  // 7. controls
  p.block('Controls', 'The panel. How to read the bytes goes to the script (block 6); how to play goes to the gen~ (block 5). Tabs and menus send their position.', 1270, 90, 960, 860, TEAL);
  const rw = p.obj('r ---wave', 1290, 165);
  const wave = p.script('wave.js', read('wave.js'), 1290, 200, 227, 98, { io: [1, 0], ui: true, more: { varname: 'wave', presentation: 1, panel: ['File', [19, 39, 227, 98], 0] } });
  p.wire(rw, 0, wave); p.say('the picture: waveform, slice starts, the one that sounds', 1525, 201, 200, 34);
  const rs = p.obj('r ---status', 1290, 330), st = p.label('Drop any file', 1290, 360, { card: 'File', rect: [19, 142, 227, 12], name: 'status' });
  p.wire(rs, 0, st); p.say('a line about the file', 1525, 361);
  const ctrls = [ // class, name, long, short, section, panel rect, value, extra, to, patch place, note
    ['live.menu', 'enc', 'Encoding', 'Encoding', 'Read', [16, 16, 128, 18], { type: 'enum', list: ENC, init: 2, help: 'How the bytes are read as numbers: 8, 16, 24 or 32-bit whole numbers, floats, or the telephone codes.' }, null, 'load', [1290, 430], 'how to read'],
    ['live.tab', 'order', 'Byte Order', 'Order', 'Read', [16, 50, 62, 16], { type: 'enum', list: ['Little', 'Big'], init: 0, help: 'Which byte of a number comes first. Big turns the same file into a different sound.' }, null, 'load', [1520, 430], 'byte order'],
    ['live.tab', 'chans', 'Channels', 'Channels', 'Read', [82, 50, 62, 16], { type: 'enum', list: ['Mono', 'Stereo'], init: 0, help: 'Stereo reads every other number as the right channel.' }, null, 'load', [1750, 430], 'mono or stereo'],
    ['live.numbox', 'offset', 'Offset', 'Offset', 'Read', [16, 84, 128, 15], { type: 'int', max: 100000000, init: 0, help: 'Where reading starts, in bytes. Drag it to scrub through the file; one byte can change the whole sound.' }, null, 'load', [1980, 430], 'start, in bytes'],
    ['live.numbox', 'rate', 'Rate', 'Rate', 'Read', [16, 114, 62, 15], { type: 'int', min: 1000, max: 192000, init: 48000, unit: 'hz', help: 'How many numbers per second: lower is slower and deeper.' }, null, 'load', [1290, 560], 'samples a second'],
    ['live.numbox', 'length', 'Length', 'Length', 'Read', [82, 114, 62, 15], { type: 'float', min: 1, max: 300, init: 30, help: 'The most seconds of sound to read from the offset on.' }, null, 'load', [1520, 560], 'seconds at most'],
    ['live.text', 'reload', 'Reload', 'Reload', 'Read', [16, 138, 128, 22], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Reads the file again, for example after it changed on disk.' }, { mode: 0, text: 'RELOAD' }, 'load', [1750, 560], 'read again'],
    ['live.tab', 'slices', 'Slices', 'Slices', 'Pads', [16, 16, 118, 16], { type: 'enum', list: ['4', '8', '16', '32'], init: 2, help: 'How many slices: C1 plays the first, each key up the next, and they repeat higher up.' }, null, 'load', [1980, 560], 'how many'],
    ['live.tab', 'cut', 'Cut', 'Cut', 'Pads', [16, 48, 118, 16], { type: 'enum', list: ['Hits', 'Even'], init: 0, help: 'Hits cuts where the sound jumps up; Even cuts it into equal pieces.' }, null, 'load', [1290, 690], 'where to cut'],
    ['live.tab', 'mode', 'Play Mode', 'Play', 'Pads', [16, 80, 118, 16], { type: 'enum', list: ['Shot', 'Gate', 'Loop'], init: 0, help: 'Shot plays the whole slice; Gate stops when the key is let go; Loop repeats it while held.' }, null, 'play', [1520, 690], 'how to play'],
    ['live.dial', 'pitch', 'Pitch', 'Pitch', 'Pads', [14, 104, 44, 48], { type: 'int', min: -24, max: 24, init: 0, unit: 'st', help: 'Plays the slices faster and higher, or slower and lower, in semitones.' }, null, 'play', [1750, 690], 'semitones'],
    ['live.dial', 'level', 'Level', 'Level', 'Pads', [58, 104, 44, 48], { type: 'float', min: -36, max: 12, init: 0, unit: 'db', help: 'How loud. The sound starts quiet on purpose, so it never blasts.' }, null, 'play', [1980, 690], 'loudness'],
    ['live.text', 'rev', 'Reverse', 'Reverse', 'Pads', [104, 114, 30, 22], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Plays each slice backwards.' }, { mode: 1, text: 'REV', texton: 'REV' }, 'play', [1290, 820], 'backwards'],
  ];
  ctrls.forEach(([cls, k, long, short, card, rect, v, more, to, [X, Y], note]) => {
    const c = p.control(cls, k, long, short, X, Y, { card, rect, v, more: more || {} });
    const box = p.get(c); box.patching_rect[2] = Math.min(box.patching_rect[2], 100);
    p.say(note, X + box.patching_rect[2] + 6, Y + 1);
    const mid = k === 'reload' ? p.obj('sel 1', X, Y + box.patching_rect[3] + 12, { note: 'only the press' }) : p.obj('prepend ' + k, X, Y + box.patching_rect[3] + 12, { w: 90 });
    p.chain(c, mid, p.obj('s ---' + to, X, Y + box.patching_rect[3] + 46));
  });
  [['ENCODING', 'Read', [16, 4, 80, 12]], ['ORDER', 'Read', [16, 38, 60, 12]], ['CHANNELS', 'Read', [82, 38, 60, 12]], ['OFFSET (BYTES)', 'Read', [16, 72, 100, 12]], ['RATE HZ', 'Read', [16, 102, 60, 12]], ['LENGTH S', 'Read', [82, 102, 60, 12]],
    ['SLICES FROM C1', 'Pads', [16, 4, 110, 12]], ['CUT', 'Pads', [16, 36, 60, 12]], ['PLAY', 'Pads', [16, 68, 60, 12]]].forEach(([t, card, rect], i) => p.label(t, 1980 + (i % 2) * 120, 188 + Math.floor(i / 2) * 26, { card, rect }));
  p.say('names on the panel', 1980, 162);
  return [p, p.finish(650, 750)];
}

const [p, patcher] = build(), bad = T.check(p, patcher);
console.log(bad.length ? bad : 'tidy', patcher.lines.length, 'cords, width', patcher.devicewidth); if (bad.length) process.exitCode = 1;
T.save(__dirname + '/../Sonify Loader.amxd', p, patcher);
fs.writeFileSync(__dirname + '/patch.svg', T.drawPatch(patcher)); // the drawing tool doesn't know the drop zone and the picture: draw what they show
let svg = T.drawPanel(p), k = 0; const look = ['(waveform, slice lines and the playing slice)', 'Drop File Here'];
svg = svg.replace(/>undefined</g, () => '>' + look[k++] + '<');
fs.writeFileSync(__dirname + '/panel.svg', svg);
