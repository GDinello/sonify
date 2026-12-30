// The thinking of Sonify Glitch that isn't sound: the chain order, Rhythm's pattern and the dice.
// In: every control's value by name (from ---gen and ---face), step <0-15> (the 16th that plays, from the gen~),
//     what the window asks (set <name> <value>, order <8>, stepset <step> <accent>, newpattern),
//     chain <8> and pattern <16> when the set opens (from the two hidden pattr below).
// Out 0: to the gen~ (o0..o7 = which effect is in each place; p0..p15 = the accent of each 16th, 0 = no hit).
// Out 1: to thispatcher: "script send <control> <value>", which turns a real control (it then reports as usual).
// Out 2: the order to keep (to the pattr chain). Out 3: the pattern to keep (to the pattr pattern).
autowatch = 1; inlets = 1; outlets = 4;

var PRE = ['st', 'ro', 'sk', 'sp', 'cr', 'wb', 'rh', 'fz'];
var EVERY = [0, 4, 8, 16, 32, 64, 128];          // Dice Every: off, 1/4, 1/2, 1 bar, 2, 4, 8 bars, in 16ths
var order = [6, 0, 2, 1, 3, 4, 5, 7];
var pat = [1, 0, 0, 0, 0.8, 0, 0, 0, 1, 0, 0, 0, 0.8, 0, 0, 0];
var V = { rh_amt: 0, rh_lock: 0, autofire: 0, every: 0 }, last = -1, count = 0;

function anything() {
  var a = arrayfromargs(arguments), n = messagename;
  if (n === 'set') { outlet(1, 'script', 'send', a[0], a[1]); return; }   // the window turns a control
  if (n === 'order' || n === 'chain') { if (a.length === 8 && ok(a)) { order = a.map(Number); sendOrder(n === 'order'); } return; }
  if (n === 'pattern') { if (a.length === 16) { pat = a.map(Number); sendPattern(false); } return; }
  if (n === 'stepset') { pat[a[0] | 0] = +a[1]; outlet(0, 'p' + (a[0] | 0), +a[1]); outlet(3, pat); if (!V.rh_lock) outlet(1, 'script', 'send', 'rh_lock', 1); return; }  // an edit is kept: lock
  if (n === 'newpattern' || (n === 'rh_newp' && a[0])) { newBar(); sendPattern(true); return; }
  if (n === 'dice') { if (a[0]) roll(); return; }
  if (n === 'step') { tick(a[0] | 0); return; }
  if (n in V) V[n] = a[0];
}
function ok(a) { var seen = {}; for (var i = 0; i < 8; i++) { var e = a[i] | 0; if (e < 0 || e > 7 || seen[e]) return false; seen[e] = 1; } return true; }   // each effect once
function sendOrder(keep) { for (var i = 0; i < 8; i++) outlet(0, 'o' + i, order[i]); if (keep) outlet(2, order); }
function sendPattern(keep) { for (var i = 0; i < 16; i++) outlet(0, 'p' + i, pat[i]); if (keep) outlet(3, pat); }

// a new bar as Sonify's Rhythmize makes it: the four beats always hit (the first and third loudest),
// the other 16ths by chance; more Hits = more of them
function newBar() {
  var density = 0.3 + 0.5 * Math.max(0, Math.min(1, V.rh_amt / 100));
  for (var q = 0; q < 16; q++) pat[q] = q % 4 === 0 ? (q % 8 === 0 ? 1 : 0.8) : (Math.random() < density ? Math.round((0.4 + Math.random() * 0.35) * 20) / 20 : 0);
}
// each 16th: at a new bar the pattern changes unless locked (now and then all new, mostly a few steps flipped);
// the beats never change, so a pattern that arrives a little late is still in time. Dice may roll by itself.
function tick(q) {
  if (q === last) return;
  if (q < last || last < 0) {   // a new bar
    if (!V.rh_lock && last >= 0) {
      if (Math.random() < 0.3) newBar();
      else for (var j = 0; j < 16; j++) if (j % 4 && Math.random() < 0.12) pat[j] = pat[j] ? 0 : Math.round((0.4 + Math.random() * 0.35) * 20) / 20;
      sendPattern(true);
    }
  }
  var n = EVERY[V.every | 0];
  if (q !== last) count++;
  if (n && V.autofire > 0.5 && (count % n) === 0) roll();
  last = q;
}
// Dice: one to three effects get a new amount, the others go to 0; Mix, Rate and the chain stay as they are
function roll() {
  var k = 1 + Math.floor(Math.random() * 3), pick = [0, 1, 2, 3, 4, 5, 6, 7].sort(function () { return Math.random() - 0.5; }).slice(0, k);
  for (var e = 0; e < 8; e++) outlet(1, 'script', 'send', PRE[e] + '_amt', pick.indexOf(e) >= 0 ? 25 + Math.round(Math.random() * 14) * 5 : 0);
}
