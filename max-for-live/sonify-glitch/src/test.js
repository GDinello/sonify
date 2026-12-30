// Runs the code of Sonify Glitch in Node to check it without Max: node test.js
// the gen~ sample by sample, the script (brain.js) with a fake clock, and every picture with a fake mgraphics.
// The GenExpr is translated mechanically into JavaScript (Params and Histories become variables that persist).
const fs = require('fs');
const SR = 48000;

function compile(src) {
  const lines = src.split(/\r?\n/), decl = [], funcs = [], body = [];
  let inFunc = false;
  for (const raw of lines) {
    const l = raw.replace(/\/\/.*$/, '');
    let m;
    if ((m = l.match(/^\s*Param (\w+)\((.*)\);/))) decl.push(`var ${m[1]} = ${m[2]};`);
    else if ((m = l.match(/^\s*History (\w+)\((.*)\);/))) decl.push(`var ${m[1]} = ${m[2]};`);
    else if ((m = l.match(/^\s*Data (\w+)\((\d+), (\d+)\);/))) decl.push(`var ${m[1]} = mk(${m[2]}, ${m[3]});`);
    else if ((m = l.match(/^(\w+)\(([^)]*)\)\s*\{\s*$/))) { funcs.push(`function ${m[1]}(${m[2]}) {`); inFunc = true; }
    else if (inFunc) { funcs.push(l); if (/^\}\s*$/.test(l)) inFunc = false; }
    else body.push(l);
  }
  const lib = `
    var samplerate = ${SR}, pi = Math.PI, twopi = 2 * Math.PI, out1 = 0, out2 = 0, out3 = 0;
    function mk(n, c) { var a = []; for (var i = 0; i < c; i++) a.push(new Float64Array(n)); return a; }
    function floor(x) { return Math.floor(x); } function sqrt(x) { return Math.sqrt(x); } function sin(x) { return Math.sin(x); }
    function pow(a, b) { return Math.pow(a, b); } function tanh(x) { return Math.tanh(x); } function min(a, b) { return Math.min(a, b); } function max(a, b) { return Math.max(a, b); }
    function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); } function abs(x) { return Math.abs(x); } function exp(x) { return Math.exp(x); } function cos(x) { return Math.cos(x); }
    function wrap(x, a, b) { var r = b - a; return x - Math.floor((x - a) / r) * r; }
    function noise() { return RNG() * 2 - 1; }
    function peek(d, i, c) { return d[c][i | 0]; }
    function poke(d, v, i, c) { d[c][wrap(i, 0, d[c].length) | 0] = v; }
  `;
  const code = lib + decl.join('\n') + '\n' + funcs.join('\n') + `
    function tick(in1, in2, in3) {
${body.join('\n')}
      return [out1, out2, out3];
    }
    function set(k, v) { eval(k + ' = ' + JSON.stringify(v)); }
    return { tick: tick, set: set };`;
  return code;
}

let seed = 1; const RNG = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// the code is taken out of the built device, so what is tested is what Live gets
const GEN = require('./tidy.js').load(__dirname + '/../Sonify Glitch.amxd').boxes.map((q) => q.box).find((b) => b.text === 'gen~').patcher.boxes[0].box.code.replace(/\r\n/g, '\n');
const make = () => new Function('RNG', compile(GEN))(RNG);

// test music: a kick-ish hit on every beat plus a held chord, 120 BPM, with the bar phase of phasor~ 1n @lock 1
function music(sec, { playing = true } = {}) {
  const n = Math.round(SR * sec), L = new Float64Array(n), R = new Float64Array(n), ph = new Float64Array(n), spb = SR * 0.5;
  for (let i = 0; i < n; i++) {
    const tb = (i % spb) / SR, hit = Math.exp(-tb * 18) * Math.sin(2 * Math.PI * 60 * tb * (1 + Math.exp(-tb * 40))) * 0.45;
    const chord = 0.11 * (Math.sin(2 * Math.PI * 220 * i / SR) + Math.sin(2 * Math.PI * 277.2 * i / SR) + Math.sin(2 * Math.PI * 329.6 * i / SR));
    L[i] = hit + chord; R[i] = hit * 0.9 + chord;
    ph[i] = playing ? ((i / (spb * 4)) % 1) : 0;
  }
  return { L, R, ph, n };
}
const rms = (a, s = 0, e = a.length) => { s = Math.round(s); e = Math.round(e); let t = 0; for (let i = s; i < e; i++) t += a[i] * a[i]; return Math.sqrt(t / Math.max(1, e - s)); };
const peak = (a) => { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); return m; };
const PRE = ['st', 'ro', 'sk', 'sp', 'cr', 'wb', 'rh', 'fz'], names = ['stutter', 'roll', 'skip', 'tape stop', 'crush', 'wobble', 'rhythm', 'freeze'];
const only = (e, amt, more = {}) => { const s = {}; PRE.forEach((p, i) => { s[p + '_amt'] = i === e ? amt : 0; }); return Object.assign(s, more); };

// run: settings, when to press / let go of GLITCH (in seconds), and changes on the way: [[second, name, value]]
function run(settings, press, release, sec = 4, opts = {}, later = []) {
  const g = make(), m = music(sec, opts), oL = new Float64Array(m.n), oR = new Float64Array(m.n), steps = new Float64Array(m.n);
  for (const [k, v] of Object.entries(settings)) g.set(k, v);
  const at = later.map(([t, k, v]) => [Math.round(t * SR), k, v]);
  let nan = 0;
  for (let i = 0; i < m.n; i++) {
    if (i === Math.round(press * SR)) g.set('on', 1);
    if (i === Math.round(release * SR)) g.set('on', 0);
    for (const [t, k, v] of at) if (t === i) g.set(k, v);
    const [a, b, c] = g.tick(m.L[i], m.R[i], m.ph[i]); oL[i] = a; oR[i] = b; steps[i] = c; if (!isFinite(a) || !isFinite(b)) nan++;
  }
  return { m, oL, oR, nan, steps };
}
const diff = (r, s, e) => { let t = 0; for (let i = Math.round(s * SR); i < Math.round(e * SR); i++) t += (r.oL[i] - r.m.L[i]) ** 2; return Math.sqrt(t / ((e - s) * SR)); };
const between = (r, q, s, e) => { let t = 0; for (let i = Math.round(s * SR); i < Math.round(e * SR); i++) t += (r.oL[i] - q.oL[i]) ** 2; return Math.sqrt(t / ((e - s) * SR)); };
const results = [];
const ok = (name, cond, info) => { results.push([cond ? 'ok  ' : 'FAIL', name, info]); };
const crossings = (a, s, e) => { let z = 0; for (let i = Math.round(s * SR) + 1; i < e * SR; i++) if ((a[i - 1] <= 0) !== (a[i] <= 0)) z++; return z / (e - s); };

// 1. untouched while GLITCH is off, whatever is set
{
  const r = run(Object.assign(only(0, 100), { ro_amt: 80, cr_amt: 90, rh_amt: 70, fz_amt: 60, chainmode: 1, drylvl: 30 }), 99, 99, 1.5); let same = true;
  for (let i = 0; i < r.m.n; i++) if (r.oL[i] !== r.m.L[i] || r.oR[i] !== r.m.R[i]) { same = false; break; }
  ok('off: the music passes untouched', same, '');
}
// 2. each effect alone changes the sound while engaged, stays finite and below full scale, and lets go cleanly
for (let e = 0; e < 8; e++) for (const amt of [40, 100]) {
  const r = run(only(e, amt, { ratei: 2 }), 1.0, 2.5, 3.2);
  const during = diff(r, 1.1, 2.5), after = diff(r, 2.52, 3.2), pk = Math.max(peak(r.oL), peak(r.oR));
  ok(`${names[e]} @${amt}: changes the sound`, during > 0.01, `diff ${during.toFixed(3)}`);
  ok(`${names[e]} @${amt}: finite, below full scale, untouched after`, r.nan === 0 && pk < 1 && after < 1e-9, `peak ${pk.toFixed(2)}, after ${after.toExponential(1)}`);
}
// 3. every advanced setting at both ends, with its effect at full: never NaN, never full scale
{
  const ADV = { st: { st_len: [0, 7], st_gate: [10, 100], st_pitch: [-12, 12], st_rev: [0, 100], st_fade: [0.5, 20] }, ro: { ro_len: [1, 7], ro_rise: [0, 12], ro_gate: [10, 100] }, sk: { sk_chunk: [20, 400], sk_back: [0, 100] },
    sp: { sp_len: [1, 7], sp_curve: [0, 100], sp_dir: [0, 1] }, cr: { cr_drive: [0, 100], cr_tone: [0, 100] }, wb: { wb_speed: [0, 7], wb_shape: [0, 2], wb_width: [0, 100] }, rh: { rh_chop: [0, 5], rh_glitch: [0, 5], rh_bars: [1, 4] }, fz: { fz_len: [1, 7], fz_pitch: [-12, 12] } };
  let worst = 0, bad = '', n = 0;
  for (const [pre, set] of Object.entries(ADV)) for (const [k, ends] of Object.entries(set)) for (const v of ends) {
    const r = run(only(PRE.indexOf(pre), 100, { [k]: v, p2: 0.6, p6: 0.6, p10: 0.6, p14: 0.6 }), 0.3, 1.8, 2); n++;
    const pk = Math.max(peak(r.oL), peak(r.oR)); worst = Math.max(worst, pk); if (r.nan || pk >= 1) bad += k + '=' + v + ' ';
  }
  ok(`advanced: ${n} settings at both ends stay safe`, !bad, bad || `worst peak ${worst.toFixed(2)}`);
}
// 4. advanced settings do what they say
{
  const a = run(only(0, 10, { ratei: 4, st_pitch: 0 }), 0.5, 3.5, 3.6), b = run(only(0, 10, { ratei: 4, st_pitch: 5 }), 0.5, 3.5, 3.6);
  ok('stutter Pitch step: later repeats are higher', crossings(b.oR, 2.6, 3.0) > crossings(a.oR, 2.6, 3.0) * 1.3, `crossings/s ${crossings(a.oR, 2.6, 3.0).toFixed(0)} -> ${crossings(b.oR, 2.6, 3.0).toFixed(0)}`);
  const s = run(only(3, 100, { ratei: 4 }), 0.5, 3.5, 4), u = run(only(3, 100, { ratei: 4, sp_dir: 1 }), 0.5, 3.5, 4);
  ok('tape stop: pitch falls', crossings(s.oR, 0.6, 0.9) > crossings(s.oR, 1.5, 1.8) * 1.3, `crossings/s ${crossings(s.oR, 0.6, 0.9).toFixed(0)} -> ${crossings(s.oR, 1.5, 1.8).toFixed(0)}`);
  ok('tape start: pitch rises', crossings(u.oR, 0.7, 1.0) * 1.3 < crossings(u.oR, 2.8, 3.1), `crossings/s ${crossings(u.oR, 0.7, 1.0).toFixed(0)} -> ${crossings(u.oR, 2.8, 3.1).toFixed(0)}`);
  const dark = run(only(4, 30, { cr_tone: 10 }), 0.5, 2, 2.2), open = run(only(4, 30, { cr_tone: 100 }), 0.5, 2, 2.2);
  const hi = (r) => { let t = 0; for (let i = 0.7 * SR; i < 1.9 * SR; i++) t += (r.oL[i] - r.oL[i - 1]) ** 2; return Math.sqrt(t / (1.2 * SR)); };   // how much changes from sample to sample: the highs
  ok('crush Tone: darker', hi(dark) < hi(open) * 0.5, `highs ${hi(open).toFixed(4)} -> ${hi(dark).toFixed(4)}`);
}
// 5. Rhythm: hits only on the pattern's 16ths, silence between; a hit added to the pattern sounds
{
  const s16 = SR * 0.125, energy = (r, q) => { let t = 0; for (let b = 0; b < 6; b++) { const s = (0.5 * 4 * 1 + b * 2) * SR / 1 ; } let n = 0; for (let i = SR; i < 3.5 * SR; i++) { if (Math.floor(i / s16) % 16 === q && (i % s16) < s16 * 0.8) { t += r.oL[i] ** 2; n++; } } return Math.sqrt(t / n); };
  const r = run(only(6, 100, { rh_chop: 0, rh_glitch: 0 }), 0.9, 3.9, 4);
  ok('rhythm: hits on the beats, silence on the 16ths between', energy(r, 0) > 0.03 && energy(r, 2) < energy(r, 0) * 0.05, `rms step 1 ${energy(r, 0).toFixed(3)}, step 3 ${energy(r, 2).toFixed(4)}`);
  const r2 = run(only(6, 100, { rh_chop: 0, rh_glitch: 0, p2: 1 }), 0.9, 3.9, 4);
  ok('rhythm: a hit added on step 3 sounds there', energy(r2, 2) > energy(r, 2) * 10, `rms step 3 ${energy(r2, 2).toFixed(3)}`);
  const c = run(only(6, 60, { rh_chop: 5, rh_glitch: 5, p2: 0.6, p6: 0.6, p10: 0.7, p14: 0.5 }), 0.9, 3.9, 4);
  ok('rhythm: Chop and Glitch change the hits', between(c, run(only(6, 60, { rh_chop: 0, rh_glitch: 0, p2: 0.6, p6: 0.6, p10: 0.7, p14: 0.5 }), 0.9, 3.9, 4), 1, 3.9) > 0.005, '');
  let st = new Set(); for (let i = 0; i < r.m.n; i += 1000) st.add(r.steps[i]);
  ok('the 16th of the bar comes out (out 3)', st.size === 16 && Math.max(...st) === 15, [...st].sort((a, b) => a - b).join(' '));
}
// 6. the chain: order matters in Cascade; Parallel blends; the switch doesn't click
{
  const base = only(0, 60, { rh_amt: 80, ratei: 2 }), A = run(base, 0.5, 3, 3.2), B = run(Object.assign({}, base, { o0: 0, o1: 6 }), 0.5, 3, 3.2);
  ok('cascade: a different order sounds different', between(A, B, 0.6, 3) > 0.01, `diff ${between(A, B, 0.6, 3).toFixed(3)}`);
  const P = run(Object.assign({}, base, { chainmode: 1 }), 0.5, 3, 3.2);
  ok('parallel: sounds different from cascade', between(A, P, 0.6, 3) > 0.01, `diff ${between(A, P, 0.6, 3).toFixed(3)}`);
  const D = run(Object.assign({}, base, { chainmode: 1, st_lvl: 0, rh_lvl: 0, drylvl: 100 }), 0.5, 3, 3.2);
  ok('parallel: levels 0 and Dry 100 = the music', diff(D, 0.6, 3) < 0.01, `diff ${diff(D, 0.6, 3).toFixed(4)}`);
  const pan = run(Object.assign({}, only(4, 60), { chainmode: 1, cr_pan: -100 }), 0.5, 2, 2.2);
  ok('parallel: pan left leaves the right side silent', rms(pan.oR, 0.7 * SR, 1.9 * SR) < 0.002 && rms(pan.oL, 0.7 * SR, 1.9 * SR) > 0.05, `R ${rms(pan.oR, 0.7 * SR, 1.9 * SR).toFixed(4)}`);
  const half = run(Object.assign({}, only(4, 100), { cr_mix: 50 }), 0.5, 2, 2.2), full = run(only(4, 100), 0.5, 2, 2.2);
  ok('cascade: Mix 50 is between the music and the effect', diff(half, 0.6, 1.9) < diff(full, 0.6, 1.9) * 0.7 && diff(half, 0.6, 1.9) > 0.005, `${diff(half, 0.6, 1.9).toFixed(3)} vs ${diff(full, 0.6, 1.9).toFixed(3)}`);
  const sw = run(only(4, 100), 0.5, 3, 3.2, {}, [[1.5, 'chainmode', 1]]); let jump = 0;
  for (let i = 1.45 * SR; i < 1.6 * SR; i++) jump = Math.max(jump, Math.abs(sw.oL[i] - sw.oL[i - 1]));
  let usual = 0; for (let i = 0.6 * SR; i < 1.4 * SR; i++) usual = Math.max(usual, Math.abs(sw.oL[i] - sw.oL[i - 1]));
  ok('switching Cascade/Parallel does not click', jump <= usual * 1.2 + 1e-3, `largest step ${jump.toFixed(3)} (usual ${usual.toFixed(3)})`);
  const bad = run(Object.assign({}, base, { o1: 6 }), 0.5, 2, 2.2);
  ok('a wrong order (an effect twice) is safe', bad.nan === 0 && peak(bad.oL) < 1, '');
}
// 7. timing: sync, stopped transport, auto
{
  const press = 1.01, r = run(only(0, 0.5, { ratei: 1 }), press, 2, 3); let first = -1;
  for (let i = Math.round(press * SR); i < r.m.n; i++) if (Math.abs(r.oL[i] - r.m.L[i]) > 1e-6) { first = i; break; }
  const s16 = SR * 0.125, next = Math.ceil(press * SR / s16) * s16;
  ok('sync: starts on the next 16th', first >= next && first < next + SR * 0.1, `pressed at ${(press * SR) | 0}, next 16th ${next}, first change at ${first}`);
  const s = run(only(3, 50), 1.0, 2, 3, { playing: false }); first = -1;
  for (let i = SR; i < s.m.n; i++) if (Math.abs(s.oL[i] - s.m.L[i]) > 1e-6) { first = i; break; }
  ok('stopped transport: engages at once', first >= SR && first < SR + 600, `first change ${first - SR} samples after the press`);
  const a = run(only(0, 50, { autofire: 1, chance: 50 }), 99, 99, 4); let changed = 0;
  for (let i = 0; i < a.m.n; i++) if (Math.abs(a.oL[i] - a.m.L[i]) > 1e-6) changed++;
  ok('auto: fires glitches on its own', changed > SR * 0.2, `${(changed / SR).toFixed(2)} s of 4 s glitched`);
  const none = run(only(0, 0), 0.5, 2, 2.2);
  ok('GLITCH with no amounts leaves the music as it is', diff(none, 0.6, 2) < 0.01, `diff ${diff(none, 0.6, 2).toFixed(4)}`);
}

// ---- the script: order, pattern, dice
const vm = require('vm'), dev = require('./tidy.js').load(__dirname + '/../Sonify Glitch.amxd'), boxes = dev.boxes.map((q) => q.box);
{
  const code = boxes.find((b) => b.maxclass === 'v8.codebox').code, out = [];
  const ctx = { outlet: (o, ...m) => out.push([o, ...m.flat()]), arrayfromargs: (a) => [].slice.call(a), Math, Number };
  vm.createContext(ctx); vm.runInContext(code, ctx); const say = (n, ...a) => { ctx.messagename = n; ctx.anything(...a); };
  say('order', 1, 0, 2, 3, 4, 5, 6, 7);
  ok('script: a new order goes to the gen~ and is kept', out.filter((m) => m[0] === 0 && /^o\d$/.test(m[1])).length === 8 && out.some((m) => m[0] === 2 && m.length === 9), '');
  out.length = 0; say('order', 1, 1, 2, 3, 4, 5, 6, 7);
  ok('script: an order with an effect twice is refused', out.length === 0, '');
  out.length = 0; for (let b = 0; b < 3; b++) for (let q = 0; q < 16; q++) say('step', q);
  const pats = out.filter((m) => m[0] === 3);
  ok('script: the pattern changes at new bars', pats.length === 2 && pats.every((m) => m[1] === 1 && m[5] === 0.8 && m[9] === 1 && m[13] === 0.8), pats.length + ' new bars, beats kept');
  say('rh_lock', 1); out.length = 0; for (let q = 0; q < 16; q++) say('step', q); say('step', 0);
  ok('script: Lock keeps the pattern', !out.some((m) => m[0] === 3), '');
  say('rh_lock', 0); out.length = 0; say('stepset', 3, 0.7);
  ok('script: an edited step goes out, is kept, and locks', out.some((m) => m[0] === 0 && m[1] === 'p3' && m[2] === 0.7) && out.some((m) => m[0] === 3) && out.some((m) => m[0] === 1 && m[3] === 'rh_lock' && m[4] === 1), '');
  out.length = 0; say('dice', 1); const sends = out.filter((m) => m[0] === 1), on = sends.filter((m) => m[4] > 0);
  ok('dice: every amount is set, one to three of them above 0', sends.length === 8 && on.length >= 1 && on.length <= 3 && sends.every((m) => m[1] === 'script' && m[2] === 'send' && /_amt$/.test(m[3])), on.map((m) => m[3] + ' ' + m[4]).join(', '));
  say('every', 3); say('autofire', 1); out.length = 0; for (let b = 0; b < 2; b++) for (let q = 0; q < 16; q++) say('step', q);
  ok('dice Every 1 bar with Auto: rolls once a bar', out.filter((m) => m[0] === 1 && m[3] === 'st_amt').length === 2, out.filter((m) => m[0] === 1 && m[3] === 'st_amt').length + ' rolls in 2 bars');
  out.length = 0; say('set', 'cr_tone', 40);
  ok('script: the window turns a control through thispatcher', out.length === 1 && out[0].join() === '1,script,send,cr_tone,40', out.map((m) => m.join(' ')).join());
}

// ---- the pictures and the window: they paint in every state, and clicks do what they say
{
  const pics = {}; boxes.filter((b) => b.maxclass === 'v8ui' && /^face_/.test(b.varname)).forEach((b) => { pics[b.varname.slice(5)] = b; });
  const win = boxes.find((b) => b.text === 'p advanced').patcher.boxes.map((q) => q.box).find((b) => b.maxclass === 'v8ui');
  const make2 = (code, size) => { const out = [], mg = new Proxy({ size }, { get: (t, k) => (k in t ? t[k] : k === 'text_measure' ? (s) => [String(s).length * 4, 7] : () => {}) });
    const ctx = { mgraphics: mg, outlet: (o, ...m) => out.push(m.flat()), arrayfromargs: (a) => [].slice.call(a), Math, String, JSON };
    vm.createContext(ctx); vm.runInContext(code, ctx); const say = (n, ...a) => { ctx.messagename = n; ctx.anything(...a); }; return { ctx, out, say }; };
  let bad = '';
  for (const role of Object.keys(pics)) for (const st of [[], [['on', 1], ['st_amt', 0]], [['on', 1], ['rh_amt', 70], ['chainmode', 1], ['step', 5]], [['dice', 1], ['autofire', 1], ['chance', 100]]]) {
    const f = make2(pics[role].textfile.text, pics[role].presentation_rect.slice(2)); try { st.forEach(([n, v]) => f.say(n, v)); f.ctx.paint(); } catch (e) { bad = role + ': ' + e.message; }
  }
  ok(Object.keys(pics).length + ' panel pictures paint in every state', !bad, bad);
  const A = make2(pics.adv.textfile.text, [116, 40]); A.say('cr_tone', 50); A.say('st_pitch', 3); A.ctx.onclick(10, 10);
  ok('ADVANCED: a click opens the window', A.out.length === 1 && A.out[0][0] === 'open', '');
  const Wn = make2(win.textfile.text, [620, 300]); let wbad = '';
  for (let t = 0; t < 9; t++) for (const mode of [0, 1]) { try { Wn.say('chainmode', mode); Wn.ctx.TAB = t; Wn.ctx.onclick(16 + t * 65 + 10, 50); Wn.ctx.paint(); } catch (e) { wbad = 'tab ' + t + ': ' + e.message; } }
  ok('window: all nine tabs paint, in both chain modes', !wbad, wbad);
  Wn.out.length = 0; Wn.say('chainmode', 0); Wn.ctx.onclick(16 + 0 * 65 + 10, 50); Wn.ctx.paint(); Wn.ctx.onclick(30 + 96 * 3 + 40, 160); Wn.ctx.ondrag(30 + 96 * 3 + 40, 160 - 60, 1);
  ok('window: dragging Stutter\'s Pitch card up raises it', Wn.out.length > 0 && Wn.out[Wn.out.length - 1][1] === 'st_pitch' && Wn.out[Wn.out.length - 1][2] === 12, Wn.out.map((m) => m.join(' ')).slice(-1)[0]);
  Wn.out.length = 0; Wn.ctx.ondblclick(30 + 96 * 3 + 40, 160);
  ok('window: double-click resets it', Wn.out.length === 1 && Wn.out[0].join() === 'set,st_pitch,0', Wn.out.map((m) => m.join(' ')).join());
  Wn.out.length = 0; Wn.ctx.onclick(16 + 8 * 65 + 10, 50); Wn.ctx.paint(); Wn.ctx.onclick(30 + 10, 130); Wn.ctx.ondrag(30 + 70 * 2 + 10, 130, 1);
  ok('window: dragging the first tile of the cascade to third place', Wn.out.some((m) => m[0] === 'order' && m.slice(1).join() === '0,2,6,1,3,4,5,7'), Wn.out.map((m) => m.join(' ')).join(' / '));
  Wn.out.length = 0; Wn.ctx.onclick(166 + 10, 95);
  ok('window: PARALLEL switches the chain mode', Wn.out.length === 1 && Wn.out[0].join() === 'set,chainmode,1', '');
  Wn.say('chainmode', 1); Wn.ctx.paint(); Wn.out.length = 0; Wn.ctx.onclick(222 + 41.5 * 1 + 5, 200); Wn.ctx.ondrag(222 + 41.5 * 1 + 5, 200 + 46, 1);
  ok('window: a mixer fader turns that effect\'s level', Wn.out.length > 0 && /_lvl$/.test(Wn.out[Wn.out.length - 1][1]) && Wn.out[Wn.out.length - 1][2] === 50, Wn.out.map((m) => m.join(' ')).slice(-1)[0]);
  Wn.ctx.onclick(16 + 6 * 65 + 10, 50); Wn.ctx.paint(); Wn.out.length = 0; Wn.ctx.onclick(36 + 16.6 * 2 + 5, 150);
  ok('window: clicking an empty step of Rhythm adds a hit', Wn.out.length === 1 && Wn.out[0].join() === 'stepset,2,0.6', Wn.out.map((m) => m.join(' ')).join());
  Wn.out.length = 0; Wn.ctx.onclick(124 + 10, 228);
  ok('window: NEW PATTERN asks the script', Wn.out.length === 1 && Wn.out[0][0] === 'newpattern', '');
  Wn.out.length = 0; Wn.ctx.onclick(604 - 60, 15);
  ok('window: RESET ALL puts back what was changed', Wn.out.some((m) => m.join() === 'set,chainmode,0') && Wn.out.some((m) => m[0] === 'order'), Wn.out.length + ' messages');
}

for (const [s, n, i] of results) console.log(s, n.padEnd(58), i || '');
const fails = results.filter((r) => r[0] === 'FAIL').length; console.log(fails ? fails + ' FAILED' : 'all ' + results.length + ' checks passed'); process.exitCode = fails ? 1 : 0;
