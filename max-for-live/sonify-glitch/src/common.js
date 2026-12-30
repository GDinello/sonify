// ---- shared by every picture script of Sonify Glitch (build.js puts this, then PARAMS, above each script)
var FX = ['STUTTER', 'ROLL', 'SKIP', 'STOP', 'CRUSH', 'WOBBLE', 'RHYTHM', 'FREEZE'];
var PRE = ['st', 'ro', 'sk', 'sp', 'cr', 'wb', 'rh', 'fz'];   // the name of each effect's controls starts with this
var RATES = ['1/32', '1/16', '1/8', '1/8.', '1/4', '1/2', 'bar'];
var GREEN = [0.243, 0.878, 0.498], PINK = [1, 0.31, 0.847], AMBER = [1, 0.78, 0.45], INK = [0.925, 0.925, 0.957], SOFT = [0.56, 0.565, 0.65], DIM = [0.42, 0.42, 0.5];
var WELL = [0.059, 0.059, 0.082], LINE = [0.2, 0.204, 0.29], CARD = [0.106, 0.106, 0.141], DARK = [0.063, 0.063, 0.094];
var seed = 1;
var V = {};   // every control's value, by name, starting from its start value
for (var pi0 = 0; pi0 < PARAMS.length; pi0++) V[PARAMS[pi0].n] = PARAMS[pi0].d;
var ORDER = [6, 0, 2, 1, 3, 4, 5, 7], PAT = [1, 0, 0, 0, 0.8, 0, 0, 0, 1, 0, 0, 0, 0.8, 0, 0, 0], STEP = -1;
function param(n) { for (var i = 0; i < PARAMS.length; i++) if (PARAMS[i].n === n) return PARAMS[i]; return null; }
function changed(n) { var p = param(n); return p && Math.abs(V[n] - p.d) > 1e-6; }
// a value as text: a menu entry, or the number with its unit
function show(n) {
  var p = param(n), v = V[n];
  if (!p) return '';
  if (p.list) return p.list[Math.round(v)] || '';
  return (p.t === 'float' ? (+v).toFixed(1) : Math.round(v)) + (p.u === '%' ? ' %' : p.u === 'ms' ? ' ms' : p.u === 'st' ? ' st' : '');
}
// news: a control's value, the chain order (o0..o7) or the pattern (p0..p15) from the script, the 16th that plays
function take(n, a) {
  var m;
  if ((m = /^o(\d)$/.exec(n))) { ORDER[+m[1]] = a[0]; return true; }
  if ((m = /^p(\d+)$/.exec(n))) { PAT[+m[1]] = a[0]; return true; }
  if (n === 'step') { STEP = a[0]; return true; }
  if (n in V) { V[n] = a[0]; return true; }
  return false;
}
// what plays now: the effects with an amount, in chain order
function playing() { var r = []; for (var i = 0; i < 8; i++) { var e = ORDER[i] | 0; if (V[PRE[e] + '_amt'] > 0) r.push(e); } return r; }

// ---- small drawing helpers
function rgb(c, a) { mgraphics.set_source_rgba(c[0], c[1], c[2], a === undefined ? 1 : a); }
function box(x, y, w, h, r, fill, line) { mgraphics.rectangle_rounded(x, y, w, h, r, r); if (fill) { rgb(fill[0], fill[1]); mgraphics.fill_preserve(); } if (line) { rgb(line[0], line[1]); mgraphics.set_line_width(line[2] || 1); mgraphics.stroke(); } else mgraphics.new_path(); }
function text(t, x, y, size, c, align, a) {
  mgraphics.select_font_face('Arial', 'bold'); mgraphics.set_font_size(size); rgb(c, a);
  var w = mgraphics.text_measure(t)[0]; mgraphics.move_to(align === 'middle' ? x - w / 2 : align === 'end' ? x - w : x, y); mgraphics.show_text(t);
}
function bars(x, y, w, h, amp, n, c, a) { // a row of mirrored bars; amp(t) = 0..1 for t = 0..1
  rgb(c, a);
  for (var i = 0; i < n; i++) { var v = Math.max(0.04, Math.min(1, amp(i / n))) * h / 2; mgraphics.rectangle(x + i * w / n, y + h / 2 - v, Math.max(0.8, w / n * 0.7), v * 2); }
  mgraphics.fill();
}
function line(pts, c, wid) { rgb(c); mgraphics.set_line_width(wid || 1.2); mgraphics.move_to(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) mgraphics.line_to(pts[i][0], pts[i][1]); mgraphics.stroke(); }
function curve(x, y, w, h, f, n) { var p = []; for (var i = 0; i <= n; i++) p.push([x + i / n * w, y + h / 2 - f(i / n) * h / 2]); return p; }
function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
function hit(t) { t = t - Math.floor(t); return Math.exp(-t * 5) * (0.6 + 0.4 * Math.sin(t * 40)); }

// ---- the eight effect pictures, each in a w x h box; k = amount 0..1 (the tiles use 0.5)
function icon(e, x, y, w, h, c, k) {
  var m = y + h / 2, i, r;
  if (e === 0) { var duty = 1 - k * 0.75; for (r = 0; r < 4; r++) bars(x + r * w / 4, y, (w / 4 - 2) * duty, h, function (t) { return Math.exp(-t * 3); }, 6, c); }
  else if (e === 1) { var at = x, L = w / 5, least = Math.max(2, w / 5 / Math.pow(2, 1 + Math.round(k * 4))); for (r = 0; r < 40 && at < x + w - 1; r++) { (function (rr) { bars(at, y, L - 1.5, h, function (t) { return Math.exp(-t * 3) * (0.5 + rr * 0.06); }, Math.max(2, Math.round(L / 3)), c); })(r); at += L; if (r % 2) L = Math.max(least, L / 2); } }
  else if (e === 2) { seed = 3; var p = [[x, m]], px = x; while (px < x + w) { var step = w * (0.08 + rnd() * 0.12); p.push([Math.min(x + w, px + step), m + (rnd() - 0.5) * h * 0.7]); px += step; if (rnd() < 0.3 + k * 0.6) { p.push([px - step * 0.4, m + (rnd() - 0.5) * h * 0.7]); px -= step * 0.2; } } line(p, c, 1.3); }
  else if (e === 3) line(curve(x, y, w, h, function (t) { var T = 0.4 + k * 0.6; return Math.sin(2 * Math.PI * (t * 7 - t * t * 3.2 / T)) * Math.max(0, 1 - t / T * 0.85); }, 80), c);
  else if (e === 4) { var q = 2 + Math.round((1 - k) * 6), pts = []; for (i = 0; i <= 12; i++) { var v = Math.round(Math.sin(i / 12 * Math.PI * 2) * q) / q; pts.push([x + i / 12 * w, m - v * h * 0.4], [x + (i + 1) / 12 * w, m - v * h * 0.4]); } pts.pop(); line(pts, c, 1.3); }
  else if (e === 5) line(curve(x, y, w, h, function (t) { return Math.sin(2 * Math.PI * (t * 5 + Math.sin(t * 6) * (0.1 + k * 0.6))) * 0.75; }, 80), c);
  else if (e === 6) { var pat = [1, 0, 0.5 + k * 0.3, 1, 0, 0.4 + k * 0.6, 0, 0.5]; for (r = 0; r < 8; r++) if (pat[r] > 0) (function (rr, a) { bars(x + rr * w / 8, y + h * (1 - a) / 2, w / 8 - 1.2, h * a, function (t) { return Math.exp(-t * (6 - k * 3)); }, 3, c); })(r, pat[r]); }
  else { var cx = x + w / 2, rad = h * 0.42; rgb(c); mgraphics.set_line_width(1.3); for (i = 0; i < 6; i++) { var a = i * Math.PI / 3; mgraphics.move_to(cx, m); mgraphics.line_to(cx + Math.cos(a) * rad, m + Math.sin(a) * rad); } mgraphics.stroke(); mgraphics.arc(cx, m, rad * 0.35, 0, Math.PI * 2); mgraphics.stroke(); }
}

function die(cx, cy, s, n, rot) {
  var P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n];
  mgraphics.save(); mgraphics.translate(cx, cy); mgraphics.rotate(rot * Math.PI / 180);
  box(-s / 2, -s / 2, s, s, 4, [WELL, 1], [AMBER, 1, 1.4]);
  rgb(AMBER); for (var i = 0; i < P.length; i++) { mgraphics.arc(P[i][0] * s * 0.27, P[i][1] * s * 0.27, 1.7, 0, Math.PI * 2); mgraphics.fill(); }
  mgraphics.restore();
}
