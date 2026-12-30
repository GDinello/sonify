// Pictures on the Sonify Glitch panel. One script, drawn in several places: ROLE (set above this line by build.js) says which.
//   fx      the eight effect tiles, over the Effect tab (clicks pass through to the tab)
//   button  the big GLITCH button, over the Glitch switch (clicks pass through)
//   amount  what Amount does to the effect now; drag up or across to change it, double-click for 50 %
//   amtdesc a line saying what the amount means for this effect
//   sync    the 16-step grid on the Sync switch (clicks pass through)
//   dice    two dice on the Dice button (clicks pass through); they roll on each press
//   chance  16 steps, the lit ones where Auto may fire; drag to change Chance, double-click for 25 %
// In: the controls' values by name (fx 2, amount 50, ...). Out (amount, chance): a new value for that control.
autowatch = 1; inlets = 1; outlets = 1;
mgraphics.init(); mgraphics.relative_coords = 0; mgraphics.autofill = 0;

var V = { fx: 0, on: 0, amount: 50, rate: 1, mix: 100, sync: 1, auto: 0, chance: 25, dice: 0 };
var FX = ['STUTTER', 'ROLL', 'SKIP', 'STOP', 'CRUSH', 'WOBBLE', 'DELAY', 'FREEZE'];
var RATES = ['1/32', '1/16', '1/8', '1/8.', '1/4', '1/2', 'bar'];
var GREEN = [0.243, 0.878, 0.498], PINK = [1, 0.31, 0.847], AMBER = [1, 0.78, 0.45], INK = [0.925, 0.925, 0.957], SOFT = [0.56, 0.565, 0.65], DIM = [0.42, 0.42, 0.5];
var WELL = [0.059, 0.059, 0.082], LINE = [0.2, 0.204, 0.29];
var roll = [5, 3, -12, 14];   // the dice: pips and angles, new on each press
var seed = 1;

// ---- values in
function anything() {
  var a = arrayfromargs(arguments);
  if (!(messagename in V)) return;
  if (messagename === 'dice' && a[0] && !V.dice) roll = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6), Math.random() * 40 - 20, Math.random() * 40 - 20];
  V[messagename] = a[0];
  mgraphics.redraw();
}

// ---- dragging (amount and chance only)
var grab = null;
function onclick(x, y) { if (ROLE === 'amount' || ROLE === 'chance') grab = [x, y, ROLE === 'amount' ? V.amount : V.chance]; }
function ondrag(x, y, but) {
  if (!grab || !but) { grab = null; return; }
  var W = mgraphics.size[0], v = grab[2] + ((x - grab[0]) - (y - grab[1])) * 100 / W;   // right or up = more
  outlet(0, Math.max(0, Math.min(100, Math.round(v))));
}
function ondblclick() { if (ROLE === 'amount') outlet(0, 50); if (ROLE === 'chance') outlet(0, 25); }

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
  else if (e === 6) { var fb = 0.3 + k * 0.65; for (r = 0; r < 4; r++) (function (rr) { bars(x + rr * w / 4, y, w / 4 - 3, h, function (t) { return Math.exp(-t * 4) * Math.pow(fb, rr); }, 5, c); })(r); }
  else { var cx = x + w / 2, rad = h * 0.42; rgb(c); mgraphics.set_line_width(1.3); for (i = 0; i < 6; i++) { var a = i * Math.PI / 3; mgraphics.move_to(cx, m); mgraphics.line_to(cx + Math.cos(a) * rad, m + Math.sin(a) * rad); } mgraphics.stroke(); mgraphics.arc(cx, m, rad * 0.35, 0, Math.PI * 2); mgraphics.stroke(); }
}

// ---- what the amount does, in words
function meaning() {
  var k = V.amount / 100;
  switch (V.fx | 0) {
    case 0: return 'each repeat ' + Math.round(100 - k * 75) + ' % long';
    case 1: return 'repeats down to 1/' + Math.round(4 * Math.pow(2, 1 + Math.round(k * 4)) / [0.125, 0.25, 0.5, 0.75, 1, 2, 4][V.rate | 0]);
    case 2: return Math.round(30 + k * 60) + ' % of chunks stick';
    case 3: return 'stops in ' + (0.5 + k * 3.5).toFixed(1) + ' x the rate';
    case 4: return Math.round(15 - k * 13) + ' bits, ' + (1 + Math.floor(k * k * 40)) + 'x lower rate';
    case 5: return k < 0.34 ? 'gentle sway' : k < 0.67 ? 'warped tape' : 'seasick';
    case 6: return 'feedback ' + Math.round(30 + k * 65) + ' %';
    default: return k < 0.1 ? 'a steady loop' : 'shimmers back ' + (k * 2).toFixed(1) + ' x the rate';
  }
}

// ---- the pictures
function paint() {
  var W = mgraphics.size[0], H = mgraphics.size[1], i, k = V.amount / 100;
  if (ROLE === 'fx') { // 4 x 2 tiles: picture and name, the chosen one lit
    var tw = (W - 12) / 4, th = (H - 4) / 2;
    for (i = 0; i < 8; i++) {
      var tx = (i % 4) * (tw + 4), ty = Math.floor(i / 4) * (th + 4), on = i === (V.fx | 0);
      box(tx + 0.5, ty + 0.5, tw - 1, th - 1, 5, [on ? GREEN : WELL, on ? 0.16 : 1], [on ? GREEN : LINE, 1]);
      icon(i, tx + 7, ty + 5, tw - 14, th - 21, on ? GREEN : DIM, 0.5);
      text(FX[i], tx + tw / 2, ty + th - 5, 7, on ? GREEN : SOFT, 'middle');
    }
  }
  else if (ROLE === 'button') { // the big button: lit while it glitches
    var on2 = V.on > 0.5;
    box(0.75, 0.75, W - 1.5, H - 1.5, 8, [on2 ? GREEN : WELL, on2 ? 0.2 : 1], [on2 ? GREEN : LINE, on2 ? 1.5 : 1]);
    if (on2) { seed = 9; bars(6, 3, W - 12, H - 6, function (t) { return hit(t * 4) * 0.9; }, 70, GREEN, 0.25); rgb(GREEN, 0.5); for (i = 1; i < 4; i++) mgraphics.rectangle(i * W / 4, 0, 1, H); mgraphics.fill(); }
    var word = on2 ? 'GLITCHING' : 'GLITCH', mid = W / 2, base = H / 2 + 6;
    text(word, mid - 1.5, base, 15, [1, 0.18, 0.43], 'middle', 0.85); text(word, mid + 1.5, base + 0.6, 15, [0.18, 0.89, 1], 'middle', 0.85); text(word, mid, base, 15, INK, 'middle');
    rgb(GREEN); mgraphics.rectangle(mid - 34, base - 9, 22, 1.6); mgraphics.fill(); rgb([1, 0.18, 0.43]); mgraphics.rectangle(mid + 10, base - 4, 24, 1.4); mgraphics.fill();
    text(on2 ? FX[V.fx | 0].toLowerCase() + ' · ' + RATES[V.rate | 0] + (V.sync ? ' · on the grid' : ' · free') : 'hold or map to a pad · ' + (V.sync ? 'starts on the next 16th' : 'starts at once'), mid, H - 7, 7, on2 ? GREEN : SOFT, 'middle');
  }
  else if (ROLE === 'amount') { // the chosen effect at this amount, and a bar
    box(0.5, 0.5, W - 1, H - 1, 5, [WELL, 1], [LINE, 1]);
    icon(V.fx | 0, 6, 5, W - 12, H - 20, PINK, k);
    box(5, H - 10, W - 10, 4, 2, [WELL, 1], [LINE, 1]); box(5, H - 10, Math.max(4, (W - 10) * k), 4, 2, [PINK, 1]);
  }
  else if (ROLE === 'amtdesc') text(meaning(), W, H - 4, 7, INK, 'end');
  else if (ROLE === 'sync') { // a bar of 16 steps; the beats taller
    var s = V.sync > 0.5;
    box(0.5, 0.5, W - 1, H - 1, 5, [s ? PINK : WELL, s ? 0.16 : 1], [s ? PINK : LINE, 1]);
    rgb(s ? PINK : DIM); for (i = 0; i < 16; i++) mgraphics.rectangle(6 + i * (W - 12) / 16, 8, (W - 12) / 16 - 2, i % 4 ? 8 : 14); mgraphics.fill();
    text(s ? 'SYNC 16THS' : 'FREE', W / 2, H - 8, 7, s ? PINK : SOFT, 'middle');
  }
  else if (ROLE === 'dice') {
    box(0.5, 0.5, W - 1, H - 1, 5, [V.dice ? AMBER : WELL, V.dice ? 0.25 : 1], [V.dice ? AMBER : LINE, 1]);
    die(W * 0.33, H * 0.42, 22, roll[0], roll[2]); die(W * 0.64, H * 0.5, 20, roll[1], roll[3]);
    text('DICE', W / 2, H - 6, 7, AMBER, 'middle');
  }
  else if (ROLE === 'chance') { // 16 steps: as many lit as Chance says, spread like Auto would
    seed = 21; var lit = [];
    for (i = 0; i < 16; i++) lit.push([rnd(), i]);
    lit.sort(function (a, b) { return a[0] - b[0]; });
    var on3 = {}; for (i = 0; i < Math.round(V.chance / 100 * 16); i++) on3[lit[i][1]] = 1;
    var cw = (W - 1) / 8;
    for (i = 0; i < 16; i++) box((i % 8) * cw + 0.5, Math.floor(i / 8) * (H / 2) + 0.5, cw - 2, H / 2 - 2, 2, [on3[i] ? AMBER : WELL, on3[i] ? (V.auto ? 1 : 0.5) : 1], [LINE, 1]);
  }
}
function die(cx, cy, s, n, rot) {
  var P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n];
  mgraphics.save(); mgraphics.translate(cx, cy); mgraphics.rotate(rot * Math.PI / 180);
  box(-s / 2, -s / 2, s, s, 4, [WELL, 1], [AMBER, 1, 1.4]);
  rgb(AMBER); for (var i = 0; i < P.length; i++) { mgraphics.arc(P[i][0] * s * 0.27, P[i][1] * s * 0.27, 1.7, 0, Math.PI * 2); mgraphics.fill(); }
  mgraphics.restore();
}
