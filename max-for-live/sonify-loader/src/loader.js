// SONIFY LOADER script: reads any file's raw bytes as sound, the way the Sonify web app does, and cuts it into slices.
// In:  file <path> (from the drop zone or the saved set); snd <name> and cuts <name> (the device's two buffer~s);
//      enc, order, chans, offset, rate, length, slices, cut (the panel's controls).
// Out 0: news for the pictures: status <text>, file <name> <kind> <seconds>, bytes (8 at the offset), filesize,
//        overview (64 levels over the whole file), wave (120 heights), marks (slice starts, 0..1), padwave (8 heights per pad).
// Out 1: settings for the gen~: frames, nslices, brate.
// Safety, as in the web app: DC offset removed, peak at 0.25, average level capped at -24 dB, floats beyond 4 silenced,
// 10 ms fades at both ends. Loading happens in the background, so it never touches the audio timing.
autowatch = 1; inlets = 1; outlets = 2;

var ENC = ['u8', 's8', 's16', 's24', 's32', 'f32', 'f64', 'ulaw', 'alaw'];   // the order of the Encoding menu
var BPS = { u8: 1, s8: 1, s16: 2, s24: 3, s32: 4, f32: 4, f64: 8, ulaw: 1, alaw: 1 };
var SLICES = [4, 8, 16, 32];                                                  // the order of the Slices tab
var S = { path: '', snd: '', cuts: '', enc: 2, le: 1, nch: 1, offset: 0, rate: 48000, length: 30, slices: 16, hits: 1 };
var mono = null, frames = 0, task = null, cutTask = null, lastPath = '';

// µ-law and A-law tables (the telephone encodings), values about -1..1
var ULAW = [], ALAW = [];
(function () {
  for (var i = 0; i < 256; i++) {
    var u = ~i & 0xFF, t = ((u & 0x0F) << 3) + 0x84; t <<= (u & 0x70) >> 4;
    ULAW[i] = ((u & 0x80) ? (0x84 - t) : (t - 0x84)) / 32768;
    var a = i ^ 0x55, v = (a & 0x0F) << 4, seg = (a & 0x70) >> 4;
    if (seg === 0) v += 8; else if (seg === 1) v += 0x108; else { v += 0x108; v <<= seg - 1; }
    ALAW[i] = ((a & 0x80) ? v : -v) / 32768;
  }
})();

// ---- messages from the patch
function file(p) { S.path = String(p); soon(); }           // a dropped file, or the one saved with the set
function snd(n) { S.snd = String(n); soon(); }
function cuts(n) { S.cuts = String(n); soon(); }
function enc(v) { S.enc = v | 0; soon(); }
function order(v) { S.le = v ? 0 : 1; soon(); }            // tab: 0 little-endian, 1 big-endian
function chans(v) { S.nch = v ? 2 : 1; soon(); }           // tab: 0 mono, 1 stereo
function offset(v) { S.offset = Math.max(0, Math.floor(v)); soon(); }
function rate(v) { S.rate = Math.max(1000, Math.min(192000, v)); outlet(1, 'brate', S.rate); }  // only the speed changes
function length(v) { S.length = Math.max(1, Math.min(300, v)); soon(); }
function slices(v) { S.slices = SLICES[v | 0] || 16; recut(); }
function cut(v) { S.hits = v ? 0 : 1; recut(); }           // tab: 0 at the hits, 1 even
function bang() { soon(); }

// many settings arrive at once when the set opens, or while an offset is dragged: load once, a moment later
function soon() { if (!task) task = new Task(load, this); task.cancel(); task.schedule(60); }
function recut() { if (!cutTask) cutTask = new Task(slice, this); cutTask.cancel(); cutTask.schedule(30); }

// ---- read the bytes and turn them into sound
function load() {
  if (!S.path || !S.snd || !S.cuts) return;
  var f = new File(S.path, 'read');
  if (!f.isopen) { outlet(0, 'status', 'Cannot open that file'); return; }
  var size = f.eof, encName = ENC[S.enc] || 'u8', bps = BPS[encName], frame = bps * S.nch;
  var off = Math.min(size, S.offset), want = Math.floor(S.length * S.rate);
  var n = Math.min(want, Math.floor((size - off) / frame));
  if (n < 64) { f.close(); outlet(0, 'status', 'Not enough data after the offset: lower Offset'); return; }
  // read only what is needed, in pieces
  var u = new Uint8Array(n * frame), got = 0, head = [];
  f.position = off;
  while (got < u.length) {
    var part = f.readbytes(Math.min(8192, u.length - got));
    if (!part || !part.length) break;
    for (var k = 0; k < part.length; k++) u[got + k] = part[k];
    got += part.length;
  }
  f.position = 0; head = f.readbytes(Math.min(16, size)) || [];
  if (S.path !== lastPath) { lastPath = S.path; overview(f, size); }   // once per file: the whole file at a glance
  f.close();
  outlet(0, 'filesize', size);
  outlet(0, ['bytes'].concat(Array.prototype.slice.call(u.subarray(0, 8))));
  n = Math.floor(got / frame);
  var ch = decode(u, n, encName, S.le === 1, S.nch);
  tame(ch, n);
  write(ch, n);
  frames = n;
  mono = new Float32Array(n);
  for (var i = 0; i < n; i++) mono[i] = S.nch > 1 ? (ch[0][i] + ch[1][i]) / 2 : ch[0][i];
  outlet(1, 'frames', n); outlet(1, 'brate', S.rate);
  picture();
  slice();
  outlet(0, 'file', S.path.split(/[\/:]/).pop(), what(head), +(n / S.rate).toFixed(1));
  outlet(0, 'status', n >= want ? 'Length reached: raise it for more' : 'read to the end of the file');
}

// every encoding gives values of about -1..1
function decode(u, n, encName, le, nch) {
  var dv = new DataView(u.buffer), ch = [], p = 0, i, c, v, b0, b1, b2, bps = BPS[encName];
  for (c = 0; c < nch; c++) ch.push(new Float32Array(n));
  for (i = 0; i < n; i++) {
    for (c = 0; c < nch; c++) {
      switch (encName) {
        case 'u8': v = (u[p] - 128) / 128; break;
        case 's8': v = ((u[p] << 24) >> 24) / 128; break;
        case 's16': v = dv.getInt16(p, le) / 32768; break;
        case 's24': b0 = u[p]; b1 = u[p + 1]; b2 = u[p + 2]; v = ((le ? (b2 << 24) | (b1 << 16) | (b0 << 8) : (b0 << 24) | (b1 << 16) | (b2 << 8)) >> 8) / 8388608; break;
        case 's32': v = dv.getInt32(p, le) / 2147483648; break;
        case 'f32': v = dv.getFloat32(p, le); break;
        case 'f64': v = dv.getFloat64(p, le); break;
        case 'ulaw': v = ULAW[u[p]]; break;
        default: v = ALAW[u[p]];
      }
      if (!isFinite(v) || v > 4 || v < -4) v = 0;   // floats read from random bytes can be NaN, infinite or huge
      ch[c][i] = v; p += bps;
    }
  }
  return ch;
}

// make it safe to hear: no DC, peak 0.25, average level at most -24 dB, short fades at both ends
function tame(ch, n) {
  var c, i, peak = 0, sq = 0, cnt = 0, gain = 1;
  for (c = 0; c < ch.length; c++) {
    var sum = 0; for (i = 0; i < n; i++) sum += ch[c][i];
    var m = sum / n; for (i = 0; i < n; i++) { ch[c][i] -= m; if (Math.abs(ch[c][i]) > peak) peak = Math.abs(ch[c][i]); }
    for (i = 0; i < n; i += 2) { sq += ch[c][i] * ch[c][i]; cnt++; }
  }
  if (peak > 0) gain = 0.25 / peak;
  var rms = Math.sqrt(sq / Math.max(1, cnt)), cap = Math.pow(10, -24 / 20);
  if (rms * gain > cap) gain = cap / rms;
  var fade = Math.min(Math.floor(S.rate * 0.01), Math.floor(n / 2));
  for (c = 0; c < ch.length; c++) {
    for (i = 0; i < n; i++) ch[c][i] *= gain;
    for (i = 0; i < fade; i++) { ch[c][i] *= i / fade; ch[c][n - 1 - i] *= i / fade; }
  }
}

// into the buffer~ (2 channels; mono goes to both)
function write(ch, n) {
  var b = new Buffer(S.snd), c, i, k;
  b.send('sizeinsamps', n);
  for (c = 0; c < 2; c++) {
    var src = ch[Math.min(c, ch.length - 1)];
    for (i = 0; i < n; i += 8192) {
      var part = [], end = Math.min(n, i + 8192);
      for (k = i; k < end; k++) part.push(src[k]);
      b.poke(c + 1, i, part);
    }
  }
}

// ---- slices: at the loudest new hits, filled up evenly where there are too few; the same rule as the web app's pads
function slice() {
  if (!mono || !S.cuts) return;
  var N = S.slices, len = frames, cutsAt = [], i;
  if (S.hits) {
    var on = onsets(mono, S.rate);
    for (i = 0; i < on.length && cutsAt.length < N - 1; i++) if (on[i] > 256) cutsAt.push(on[i]);
    cutsAt.sort(function (a, b) { return a - b; });
  }
  while (cutsAt.length < N - 1) {                   // split the longest piece in half until there are enough
    var edges = [0].concat(cutsAt, [len]), gi = 0, gw = 0;
    for (i = 0; i < edges.length - 1; i++) if (edges[i + 1] - edges[i] > gw) { gw = edges[i + 1] - edges[i]; gi = i; }
    cutsAt.push(Math.round(edges[gi] + gw / 2)); cutsAt.sort(function (a, b) { return a - b; });
  }
  var all = [0].concat(cutsAt, [len]), b = new Buffer(S.cuts);
  b.send('sizeinsamps', all.length);
  b.poke(1, 0, all);
  outlet(1, 'nslices', N);
  var marks = []; for (i = 0; i < N; i++) marks.push(all[i] / len);
  outlet(0, ['marks'].concat(marks));
  // 8 heights for each of the first 16 slices, for the pads
  var pw = ['padwave'];
  for (i = 0; i < 16; i++) {
    var a = i < N ? all[i] : 0, z = i < N ? all[i + 1] : 0;
    for (var k = 0; k < 8; k++) { var m = 0, p0 = Math.floor(a + (z - a) * k / 8), p1 = Math.floor(a + (z - a) * (k + 1) / 8); for (var j = p0; j < p1; j += 4) if (Math.abs(mono[j]) > m) m = Math.abs(mono[j]); pw.push(Math.min(1, m * 4)); }
  }
  outlet(0, pw);
}

// 64 levels across the whole file, from small samples of its bytes: how busy each part is
function overview(f, size) {
  var out = ['overview'];
  for (var i = 0; i < 64; i++) {
    f.position = Math.floor(i * Math.max(0, size - 64) / 64);
    var b = f.readbytes(Math.min(64, size)) || [], d = 0;
    for (var k = 1; k < b.length; k++) d += Math.abs(b[k] - b[k - 1]);
    out.push(Math.min(1, d / Math.max(1, b.length - 1) / 96));
  }
  outlet(0, out);
}

// where the energy jumps: the starts of hits, loudest first, at least 40 ms apart
function onsets(x, sr) {
  var hop = 128, nE = Math.floor(x.length / hop), rise = [], prev = 0, q, i, e;
  for (i = 0; i < hop && i < x.length; i++) prev += x[i] * x[i];
  for (q = 1; q < nE; q++) {
    e = 0; for (i = 0; i < hop; i++) e += x[q * hop + i] * x[q * hop + i];
    if (e > prev * 2 && e > 1e-6 * hop) rise.push([e - prev, q * hop]);
    prev = e;
  }
  rise.sort(function (a, b) { return b[0] - a[0]; });
  var gap = sr * 0.04, out = [];
  for (i = 0; i < rise.length && out.length < 64; i++) {
    var ok = true; for (q = 0; q < out.length; q++) if (Math.abs(out[q] - rise[i][1]) <= gap) { ok = false; break; }
    if (ok) out.push(rise[i][1]);
  }
  return out;
}

// 120 heights for the picture (the loudest moment of each column)
function picture() {
  var cols = 120, out = ['wave'], step = mono.length / cols;
  for (var c = 0; c < cols; c++) {
    var m = 0, a = Math.floor(c * step), z = Math.floor((c + 1) * step);
    for (var i = a; i < z; i++) if (Math.abs(mono[i]) > m) m = Math.abs(mono[i]);
    out.push(Math.min(1, m * 4));                     // the peak is 0.25, so 4x fills the height
  }
  outlet(0, out);
}

// what kind of file it is, from its first bytes
function what(h) {
  var s = function (a, b) { return String.fromCharCode.apply(null, h.slice(a, b)); }, is = function () { for (var i = 0; i < arguments.length; i++) if (h[i] !== arguments[i]) return false; return true; };
  if (is(0x89, 0x50, 0x4E, 0x47)) return 'PNG image';
  if (is(0xFF, 0xD8, 0xFF)) return 'JPEG image';
  if (s(0, 3) === 'GIF') return 'GIF image';
  if (s(0, 4) === '%PDF') return 'PDF';
  if (is(0x50, 0x4B, 0x03, 0x04)) return 'ZIP (or Office) file';
  if (s(0, 4) === 'RIFF') return s(8, 12) === 'WAVE' ? 'WAV (already sound)' : 'RIFF file';
  if (s(4, 8) === 'ftyp') return 'MP4 / MOV video';
  if (is(0x7F, 0x45, 0x4C, 0x46)) return 'program (ELF)';
  if (is(0xCF, 0xFA, 0xED, 0xFE) || is(0xCA, 0xFE, 0xBA, 0xBE)) return 'Mac program';
  if (s(0, 2) === 'MZ') return 'Windows program';
  if (s(0, 2) === 'BM') return 'BMP image';
  return 'raw data';
}
