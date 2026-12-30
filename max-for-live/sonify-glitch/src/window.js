// The ADVANCED window of Sonify Glitch: one picture, 620 x 300, in its own little patcher that the button opens.
// common.js and PARAMS come before this. A tab for each effect and one for the chain; a pink dot marks a tab where
// something differs from its start value; RESET TAB and RESET ALL put those back (amounts stay: they are on the panel).
// Drag a card up or down to change its setting, double-click it to reset it.
// In: the controls' values by name, o0..o7 (chain order), p0..p15 (Rhythm's pattern), step (the 16th that plays).
// Out, to the script: set <name> <value> · order <8 effects> · stepset <step> <accent> · newpattern
autowatch = 1; inlets = 1; outlets = 1;
mgraphics.init(); mgraphics.relative_coords = 0; mgraphics.autofill = 0;

var W = 620, TAB = 0, hot = [], grab = null;
var SAY = ['grabs a moment and repeats it', 'repeats that halve, faster and faster', 'a skipping CD', 'the tape slows to a halt (or starts up)',
  'fewer bits, a lower sample rate', 'warped tape: the pitch sways', 'cuts what plays into a 16-step beat on Live\'s grid', 'holds the sound as an endless grain loop'];

function anything() { if (take(messagename, arrayfromargs(arguments))) mgraphics.redraw(); }
function set(n, v) { var p = param(n); if (!p) return; v = Math.max(p.min, Math.min(p.max, v)); if (p.t !== 'float') v = Math.round(v); else v = Math.round(v * 10) / 10; if (v === V[n]) return; V[n] = v; outlet(0, 'set', n, v); mgraphics.redraw(); }

// ---- what can be clicked: each drawn thing adds itself to hot with what a click or a drag does
function spot(x, y, w, h, what) { hot.push([x, y, w, h, what]); }
function find(x, y) { for (var i = hot.length - 1; i >= 0; i--) { var r = hot[i]; if (x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3]) return r[4]; } return null; }
function onclick(x, y) {
  var w = find(x, y); grab = null; if (!w) return;
  if (w.tab !== undefined) { TAB = w.tab; mgraphics.redraw(); }
  else if (w.reset) resetAll(w.reset === 'all' ? null : TAB);
  else if (w.toggle) set(w.toggle, V[w.toggle] ? 0 : 1);
  else if (w.cycle) { var p = param(w.cycle); set(w.cycle, V[w.cycle] >= p.max ? p.min : V[w.cycle] + 1); }
  else if (w.pick !== undefined) set('chainmode', w.pick);
  else if (w.go) outlet(0, 'newpattern');
  else if (w.stepi !== undefined) { var v = PAT[w.stepi] > 0 ? 0 : 0.6; PAT[w.stepi] = v; outlet(0, 'stepset', w.stepi, v); grab = { stepi: w.stepi, y: w.y, h: w.h }; mgraphics.redraw(); }
  else if (w.move !== undefined) grab = { move: w.move };
  else if (w.n) grab = { n: w.n, x: x, y: y, v: V[w.n], dir: w.dir || 'up', span: w.span || 120 };
}
function ondrag(x, y, but) {
  if (!grab || !but) { grab = null; return; }
  if (grab.n) {
    var p = param(grab.n), range = p.max - p.min, d = grab.dir === 'up' ? grab.y - y : x - grab.x;
    set(grab.n, grab.v + d * (p.list ? 1 / 12 : range / grab.span));
  }
  else if (grab.stepi !== undefined) { var a = Math.max(0.2, Math.min(1, 1 - (y - grab.y) / grab.h)); a = Math.round(a * 20) / 20; if (PAT[grab.stepi] !== a) { PAT[grab.stepi] = a; outlet(0, 'stepset', grab.stepi, a); mgraphics.redraw(); } }
  else if (grab.move !== undefined) { // move a tile of the cascade to where the mouse is
    var to = Math.max(0, Math.min(7, Math.floor((x - 30) / 70)));
    if (to !== grab.move) { var o = ORDER.slice(), e = o.splice(grab.move, 1)[0]; o.splice(to, 0, e); ORDER = o; grab.move = to; outlet(0, ['order'].concat(o)); mgraphics.redraw(); }
  }
}
function ondblclick(x, y) { var w = find(x, y); if (w && w.n) { var p = param(w.n); set(w.n, p.d); } }
function resetAll(tab) {
  for (var i = 0; i < PARAMS.length; i++) { var p = PARAMS[i]; if (p.w && (tab === null || p.tab === tab)) set(p.n, p.d); }
  if (tab === null || tab === 8) { ORDER = [6, 0, 2, 1, 3, 4, 5, 7]; outlet(0, ['order'].concat(ORDER)); }
  mgraphics.redraw();
}
function tabChanged(t) {
  for (var i = 0; i < PARAMS.length; i++) if (PARAMS[i].w && PARAMS[i].tab === t && changed(PARAMS[i].n)) return true;
  return t === 8 && ORDER.join() !== '6,0,2,1,3,4,5,7';
}

// ---- drawing
function tile(x, y, w, h, on, c) { box(x + 0.5, y + 0.5, w - 1, h - 1, 5, [on ? c : WELL, on ? 0.18 : 1], [on ? c : LINE, 1]); }
function card(n, e, x, y) { // a setting: a picture of the effect with a bar for the value, its name, its value under it
  var p = param(n), ch = changed(n), f = (V[n] - p.min) / (p.max - p.min);
  box(x + 0.5, y + 0.5, 87, 95, 6, [WELL, 1], [ch ? PINK : LINE, 1]);
  icon(e, x + 8, y + 10, 72, 44, ch || /_amt$/.test(n) ? GREEN : DIM, /_amt$/.test(n) ? f : 0.5);
  box(x + 8, y + 60, 72, 4, 2, [CARD, 1], [LINE, 1]); box(x + 8, y + 60, Math.max(4, 72 * f), 4, 2, [ch ? PINK : GREEN, 1]);
  text(p.l, x + 44, y + 81, 7, ch ? INK : SOFT, 'middle');
  if (ch) { mgraphics.arc(x + 80, y + 8, 2.6, 0, Math.PI * 2); rgb(PINK); mgraphics.fill(); }
  box(x + 0.5, y + 102.5, 87, 15, 4, [WELL, 1], [LINE, 1]); text(show(n), x + 44, y + 113, 7, INK, 'middle');
  spot(x, y, 88, 118, { n: n });
}
function strip(n, x, top, h, name, lit) { // a fader: drag it up or down; its number under it
  var p = param(n), v = (V[n] - p.min) / (p.max - p.min), y = top + h * (1 - v);
  if (name) text(name, x + 5, top - 7, 5.6, lit ? INK : SOFT, 'middle');
  box(x, top, 10, h, 3, [WELL, 1], [LINE, 1]);
  if (lit) box(x, y, 10, top + h - y, 3, [GREEN, 0.55]);
  box(x - 6, y - 2.5, 22, 5, 2, [lit ? INK : SOFT, 1]);
  text(lit ? show(n) : 'off', x + 5, top + h + 12, 6.5, lit ? INK : SOFT, 'middle');
  spot(x - 12, top - 4, 34, h + 18, { n: n, span: h });
}

function paint() {
  var i, e, x, y; hot = [];
  rgb([0.055, 0.055, 0.075]); mgraphics.rectangle(0, 0, W, 300); mgraphics.fill();
  text('SONIFY GLITCH · ADVANCED', 16, 25, 11, INK);
  tile(W - 76, 11, 60, 19, false, PINK); text('RESET ALL', W - 46, 23.5, 7, SOFT, 'middle'); spot(W - 76, 11, 60, 19, { reset: 'all' });
  for (i = 0; i < 9; i++) { // the tabs
    x = 16 + i * 65; var on = i === TAB, c = i === 8 ? AMBER : GREEN;
    tile(x, 40, 61, 34, on, c);
    if (i < 8) icon(i, x + 6, 44, 49, 14, on ? GREEN : SOFT, 0.5);
    else for (var d = 0; d < 3; d++) { box(x + 8 + d * 16, 50, 12, 1.6, 0.8, [AMBER, 1]); }
    text(i < 8 ? FX[i] : 'CHAIN', x + 30.5, 69, 6.8, on ? INK : SOFT, 'middle');
    if (tabChanged(i)) { mgraphics.arc(x + 55, 45, 2.6, 0, Math.PI * 2); rgb(PINK); mgraphics.fill(); }
    spot(x, 40, 61, 34, { tab: i });
  }
  box(16, 84, W - 32, 200, 8, [CARD, 1]);
  if (TAB < 8) {
    e = TAB;
    text(FX[e], 30, 105, 10, GREEN); text(SAY[e], 34 + FX[e].length * 8.2, 104, 8, SOFT);
    tile(W - 94, 91, 62, 18, false, PINK); text('RESET TAB', W - 63, 103, 7, SOFT, 'middle'); spot(W - 94, 91, 62, 18, { reset: 'tab' });
    var cards = [PRE[e] + '_amt'];
    for (i = 0; i < PARAMS.length; i++) if (PARAMS[i].w && PARAMS[i].tab === e && !/_(mix|lvl|pan)$/.test(PARAMS[i].n) && !PARAMS[i].tile) cards.push(PARAMS[i].n);
    if (e === 6) { // Rhythm: the beat first
      box(30.5, 118.5, 275, 95, 6, [WELL, 1], [LINE, 1]);
      for (i = 0; i < 16; i++) {
        x = 36 + i * 16.6; var a = PAT[i], cur = i === STEP;
        box(x, 124, 15, 64, 3, [a > 0 ? GREEN : CARD, cur ? 0.45 : a > 0 ? 0.16 : 1], [a > 0 || cur ? GREEN : LINE, 1]);
        if (a > 0) bars(x + 2.5, 128 + 56 * (1 - a), 10, 56 * a, function (t) { return Math.exp(-t * 3); }, 4, GREEN);
        if (i % 4 === 0) text(String(i / 4 + 1), x + 1, 200, 6.5, SOFT);
        spot(x, 124, 15, 64, { stepi: i, y: 124, h: 64 });
      }
      text('click a step to add or take away a hit · drag it for the accent', 168, 209, 6.3, SOFT, 'middle');
      tile(30, 222, 88, 17, V.rh_lock > 0.5, GREEN); text(V.rh_lock > 0.5 ? 'LOCKED' : 'LOCK THIS BAR', 74, 233.5, 6.8, V.rh_lock > 0.5 ? GREEN : INK, 'middle'); spot(30, 222, 88, 17, { toggle: 'rh_lock' });
      tile(124, 222, 88, 17, false, GREEN); text('NEW PATTERN', 168, 233.5, 6.8, INK, 'middle'); spot(124, 222, 88, 17, { go: 1 });
      tile(218, 222, 88, 17, changed('rh_bars'), GREEN); text('RECORDS ' + show('rh_bars') + (V.rh_bars > 1 ? ' BARS' : ' BAR'), 262, 233.5, 6.8, INK, 'middle'); spot(218, 222, 88, 17, { cycle: 'rh_bars' });
      for (i = 0; i < cards.length && i < 3; i++) card(cards[i], e, 318 + i * 96, 118);
    }
    else for (i = 0; i < cards.length && i < 6; i++) card(cards[i], e, 30 + i * 96, 118);
    text('Drag a card up or down, double-click it to reset it · a pink dot marks what was changed · AMOUNT is the bar on the panel', 30, 272, 7, SOFT);
  }
  else { // the chain
    text('CHAIN', 30, 105, 10, AMBER);
    var par = V.chainmode > 0.5;
    tile(92, 91, 70, 18, !par, AMBER); text('CASCADE', 127, 103, 7, !par ? AMBER : SOFT, 'middle'); spot(92, 91, 70, 18, { pick: 0 });
    tile(166, 91, 70, 18, par, AMBER); text('PARALLEL', 201, 103, 7, par ? AMBER : SOFT, 'middle'); spot(166, 91, 70, 18, { pick: 1 });
    text(par ? 'every effect hears the music; the mixer blends them' : 'the sound goes through them in order · drag a tile to move it', 244, 104, 7.5, SOFT);
    if (!par) {
      for (i = 0; i < 8; i++) {
        e = ORDER[i] | 0; x = 30 + i * 70; var lit = V[PRE[e] + '_amt'] > 0;
        tile(x, 116, 58, 44, lit, GREEN); icon(e, x + 6, 121, 46, 18, lit ? GREEN : SOFT, 0.5); text(FX[e], x + 29, 154, 6.3, lit ? INK : SOFT, 'middle');
        spot(x, 116, 58, 44, { move: i });
        if (i < 7) { rgb(lit ? GREEN : LINE); mgraphics.set_line_width(1.4); mgraphics.move_to(x + 59, 138); mgraphics.line_to(x + 69, 138); mgraphics.move_to(x + 66, 135); mgraphics.line_to(x + 69, 138); mgraphics.line_to(x + 66, 141); mgraphics.stroke(); }
        strip(PRE[e] + '_mix', x + 24, 172, 72, '', lit);
      }
      text('MIX of each: how much of that effect replaces what reaches it (100 % = only the effect) · effects at 0 are skipped', 30, 276, 7, SOFT);
    }
    else {
      tile(30, 170, 44, 40, true, SOFT); text('MUSIC', 52, 187, 6.5, INK, 'middle'); text('in', 52, 199, 6.5, SOFT, 'middle');
      box(206.5, 112.5, W - 237, 165, 6, [WELL, 0.5], [LINE, 1]); text('MIXER', 216, 125, 7.5, AMBER);
      for (i = 0; i < 8; i++) {
        e = ORDER[i] | 0; y = 112 + i * 20.5; var lit2 = V[PRE[e] + '_amt'] > 0;
        rgb(lit2 ? GREEN : LINE); mgraphics.set_line_width(1.2); mgraphics.move_to(74, 190); mgraphics.line_to(86, 190); mgraphics.line_to(86, y + 9); mgraphics.line_to(96, y + 9); mgraphics.move_to(188, y + 9); mgraphics.line_to(206, y + 9); mgraphics.stroke();
        tile(96, y, 92, 18, lit2, GREEN); icon(e, 100, y + 3, 22, 12, lit2 ? GREEN : SOFT, 0.5); text(FX[e], 128, y + 12.5, 6.3, lit2 ? INK : SOFT);
        spot(96, y, 92, 18, { tab: e });
      }
      var names = [['drylvl', 'DRY', -1]];
      for (i = 0; i < 8; i++) names.push([PRE[ORDER[i] | 0] + '_lvl', FX[ORDER[i] | 0], ORDER[i] | 0]);
      for (i = 0; i < 9; i++) {
        x = 222 + i * 41.5; var on3 = names[i][2] < 0 ? V.drylvl > 0 : V[PRE[names[i][2]] + '_amt'] > 0;
        strip(names[i][0], x, 140, 92, names[i][1], on3);
        if (names[i][2] >= 0) { // pan: drag across
          var pn = PRE[names[i][2]] + '_pan', pv = V[pn];
          box(x - 11, 252, 32, 5, 2.5, [WELL, 1], [LINE, 1]); mgraphics.arc(x + 5 + pv / 100 * 14, 254.5, 3.2, 0, Math.PI * 2); rgb(on3 ? AMBER : SOFT); mgraphics.fill();
          text(pv ? (pv < 0 ? 'L ' + -pv : 'R ' + pv) : 'C', x + 5, 267, 6, SOFT, 'middle');
          spot(x - 13, 248, 36, 22, { n: pn, dir: 'across', span: 60 });
        }
      }
    }
  }
}
