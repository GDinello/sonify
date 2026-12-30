// Pictures on the Sonify Glitch panel. One script, drawn in several places: ROLE (set above by build.js) says which.
// common.js (the colours, the effect pictures, every control's value in V) and PARAMS come before this.
//   rows    the eight effects, each with its picture, name, amount bar and number, over the eight Amount numbers
//           (they are see-through, so a drag on a row turns that effect's amount; clicks pass through the picture)
//   button  the big GLITCH button, over the Glitch switch: lit while it glitches, saying what plays
//   sync    the 16-step grid on the Sync switch
//   adv     the ADVANCED button: a click opens the window; it says how many advanced settings were changed
//   dice    two dice on the Dice button; they roll on each press
//   chance  16 steps, as many lit as Chance says, over the Chance number
// In: the controls' values by name, o0..o7, p0..p15, step. Out (adv only): open.
autowatch = 1; inlets = 1; outlets = 1;
mgraphics.init(); mgraphics.relative_coords = 0; mgraphics.autofill = 0;

var roll = [5, 3, -12, 14];   // the dice: pips and angles, new on each press

function anything() {
  var a = arrayfromargs(arguments), n = messagename;
  if (n === 'dice' && a[0] && !V.dice) roll = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6), Math.random() * 40 - 20, Math.random() * 40 - 20];
  if (ROLE !== 'button' && n === 'step') return;   // only the button moves with the beat
  if (take(n, a)) mgraphics.redraw();
}
function onclick() { if (ROLE === 'adv') outlet(0, 'open'); }

// how many settings in the window differ from their start values
function nchanged() { var c = 0; for (var i = 0; i < PARAMS.length; i++) if (PARAMS[i].w && changed(PARAMS[i].n)) c++; return c; }

function paint() {
  var W = mgraphics.size[0], H = mgraphics.size[1], i;
  if (ROLE === 'rows') { // 2 columns x 4 rows, in the order of the effect numbers
    var rw = (W - 4) / 2, rh = (H - 9) / 4;
    for (i = 0; i < 8; i++) {
      var x = (i % 2) * (rw + 4), y = Math.floor(i / 2) * (rh + 3), a = V[PRE[i] + '_amt'], lit = a > 0, c = lit ? GREEN : SOFT;
      box(x + 0.5, y + 0.5, rw - 1, rh - 1, 5, [lit ? GREEN : WELL, lit ? 0.16 : 1], [lit ? GREEN : LINE, 1]);
      icon(i, x + 4, y + 3, 22, rh - 6, lit ? GREEN : DIM, lit ? a / 100 : 0.5);
      text(FX[i], x + 30, y + rh / 2 + 3, 6.8, lit ? INK : SOFT);
      box(x + 72, y + rh / 2 - 2.5, rw - 98, 5, 2.5, [WELL, 1], [LINE, 1]);
      if (lit) box(x + 72, y + rh / 2 - 2.5, Math.max(5, (rw - 98) * a / 100), 5, 2.5, [GREEN, 1]);
      text(lit ? String(Math.round(a)) : 'off', x + rw - 4, y + rh / 2 + 3, 6.5, c, 'end');
    }
  }
  else if (ROLE === 'button') { // the big button: lit while it glitches
    var on = V.on > 0.5, now = playing();
    box(0.75, 0.75, W - 1.5, H - 1.5, 8, [on ? GREEN : WELL, on ? 0.2 : 1], [on ? GREEN : LINE, on ? 1.5 : 1]);
    if (on) {
      seed = 9; bars(6, 3, W - 12, H - 6, function (t) { return hit(t * 4) * 0.9; }, 80, GREEN, 0.25);
      rgb(GREEN, 0.5); for (i = 1; i < 4; i++) mgraphics.rectangle(i * W / 4, 0, 1, H); mgraphics.fill();
      if (STEP >= 0) { rgb(GREEN, 0.35); mgraphics.rectangle(STEP * W / 16, 0, W / 16, H); mgraphics.fill(); }
    }
    var word = on ? 'GLITCHING' : 'GLITCH', mid = W / 2, base = H / 2 + 6;
    text(word, mid - 1.5, base, 15, [1, 0.18, 0.43], 'middle', 0.85); text(word, mid + 1.5, base + 0.6, 15, [0.18, 0.89, 1], 'middle', 0.85); text(word, mid, base, 15, INK, 'middle');
    rgb(GREEN); mgraphics.rectangle(mid - 34, base - 9, 22, 1.6); mgraphics.fill(); rgb([1, 0.18, 0.43]); mgraphics.rectangle(mid + 10, base - 4, 24, 1.4); mgraphics.fill();
    var said = '';
    for (i = 0; i < now.length; i++) said += (i ? (V.chainmode ? ' + ' : ' → ') : '') + FX[now[i]].toLowerCase() + ' ' + Math.round(V[PRE[now[i]] + '_amt']);
    if (!now.length) said = 'no effect has an amount: drag a row above';
    else if (!on) said = now.length + (now.length > 1 ? ' effects' : ' effect') + ' ready · hold or map to a pad';
    fit(said, mid, H - 7, 7, on ? GREEN : SOFT, W - 12);
  }
  else if (ROLE === 'sync') { // a bar of 16 steps; the beats taller
    var s = V.syncon > 0.5;
    box(0.5, 0.5, W - 1, H - 1, 5, [s ? PINK : WELL, s ? 0.16 : 1], [s ? PINK : LINE, 1]);
    rgb(s ? PINK : DIM); for (i = 0; i < 16; i++) mgraphics.rectangle(5 + i * (W - 10) / 16, 8, (W - 10) / 16 - 1.2, i % 4 ? 8 : 14); mgraphics.fill();
    text(s ? 'SYNC 16THS' : 'FREE', W / 2, H - 8, 6.5, s ? PINK : SOFT, 'middle');
  }
  else if (ROLE === 'adv') { // three sliders, the word, and what was changed
    box(0.75, 0.75, W - 1.5, H - 1.5, 7, [PINK, 0.14], [PINK, 1, 1.3]);
    for (i = 0; i < 3; i++) { box(11, 9 + i * 8, 18, 2, 1, [PINK, 1]); mgraphics.arc(14 + i * 6, 10 + i * 8, 2.6, 0, Math.PI * 2); rgb(CARD); mgraphics.fill_preserve(); rgb(PINK); mgraphics.set_line_width(1.3); mgraphics.stroke(); }
    text('ADVANCED', 37, 17, 7.5, PINK);
    var nc = nchanged(); text(nc ? nc + ' changed' : 'chain · settings', 37, 28, 6.5, SOFT);
  }
  else if (ROLE === 'dice') {
    box(0.5, 0.5, W - 1, H - 1, 5, [V.dice ? AMBER : WELL, V.dice ? 0.25 : 1], [V.dice ? AMBER : LINE, 1]);
    die(W * 0.26, H * 0.45, 18, roll[0], roll[2]); die(W * 0.5, H * 0.52, 16, roll[1], roll[3]);
    text('DICE', W - 6, H / 2 + 3, 7, AMBER, 'end');
  }
  else if (ROLE === 'chance') { // 16 steps: as many lit as Chance says, spread like Auto would; then its name and number
    seed = 21; var order = [];
    for (i = 0; i < 16; i++) order.push([rnd(), i]);
    order.sort(function (p, q) { return p[0] - q[0]; });
    var lit3 = {}; for (i = 0; i < Math.round(V.chance / 100 * 16); i++) lit3[order[i][1]] = 1;
    var cw = (W - 1) / 8;
    for (i = 0; i < 16; i++) box((i % 8) * cw + 0.5, Math.floor(i / 8) * 13 + 0.5, cw - 2, 10, 2, [lit3[i] ? AMBER : WELL, lit3[i] ? (V.autofire ? 1 : 0.5) : 1], [LINE, 1]);
    text('CHANCE', 1, 37, 7, SOFT); text(Math.round(V.chance) + ' %', W - 1, 37, 7, INK, 'end');
    box(1, 43, W - 2, 4, 2, [WELL, 1], [LINE, 1]); box(1, 43, Math.max(4, (W - 2) * V.chance / 100), 4, 2, [AMBER, 1]);
  }
}
// text cut short with … if it is wider than most
function fit(t, x, y, size, c, most) {
  mgraphics.select_font_face('Arial', 'bold'); mgraphics.set_font_size(size);
  if (mgraphics.text_measure(t)[0] > most) { while (t.length > 4 && mgraphics.text_measure(t + '…')[0] > most) t = t.slice(0, -1); t += '…'; }
  text(t, x, y, size, c, 'middle');
}
