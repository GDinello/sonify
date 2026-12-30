// Runs the gen~ code of Sonify Glitch in Node, sample by sample, to check it without Max: node test.js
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
    var samplerate = ${SR}, pi = Math.PI, twopi = 2 * Math.PI, out1 = 0, out2 = 0;
    function mk(n, c) { var a = []; for (var i = 0; i < c; i++) a.push(new Float64Array(n)); return a; }
    function floor(x) { return Math.floor(x); } function sqrt(x) { return Math.sqrt(x); } function sin(x) { return Math.sin(x); }
    function pow(a, b) { return Math.pow(a, b); } function tanh(x) { return Math.tanh(x); } function min(a, b) { return Math.min(a, b); } function max(a, b) { return Math.max(a, b); }
    function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); } function abs(x) { return Math.abs(x); }
    function wrap(x, a, b) { var r = b - a; return x - Math.floor((x - a) / r) * r; }
    function noise() { return RNG() * 2 - 1; }
    function peek(d, i, c) { return d[c][i | 0]; }
    function poke(d, v, i, c) { d[c][wrap(i, 0, d[c].length) | 0] = v; }
  `;
  const code = lib + decl.join('\n') + '\n' + funcs.join('\n') + `
    function tick(in1, in2, in3) {
${body.join('\n')}
      return [out1, out2];
    }
    function set(k, v) { eval(k + ' = ' + JSON.stringify(v)); }
    return { tick: tick, set: set };`;
  return code;
}

let seed = 1; const RNG = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// the code is taken out of the built device, so what is tested is what Live gets
const GEN = require('./tidy.js').load(__dirname + '/../Sonify Glitch.amxd').boxes.map((q) => q.box).find((b) => b.text === 'gen~').patcher.boxes[0].box.code.replace(/\r\n/g, '\n');
const make = () => new Function('RNG', compile(GEN))(RNG);

// test music: a kick-ish hit on every beat plus a held chord, 120 BPM, with a 16th phase like phasor~ 16n @lock 1
function music(sec, { playing = true } = {}) {
  const n = SR * sec, L = new Float64Array(n), R = new Float64Array(n), ph = new Float64Array(n), spb = SR * 0.5;
  for (let i = 0; i < n; i++) {
    const tb = (i % spb) / SR, hit = Math.exp(-tb * 18) * Math.sin(2 * Math.PI * 60 * tb * (1 + Math.exp(-tb * 40))) * 0.6;
    const chord = 0.15 * (Math.sin(2 * Math.PI * 220 * i / SR) + Math.sin(2 * Math.PI * 277.2 * i / SR) + Math.sin(2 * Math.PI * 329.6 * i / SR));
    L[i] = hit + chord; R[i] = hit * 0.9 + chord;
    ph[i] = playing ? ((i / (spb / 4)) % 1) : 0;
  }
  return { L, R, ph, n };
}
const rms = (a, s = 0, e = a.length) => { s = Math.round(s); e = Math.round(e); let t = 0; for (let i = s; i < e; i++) t += a[i] * a[i]; return Math.sqrt(t / Math.max(1, e - s)); };
const peak = (a) => { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); return m; };

// run: settings, and when to press / let go of GLITCH (in seconds)
function run(settings, press, release, sec = 4, opts) {
  const g = make(), m = music(sec, opts), oL = new Float64Array(m.n), oR = new Float64Array(m.n);
  for (const [k, v] of Object.entries(settings)) g.set(k, v);
  let nan = 0;
  for (let i = 0; i < m.n; i++) {
    if (i === Math.round(press * SR)) g.set('on', 1);
    if (i === Math.round(release * SR)) g.set('on', 0);
    const [a, b] = g.tick(m.L[i], m.R[i], m.ph[i]); oL[i] = a; oR[i] = b; if (!isFinite(a) || !isFinite(b)) nan++;
  }
  return { m, oL, oR, nan };
}
const diff = (r, s, e) => { let t = 0; for (let i = Math.round(s * SR); i < Math.round(e * SR); i++) t += (r.oL[i] - r.m.L[i]) ** 2; return Math.sqrt(t / ((e - s) * SR)); };
const results = [];
const ok = (name, cond, info) => { results.push([cond ? 'ok  ' : 'FAIL', name, info]); };

// 1. untouched while nothing is engaged, for every effect (except delay, whose echoes only come after a throw)
for (let fx = 0; fx < 8; fx++) {
  const r = run({ fx, amount: 100 }, 99, 99, 1.5); let same = true;
  for (let i = 0; i < r.m.n; i++) if (r.oL[i] !== r.m.L[i] || r.oR[i] !== r.m.R[i]) { same = false; break; }
  ok('fx ' + fx + ' passes untouched when off', same, '');
}
// 2. each effect changes the sound while engaged, stays finite and inside ±1, and lets go cleanly
const names = ['stutter', 'roll', 'skip', 'tape stop', 'crush', 'wobble', 'dub delay', 'freeze'];
for (let fx = 0; fx < 8; fx++) for (const amount of [0, 50, 100]) {
  const r = run({ fx, amount, ratei: 2 }, 1.0, 2.5, 4);
  const during = diff(r, 1.1, 2.5), after = diff(r, 2.6, 4), pk = Math.max(peak(r.oL), peak(r.oR)), lvl = rms(r.oL, 1.1 * SR, 2.5 * SR) / rms(r.m.L, 1.1 * SR, 2.5 * SR);
  ok(`${names[fx]} @${amount}: changes the sound` + (fx === 4 && !amount ? ' (crush at 0 = untouched by design)' : ''), fx === 4 && !amount ? true : during > 0.01, `diff ${during.toFixed(3)}, level x${lvl.toFixed(2)}`);
  ok(`${names[fx]} @${amount}: finite and below full scale`, r.nan === 0 && pk < 1, `peak ${pk.toFixed(2)}`);
  if (fx !== 6) ok(`${names[fx]} @${amount}: untouched again after letting go`, after < 1e-9, `diff after ${after.toExponential(1)}`);
  else ok(`${names[fx]} @${amount}: echoes ring on after letting go`, after > 0.005, `diff after ${after.toFixed(3)}`);
}
// 3. sync: with Live playing, the effect starts on the next 16th, not at the press
{
  const press = 1.01, r = run({ fx: 0, amount: 0, ratei: 1 }, press, 2, 3); let first = -1;
  for (let i = Math.round(press * SR); i < r.m.n; i++) if (Math.abs(r.oL[i] - r.m.L[i]) > 1e-6) { first = i; break; }
  const s16 = SR * 0.125, next = Math.ceil(press * SR / s16) * s16;
  ok('sync: starts on the next 16th', first >= next && first < next + SR * 0.25 * 0.5, `pressed at ${(press * SR) | 0}, next 16th ${next}, first change at ${first}`);
}
// 4. Live stopped: engages at once even with sync on
{
  const r = run({ fx: 3, amount: 50 }, 1.0, 2, 3, { playing: false }); let first = -1;
  for (let i = SR; i < r.m.n; i++) if (Math.abs(r.oL[i] - r.m.L[i]) > 1e-6) { first = i; break; }
  ok('stopped transport: engages at once', first >= SR && first < SR + 600, `first change ${first - SR} samples after the press`);
}
// 5. auto fires glitches by itself
{
  const r = run({ fx: 0, autofire: 1, chance: 50 }, 99, 99, 4); let changed = 0;
  for (let i = 0; i < r.m.n; i++) if (Math.abs(r.oL[i] - r.m.L[i]) > 1e-6) changed++;
  ok('auto: fires glitches on its own', changed > SR * 0.2, `${(changed / SR).toFixed(2)} s of 4 s glitched`);
}
// 6. tape stop really slows down: the zero crossings of the chord get further apart
{
  const r = run({ fx: 3, amount: 100, ratei: 4 }, 0.5, 3.5, 4), seg = (s, e) => { let z = 0; for (let i = s * SR + 1; i < e * SR; i++) if ((r.oR[i - 1] <= 0) !== (r.oR[i] <= 0)) z++; return z / (e - s); };
  ok('tape stop: pitch falls', seg(0.6, 0.9) > seg(1.5, 1.8) * 1.3, `crossings/s ${seg(0.6, 0.9).toFixed(0)} -> ${seg(1.5, 1.8).toFixed(0)}`);
}
for (const [s, n, i] of results) console.log(s, n.padEnd(48), i || '');
const fails = results.filter((r) => r[0] === 'FAIL').length; console.log(fails ? fails + ' FAILED' : 'all ' + results.length + ' checks passed'); process.exitCode = fails ? 1 : 0;

// ---- the pictures: they paint for every effect, and the draggable ones set their control
{
  const vm = require('vm'), dev = require('./tidy.js').load(__dirname + '/../Sonify Glitch.amxd'), pics = {}, res = [];
  dev.boxes.map((q) => q.box).filter((b) => b.maxclass === 'v8ui' && /^face_/.test(b.varname)).forEach((b) => { pics[b.varname.slice(5)] = b; });
  const face = (role) => { const out = [], mg = new Proxy({ size: pics[role].presentation_rect.slice(2) }, { get: (t, k) => (k in t ? t[k] : k === 'text_measure' ? (s) => [s.length * 4, 7] : () => {}) });
    const ctx = { mgraphics: mg, outlet: (o, ...m) => out.push(m), arrayfromargs: (a) => [].slice.call(a), Math, String };
    vm.createContext(ctx); vm.runInContext(pics[role].textfile.text, ctx); const say = (n, ...a) => { ctx.messagename = n; ctx.anything(...a); }; return { ctx, out, say }; };
  let bad = '';
  for (const role of Object.keys(pics)) for (let fx = 0; fx < 8; fx++) for (const amount of [0, 50, 100]) for (const on of [0, 1]) { const f = face(role); try { f.say('fx', fx); f.say('amount', amount); f.say('on', on); f.say('dice', 1); f.ctx.paint(); } catch (e) { bad = role + ' fx ' + fx + ': ' + e.message; } }
  res.push([bad ? 'FAIL' : 'ok  ', Object.keys(pics).length + ' pictures paint for every effect, amount and state', bad]);
  const A = face('amount'); A.say('amount', 50); A.ctx.onclick(10, 30); A.ctx.ondrag(10 + 163 * 0.2, 30, 1); A.ctx.ondblclick();
  res.push([A.out[0][0] === 70 && A.out[1][0] === 50 ? 'ok  ' : 'FAIL', 'amount: dragging right adds, double-click resets', A.out.map((m) => m[0]).join(' → ')]);
  const C = face('chance'); C.say('chance', 25); C.ctx.onclick(40, 10); C.ctx.ondrag(40, 10 - 83 * 0.5, 1);
  res.push([C.out[0][0] === 75 ? 'ok  ' : 'FAIL', 'chance: dragging up adds', C.out.map((m) => m[0]).join(' ')]);
  for (const [s, n, i] of res) console.log(s, n.padEnd(48), i || '');
  if (res.some((r) => r[0] === 'FAIL')) process.exitCode = 1;
}
