// Pictures on the Sonify Loader panel. One script, drawn in several places: ROLE (set above this line by build.js) says which.
//   file    the drop strip (file, first bytes, name), the waveform with its slices, a keyboard strip under it, the status
//   bytes   the first bytes at the offset and the numbers the chosen encoding makes of them
//   window  the whole file as a bar, with the part that is read; drag it to move the offset
//   pads    16 pads with a picture of each slice; the sounding one lit; click one to hear it.
//           In Rhythm mode: the 16 steps of the beat, each with the slice it plays, lit as Live plays
//   mode    pictures for Shot, Gate, Loop and Rhythm, over the Play tab (clicks pass through)
//   rhy     the HITS, CHOP and GLITCH tiles of Rhythm, over their number boxes (drags pass through)
// In: the script's news (file, status, wave, marks, padwave, bytes, filesize, overview), the beat (beat), the controls' values
//     by name, lit (the slice that sounds) and step (the 16th of Rhythm, -1 when it isn't playing).
// Out: window: a new offset in bytes. pads: "pad <key> <velocity>".
autowatch = 1; inlets = 1; outlets = 1;
mgraphics.init(); mgraphics.relative_coords = 0; mgraphics.autofill = 0;

var V = { enc: 2, order: 0, chans: 0, offset: 0, rate: 48000, length: 30, slices: 2, cut: 0, mode: 0, pitch: 0, level: 0, rev: 0, lit: 0, filesize: 0, rhits: 50, rchop: 2, rglitch: 1, rlock: 0, step: -1 };
var D = { file: null, status: '', wave: [], marks: [], padwave: [], bytes: [], overview: [], beat: [] };
var BPS = [1, 1, 2, 3, 4, 4, 8, 1, 1], SLICES = [4, 8, 16, 32], NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
var GREEN = [0.243, 0.878, 0.498], PINK = [1, 0.31, 0.847], AMBER = [1, 0.78, 0.45], INK = [0.925, 0.925, 0.957], SOFT = [0.56, 0.565, 0.65], DIM = [0.42, 0.42, 0.5];
var WELL = [0.059, 0.059, 0.082], LINE = [0.2, 0.204, 0.29], DARK = [0.063, 0.063, 0.094];
var pressed = -1;

function anything() {
  var a = arrayfromargs(arguments), n = messagename;
  if (n in D) D[n] = n === 'status' ? a.join(' ') : n === 'file' ? a : a.slice();
  else if (n in V) V[n] = a[0];
  else return;
  mgraphics.redraw();
}
function note(k) { return NOTES[k % 12] + (Math.floor(k / 12) - 2); }   // Live's names: 36 = C1

// ---- clicks: the window moves the offset; a pad plays its slice while held
function onclick(x, y) {
  var W = mgraphics.size[0], H = mgraphics.size[1];
  if (ROLE === 'window' && V.filesize > 0) outlet(0, Math.max(0, Math.min(V.filesize - 1, Math.round(x / W * V.filesize))));
  if (ROLE === 'pads' && (V.mode | 0) !== 3) { var i = pad(x, y, W, H); if (i >= 0) { pressed = i; outlet(0, 'pad', 36 + i, 100); mgraphics.redraw(); } }
}
function ondrag(x, y, but) {
  var W = mgraphics.size[0];
  if (ROLE === 'window' && but && V.filesize > 0) outlet(0, Math.max(0, Math.min(V.filesize - 1, Math.round(x / W * V.filesize))));
  if (ROLE === 'pads' && !but && pressed >= 0) { outlet(0, 'pad', 36 + pressed, 0); pressed = -1; mgraphics.redraw(); }
}
function pad(x, y, W, H) { var c = Math.floor(x / (W / 4)), r = 3 - Math.floor(y / (H / 4)); return c < 0 || c > 3 || r < 0 || r > 3 ? -1 : r * 4 + c; }  // 1 at the bottom left

// ---- small drawing helpers
function rgb(c, a) { mgraphics.set_source_rgba(c[0], c[1], c[2], a === undefined ? 1 : a); }
function box(x, y, w, h, r, fill, line) { mgraphics.rectangle_rounded(x, y, w, h, r, r); if (fill) { rgb(fill[0], fill[1]); mgraphics.fill_preserve(); } if (line) { rgb(line[0], line[1]); mgraphics.set_line_width(1); mgraphics.stroke(); } else mgraphics.new_path(); }
function text(t, x, y, size, c, align) {
  mgraphics.select_font_face('Arial', 'bold'); mgraphics.set_font_size(size); rgb(c);
  var w = mgraphics.text_measure(t)[0]; mgraphics.move_to(align === 'middle' ? x - w / 2 : align === 'end' ? x - w : x, y); mgraphics.show_text(t);
  return w;
}
function bars(x, y, w, h, vals, c) { rgb(c); var n = vals.length; for (var i = 0; i < n; i++) { var v = Math.max(0.03, Math.min(1, vals[i])) * h / 2; mgraphics.rectangle(x + i * w / n, y + h / 2 - v, Math.max(0.8, w / n * 0.7), v * 2); } mgraphics.fill(); }
function fit(t, x, y, size, c, most) { // text cut short with … if it is wider than most
  mgraphics.select_font_face('Arial', 'bold'); mgraphics.set_font_size(size);
  if (mgraphics.text_measure(t)[0] > most) { while (t.length > 4 && mgraphics.text_measure(t + '…')[0] > most) t = t.slice(0, -1); t += '…'; }
  text(t, x, y, size, c);
}
function hex(b) { return (b < 16 ? '0' : '') + b.toString(16).toUpperCase(); }

// the numbers the encoding makes of the first bytes, as whole numbers where it reads whole numbers
function numbers() {
  var b = D.bytes, k = V.enc | 0, n = BPS[k], le = !V.order, out = [], i, j;
  for (i = 0; i + n <= b.length && out.length < 4; i += n) {
    var g = b.slice(i, i + n); if (!le) g.reverse();
    var u = 0; for (j = n - 1; j >= 0; j--) u = u * 256 + g[j];
    if (k === 0) out.push(u - 128 + '');
    else if (k <= 4) out.push((u >= Math.pow(2, 8 * n - 1) ? u - Math.pow(2, 8 * n) : u) + '');
    else if (k <= 6) { var dv = new DataView(new ArrayBuffer(n)); for (j = 0; j < n; j++) dv.setUint8(j, g[j]); var f = n === 4 ? dv.getFloat32(0, true) : dv.getFloat64(0, true); out.push(!isFinite(f) ? 'NaN' : Math.abs(f) > 4 ? 'silenced' : f.toPrecision(2)); }
    else out.push(k === 7 ? 'µ ' + g[0] : 'A ' + g[0]);
  }
  return out;
}

function paint() {
  var W = mgraphics.size[0], H = mgraphics.size[1], i;
  if (ROLE === 'file') {
    // the drop strip
    box(0.5, 0.5, W - 1, 25, 6, [WELL, 1], [GREEN, 0.6]);
    rgb(GREEN); mgraphics.set_line_width(1.1); mgraphics.move_to(8, 5); mgraphics.line_to(17, 5); mgraphics.line_to(21, 9); mgraphics.line_to(21, 21); mgraphics.line_to(8, 21); mgraphics.line_to(8, 5); mgraphics.stroke();
    if (D.file) {
      for (i = 0; i < 4 && i < D.bytes.length; i++) text(hex(D.bytes[i]), 28 + i * 15, 16.5, 7, i < 2 ? SOFT : DIM);
      var mini = []; for (i = 0; i < 20; i++) mini.push(D.wave.length ? D.wave[Math.floor(i * D.wave.length / 20)] : 0);
      bars(90, 4, 36, 18, mini, GREEN);
      var label = D.file[0] + ' · ' + D.file[1] + ' · ' + (+D.file[2]).toFixed(1) + ' s';
      mgraphics.select_font_face('Arial', 'bold'); mgraphics.set_font_size(7.5);
      while (label.length > 8 && mgraphics.text_measure(label)[0] > W - 140) label = label.slice(0, -2);
      text(label, 134, 16.5, 7.5, INK);
    } else text('DROP ANY FILE HERE  ·  a picture, a PDF, a program, a ZIP…', 28, 16.5, 7.5, SOFT);
    // the waveform, the slices, the one that sounds
    var wy = 31, wh = 78; box(0, wy, W, wh, 6, [WELL, 1]);
    var M = D.marks, n = M.length;
    if (V.lit > 0 && n) { var a = M[V.lit - 1] * W, z = (V.lit < n ? M[V.lit] : 1) * W; rgb(GREEN, 0.2); mgraphics.rectangle(a, wy, z - a, wh); mgraphics.fill(); }
    if (D.wave.length) bars(2, wy + 2, W - 4, wh - 4, D.wave, GREEN);
    rgb(PINK, 0.85); for (i = 1; i < n; i++) mgraphics.rectangle(Math.round(M[i] * W), wy, 1, wh); mgraphics.fill();
    // the keyboard strip: one key per slice, lined up with it
    var ky = 113, kh = 18;
    for (i = 0; i < n; i++) {
      var x0 = M[i] * W, x1 = (i + 1 < n ? M[i + 1] : 1) * W, black = [1, 3, 6, 8, 10].indexOf(i % 12) >= 0, on = V.lit === i + 1;
      box(x0, ky, Math.max(1, x1 - x0 - 1), kh, 3, [on ? GREEN : black ? [0.36, 0.365, 0.44] : [0.85, 0.85, 0.89], 1]);
      if ((i === 0 || on) && x1 - x0 > 12) text(note(36 + i), x0 + 2, ky + 13, 6.5, DARK);
    }
    if (!n) box(0, ky, W, kh, 3, [WELL, 1]);
    // two lines at the bottom left (the Slices and Cut tabs sit at the right)
    var top = n ? 'C1–' + note(35 + n) + ' PLAY ' + n + ' SLICES' + (V.lit ? ' · ' + note(35 + V.lit) + ' NOW' : '') : 'PLAY C1 AND UP ONCE A FILE IS IN';
    fit(top, 0, 145, 7, SOFT, 150);
    fit(D.status || 'drag Offset to scrub through the file', 0, 156, 6.5, DIM, 150);
  }
  else if (ROLE === 'bytes') {
    text('BYTES → NUMBERS', 0, 8, 7, SOFT);
    var bw = (W - 7) / 8, k = V.enc | 0, g = BPS[k], nums = numbers();
    for (i = 0; i < 8; i++) { box(i * (bw + 1) + 0.5, 12.5, bw - 1, 14, 3, [WELL, 1], [LINE, 1]); if (i < D.bytes.length) text(hex(D.bytes[i]), i * (bw + 1) + bw / 2, 22.5, 7, INK, 'middle'); }
    rgb(PINK); mgraphics.set_line_width(1);
    for (i = 0; i < nums.length; i++) {
      var gx = i * g * (bw + 1) + 2, gw = g * (bw + 1) - 5;
      mgraphics.move_to(gx, 30); mgraphics.line_to(gx, 33); mgraphics.line_to(gx + gw, 33); mgraphics.line_to(gx + gw, 30); mgraphics.stroke();
      text(nums[i], gx + gw / 2, 42, g > 1 ? 6.5 : 5.5, PINK, 'middle');
    }
  }
  else if (ROLE === 'window') {
    text('WHERE IN THE FILE', 0, 8, 7, SOFT);
    box(0.5, 12.5, W - 1, 16, 3, [WELL, 1], [LINE, 1]);
    var o = D.overview; rgb(DIM); for (i = 0; i < o.length; i++) { var hh = Math.max(1, o[i] * 13); mgraphics.rectangle(2 + i * (W - 4) / o.length, 20.5 - hh / 2, Math.max(1, (W - 4) / o.length - 1), hh); } mgraphics.fill();
    if (V.filesize > 0) {
      var frame = BPS[V.enc | 0] * (V.chans ? 2 : 1), from = V.offset / V.filesize, span = Math.min(1 - from, V.length * V.rate * frame / V.filesize);
      box(from * W, 11.5, Math.max(3, span * W), 18, 3, [PINK, 0.25], [PINK, 1]);
      text(Math.round(V.filesize / 1024) + ' KB in all · reads ' + Math.round(span * 100) + ' %', W, 38, 6.5, SOFT, 'end');
    } else text('drag here to move through the file', 0, 38, 6.5, DIM);
  }
  else if (ROLE === 'pads' && (V.mode | 0) === 3) {
    // Rhythm: two rows of eight steps; a hit is a bar as tall as its strength, with the slice it plays under it
    var sw = W / 8, sh = (H - 14) / 2, B = D.beat, live = V.step;
    for (i = 0; i < 16; i++) {
      var sx = (i % 8) * sw, sy = Math.floor(i / 8) * (sh + 2), acc = B.length === 32 ? B[i] : (i % 4 ? 0 : 1), sl = B.length === 32 ? B[16 + i] : i, now = live === i;
      box(sx + 0.5, sy + 0.5, sw - 1, sh - 1, 3, [now ? AMBER : WELL, now ? 0.3 : 1], [acc > 0 ? AMBER : LINE, acc > 0 ? 0.9 : 1]);
      if (acc > 0) {
        var bh = (sh - 14) * acc; rgb(now ? INK : AMBER); mgraphics.rectangle(sx + 3, sy + sh - 11 - bh, sw - 6, bh); mgraphics.fill();
        text(String(sl + 1), sx + sw / 2, sy + sh - 3, 5.5, now ? INK : SOFT, 'middle');
      }
      if (i % 4 === 0) { rgb(SOFT, 0.6); mgraphics.rectangle(sx + 1, sy + 1, 1, 3); mgraphics.fill(); }
    }
    text(live >= 0 ? 'STEP ' + (live + 1) + ' OF 16' : 'PLAYS WHILE LIVE PLAYS', 0, H - 2, 6, live >= 0 ? AMBER : SOFT);
    text(V.rlock ? 'LOCKED' : 'NEW EACH BAR', W, H - 2, 6, V.rlock ? AMBER : DIM, 'end');
  }
  else if (ROLE === 'rhy') {
    // three tiles: what Hits, Chop and Glitch do, each with its value; dimmed outside Rhythm mode
    var th = (H - 6) / 3, on3 = (V.mode | 0) === 3, names3 = ['HITS', 'CHOP', 'GLITCH'], vals = [V.rhits / 100, V.rchop / 5, V.rglitch / 5], shown = [Math.round(V.rhits) + '%', String(V.rchop | 0), String(V.rglitch | 0)];
    for (i = 0; i < 3; i++) {
      var ty = i * (th + 3), c3 = on3 ? AMBER : SOFT;
      box(0.5, ty + 0.5, W - 1, th - 1, 4, [WELL, 1], [on3 ? AMBER : LINE, on3 ? 0.7 : 1]);
      text(names3[i], 3, ty + 8, 5.5, c3);
      rgb(c3, on3 ? 1 : 0.5);
      if (i === 0) { for (var k = 0; k < 6; k++) if (k % 2 === 0 || k / 6 < vals[0]) mgraphics.rectangle(3 + k * 4.5, ty + 12, 2, 8 * (k % 2 ? 0.55 : 1)); mgraphics.fill(); }
      else if (i === 1) { for (k = 0; k < 4; k++) mgraphics.rectangle(3 + k * 6 + (k > 1 && vals[1] > 0 ? -3 : 0), ty + 12, 1.5, 8); mgraphics.fill(); }
      else { for (k = 0; k < 4; k++) mgraphics.rectangle(3 + k * 6, ty + 12 + (k % 2 && vals[2] > 0 ? 3 : 0), 1.5, k % 2 && vals[2] > 0 ? 5 : 8); mgraphics.fill(); }
      text(shown[i], W - 3, ty + th - 4, 6.5, on3 ? INK : SOFT, 'end');
    }
  }
  else if (ROLE === 'pads') {
    var pw = W / 4, ph = H / 4, ns = SLICES[V.slices | 0] || 16;
    for (i = 0; i < 16; i++) {
      var px = (i % 4) * pw, py = (3 - Math.floor(i / 4)) * ph, has = i < ns, lit = V.lit === i + 1 || pressed === i;
      box(px + 1, py + 1, pw - 2, ph - 2, 5, [lit ? AMBER : WELL, lit ? 0.18 : 1], [lit ? AMBER : LINE, 1]);
      if (has && D.padwave.length >= (i + 1) * 8) bars(px + 4, py + 3, pw - 8, ph - 11, D.padwave.slice(i * 8, i * 8 + 8), lit ? AMBER : DIM);
      text(has ? String(i + 1) : '–', px + 4, py + ph - 3.5, 5.5, lit ? AMBER : SOFT);
    }
    if (ns > 16) text('+16 ABOVE', W - 3, 8, 5.5, AMBER, 'end');
  }
  else if (ROLE === 'mode') {
    var tw = W / 4, names = ['SHOT', 'GATE', 'LOOP', 'RHYTHM'];
    for (i = 0; i < 4; i++) {
      var on = (V.mode | 0) === i, c = on ? AMBER : SOFT, x = i * tw, m = H / 2;
      box(x + 1, 0.5, tw - 2, H - 1, 5, [on ? AMBER : WELL, on ? 0.18 : 1], [on ? AMBER : LINE, 1]);
      rgb(c); mgraphics.set_line_width(1.3);
      if (i === 0) { mgraphics.move_to(x + 6, m); mgraphics.line_to(x + 16, m); mgraphics.move_to(x + 13, m - 3); mgraphics.line_to(x + 16, m); mgraphics.line_to(x + 13, m + 3); }
      else if (i === 1) { mgraphics.move_to(x + 6, m + 3); mgraphics.line_to(x + 6, m - 3); mgraphics.line_to(x + 16, m - 3); mgraphics.line_to(x + 16, m + 3); }
      else if (i === 2) { mgraphics.arc(x + 11, m, 4, 0, Math.PI * 2); mgraphics.move_to(x + 15, m - 1); mgraphics.line_to(x + 15, m + 1); }
      else { for (var b = 0; b < 4; b++) { mgraphics.move_to(x + 5 + b * 3.4, m + 4); mgraphics.line_to(x + 5 + b * 3.4, m + 4 - (b % 2 ? 4 : 8)); } }
      mgraphics.stroke();
      text(names[i], x + 19, m + 3, i === 3 ? 5.5 : 6.5, c);
    }
  }
}
