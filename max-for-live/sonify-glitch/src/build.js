// Builds Sonify Glitch (Live 12.2 or newer): node build.js
// The sound is all in glitch.genexpr (one gen~); this file lays out the patch and the panel.
const fs = require('fs'), T = require('./tidy.js');
const GREEN = '#3ee07f', PINK = '#ff4fd8', AMBER = '#ffc773', GREY = '#8f90a6';
const GEN = fs.readFileSync(__dirname + '/glitch.genexpr', 'utf8'), FACE = fs.readFileSync(__dirname + '/face.js', 'utf8');
const FX = ['Stutter', 'Roll', 'Skip', 'Stop', 'Crush', 'Wobble', 'Delay', 'Freeze'];
const MSG = { rate: 'ratei', mix: 'wetdry', auto: 'autofire', sync: 'syncon' }; // gen~ names that avoid its own words (mix and rate are gen~ operators)
const RATES = ['1/32', '1/16', '1/8', '1/8.', '1/4', '1/2', 'bar'];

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
  p.card('Glitch', GREEN, 252); p.card('Shape', PINK, 186); p.card('Auto', AMBER, 108);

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
  p.block('Controls', 'The real controls: Live maps, automates and saves these. Each tells the gen~ its value (left) and the pictures (right). Dice and the pictures turn them through the receivers above them.', 650, 90, 1100, 650, GREEN);
  const CLEAR = [0, 0, 0, 0], clear = { bgcolor: CLEAR, bgoncolor: CLEAR, activebgcolor: CLEAR, activebgoncolor: CLEAR, textcolor: CLEAR, textoncolor: CLEAR, activetextcolor: CLEAR, activetextoncolor: CLEAR, bordercolor: CLEAR, focusbordercolor: CLEAR };
  const ctrls = [ // class, name, long, short, section, panel rect, value, extra, [x, y] in the patch, note, receivers
    ['live.tab', 'fx', 'Effect', 'Effect', 'Glitch', [21, 7, 225, 90], { type: 'enum', list: FX, init: 0, help: 'Which effect GLITCH (and Auto) plays.' }, { num_lines_patching: 2, num_lines_presentation: 2, ...clear }, [670, 210], 'the effect tiles', ['dfx']],
    ['live.text', 'on', 'Glitch', 'Glitch', 'Glitch', [21, 103, 225, 59], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Engages the effect on the next 16th; press again to let go. Map it to a pad.' }, { mode: 1, text: 'GLITCH', texton: 'GLITCHING', ...clear }, [940, 210], 'the big button', []],
    ['live.numbox', 'amount', 'Amount', 'Amount', 'Shape', [19, 70, 40, 15], { type: 'int', max: 100, init: 50, unit: '%', help: 'How hard the effect goes. Drag the picture above it, or this number.' }, null, [1210, 210], 'how hard', ['damt', 'amountset']],
    ['live.numbox', 'chance', 'Chance', 'Chance', 'Auto', [61, 130, 41, 15], { type: 'int', max: 100, init: 25, unit: '%', help: 'How often Auto fires, per 16th note. Drag the steps above it, or this number.' }, null, [1480, 210], 'how often', ['chanceset']],
    ['live.tab', 'rate', 'Rate', 'Rate', 'Shape', [19, 89, 163, 17], { type: 'enum', list: RATES, init: 1, help: 'The length of the effect: repeat, roll start, tape stop time, delay time, freeze length.' }, null, [670, 440], 'note length', ['drate']],
    ['live.dial', 'mix', 'Mix', 'Mix', 'Shape', [19, 112, 44, 48], { type: 'int', max: 100, init: 100, unit: '%', help: 'How much of the effect replaces the music (or how loud the echoes are).' }, null, [940, 440], 'wet / dry', []],
    ['live.text', 'sync', 'Sync', 'Sync', 'Shape', [70, 112, 112, 44], { type: 'enum', list: ['off', 'on'], init: 1, help: 'On: GLITCH starts on the next 16th of Live. Off: at once.' }, { mode: 1, text: 'FREE', texton: 'SYNC 16THS', ...clear }, [1210, 440], 'on the grid?', []],
    ['live.text', 'auto', 'Auto', 'Auto', 'Auto', [19, 77, 83, 20], { type: 'enum', list: ['off', 'on'], init: 0, help: 'Fires short glitches by itself, 1 to 4 sixteenths long, by chance.' }, { mode: 1, text: 'AUTO', texton: 'AUTO ON' }, [1480, 440], 'glitches by itself', []],
  ];
  const ids = {};
  ctrls.forEach(([cls, k, long, short, card, rect, v, more, [X, Y], note, rec]) => {
    const c = p.control(cls, k, long, short, X, Y, { card, rect, v, more: more || {} }); ids[k] = c;
    const box = p.get(c); box.patching_rect[3] = Math.min(box.patching_rect[3], 60); box.patching_rect[2] = Math.min(box.patching_rect[2], 120);
    p.say(note, X + box.patching_rect[2] + 8, Y + 1);
    const py = Y + box.patching_rect[3] + 14;
    p.chain(c, p.obj('prepend ' + (MSG[k] || k), X, py, { w: 100 }), p.obj('s ---gen', X, py + 34));
    p.chain(c, p.obj('prepend ' + k, X + 130, py, { w: 90 }), p.obj('s ---face', X + 130, py + 34));
    rec.forEach((n, i) => p.wire(p.obj('r ---' + n, X + i * 100, Y - 35), 0, c));
  });
  p.label('CHANCE', 1700, 183, { card: 'Auto', rect: [19, 133, 40, 12] }); p.say('a name on the panel', 1700, 160);

  // 4. dice
  p.block('Dice', 'Rolls a new effect, amount and rate. It turns the real controls, so the result can be changed and is saved with the set. Mix, Sync and Auto stay as they are.', 650, 760, 1100, 300, AMBER);
  const dice = p.control('live.text', 'dice', 'Dice', 'Dice', 670, 835, { card: 'Auto', rect: [19, 7, 83, 64], v: { type: 'enum', list: ['off', 'on'], init: 0, help: 'Rolls a new effect, amount and rate.' }, more: { mode: 0, text: 'DICE', ...clear } });
  p.get(dice).patching_rect[3] = 40; p.say('the button', 760, 836);
  const s1 = p.obj('sel 1', 670, 900, { note: 'only the press' }), tb = p.obj('t b b b', 670, 935, { w: 360, note: 'right to left: rate, amount, effect' });
  const rf = p.obj('random 8', 670, 970, { note: 'effect' }), ra = p.obj('random 101', p.under(tb, 1), 970, { note: 'amount' }), rr = p.obj('random 7', p.under(tb, 2), 970, { note: 'rate' });
  p.chain(dice, s1, tb); p.wire(tb, 0, rf); p.wire(tb, 1, ra); p.wire(tb, 2, rr);
  p.wire(rf, 0, p.obj('s ---dfx', 670, 1005)); p.wire(ra, 0, p.obj('s ---damt', p.under(tb, 1), 1005)); p.wire(rr, 0, p.obj('s ---drate', p.under(tb, 2), 1005));
  p.chain(dice, p.obj('prepend dice', 1300, 900, { w: 90 }), p.obj('s ---face', 1300, 935)); p.say('so the dice roll', 1398, 901);

  // 5. pictures
  p.block('Pictures', 'What the panel shows. Each picture is the same commented script (face.js) told which part it draws. Over a button or tab they let clicks through; Amount and Chance can be dragged, and set the real control. Each hears every control\'s value (r ---face).', 650, 1080, 1250, 260, PINK);
  const pics = [ // role, section, panel rect, over a control?, receiver for drags
    ['fx', 'Glitch', [21, 7, 225, 90], true], ['button', 'Glitch', [21, 103, 225, 59], true], ['amount', 'Shape', [19, 7, 163, 60], false, 'amountset'],
    ['amtdesc', 'Shape', [62, 70, 120, 15], true], ['sync', 'Shape', [70, 112, 112, 44], true], ['dice', 'Auto', [19, 7, 83, 64], true], ['chance', 'Auto', [19, 102, 83, 24], false, 'chanceset']];
  let px = 670;
  pics.forEach(([role, card, rect, over, back]) => {
    const id = p.script('face_' + role + '.js', "var ROLE = '" + role + "';\n" + FACE, px, 1200, rect[2], rect[3], { io: [1, 1], ui: true, more: { varname: 'face_' + role, presentation: 1, panel: [card, rect, 0], ...(over ? { ignoreclick: 1 } : {}) } });
    if (over) p.toFront(id);
    p.wire(p.obj('r ---face', px, 1160), 0, id); p.say(role, px, 1200 + rect[3] + 4);
    if (back) p.wire(id, 0, p.obj('s ---' + back, px, 1200 + rect[3] + 30, { note: 'to the control' }));
    px += rect[2] + 18;
  });
  return [p, p.finish(30, 710)];
}

const [p, patcher] = build(), bad = T.check(p, patcher);
console.log(bad.length ? bad : 'tidy', patcher.lines.length, 'cords, width', patcher.devicewidth); if (bad.length) process.exitCode = 1;
fs.mkdirSync(__dirname + '/..', { recursive: true });
T.save(__dirname + '/../Sonify Glitch.amxd', p, patcher);
fs.writeFileSync(__dirname + '/patch.svg', T.drawPatch(patcher)); fs.writeFileSync(__dirname + '/panel.svg', T.drawPanel(p));
