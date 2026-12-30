// Builds Sonify Loader (Live 12.2 or newer): node build.js
// Sound: player.genexpr (one gen~). Reading files: loader.js (v8). The Rhythm beat: beat.js (v8). Pictures: face.js (v8ui). This file lays out the patch and panel.
const fs = require('fs'), T = require('./tidy.js');
const GREEN = '#3ee07f', PINK = '#ff4fd8', AMBER = '#ffc773', GREY = '#8f90a6', TEAL = '#45e6d6';
const read = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8');
const ENC = ['unsigned 8', 'signed 8', 'signed 16', 'signed 24', 'signed 32', 'float 32', 'float 64', 'µ-law', 'A-law']; // keep in step with ENC in loader.js; add new ones at the end

// the patcher inside gen~: in 1 into the codebox, its four outputs to out 1-4
function genPatcher(code) {
  const box = (id, b) => ({ box: { id, ...b } }), io = (id, text, x, y, ins, outs) => box(id, { maxclass: 'newobj', text, numinlets: ins, numoutlets: outs, outlettype: Array(outs).fill(''), patching_rect: [x, y, 40, 22] });
  return {
    fileversion: 1, appversion: { major: 9, minor: 0, revision: 0, architecture: 'x64', modernui: 1 }, classnamespace: 'dsp.gen', rect: [80, 100, 760, 640],
    boxes: [
      box('obj-1', { maxclass: 'codebox', code: code.replace(/\r?\n/g, '\r\n'), fontface: 0, fontname: '<Monospaced>', fontsize: 12, numinlets: 1, numoutlets: 4, outlettype: ['', '', '', ''], patching_rect: [20, 60, 700, 500] }),
      io('obj-2', 'in 1', 20, 20, 0, 1), io('obj-3', 'out 1', 20, 590, 1, 0), io('obj-4', 'out 2', 240, 590, 1, 0), io('obj-5', 'out 3', 460, 590, 1, 0), io('obj-6', 'out 4', 680, 590, 1, 0),
    ],
    lines: [['obj-2', 0, 'obj-1', 0], ['obj-1', 0, 'obj-3', 0], ['obj-1', 1, 'obj-4', 0], ['obj-1', 2, 'obj-5', 0], ['obj-1', 3, 'obj-6', 0]].map(([a, ao, b, bi]) => ({ patchline: { source: [a, ao], destination: [b, bi] } })),
  };
}

function build() {
  const p = new T.Patch('Sonify Loader', 'Drop any file and hear its raw bytes as sound, like the Sonify web app. It is cut into slices that you play from MIDI notes, starting at C1, or that Rhythm plays as a beat in time with Live.', { old: false, type: 'instrument' });
  p.card('File', GREEN, 278); p.card('Read', PINK, 178); p.card('Pads', AMBER, 194);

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
  const drop = p.add({ maxclass: 'live.drop', varname: 'drop', numinlets: 1, numoutlets: 2, outlettype: ['', ''], patching_rect: [50, 705, 227, 30], presentation: 1, panel: ['File', [19, 6, 253, 110], 0], parameter_enable: 0, legend: '', bgcolor: [0, 0, 0, 0], bordercolor: [0, 0, 0, 0], textcolor: [0, 0, 0, 0], annotation: 'Drop any file here: its bytes become the sound.', annotation_name: 'Drop' });
  p.say('drop any file: see-through, over the picture', 285, 706);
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
  p.wire(p.obj('r ---pad', 400, 1015, { note: 'a pad clicked on the panel' }), 0, tb);
  const up = p.obj('unpack 0 0', p.under(tb, 1), 1120, { w: 120, note: 'key, velocity' }), cnt = p.obj('counter', 50, 1120, { w: 60, io: [3, 4], note: 'a new number' });
  p.wire(tb, 1, up); p.wire(tb, 0, cnt);
  const pkk = p.obj('prepend key', p.under(tb, 1), 1160, { w: 80 }), pkv = p.obj('prepend vel', p.under(up, 1), 1160, { w: 80 }), pg = p.obj('prepend go', 50, 1160, { w: 80 });
  p.wire(up, 0, pkk); p.wire(up, 1, pkv); p.wire(cnt, 0, pg);
  const sp1 = p.obj('s ---play', 50, 1195), sp2 = p.obj('s ---play', p.under(tb, 1), 1195), sp3 = p.obj('s ---play', p.under(up, 1), 1195);
  p.wire(pg, 0, sp1); p.wire(pkk, 0, sp2); p.wire(pkv, 0, sp3);

  // 5. the sound
  p.block('Sound', 'One gen~ plays the slices from the buffers (double-click it to read the commented code). It hears Live\'s bar for Rhythm. Its third output says which slice sounds, its fourth which 16th, for the pictures and the beat.', 650, 90, 600, 380, GREY);
  const rp = p.obj('r ---play', 670, 165), rn = p.obj('r ---names', 790, 165), ph = p.obj('phasor~ 1n @lock 1', 910, 165, { io: [2, 1], w: 140 });
  p.say('the bar, locked to Live', 910, 190);
  const gen = p.obj('gen~', 670, 225, { w: 440, io: [1, 4], note: 'the player', more: { patcher: genPatcher(read('player.genexpr')) } });
  p.wire(rp, 0, gen); p.wire(rn, 0, gen); p.wire(ph, 0, gen);
  const pout = p.obj('plugout~', 670, 300, { w: 200, note: 'to Live' });
  p.wire(gen, 0, pout, 0); p.wire(gen, 1, pout, 1);
  const snap = p.obj('snapshot~ 30', p.under(gen, 2), 265, { io: [2, 1], w: 90 }), ch = p.obj('change', p.under(gen, 2), 300, { w: 90 });
  const pl = p.obj('prepend lit', p.under(gen, 2), 335, { w: 90 }), sw = p.obj('s ---face', p.under(gen, 2), 370);
  p.wire(gen, 2, snap); p.chain(snap, ch, pl, sw);
  const snap4 = p.obj('snapshot~ 10', p.under(gen, 3), 265, { io: [2, 1], w: 90, note: 'news' }), ch4 = p.obj('change', p.under(gen, 3), 300, { w: 90, note: 'only' });
  const pst = p.obj('prepend step', p.under(gen, 3), 335, { w: 90 });
  p.wire(gen, 3, snap4); p.chain(snap4, ch4, pst, p.obj('s ---face', p.under(gen, 3), 370)); p.wire(pst, 0, p.obj('s ---beat', p.under(gen, 3), 405));

  // 6. the script
  p.block('Reading', 'The script reads the file, decodes the bytes, makes them safe to hear, fills the buffers and cuts the slices. Double-click it to read the commented code.', 650, 490, 600, 290, PINK);
  const rl = p.obj('r ---load', 670, 565), rn2 = p.obj('r ---names', 790, 565);
  const js = p.script('loader.js', read('loader.js'), 670, 625, 440, 50, { io: [1, 3] });
  p.wire(rl, 0, js); p.wire(rn2, 0, js);
  p.wire(js, 0, p.obj('s ---face', 670, 735, { note: 'pictures' })); p.wire(js, 1, p.obj('s ---play', p.under(js, 1), 735, { note: 'length and speed' }));

  // 6b. the beat
  p.block('Beat', 'Rhythm\'s 16-step pattern (beat.js, double-click to read): the beats always hit, other steps by chance, and Chop makes steps re-hit a slice or jump. A new bar is made at the last 16th unless Lock is on; a hidden pattr keeps it with the set.', 650, 800, 600, 370, AMBER);
  const rbt = p.obj('r ---beat', 670, 875), rk = p.obj('r ---keep', 790, 875);
  p.say('16ths and settings · the set', 880, 876);
  const bj = p.script('beat.js', read('beat.js'), 670, 935, 440, 50, { io: [1, 3] });
  p.wire(rbt, 0, bj); p.wire(rk, 0, bj);
  p.say('commented code: double-click to read', 670, 990);
  p.wire(bj, 0, p.obj('s ---play', p.under(bj, 0), 1025, { note: 'p and q of each step' }));
  const pat = p.obj('pattr pattern', p.under(bj, 1), 1055, { w: 100, io: [1, 3], more: { parameter_enable: 1, saved_attribute_attributes: { valueof: { parameter_longname: 'Rhythm Pattern', parameter_shortname: 'Pattern', parameter_type: 3, parameter_invisible: 1 } } } });
  p.wire(bj, 1, pat); p.chain(pat, p.obj('prepend pattern', p.under(bj, 1), 1090, { w: 100 }), p.obj('s ---keep', p.under(bj, 1), 1100 + 25));
  p.say('kept with the set', p.under(bj, 1) + 108, 1056);
  p.wire(bj, 2, p.obj('s ---face', p.under(bj, 2), 1025));

  // 7. controls
  p.block('Controls', 'The real controls: Live maps, automates and saves these. How to read the bytes goes to the script (block 6), how to play to the gen~ (block 5), Rhythm\'s to the beat (block 7), and every value to the pictures.', 1270, 90, 1220, 900, TEAL);
  const CLEAR = [0, 0, 0, 0], clear = { bgcolor: CLEAR, bgoncolor: CLEAR, activebgcolor: CLEAR, activebgoncolor: CLEAR, textcolor: CLEAR, textoncolor: CLEAR, activetextcolor: CLEAR, activetextoncolor: CLEAR, bordercolor: CLEAR, focusbordercolor: CLEAR };
  const unit = (fmt) => ({ fmt }); // a custom unit, written into the parameter below
  const ctrls = [ // class, name, long, short, section, panel rect, value, extra, to, note
    ['live.menu', 'enc', 'Encoding', 'Encoding', 'Read', [19, 53, 88, 17], { type: 'enum', list: ENC, init: 2, help: 'How the bytes are read as numbers: 8, 16, 24 or 32-bit whole numbers, floats, or the telephone codes.' }, null, 'load', 'how to read'],
    ['live.text', 'order', 'Byte Order', 'Order', 'Read', [111, 53, 34, 17], { type: 'enum', list: ['Little', 'Big'], init: 0, help: 'Which byte of a number comes first. Big turns the same file into a different sound.' }, { mode: 1, text: 'LE', texton: 'BE' }, 'load', 'byte order'],
    ['live.text', 'chans', 'Channels', 'Channels', 'Read', [149, 53, 22, 17], { type: 'enum', list: ['Mono', 'Stereo'], init: 0, help: 'Stereo reads every other number as the right channel.' }, { mode: 1, text: '1CH', texton: '2CH' }, 'load', 'mono or stereo'],
    ['live.numbox', 'offset', 'Offset', 'Offset', 'Read', [19, 118, 74, 15], { type: 'int', max: 100000000, init: 0, help: 'Where reading starts, in bytes. Drag it, or the window above, to scrub; one byte can change the whole sound.', fmt: '%d B' }, null, 'load', 'start, in bytes'],
    ['live.numbox', 'length', 'Length', 'Length', 'Read', [97, 118, 74, 15], { type: 'float', min: 1, max: 300, init: 30, help: 'The most seconds of sound to read from the offset on.', fmt: '%.1f s' }, null, 'load', 'seconds at most'],
    ['live.numbox', 'rate', 'Rate', 'Rate', 'Read', [19, 139, 74, 15], { type: 'int', min: 1000, max: 192000, init: 48000, unit: 'hz', help: 'How many numbers per second: lower is slower and deeper.' }, null, 'load', 'samples a second'],
    ['live.text', 'reload', 'Reload', 'Reload', 'Read', [97, 137, 74, 19], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Reads the file again, for example after it changed on disk.' }, { mode: 0, text: 'RELOAD' }, 'load', 'read again'],
    ['live.tab', 'slices', 'Slices', 'Slices', 'File', [207, 140, 65, 13], { type: 'enum', list: ['4', '8', '16', '32'], init: 2, help: 'How many slices: C1 plays the first, each key up the next, and they repeat higher up.' }, null, 'load', 'how many'],
    ['live.tab', 'cut', 'Cut', 'Cut', 'File', [207, 154, 65, 12], { type: 'enum', list: ['Hits', 'Even'], init: 0, help: 'Hits cuts where the sound jumps up; Even cuts it into equal pieces.' }, null, 'load', 'where to cut'],
    ['live.tab', 'mode', 'Play Mode', 'Play', 'Pads', [19, 104, 170, 20], { type: 'enum', list: ['Shot', 'Gate', 'Loop', 'Rhythm'], init: 0, help: 'Shot plays the whole slice; Gate stops when the key is let go; Loop repeats it while held; Rhythm plays the slices as a beat while Live plays.' }, clear, 'play beat', 'how to play'],
    ['live.numbox', 'pitch', 'Pitch', 'Pitch', 'Pads', [19, 143, 40, 15], { type: 'int', min: -24, max: 24, init: 0, unit: 'st', help: 'Plays the slices faster and higher, or slower and lower, in semitones.' }, null, 'play', 'semitones'],
    ['live.numbox', 'level', 'Level', 'Level', 'Pads', [62, 143, 40, 15], { type: 'float', min: -36, max: 12, init: 0, unit: 'db', help: 'How loud. The sound starts quiet on purpose, so it never blasts.' }, null, 'play', 'loudness'],
    ['live.text', 'rev', 'Reverse', 'Reverse', 'Pads', [105, 130, 40, 28], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Plays each slice backwards.' }, { mode: 1, text: 'REV', texton: 'REV' }, 'play', 'backwards'],
    ['live.numbox', 'rhits', 'Rhythm Hits', 'Hits', 'Pads', [150, 6, 39, 30], { type: 'int', min: 0, max: 100, init: 50, unit: '%', help: 'Rhythm: more hits in the pattern, and shorter ones.' }, clear, 'play beat', 'how many hits'],
    ['live.numbox', 'rchop', 'Rhythm Chop', 'Chop', 'Pads', [150, 38, 39, 30], { type: 'int', min: 0, max: 5, init: 2, help: 'Rhythm: how often a step re-hits the slice before it or jumps anywhere in the file.' }, clear, 'beat', 're-hits and jumps'],
    ['live.numbox', 'rglitch', 'Rhythm Glitch', 'Glitch', 'Pads', [150, 70, 39, 30], { type: 'int', min: 0, max: 5, init: 1, help: 'Rhythm: how often a hit is reversed, ratcheted, or an octave up or down.' }, clear, 'play', 'glitched hits'],
    ['live.text', 'rlock', 'Rhythm Lock', 'Lock', 'Pads', [148, 130, 41, 28], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Rhythm: keeps the pattern as it is instead of changing it every bar.' }, { mode: 1, text: 'LOCK', texton: 'LOCKED' }, 'beat', 'keep this bar'],
  ];
  ctrls.find((c) => c[1] === 'slices')[8] = 'load beat';
  ctrls.forEach(([cls, k, long, short, card, rect, v, more, to, note], i) => {
    const X = 1290 + (i % 4) * 290, Y = 210 + Math.floor(i / 4) * 160;
    const c = p.control(cls, k, long, short, X, Y, { card, rect, v, more: more || {} });
    const box = p.get(c); box.patching_rect[2] = Math.min(box.patching_rect[2], 100); box.patching_rect[3] = Math.min(box.patching_rect[3], 30);
    if (v.fmt) Object.assign(box.saved_attribute_attributes.valueof, { parameter_unitstyle: 9, parameter_units: v.fmt });
    p.say(note, X + box.patching_rect[2] + 6, Y + 1);
    const py = Y + box.patching_rect[3] + 18;
    if (k === 'reload') { p.chain(c, p.obj('sel 1', X, py, { note: 'only the press' }), p.obj('s ---load', X, py + 34)); return; }
    const pre = p.obj('prepend ' + k, X, py, { w: 90 }); p.wire(c, 0, pre);
    to.split(' ').forEach((t, j) => p.wire(pre, 0, p.obj('s ---' + t, X + j * 70, py + 34 + j * 30)));
    p.chain(c, p.obj('prepend ' + k, X + 150, py, { w: 90 }), p.obj('s ---face', X + 150, py + 34));
    if (k === 'offset') p.wire(p.obj('r ---offsetset', X, Y - 35, { note: 'dragged in the window' }), 0, c);
  });
  [['SLICES', 'File', [176, 141, 30, 12]], ['CUT', 'File', [176, 154, 30, 12]], ['PITCH', 'Pads', [19, 131, 40, 12]], ['LEVEL', 'Pads', [62, 131, 40, 12]]].forEach(([t, card, rect], i) => p.label(t, 2440, 185 + i * 22, { card, rect }));
  p.say('names on the panel', 2440, 160);

  // 8. pictures
  p.block('Pictures', 'What the panel shows. Each picture is the same commented script (face.js) told which part it draws. Each hears every value (r ---face). The window and the pads answer clicks; Play and the Rhythm tiles let clicks through to the controls under them.', 30, 1260, 1340, 330, PINK);
  const pics = [ // role, section, panel rect, over a control?, where its clicks go
    ['file', 'File', [19, 6, 253, 160], true], ['bytes', 'Read', [19, 6, 152, 44], true], ['window', 'Read', [19, 74, 152, 40], false, 'offsetset'], ['pads', 'Pads', [19, 6, 126, 94], false, 'pad'], ['mode', 'Pads', [19, 104, 170, 20], true],
    ['rhy', 'Pads', [150, 6, 39, 94], true]];
  let px = 50;
  pics.forEach(([role, card, rect, over, back]) => {
    const id = p.script('face_' + role + '.js', "var ROLE = '" + role + "';\n" + read('face.js'), px, 1380, rect[2], rect[3], { io: [1, 1], ui: true, more: { varname: 'face_' + role, presentation: 1, panel: [card, rect, 0], ...(over ? { ignoreclick: 1 } : {}) } });
    if (role === 'mode' || role === 'rhy') p.toFront(id);
    p.wire(p.obj('r ---face', px, 1340), 0, id); p.say(role, px, 1380 + rect[3] + 4);
    if (back) p.wire(id, 0, p.obj('s ---' + back, px, 1380 + rect[3] + 30, { note: back === 'pad' ? 'to block 4' : 'to Offset' }));
    px += rect[2] + 70;
  });
  p.toFront(drop); // the drop zone lies over the file picture
  return [p, p.finish(1290, 1010)];
}

const [p, patcher] = build(), bad = T.check(p, patcher);
console.log(bad.length ? bad : 'tidy', patcher.lines.length, 'cords, width', patcher.devicewidth); if (bad.length) process.exitCode = 1;
T.save(__dirname + '/../Sonify Loader.amxd', p, patcher);
fs.writeFileSync(__dirname + '/patch.svg', T.drawPatch(patcher)); // the drawing tool doesn't know the drop zone and the picture: draw what they show
fs.writeFileSync(__dirname + '/panel.svg', T.drawPanel(p));
