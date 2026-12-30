// Builds Sonify Glitch (Live 12.2 or newer): node build.js
// The sound is all in glitch.genexpr (one gen~); this file lays out the patch and the panel.
const fs = require('fs'), T = require('./tidy.js');
const GREEN = '#3ee07f', PINK = '#ff4fd8', AMBER = '#ffc773', GREY = '#8f90a6';
const GEN = fs.readFileSync(__dirname + '/glitch.genexpr', 'utf8');
const FX = ['Stutter', 'Roll', 'Skip', 'Stop', 'Crush', 'Wobble', 'Delay', 'Freeze'];
const MSG = { rate: 'ratei', mix: 'wetdry', auto: 'autofire', sync: 'syncon' }; // gen~ names that avoid its own words (mix and rate are gen~ operators)
const RATES = ['1/32', '1/16', '1/8', '1/8 dot', '1/4', '1/2', '1 bar'];

// the patcher inside gen~: in 1-3 into one codebox, out 1-2 from it
function genPatcher(code) {
  const box = (id, b) => ({ box: { id, ...b } }), io = (id, text, x, y, ins, outs) => box(id, { maxclass: 'newobj', text, numinlets: ins, numoutlets: outs, outlettype: Array(outs).fill(''), patching_rect: [x, y, 40, 22] });
  return {
    fileversion: 1, appversion: { major: 9, minor: 0, revision: 0, architecture: 'x64', modernui: 1 }, classnamespace: 'dsp.gen', rect: [80, 100, 760, 640],
    boxes: [
      box('obj-1', { maxclass: 'codebox', code: code.replace(/\r?\n/g, '\r\n'), fontface: 0, fontname: '<Monospaced>', fontsize: 12, numinlets: 3, numoutlets: 2, outlettype: ['', ''], patching_rect: [20, 60, 700, 500] }),
      io('obj-2', 'in 1', 20, 20, 0, 1), io('obj-3', 'in 2', 360, 20, 0, 1), io('obj-4', 'in 3', 680, 20, 0, 1),
      io('obj-5', 'out 1', 20, 590, 1, 0), io('obj-6', 'out 2', 680, 590, 1, 0),
    ],
    lines: [['obj-2', 0, 'obj-1', 0], ['obj-3', 0, 'obj-1', 1], ['obj-4', 0, 'obj-1', 2], ['obj-1', 0, 'obj-5', 0], ['obj-1', 1, 'obj-6', 0]].map(([a, ao, b, bi]) => ({ patchline: { source: [a, ao], destination: [b, bi] } })),
  };
}

function build() {
  const p = new T.Patch('Sonify Glitch', 'Glitches the music in time with Live: stutter, roll, skip, tape stop, crush, wobble, dub delay and freeze. Press GLITCH (or let Auto fire) and the effect starts on the next 16th note.', { old: false, type: 'audio' });
  p.card('Glitch', GREEN, 236); p.card('Shape', PINK, 136); p.card('Auto', AMBER, 104);

  // 1. the sound
  p.block('Audio', 'The music goes through one gen~ that holds all eight effects (double-click it to read the commented code). While nothing is engaged the music passes untouched.', 30, 90, 600, 270, GREY);
  const pin = p.obj('plugin~', 50, 175, { w: 120, note: 'the music from Live' });
  const rg = p.obj('r ---gen', 340, 175);
  const ph = p.obj('phasor~ 16n @lock 1', 430, 175, { io: [2, 1], w: 140 }); p.say('16ths, locked to Live', 430, 200);
  const gen = p.obj('gen~', 50, 245, { w: 440, io: [3, 2], note: 'all effects', more: { patcher: genPatcher(GEN) } });
  p.say('settings arrive as messages: fx, on, amount, ratei, wetdry, tempo, syncon, autofire, chance', 50, 280, 440);
  const pout = p.obj('plugout~', 50, 315, { w: 440, note: 'back to Live' });
  p.wire(pin, 0, gen, 0); p.wire(pin, 1, gen, 1); p.wire(rg, 0, gen, 0); p.wire(ph, 0, gen, 2); p.wire(gen, 0, pout, 0); p.wire(gen, 1, pout, 1);

  // 2. Live's tempo
  p.block('Tempo', 'Asks Live for the song tempo and tells the effects, so Rate and the delay follow the song.', 30, 380, 600, 310, '#45e6d6');
  const td = p.obj('live.thisdevice', 50, 455, { w: 120, note: 'Live is ready' });
  const tt = p.obj('t b b', 50, 490, { w: 140, note: 'right first: which property, then whose' });
  const prop = p.msg('property tempo', 180, 530, { note: 'what to watch' });
  const path = p.msg('path live_set', 50, 565);
  const lp = p.obj('live.path', 50, 600, { w: 120, note: 'the song' });
  const obs = p.obj('live.observer', 270, 600, { w: 130 }); p.say('the tempo, whenever it changes', 410, 601);
  p.chain(td, tt); p.wire(tt, 1, prop); p.wire(tt, 0, path); p.chain(path, lp); p.wire(lp, 0, obs, 1); p.wire(prop, 0, obs, 0);
  const pt = p.obj('prepend tempo', 270, 640), st = p.obj('s ---gen', 400, 640);
  p.wire(obs, 0, pt); p.chain(pt, st);

  // 3. the controls
  p.block('Controls', 'The panel. Each control tells the gen~ its value as a message. Rate is a menu position; the gen~ turns it into a note length. Dice (block 4) turns these controls through named sends.', 650, 90, 900, 640, GREEN);
  const ctrls = [ // class, name, long, short, section, panel rect, value, extra, [x, y] in the patch, note
    ['live.tab', 'fx', 'Effect', 'Effect', 'Glitch', [21, 7, 74, 155], { type: 'enum', list: FX, init: 0, help: 'Which effect GLITCH (and Auto) plays.' }, { num_lines_patching: 8, num_lines_presentation: 8 }, [740, 210], 'the effect'],
    ['live.text', 'on', 'Glitch', 'Glitch', 'Glitch', [101, 7, 129, 155], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Engages the effect on the next 16th; press again to let go. Map it to a pad.' }, { mode: 1, text: 'GLITCH', texton: 'GLITCHING', fontsize: 18 }, [1130, 175], 'the big button'],
    ['live.dial', 'amount', 'Amount', 'Amount', 'Shape', [16, 6, 44, 48], { type: 'int', max: 100, init: 50, unit: '%', help: 'How hard the effect goes: chop, roll depth, stickiness, stop time, grit, wobble, feedback or shimmer.' }, null, [740, 385], 'how hard'],
    ['live.dial', 'mix', 'Mix', 'Mix', 'Shape', [70, 6, 44, 48], { type: 'int', max: 100, init: 100, unit: '%', help: 'How much of the effect replaces the music (or how loud the echoes are).' }, null, [920, 385], 'wet / dry'],
    ['live.menu', 'rate', 'Rate', 'Rate', 'Shape', [16, 76, 98, 18], { type: 'enum', list: RATES, init: 1, help: 'The length of the effect: repeat, roll start, tape stop time, delay time, freeze length.' }, null, [1100, 385], 'note length'],
    ['live.text', 'sync', 'Sync', 'Sync', 'Shape', [16, 112, 98, 22], { type: 'enum', list: ['off', 'on'], init: 1, help: 'On: GLITCH starts on the next 16th of Live. Off: at once.' }, { mode: 1, text: 'FREE', texton: 'SYNC 16THS' }, [1300, 385], 'on the grid?'],
    ['live.text', 'auto', 'Auto', 'Auto', 'Auto', [16, 6, 80, 22], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Fires short glitches by itself, 1 to 4 sixteenths long, by chance.' }, { mode: 1, text: 'AUTO', texton: 'AUTO ON' }, [740, 560], 'glitches by itself'],
    ['live.dial', 'chance', 'Chance', 'Chance', 'Auto', [28, 34, 44, 48], { type: 'int', max: 100, init: 25, unit: '%', help: 'How often Auto fires, per 16th note.' }, null, [960, 560], 'how often'],
  ];
  const ids = {};
  ctrls.forEach(([cls, k, long, short, card, rect, v, more, [X, Y], note]) => {
    const c = p.control(cls, k, long, short, X, Y, { card, rect, v, more: more || {} }); ids[k] = c;
    const box = p.get(c); if (box.patching_rect[3] > 60) box.patching_rect[3] = 60; // tall on the panel, compact in the patch
    p.say(note, X + rect[2] + 8, Y + 1);
    const py = Y + box.patching_rect[3] + 14, pp = p.obj('prepend ' + (MSG[k] || k), X, py, { w: 100 }), sg = p.obj('s ---gen', X, py + 34);
    p.chain(c, pp, sg);
  });
  [['fx', 'dfx'], ['amount', 'damt'], ['rate', 'drate']].forEach(([k, n]) => { // Dice's rolls arrive here, right above the control they turn
    const c = p.get(ids[k]), r = p.obj('r ---' + n, c.patching_rect[0], c.patching_rect[1] - 35); p.wire(r, 0, ids[k]);
  });
  p.label('RATE', 1440, 175, { card: 'Shape', rect: [16, 62, 60, 12] });
  p.label('START', 1440, 205, { card: 'Shape', rect: [16, 98, 98, 12] });

  // 4. dice
  p.block('Dice', 'Rolls a new effect, amount and rate. It turns the real controls, so the result can be changed and is saved with the set. Mix, Sync and Auto stay as they are.', 650, 750, 900, 300, AMBER);
  const dice = p.control('live.text', 'dice', 'Dice', 'Dice', 670, 825, { card: 'Auto', rect: [16, 92, 80, 66], v: { type: 'enum', list: ['off', 'on'], init: 0, help: 'Rolls a new effect, amount and rate.' }, more: { mode: 0, text: 'DICE', fontsize: 14 } });
  p.say('the button', 758, 826);
  const s1 = p.obj('sel 1', 670, 910, { note: 'only the press' }), tb = p.obj('t b b b', 670, 945, { w: 360, note: 'right to left: rate, amount, effect' });
  const rf = p.obj('random 8', 670, 980, { note: 'effect' }), ra = p.obj('random 101', p.under(tb, 1), 980, { note: 'amount' }), rr = p.obj('random 7', p.under(tb, 2), 980, { note: 'rate' });
  p.chain(dice, s1, tb); p.wire(tb, 0, rf); p.wire(tb, 1, ra); p.wire(tb, 2, rr);
  p.wire(rf, 0, p.obj('s ---dfx', 670, 1015)); p.wire(ra, 0, p.obj('s ---damt', p.under(tb, 1), 1015)); p.wire(rr, 0, p.obj('s ---drate', p.under(tb, 2), 1015));
  return [p, p.finish(30, 710)];
}

const [p, patcher] = build(), bad = T.check(p, patcher);
console.log(bad.length ? bad : 'tidy', patcher.lines.length, 'cords, width', patcher.devicewidth); if (bad.length) process.exitCode = 1;
fs.mkdirSync(__dirname + '/..', { recursive: true });
T.save(__dirname + '/../Sonify Glitch.amxd', p, patcher);
fs.writeFileSync(__dirname + '/patch.svg', T.drawPatch(patcher)); fs.writeFileSync(__dirname + '/panel.svg', T.drawPanel(p));
