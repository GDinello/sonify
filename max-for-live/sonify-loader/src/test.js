// Tests Sonify Loader without Max: node test.js
// Runs the script and the gen~ code taken out of the built .amxd, with stand-ins for File, Buffer, Task and outlet.
const fs = require('fs'), vm = require('vm'), os = require('os'), path = require('path'), T = require('./tidy.js');
const SR = 48000, dev = T.load(__dirname + '/../Sonify Loader.amxd'), boxes = dev.boxes.map((q) => q.box);
const SCRIPT = boxes.find((b) => b.maxclass === 'v8.codebox' && /^\/\/ SONIFY LOADER script/.test(b.code)).code, BEAT = boxes.find((b) => b.maxclass === 'v8.codebox' && /^\/\/ SONIFY LOADER beat/.test(b.code)).code, GEN = boxes.find((b) => b.text === 'gen~').patcher.boxes[0].box.code.replace(/\r\n/g, '\n');
const results = [], ok = (name, cond, info = '') => results.push([cond ? 'ok  ' : 'FAIL', name, info]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'loader-'));

// ---- the script, in a world like Max's
function world() {
  const bufs = {}, out = [], tasks = [];
  const ctx = {
    outlet: (o, ...m) => out.push([o, m.flat()]), post: () => {}, arrayfromargs: (a) => [].slice.call(a),
    Task: function (fn, self) { this.schedule = () => { if (!tasks.includes(this)) tasks.push(this); }; this.cancel = () => { const i = tasks.indexOf(this); if (i >= 0) tasks.splice(i, 1); }; this.fn = fn; },
    File: function (p) { try { this.data = fs.readFileSync(p); this.isopen = true; } catch (e) { this.isopen = false; this.data = Buffer.alloc(0); } this.eof = this.data.length; this.position = 0;
      this.readbytes = (n) => { const a = [...this.data.subarray(this.position, this.position + n)]; this.position += a.length; return a.length ? a : null; }; this.close = () => {}; },
    Buffer: function (name) { const b = bufs[name] || (bufs[name] = { ch: [new Float32Array(0), new Float32Array(0)] }); this.send = (m, n) => { if (m === 'sizeinsamps') b.ch = b.ch.map(() => new Float32Array(n)); };
      this.poke = (c, at, vals) => { b.ch[c - 1].set(vals, at); if (b.ch.length > 1 && name.includes('cuts')) {} }; },
    Uint8Array, Float32Array, DataView, Math, isFinite, String,
  };
  vm.createContext(ctx); vm.runInContext(SCRIPT, ctx);
  const run = () => { while (tasks.length) tasks.shift().fn(); };
  const send = (sel, ...a) => { ctx[sel](...a); run(); };
  send('snd', 'snd'); send('cuts', 'cuts');
  return { send, out, bufs, last: (sel) => [...out].reverse().find(([o, m]) => m[0] === sel) };
}
const raw = (name, bytes) => { const f = path.join(tmp, name); fs.writeFileSync(f, Buffer.from(bytes)); return f; };
const rmsOf = (a) => Math.sqrt(a.reduce((t, v) => t + v * v, 0) / a.length), peakOf = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// 1. a 440 Hz sine as signed 16-bit little-endian: decoded, it has to be that sine again (scaled down to be safe)
{
  const n = SR, b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * i / SR) * 30000), i * 2);
  const w = world(); w.send('file', raw('sine.raw', b));
  const x = w.bufs.snd.ch[0]; let dot = 0, xx = 0, yy = 0;
  for (let i = 1000; i < n - 1000; i++) { const y = Math.sin(2 * Math.PI * 440 * i / SR); dot += x[i] * y; xx += x[i] * x[i]; yy += y * y; }
  ok('s16 sine decodes to the same sine', dot / Math.sqrt(xx * yy) > 0.9999, 'correlation ' + (dot / Math.sqrt(xx * yy)).toFixed(5));
  ok('frames = bytes / 2', x.length === n, x.length + ' frames');
  ok('loud sine is capped at -24 dB average', 20 * Math.log10(rmsOf(x)) <= -23.9, (20 * Math.log10(rmsOf(x))).toFixed(1) + ' dB');
  ok('both buffer channels filled for mono', w.bufs.snd.ch[1][5000] === x[5000]);
  ok('fades in from silence', x[0] === 0 && Math.abs(x[n - 1]) < 1e-6);
  const big = world(); big.send('file', raw('sine2.raw', b)); big.send('order', 1);
  ok('big-endian reads the same bytes differently', Math.abs(big.bufs.snd.ch[0][5000] - x[5000]) > 1e-3);
  const st = world(); st.send('file', raw('sine3.raw', b)); st.send('chans', 1);
  ok('stereo halves the length', st.bufs.snd.ch[0].length === n / 2, st.bufs.snd.ch[0].length + ' frames');
}
// 2. real files of all kinds, every encoding: always finite, peak at most 0.25, average at most -24 dB
{
  const files = [path.join(__dirname, '../panel.png'), path.join(__dirname, 'loader.js'), process.execPath].filter((f) => fs.existsSync(f));
  const ENC = ['u8', 's8', 's16', 's24', 's32', 'f32', 'f64', 'ulaw', 'alaw']; let worst = 0, bad = 0, peak = 0, runs = 0;
  for (const f of files) for (let e = 0; e < ENC.length; e++) for (const ord of [0, 1]) {
    const w = world(); w.send('length', 5); w.send('enc', e); w.send('order', ord); w.send('offset', 4096); w.send('file', f);
    const x = w.bufs.snd.ch[0]; runs++; if (!x.length) continue;
    for (const v of x) if (!isFinite(v)) bad++;
    worst = Math.max(worst, rmsOf(x)); peak = Math.max(peak, peakOf(x));
  }
  ok(`${runs} reads of ${files.length} real files: no NaN or infinity`, bad === 0, bad + ' bad samples');
  ok('peak never above 0.25', peak <= 0.2501, 'peak ' + peak.toFixed(3));
  ok('average never above -24 dB', 20 * Math.log10(worst) <= -23.9, (20 * Math.log10(worst)).toFixed(1) + ' dB at worst');
  const w = world(); w.send('enc', 0); w.send('file', path.join(__dirname, '../panel.png'));
  ok('the pictures get the name and kind', w.last('file')[1][1] === 'panel.png' && w.last('file')[1][2] === 'PNG image', w.last('file')[1].slice(1).join(' · '));
  ok('and the first 8 bytes and the file size', w.last('bytes')[1].length === 9 && w.last('bytes')[1][1] === 0x89 && w.last('filesize')[1][1] === fs.statSync(path.join(__dirname, '../panel.png')).size);
  ok('an overview of 64 levels', w.last('overview')[1].length === 65);
  ok('8 heights for each of 16 pads', w.last('padwave')[1].length === 129);
  ok('the picture gets 120 heights', w.last('wave')[1].length === 121);
}
// 3. length, offset and slices
{
  const big = Buffer.alloc(SR * 4 * 2); for (let i = 0; i < big.length; i++) big[i] = (i * 7919) & 255;
  const f = raw('noise.raw', big), w = world(); w.send('length', 1); w.send('file', f);
  ok('Length caps the reading', w.bufs.snd.ch[0].length === SR, w.bufs.snd.ch[0].length + ' frames for 1 s');
  w.send('offset', big.length + 10); ok('offset past the end says so', /Not enough/.test(w.last('status')[1][1]));
  w.send('offset', 0); w.send('cut', 1); w.send('slices', 1); // 8 even slices
  const c = [...w.bufs.cuts.ch[0]], widths = c.slice(1).map((v, i) => v - c[i]);
  ok('Even: 8 equal slices', c.length === 9 && Math.max(...widths) - Math.min(...widths) <= 1, widths.join(' '));
  ok('marks for the picture', w.last('marks')[1].length === 9);
  ok('gen~ told the slice count', w.last('nslices')[1][1] === 8);
  // a click track: a burst every 0.25 s, so Hits should cut right at the bursts
  const ct = Buffer.alloc(SR * 2 * 2); for (let k = 0; k < 8; k++) for (let i = 0; i < 2000; i++) ct.writeInt16LE(Math.round(Math.sin(i * 0.3) * 20000 * Math.exp(-i / 600)), (k * SR / 4 + i) * 2);
  const h = world(); h.send('slices', 1); h.send('file', raw('clicks.raw', ct));
  const hc = [...h.bufs.cuts.ch[0]].slice(1, -1), off = hc.map((v) => Math.min(...[1, 2, 3, 4, 5, 6, 7].map((k) => Math.abs(v - k * SR / 4))));
  ok('Hits: cuts land on the bursts', Math.max(...off) < 300, 'within ' + Math.max(...off) + ' samples');
}

// ---- the gen~ code, translated to JavaScript
function compile(src) {
  const decl = [], funcs = [], body = []; let inF = false;
  for (const rawl of src.split('\n')) {
    const l = rawl.replace(/\/\/.*$/, ''); let m;
    if ((m = l.match(/^\s*Param (\w+)\((.*)\);/)) || (m = l.match(/^\s*History (\w+)\((.*)\);/))) decl.push(`var ${m[1]} = ${m[2]};`);
    else if ((m = l.match(/^\s*Buffer (\w+)\(/))) decl.push(`var ${m[1]} = BUF.${m[1]};`);
    else if ((m = l.match(/^(\w+)\(([^)]*)\)\s*\{\s*$/))) { funcs.push(`function ${m[1]}(${m[2]}) {`); inF = true; }
    else if (inF) { funcs.push(l); if (/^\}\s*$/.test(l)) inF = false; } else body.push(l);
  }
  return `var samplerate = ${SR}, out1 = 0, out2 = 0, out3 = 0, out4 = 0, _n = 1;
    function noise() { _n = (_n * 16807) % 2147483647; return _n / 1073741823.5 - 1; }
    function floor(x) { return Math.floor(x); } function pow(a, b) { return Math.pow(a, b); } function tanh(x) { return Math.tanh(x); }
    function min(a, b) { return Math.min(a, b); } function max(a, b) { return Math.max(a, b); } function abs(x) { return Math.abs(x); }
    function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); } function wrap(x, a, b) { var r = b - a; return x - Math.floor((x - a) / r) * r; }
    function peek(d, i, c) { return d.ch[c][i | 0] || 0; }
    ${decl.join('\n')}\n${funcs.join('\n')}
    function tick(in1) {\n${body.join('\n')}\n return [out1, out2, out3, out4]; }
    function set(k, v) { eval(k + ' = ' + JSON.stringify(v)); }
    return { tick: tick, set: set };`;
}
// a sound whose value tells where it was read from: frame i holds i / 1e6, so the output shows the read position
function player(n = SR * 2, slices = 4) {
  const ramp = new Float32Array(n).map((_, i) => i / 1e6), cuts = new Float32Array(slices + 1).map((_, i) => Math.round(i * n / slices));
  const g = new Function('BUF', compile(GEN))({ snd: { ch: [ramp, ramp] }, cuts: { ch: [cuts] } });
  g.set('frames', n); g.set('nslices', slices); g.set('brate', SR); g.set('level', 0);
  let go = 0; const note = (key, vel) => { g.set('key', key); g.set('vel', vel); g.set('go', ++go); };
  const play = (samples) => { const o = []; for (let i = 0; i < samples; i++) o.push(g.tick(0)); return o; };
  return { g, note, play, n, cuts };
}
{
  const P = player(); P.note(37, 127); const o = P.play(Math.round(SR * 0.6)); // C#1 = slice 2 = frames 24000..48000, 0.5 s long
  const mid = o[Math.round(SR * 0.25)][0] * 1e6;
  ok('C#1 plays the second slice', Math.abs(mid - (24000 + SR * 0.25)) < 2, 'reading frame ' + mid.toFixed(0) + ' a quarter second in');
  ok('out3 says slice 2 while it sounds', o[1000][2] === 2);
  const last = o.findLastIndex((s) => s[0] !== 0); ok('Shot stops at the slice end', Math.abs(last - SR * 0.5) < 5, 'last sound at ' + last);
  ok('and out3 goes back to 0', o[Math.round(SR * 0.55)][2] === 0);
  const Q = player(); Q.note(36 + 4, 127); const q = Q.play(2000); ok('keys wrap round: E1 (5th key, 4 slices) is slice 1', Math.abs(q[1500][0] * 1e6 - 1500) < 2);
  const Z = player(); Z.note(35, 127); const z = Z.play(2000); ok('below C1 wraps too: B0 is the last slice', Math.abs(z[1500][0] * 1e6 - (72000 + 1500)) < 2);
}
{
  const P = player(); P.g.set('mode', 1); P.note(36, 127); P.play(Math.round(SR * 0.1)); P.note(36, 0); const o = P.play(Math.round(SR * 0.05));
  const last = o.findLastIndex((s) => s[0] !== 0); ok('Gate: let go and it fades out within 7 ms', last < SR * 0.007, 'silent after ' + (last / SR * 1000).toFixed(1) + ' ms');
  const L = player(); L.g.set('mode', 2); L.note(36, 127); const l = L.play(Math.round(SR * 1.2)); const pos = l[Math.round(SR * 0.75)][0] * 1e6;
  ok('Loop: still sounding after twice the slice length, back near the start', l[Math.round(SR * 1.1)][0] !== 0 && Math.abs(pos - SR * 0.25) < 5, 'reading frame ' + pos.toFixed(0) + ' at 0.75 s');
  const R = player(); R.g.set('rev', 1); R.note(36, 127); const r = R.play(Math.round(SR * 0.3)); const a = r[1000][0] * 1e6, b = r[Math.round(SR * 0.2)][0] * 1e6;
  ok('Reverse reads backwards from the slice end', a > b && Math.abs(a - (24000 - 1000)) < 3, a.toFixed(0) + ' then ' + b.toFixed(0));
  const U = player(); U.g.set('pitch', 12); U.note(36, 127); const u = U.play(Math.round(SR * 0.4)); const ul = u.findLastIndex((s) => s[0] !== 0);
  ok('Pitch +12 plays the slice in half the time', Math.abs(ul - SR * 0.25) < 5, 'ended at ' + (ul / SR).toFixed(3) + ' s');
  const V = player(); V.note(36, 64); const v = V.play(2000); ok('velocity scales the level', Math.abs(v[1500][0] / (1500 / 1e6) - 64 / 127) < 1e-3);
}
{ // retriggers on a smooth sound (a low sine), cut at any phase: a hard cut would jump up to 0.5; the fades keep every step tiny
  const n = SR, noise = new Float32Array(n).map((_, i) => Math.sin(2 * Math.PI * 100 * i / SR + i * i * 1e-7) * 0.25), cuts = new Float32Array([0, n / 2 + 137, n]);
  const g = new Function('BUF', compile(GEN))({ snd: { ch: [noise, noise] }, cuts: { ch: [cuts] } }); g.set('frames', n); g.set('nslices', 2); g.set('brate', SR);
  let go = 0, worst = 0, prev = 0; const own = noise.slice(1).reduce((m, x, i) => Math.max(m, Math.abs(x - noise[i])), 0);
  for (let i = 0; i < SR; i++) { if (i % 1500 === 0) { g.set('key', 36 + (i / 1500) % 2); g.set('vel', 127); g.set('go', ++go); } const [l] = g.tick(0); worst = Math.max(worst, Math.abs(l - prev)); prev = l; }
  ok('fast retriggers never click', worst < 0.02, `largest step ${worst.toFixed(4)}, the sine's own ${own.toFixed(4)}, a hard cut up to 0.5`);
  g.set('level', 12); let pk = 0; for (let i = 0; i < SR / 4; i++) pk = Math.max(pk, Math.abs(g.tick(0)[0]));
  ok('output stays below full scale at +12 dB', pk < 1, 'peak ' + pk.toFixed(3));
}
{ // before anything is loaded: silence, no errors
  const g = new Function('BUF', compile(GEN))({ snd: { ch: [new Float32Array(0), new Float32Array(0)] }, cuts: { ch: [new Float32Array(0)] } });
  g.set('key', 36); g.set('vel', 100); g.set('go', 1); let s = 0; for (let i = 0; i < 1000; i++) s += Math.abs(g.tick(0)[0]);
  ok('a note with nothing loaded is silent', s === 0);
}
{ // Rhythm mode: the bar from Live (120 BPM, a bar = 2 s) plays the pattern's hits on their 16ths, nothing between
  const P = player(SR * 2, 16); P.g.set('mode', 3); P.g.set('rglitch', 0); const s16 = SR * 2 / 16;
  const run = (bars, live = true) => { const o = []; for (let i = 0; i < SR * 2 * bars; i++) o.push(P.g.tick(live ? (i / (SR * 2)) % 1 : 0.3)); return o; };
  const o = run(1), at = (q, f = 0.3) => o[Math.round(q * s16 + f * s16)];
  ok('rhythm: the beat on step 1 plays slice 1', at(0)[0] !== 0 && Math.abs(at(0)[0] * 1e6 - 0.3 * s16) < 3, 'reading frame ' + (at(0)[0] * 1e6).toFixed(0));
  ok('rhythm: step 5 plays slice 5, at the beat\'s strength 0.8', Math.abs(at(4)[0] / 0.8 * 1e6 - (4 * 6000 + 0.3 * s16)) < 3, 'reading frame ' + (at(4)[0] / 0.8 * 1e6).toFixed(0));
  ok('rhythm: silent on step 3 (no hit there)', at(2, 0.5)[0] === 0);
  ok('rhythm: out4 says the 16th', at(6)[3] === 6 && o[10][3] === 0);
  P.g.set('p2', 0.5); P.g.set('q2', 9); const o2 = run(1), h = o2[Math.round(2.3 * s16)][0];
  ok('rhythm: a hit added on step 3 plays its slice, at its strength', Math.abs(h / (9 * 6000 / 1e6 + 0.3 * s16 / 1e6) - 0.5) < 0.05, 'level x' + (h / (9 * 6000 / 1e6 + 0.3 * s16 / 1e6)).toFixed(2));
  const S = player(SR * 2, 16); S.g.set('mode', 3); const stopped = []; for (let i = 0; i < SR; i++) stopped.push(S.g.tick(0.3));
  ok('rhythm: silent while Live is stopped', stopped.every((x) => x[0] === 0) && stopped.every((x) => x[3] === -1));
  P.g.set('rhits', 100); const short = run(1); let lastOn = 0; for (let i = 0; i < s16 * 1.5; i++) if (short[i][0] !== 0) lastOn = i;
  P.g.set('rhits', 0); const long = run(1); let lastOn2 = 0; for (let i = 0; i < s16 * 1.5; i++) if (long[i][0] !== 0) lastOn2 = i;
  ok('rhythm: more Hits, shorter hits', lastOn < lastOn2 && lastOn < s16, (lastOn / s16).toFixed(2) + ' vs ' + (lastOn2 / s16).toFixed(2) + ' of a 16th');
  const G = player(SR * 2, 16); G.g.set('mode', 3); G.g.set('rglitch', 5); let worst = 0, prev = 0, nan = 0;
  for (let i = 0; i < SR * 8; i++) { const [l] = G.g.tick((i / (SR * 2)) % 1); if (!isFinite(l)) nan++; worst = Math.max(worst, Math.abs(l)); prev = l; }
  ok('rhythm: Glitch 5 for 4 bars stays finite and below full scale', !nan && worst < 1, 'peak ' + worst.toFixed(3));
}
// ---- the beat script
{
  const out = [], ctx = { outlet: (o, ...m) => out.push([o, ...m.flat()]), arrayfromargs: (a) => [].slice.call(a), Math, Number };
  vm.createContext(ctx); vm.runInContext(BEAT, ctx); const say = (n, ...a) => { ctx[n](...a); };
  say('step', 0); const pat = () => { const k = out.filter((m) => m[0] === 1).pop(); return k ? k.slice(1) : null; };
  const a = pat(); ok('beat: a pattern at once, the beats always hit', a && a.length === 32 && a[0] === 1 && a[4] === 0.8 && a[8] === 1 && a[12] === 0.8, a && a.slice(0, 16).map((x) => +x.toFixed(1)).join(' '));
  ok('beat: p and q of every step go to the gen~', out.filter((m) => m[0] === 0).length === 32);
  out.length = 0; for (let b = 0; b < 4; b++) for (let q = 0; q < 16; q++) say('step', q);
  ok('beat: a new or changed bar at each last 16th', out.filter((m) => m[0] === 1).length === 4);
  say('rlock', 1); out.length = 0; for (let q = 0; q < 16; q++) say('step', q);
  ok('beat: Lock keeps the bar', out.length === 0);
  say('slices', 0); const b = pat(); ok('beat: 4 slices: every step plays one of them', b.slice(16).every((q) => q >= 0 && q < 4), b.slice(16).join(' '));
  out.length = 0; say('pattern', ...Array(16).fill(0.5), ...Array(16).fill(2));
  ok('beat: the saved pattern comes back', out.filter((m) => m[0] === 0 && m[1] === 'p7' && m[2] === 0.5).length === 1 && out.filter((m) => m[0] === 0 && m[1] === 'q7' && m[2] === 2).length === 1);
  say('rhits', 100); say('rlock', 0); let n = 0; for (let k = 0; k < 20; k++) { say('bang'); n += pat().slice(0, 16).filter((x) => x > 0).length; }
  say('rhits', 0); let m = 0; for (let k = 0; k < 20; k++) { say('bang'); m += pat().slice(0, 16).filter((x) => x > 0).length; }
  ok('beat: more Hits, more hits', n > m * 1.5, (n / 20).toFixed(1) + ' vs ' + (m / 20).toFixed(1) + ' a bar');
}
for (const [s, n, i] of results) console.log(s, n.padEnd(58), i);
const fails = results.filter((r) => r[0] === 'FAIL').length; console.log(fails ? fails + ' FAILED' : 'all ' + results.length + ' checks passed'); process.exitCode = fails ? 1 : 0;
fs.rmSync(tmp, { recursive: true });

// ---- the clickable pictures
{
  const pics = {}; boxes.filter((b) => b.maxclass === 'v8ui' && /^face_/.test(b.varname)).forEach((b) => { pics[b.varname.slice(5)] = b; });
  const face = (role) => { const out = [], mg = new Proxy({ size: pics[role].presentation_rect.slice(2) }, { get: (t, k) => (k in t ? t[k] : k === 'text_measure' ? (s) => [s.length * 4, 7] : () => {}) });
    const ctx = { mgraphics: mg, outlet: (o, ...m) => out.push(m), arrayfromargs: (a) => [].slice.call(a), DataView, ArrayBuffer, Math, isFinite, String };
    vm.createContext(ctx); vm.runInContext(pics[role].textfile.text, ctx); const say = (n, ...a) => { ctx.messagename = n; ctx.anything(...a); }; return { ctx, out, say }; };
  const W = face('window'); W.say('filesize', 100000); W.ctx.onclick(76, 20); W.ctx.ondrag(114, 20, 1);
  ok('window: click and drag set the offset', W.out[0][0] === 50000 && W.out[1][0] === 75000, W.out.map((m) => m[0]).join(' → '));
  const P = face('pads'); P.ctx.onclick(5, 90); P.ctx.ondrag(5, 90, 0); P.ctx.onclick(120, 2);
  ok('pads: bottom left plays C1 and lets go; top right is pad 16', P.out[0].join() === 'pad,36,100' && P.out[1].join() === 'pad,36,0' && P.out[2].join() === 'pad,51,100', P.out.map((m) => m.join(' ')).join(' / '));
  for (const role of Object.keys(pics)) for (const md of [0, 3]) { const f = face(role); let err = ''; try { f.say('lit', 3); f.say('slices', 3); f.say('mode', md); f.say('step', 5); f.say('beat', ...Array(16).fill(0.5), ...Array(16).fill(1)); f.ctx.paint(); } catch (e) { err = e.message; } ok('picture "' + role + '" paints in ' + (md ? 'Rhythm' : 'Shot'), !err, err); }
  const R = face('pads'); R.say('mode', 3); R.ctx.onclick(5, 90);
  ok('pads in Rhythm mode: a click plays nothing', R.out.length === 0);
  for (const [s, n, i] of results.slice(-15)) console.log(s, n.padEnd(58), i);
}
