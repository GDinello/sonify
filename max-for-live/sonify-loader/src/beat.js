// SONIFY LOADER beat: the 16-step pattern of the Rhythm play mode, a bar at a time, like Rhythmize in the Sonify web app.
// In:  step <0-15> (the 16th that plays, from the gen~), rhits, rchop, rlock, slices (the panel), pattern <32 numbers> (the set).
// Out 0: to the gen~: p0..p15 (how hard each step hits, 0 = silent) and q0..q15 (which slice it plays).
// Out 1: the pattern as 32 numbers, for the hidden pattr that keeps it with the set.
// Out 2: to the pictures: beat <32 numbers>.
// The beats (steps 1, 5, 9, 13) always hit, so a pattern that arrives a moment late is still in time. Each bar, unless
// locked, the next bar is made at its last 16th: now and then a new pattern, otherwise a few steps change.
autowatch = 1; inlets = 1; outlets = 3;

var SLICES = [4, 8, 16, 32];
var hits = 50, chop = 2, lock = 0, ns = 16, P = [], Q = [], made = false;

function step(q) {
  q = q | 0;
  if (!made) fresh();
  if (q === 15 && !lock) { if (Math.random() < 0.3) fresh(); else vary(); }   // the next bar, one 16th early
}
function rhits(v) { hits = v; }
function rchop(v) { chop = v; }
function rlock(v) { lock = v ? 1 : 0; }
function slices(v) { ns = SLICES[v | 0] || 16; if (made) { for (var i = 0; i < 16; i++) Q[i] = Q[i] % ns; send(); } }
function pattern() {   // the pattern saved with the set
  var a = arrayfromargs(arguments);
  if (a.length !== 32) return;
  for (var i = 0; i < 16; i++) { P[i] = Math.max(0, Math.min(1, +a[i] || 0)); Q[i] = Math.max(0, a[16 + i] | 0) % ns; }
  made = true; send();
}
function bang() { fresh(); }

// a new pattern: the beats, then other steps by chance (more with Hits); each step its own slice, or with Chop a
// slice heard just before (a re-hit) or one from anywhere in the file (a jump)
function fresh() {
  var dens = 0.15 + 0.5 * hits / 100, last = 0;
  for (var i = 0; i < 16; i++) {
    P[i] = i % 4 === 0 ? (i % 8 === 0 ? 1 : 0.8) : Math.random() < dens ? 0.45 + Math.random() * 0.4 : 0;
    Q[i] = pick(i, last);
    if (P[i] > 0) last = Q[i];
  }
  made = true; send();
}
// a few steps change: one to three hits come or go (never the beats), and Chop may change a slice
function vary() {
  var n = 1 + Math.floor(Math.random() * 3), last = 0;
  for (var k = 0; k < n; k++) { var i = 1 + Math.floor(Math.random() * 15); if (i % 4) P[i] = P[i] > 0 ? 0 : 0.45 + Math.random() * 0.4; }
  for (var j = 0; j < 16; j++) { if (Math.random() < chop * 0.04) Q[j] = pick(j, last); if (P[j] > 0) last = Q[j]; }
  send();
}
function pick(i, last) {
  var r = Math.random();
  if (r < chop * 0.1) return last;                            // a re-hit of the slice before
  if (r < chop * 0.16) return Math.floor(Math.random() * ns); // a jump anywhere in the file
  return i % ns;                                             // in order: step 1 plays slice 1
}
function send() {
  for (var i = 0; i < 16; i++) { outlet(0, 'p' + i, P[i]); outlet(0, 'q' + i, Q[i]); }
  outlet(1, P.concat(Q));
  outlet(2, ['beat'].concat(P, Q));
}
