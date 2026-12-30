// Builds Sonify Glitch (Live 12.2 or newer): node build.js
// The sound is all in glitch.genexpr (one gen~); this file lays out the patch and the panel.
const fs = require('fs'), T = require('./tidy.js');
const GREEN = '#3ee07f', PINK = '#ff4fd8', AMBER = '#ffc773', GREY = '#8f90a6';
const read = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8');
const GEN = read('glitch.genexpr'), COMMON = read('common.js'), FACE = read('face.js'), WIN = read('window.js'), BRAIN = read('brain.js');
const FX = ['Stutter', 'Roll', 'Skip', 'Stop', 'Crush', 'Wobble', 'Rhythm', 'Freeze'], PRE = ['st', 'ro', 'sk', 'sp', 'cr', 'wb', 'rh', 'fz'];
const RATES = ['1/32', '1/16', '1/8', '1/8.', '1/4', '1/2', 'bar'];

// the patcher inside gen~: in 1-3 into one codebox, out 1-2 from it
function genPatcher(code) {
  const box = (id, b) => ({ box: { id, ...b } }), io = (id, text, x, y, ins, outs) => box(id, { maxclass: 'newobj', text, numinlets: ins, numoutlets: outs, outlettype: Array(outs).fill(''), patching_rect: [x, y, 40, 22] });
  return {
    fileversion: 1, appversion: { major: 9, minor: 0, revision: 0, architecture: 'x64', modernui: 1 }, classnamespace: 'dsp.gen', rect: [80, 100, 760, 640],
    boxes: [
      box('obj-1', { maxclass: 'codebox', code: code.replace(/\r?\n/g, '\r\n'), fontface: 0, fontname: '<Monospaced>', fontsize: 12, numinlets: 3, numoutlets: 3, outlettype: ['', '', ''], patching_rect: [20, 60, 700, 500] }),
      io('obj-2', 'in 1', 20, 20, 0, 1), io('obj-3', 'in 2', 360, 20, 0, 1), io('obj-4', 'in 3', 680, 20, 0, 1),
      io('obj-5', 'out 1', 20, 590, 1, 0), io('obj-6', 'out 2', 360, 590, 1, 0), io('obj-7', 'out 3', 680, 590, 1, 0),
    ],
    lines: [['obj-2', 0, 'obj-1', 0], ['obj-3', 0, 'obj-1', 1], ['obj-4', 0, 'obj-1', 2], ['obj-1', 0, 'obj-5', 0], ['obj-1', 1, 'obj-6', 0], ['obj-1', 2, 'obj-7', 0]].map(([a, ao, b, bi]) => ({ patchline: { source: [a, ao], destination: [b, bi] } })),
  };
}


// ---- every control: [name, long name, short name, kind, start, extra]. Kinds: int/float with min, max, unit; enum with a list.
// to: 'face' = not a gen~ setting (it goes to the script and the pictures only). w: shown in the ADVANCED window, on tab `tab`.
const LEN = ['Rate', '1/32', '1/16', '1/8', '1/8.', '1/4', '1/2', 'bar'];
const P = [];
const add = (n, long, short, t, d, x) => P.push({ n, long, short, t, d, ...x });
add('on', 'Glitch', 'Glitch', 'enum', 0, { list: ['off', 'on'], help: 'Plays every effect that has an amount, from the next 16th; press again to let go. Map it to a pad.' });
add('ratei', 'Rate', 'Rate', 'enum', 1, { list: RATES, help: 'The length every effect follows unless its own Length says otherwise.' });
add('wetdry', 'Mix', 'Mix', 'int', 100, { min: 0, max: 100, u: '%', help: 'How much of the glitched sound replaces the music.' });
add('syncon', 'Sync', 'Sync', 'enum', 1, { list: ['off', 'on'], help: 'On: GLITCH starts on the next 16th of Live. Off: at once.' });
add('autofire', 'Auto', 'Auto', 'enum', 0, { list: ['off', 'on'], help: 'Fires short glitches by itself, 1 to 4 sixteenths long, by chance; with Every, the dice roll by themselves too.' });
add('chance', 'Chance', 'Chance', 'int', 25, { min: 0, max: 100, u: '%', help: 'How often Auto fires, per 16th note.' });
add('every', 'Dice Every', 'Every', 'enum', 0, { list: ['off', '1/4', '1/2', '1 bar', '2 bars', '4 bars', '8 bars'], to: 'face', help: 'With Auto on, the dice roll by themselves this often, on Live\'s grid.' });
add('dice', 'Dice', 'Dice', 'enum', 0, { list: ['off', 'on'], to: 'face', help: 'Gives one to three effects a new amount and turns the others off.' });
add('chainmode', 'Chain Mode', 'Chain', 'enum', 0, { list: ['Cascade', 'Parallel'], w: 1, tab: 8, help: 'Cascade: the effects one after the other. Parallel: side by side, blended by the mixer.' });
add('drylvl', 'Dry Level', 'Dry', 'int', 0, { min: 0, max: 100, u: '%', w: 1, tab: 8, help: 'In Parallel: how much of the untouched music the mixer adds.' });
const SAY = ['repeats', 'roll', 'skips', 'tape stop', 'crush', 'wobble', 'rhythm', 'freeze'];
PRE.forEach((pre, e) => {
  const F = FX[e];
  add(pre + '_amt', F + ' Amount', F.slice(0, 5), 'int', e === 0 ? 50 : 0, { min: 0, max: 100, u: '%', l: e === 6 ? 'HITS' : 'AMOUNT', tab: e, help: 'How hard ' + F + ' goes; 0 leaves it out.' + (e === 6 ? ' For Rhythm: more hits, shorter.' : '') });
  add(pre + '_mix', F + ' Mix', F.slice(0, 4) + ' Mix', 'int', 100, { min: 0, max: 100, u: '%', w: 1, tab: 8, help: 'In Cascade: how much of ' + F + ' replaces what reaches it.' });
  add(pre + '_lvl', F + ' Level', F.slice(0, 4) + ' Lvl', 'int', 100, { min: 0, max: 100, u: '%', w: 1, tab: 8, help: 'In Parallel: how loud ' + F + ' is in the mixer.' });
  add(pre + '_pan', F + ' Pan', F.slice(0, 4) + ' Pan', 'int', 0, { min: -100, max: 100, w: 1, tab: 8, help: 'In Parallel: where ' + F + ' sits, left to right.' });
});
const adv = (e, n, long, short, t, d, x) => add(n, FX[e] + ' ' + long, short, t, d, { w: 1, tab: e, l: long.toUpperCase(), ...x });
adv(0, 'st_len', 'Length', 'St Len', 'enum', 0, { list: LEN, help: 'How long the repeated piece is; Rate follows the Rate tiles.' });
adv(0, 'st_gate', 'Gate', 'St Gate', 'int', 100, { min: 10, max: 100, u: '%', help: 'How much of each repeat sounds before a gap.' });
adv(0, 'st_pitch', 'Pitch Step', 'St Pitch', 'int', 0, { min: -12, max: 12, u: 'st', help: 'Each repeat this many semitones higher (or lower) than the last.' });
adv(0, 'st_rev', 'Reverse', 'St Rev', 'int', 0, { min: 0, max: 100, u: '%', help: 'How many of the repeats play backwards.' });
adv(0, 'st_fade', 'Fade', 'St Fade', 'float', 1.5, { min: 0.5, max: 20, u: 'ms', help: 'The fade at each cut: short is snappy, long is soft.' });
adv(1, 'ro_len', 'Length', 'Ro Len', 'enum', 0, { list: LEN, help: 'How long the first repeats are, before they halve.' });
adv(1, 'ro_rise', 'Rise', 'Ro Rise', 'int', 0, { min: 0, max: 12, u: 'st', help: 'How far the pitch bends up as it rolls.' });
adv(1, 'ro_gate', 'Gate', 'Ro Gate', 'int', 100, { min: 10, max: 100, u: '%', help: 'How much of each repeat sounds before a gap.' });
adv(2, 'sk_chunk', 'Chunk', 'Sk Chunk', 'int', 120, { min: 20, max: 400, u: 'ms', help: 'The longest chunk that can stick.' });
adv(2, 'sk_back', 'Back', 'Sk Back', 'int', 0, { min: 0, max: 100, u: '%', help: 'How often it jumps backwards instead of on.' });
adv(3, 'sp_len', 'Length', 'Sp Len', 'enum', 0, { list: LEN, help: 'The length the stop time is counted in.' });
adv(3, 'sp_curve', 'Curve', 'Sp Curve', 'int', 40, { min: 0, max: 100, u: '%', help: 'Low: drops at once, then hangs. High: holds, then drops.' });
adv(3, 'sp_dir', 'Direction', 'Sp Dir', 'enum', 0, { list: ['Stop', 'Start'], help: 'Stop slows to a halt; Start speeds up from a halt.' });
adv(4, 'cr_drive', 'Drive', 'Cr Drive', 'int', 0, { min: 0, max: 100, u: '%', help: 'Pushes the sound into saturation before it is crushed.' });
adv(4, 'cr_tone', 'Tone', 'Cr Tone', 'int', 100, { min: 0, max: 100, u: '%', help: 'Darkens the crushed sound; 100 leaves it open.' });
adv(5, 'wb_speed', 'Speed', 'Wb Speed', 'enum', 0, { list: ['Free'].concat(LEN.slice(1)), help: 'Free: the amount sets the speed. A length: one sway each, in time.' });
adv(5, 'wb_shape', 'Shape', 'Wb Shape', 'enum', 0, { list: ['Sine', 'Square', 'Random'], help: 'How it sways: smooth, jumping, or wandering.' });
adv(5, 'wb_width', 'Width', 'Wb Width', 'int', 0, { min: 0, max: 100, u: '%', help: 'Sways the left and right sides apart.' });
adv(6, 'rh_chop', 'Chop', 'Rh Chop', 'int', 2, { min: 0, max: 5, help: 'How often a hit re-plays a recent hit or jumps back into the recorded bars.' });
adv(6, 'rh_glitch', 'Glitch', 'Rh Glitch', 'int', 1, { min: 0, max: 5, help: 'How often a hit is reversed, ratcheted, crushed, pitched or stuttered.' });
adv(6, 'rh_bars', 'Bars', 'Rh Bars', 'int', 2, { min: 1, max: 4, tile: 1, help: 'How many bars back a jump can reach.' });
adv(6, 'rh_lock', 'Lock', 'Rh Lock', 'enum', 0, { list: ['off', 'on'], to: 'face', tile: 1, help: 'Keeps the pattern as it is instead of changing it each bar.' });
adv(6, 'rh_newp', 'New Pattern', 'Rh New', 'enum', 0, { list: ['off', 'on'], to: 'face', tile: 1, help: 'Makes a new pattern now.' });
adv(7, 'fz_len', 'Length', 'Fz Len', 'enum', 0, { list: LEN, help: 'How long the frozen grains are.' });
adv(7, 'fz_pitch', 'Pitch', 'Fz Pitch', 'int', 0, { min: -12, max: 12, u: 'st', help: 'Plays the frozen sound higher or lower.' });
// what the scripts know of each control
const PARAMS = P.map((q) => ({ n: q.n, d: q.d, t: q.t, min: q.list ? 0 : q.min, max: q.list ? q.list.length - 1 : q.max, list: q.list, u: q.u, w: q.w || 0, tab: q.tab === undefined ? -1 : q.tab, l: q.l || q.long.toUpperCase(), tile: q.tile || 0 }));
const script = (role, code) => (role ? "var ROLE = '" + role + "';\n" : '') + 'var PARAMS = ' + JSON.stringify(PARAMS) + ';\n' + COMMON + '\n' + code;

// the little patcher the ADVANCED button opens: one picture that hears every value and talks to the script
function winPatcher() {
  const box = (id, b) => ({ box: { id, ...b } });
  const c = (id, text, x, y, w) => box(id, { maxclass: 'comment', text, numinlets: 1, numoutlets: 0, patching_rect: [x, y, w, 20] });
  return {
    fileversion: 1, appversion: { major: 9, minor: 0, revision: 0, architecture: 'x64', modernui: 1 }, classnamespace: 'box', rect: [140, 140, 620, 300], openinpresentation: 1,
    default_fontsize: 12, default_fontface: 0, default_fontname: 'Arial', gridonopen: 1, gridsize: [10, 10], toolbarvisible: 0, description: 'The ADVANCED window', digest: '', tags: '', autosave: 0,
    boxes: [
      box('obj-1', { maxclass: 'inlet', numinlets: 0, numoutlets: 1, outlettype: [''], patching_rect: [20, 20, 30, 30], comment: 'opened by pcontrol' }),
      c('obj-2', 'THE ADVANCED WINDOW. The picture below is the whole window (window.js): it hears every value and sends what you change to the script, which turns the real controls.', 60, 20, 640),
      box('obj-3', { maxclass: 'newobj', text: 'r ---gen', numinlets: 0, numoutlets: 1, outlettype: [''], patching_rect: [20, 70, 70, 22] }),
      box('obj-4', { maxclass: 'newobj', text: 'r ---face', numinlets: 0, numoutlets: 1, outlettype: [''], patching_rect: [110, 70, 70, 22] }),
      c('obj-5', 'every control\'s value; the chain, the pattern, the 16th that plays', 190, 71, 400),
      box('obj-6', { maxclass: 'v8ui', filename: 'none', textfile: { text: script('', WIN), filename: 'none', flags: 0, embed: 1, autowatch: 1 }, border: 0, numinlets: 1, numoutlets: 1, outlettype: [''], parameter_enable: 0, patching_rect: [20, 110, 620, 300], presentation: 1, presentation_rect: [0, 0, 620, 300] }),
      box('obj-7', { maxclass: 'newobj', text: 's ---win', numinlets: 1, numoutlets: 0, patching_rect: [20, 430, 70, 22] }),
      c('obj-8', 'to the script (block 5)', 100, 431, 200),
    ],
    lines: [['obj-3', 0, 'obj-6', 0], ['obj-4', 0, 'obj-6', 0], ['obj-6', 0, 'obj-7', 0]].map(([a, ao, b, bi]) => ({ patchline: { source: [a, ao], destination: [b, bi] } })),
  };
}

function build() {
  const p = new T.Patch('Sonify Glitch', 'Glitches the music in time with Live: stutter, roll, skip, tape stop, crush, wobble, rhythm and freeze, played together one after the other or side by side. Press GLITCH (or let Auto fire) and they start on the next 16th note.', { old: false, type: 'audio' });
  p.card('Glitch', GREEN, 300); p.card('Shape', PINK, 138); p.card('Auto', AMBER, 108);

  // 1. the sound
  p.block('Audio', 'The music goes through one gen~ that holds all eight effects and the chain (double-click it to read the commented code). While nothing is engaged the music passes untouched. Its third output says which 16th of the bar plays.', 30, 90, 600, 360, GREY);
  const pin = p.obj('plugin~', 50, 175, { w: 120, note: 'the music from Live' });
  const rg = p.obj('r ---gen', 340, 175);
  const ph = p.obj('phasor~ 1n @lock 1', 430, 175, { io: [2, 1], w: 140 }); p.say('the bar, locked to Live', 430, 200);
  const gen = p.obj('gen~', 50, 245, { w: 440, io: [3, 3], note: 'all effects', more: { patcher: genPatcher(GEN) } });
  p.say('settings arrive as messages named like the controls', 50, 280, 440);
  const pout = p.obj('plugout~', 50, 315, { w: 220, note: 'back to Live' });
  p.wire(pin, 0, gen, 0); p.wire(pin, 1, gen, 1); p.wire(rg, 0, gen, 0); p.wire(ph, 0, gen, 2); p.wire(gen, 0, pout, 0); p.wire(gen, 1, pout, 1);
  const snap = p.obj('snapshot~ 10', p.under(gen, 2), 300, { io: [2, 1], w: 90, note: 'every 10 ms' }), chg = p.obj('change', p.under(gen, 2), 335, { w: 90, note: 'only news' });
  p.wire(gen, 2, snap); p.chain(snap, chg, p.obj('prepend step', p.under(gen, 2), 370, { w: 90 }), p.obj('s ---face', p.under(gen, 2), 405));

  // 2. Live's tempo
  p.block('Tempo', 'Asks Live for the song tempo and tells the effects, so every length follows the song.', 30, 470, 600, 290, '#45e6d6');
  const td = p.obj('live.thisdevice', 50, 545, { w: 120, note: 'Live is ready' });
  const tt = p.obj('t b b', 50, 580, { w: 140, note: 'right first: which property, then whose' });
  const prop = p.msg('property tempo', 180, 620, { note: 'what to watch' });
  const path = p.msg('path live_set', 50, 655);
  const lp = p.obj('live.path', 50, 690, { w: 120, note: 'the song' });
  const obs = p.obj('live.observer', 270, 690, { w: 130 }); p.say('the tempo, whenever it changes', 410, 691);
  p.chain(td, tt); p.wire(tt, 1, prop); p.wire(tt, 0, path); p.chain(path, lp); p.wire(lp, 0, obs, 1); p.wire(prop, 0, obs, 0);
  const pt = p.obj('prepend tempo', 270, 730); p.wire(obs, 0, pt); p.chain(pt, p.obj('s ---gen', 400, 730));

  // 3. the panel's controls and 4. the window's controls: each tells the gen~ (or, for the ones that aren't sound,
  // the script and the pictures) its value under its own name
  const CLEAR = [0, 0, 0, 0], clear = { bgcolor: CLEAR, bgoncolor: CLEAR, activebgcolor: CLEAR, activebgoncolor: CLEAR, textcolor: CLEAR, textoncolor: CLEAR, activetextcolor: CLEAR, activetextoncolor: CLEAR, bordercolor: CLEAR, focusbordercolor: CLEAR, activeslidercolor: CLEAR, tricolor: CLEAR };
  const row = (i) => [19 + (i % 2) * 140, Math.round(7 + Math.floor(i / 2) * 24.75), 136, 21];
  const PANEL = { // where a control sits on the panel: [class, section, rect, extra]
    on: ['live.text', 'Glitch', [19, 105, 276, 57], { mode: 1, text: 'GLITCH', texton: 'GLITCHING', ...clear }],
    ratei: ['live.tab', 'Shape', [19, 7, 116, 37], { num_lines_patching: 2, num_lines_presentation: 2 }],
    wetdry: ['live.dial', 'Shape', [17, 60, 44, 48]],
    syncon: ['live.text', 'Shape', [64, 63, 71, 50], { mode: 1, text: 'FREE', texton: 'SYNC 16THS', ...clear }],
    dice: ['live.text', 'Auto', [19, 7, 83, 44], { mode: 0, text: 'DICE', ...clear }],
    every: ['live.menu', 'Auto', [58, 54, 44, 17]],
    autofire: ['live.text', 'Auto', [19, 77, 83, 20], { mode: 1, text: 'AUTO', texton: 'AUTO ON' }],
    chance: ['live.numbox', 'Auto', [19, 102, 83, 48], clear],
  };
  PRE.forEach((pre, i) => { PANEL[pre + '_amt'] = ['live.numbox', 'Glitch', row(i), clear]; });
  const NOTE = { on: 'the big button', ratei: 'every length', wetdry: 'how much replaces the music', syncon: 'on the grid?', dice: 'roll now', every: 'roll by itself', autofire: 'glitches by itself', chance: 'how often',
    chainmode: 'cascade or parallel', drylvl: 'untouched music in Parallel' };
  p.block('Panel', 'The controls on the panel: Live maps, automates and saves these. The eight amounts, Glitch, Sync, Dice and Chance are see-through, under their pictures (block 7).', 650, 90, 1170, 830, GREEN);
  p.block('Window', 'The controls of the ADVANCED window. They are not on the panel, but Live automates and saves them like the others; the window turns them through the script (block 5).', 650, 940, 1700, 1360, '#45e6d6');
  let np = 0, nw = 0;
  P.forEach((q) => {
    const at = PANEL[q.n], i = at ? np++ : nw++, cols = at ? 4 : 6, X = 670 + (i % cols) * 280, Y = (at ? 210 : 1060) + Math.floor(i / cols) * 140;
    const v = q.t === 'enum' ? { type: 'enum', list: q.list, init: q.d, help: q.help } : { type: q.t, min: q.min, max: q.max, init: q.d, unit: q.u === 'ms' ? 'ms' : q.u === 'st' ? 'st' : q.u === '%' ? '%' : q.t, help: q.help };
    const cls = at ? at[0] : q.t === 'enum' ? (q.list.length > 2 ? 'live.menu' : 'live.text') : 'live.numbox';
    const extra = at ? at[3] || {} : cls === 'live.text' ? { mode: q.n === 'rh_newp' ? 0 : 1, text: q.short.toUpperCase(), texton: q.short.toUpperCase() } : {};
    const c = p.control(cls, q.n, q.long, q.short, X, Y, { card: at ? at[1] : 'Glitch', rect: at ? at[2] : [0, 0, 60, 18], v, more: extra });
    const box = p.get(c); box.patching_rect[2] = Math.min(box.patching_rect[2], 100); box.patching_rect[3] = Math.min(box.patching_rect[3], 30);
    if (!at) { box.presentation = 0; delete box.panel; }   // in the window only
    p.say(NOTE[q.n] || q.long.toLowerCase(), X + box.patching_rect[2] + 6, Y + 1);
    const py = Y + box.patching_rect[3] + 18;
    p.chain(c, p.obj('prepend ' + q.n, X, py, { w: 100 }), p.obj(q.to === 'face' ? 's ---face' : 's ---gen', X, py + 34));
  });
  p.label('RATE', 670, 800, { card: 'Shape', rect: [19, 47, 40, 12] });
  p.label('EVERY', 790, 800, { card: 'Auto', rect: [21, 57, 34, 12] });
  p.say('names on the panel', 670, 775);

  // 5. the script
  p.block('Script', 'The thinking that isn\'t sound (brain.js, double-click to read): the chain order, Rhythm\'s pattern bar by bar, and the dice. It turns controls through thispatcher; two hidden pattr keep the order and the pattern with the set.', 30, 770, 600, 560, PINK);
  const rb = [p.obj('r ---gen', 50, 845), p.obj('r ---face', 140, 845), p.obj('r ---win', 230, 845), p.obj('r ---keep', 320, 845)];
  p.say('values · 16ths · the window · the set', 410, 846);
  const brain = p.script('brain.js', BRAIN, 50, 900, 480, 60, { io: [1, 4] });
  rb.forEach((r) => p.wire(r, 0, brain));
  p.say('commented code: double-click to read', 50, 965);
  const og = p.obj('s ---gen', p.under(brain, 0), 1000, { note: 'order and pattern' });
  const tp = p.obj('thispatcher', p.under(brain, 1), 1040, { note: 'turns a control' });
  const hid = (name, long) => ({ parameter_enable: 1, saved_attribute_attributes: { valueof: { parameter_longname: long, parameter_shortname: long, parameter_type: 3, parameter_invisible: 1 } } });
  const pc = p.obj('pattr chain', p.under(brain, 2), 1100, { w: 100, io: [1, 3], more: hid('chain', 'Chain Order') }), pp = p.obj('pattr pattern', p.under(brain, 3), 1180, { w: 100, io: [1, 3], more: hid('pattern', 'Rhythm Pattern') });
  p.say('kept with the set', 230, 1181); p.say('the order', 250, 1101);
  p.wire(brain, 0, og); p.wire(brain, 1, tp); p.wire(brain, 2, pc); p.wire(brain, 3, pp);
  p.chain(pc, p.obj('prepend chain', p.under(brain, 2), 1140, { w: 100 }), p.obj('s ---keep', p.under(brain, 2), 1175));
  p.chain(pp, p.obj('prepend pattern', p.under(brain, 3), 1220, { w: 100 }), p.obj('s ---keep', p.under(brain, 3), 1255));

  // 6. the window
  p.block('Advanced', 'The ADVANCED button opens this little patcher as a window (double-click it to see inside): one picture with a tab for each effect and one for the chain.', 30, 1350, 600, 220, AMBER);
  const ro = p.obj('r ---open', 50, 1425, { note: 'the button was clicked' });
  const pco = p.obj('pcontrol', 50, 1460, { w: 80, note: 'opens the window' });
  p.chain(ro, pco, p.obj('p advanced', 50, 1495, { w: 120, io: [1, 0], note: 'the window', more: { patcher: winPatcher() } }));

  // 7. pictures
  p.block('Pictures', 'What the panel shows. Each picture is the same commented script (face.js) told which part it draws; each hears every value. Over a control they let clicks through, so the see-through control underneath turns; ADVANCED answers clicks itself.', 650, 2320, 1500, 300, PINK);
  const pics = [['rows', 'Glitch', [19, 7, 276, 96], true], ['button', 'Glitch', [19, 105, 276, 57], true], ['sync', 'Shape', [64, 63, 71, 50], true], ['adv', 'Shape', [19, 122, 116, 40], false, 'open'],
    ['dice', 'Auto', [19, 7, 83, 44], true], ['chance', 'Auto', [19, 102, 83, 48], true]];
  let px = 670;
  pics.forEach(([role, card, rect, over, back]) => {
    const id = p.script('face_' + role + '.js', script(role, FACE), px, 2470, rect[2], rect[3], { io: [1, 1], ui: true, more: { varname: 'face_' + role, presentation: 1, panel: [card, rect, 0], ...(over ? { ignoreclick: 1 } : {}) } });
    if (over) p.toFront(id);
    p.wire(p.obj('r ---gen', px, 2395), 0, id); p.wire(p.obj('r ---face', px + 80, 2430), 0, id); p.say(role, px, 2470 + rect[3] + 4);
    if (back) p.wire(id, 0, p.obj('s ---' + back, px, 2470 + rect[3] + 30, { note: 'to block 6' }));
    px += Math.max(rect[2], 170) + 40;
  });
  return [p, p.finish(30, 1590)];
}

const [p, patcher] = build(), bad = T.check(p, patcher);
console.log(bad.length ? bad : 'tidy', patcher.lines.length, 'cords,', P.length, 'controls, width', patcher.devicewidth); if (bad.length) process.exitCode = 1;
T.save(__dirname + '/../Sonify Glitch.amxd', p, patcher);
fs.writeFileSync(__dirname + '/patch.svg', T.drawPatch(patcher)); fs.writeFileSync(__dirname + '/panel.svg', T.drawPanel(p));
