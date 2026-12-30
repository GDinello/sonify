// Tidy Max for Live devices, written from Node: layout, comments, right-angle cords, folding panel, checks, drawings.
const fs = require('fs'), vm = require('vm');
const hex = (h, a = 1) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).concat(a);
const HIGH = 169, STRIP = 15, GAP = 4, EDGE = 3; // Live's device height; name strip, gaps between sections, outer edge
const INK = hex('#ececf4'), SOFT = hex('#8f90a6'), WELL = hex('#0f0f15'), LINE = hex('#33344a'), DARK = hex('#101018');
const TYPES = { midi: 'mmmm', audio: 'aaaa', instrument: 'iiii' };

// Inlets and outlets of common objects. n = number of arguments (without @attributes). Others: give {io: [in, out]}.
const IO = { s: () => [1, 0], r: () => [0, 1], t: (n) => [1, n], route: (n) => [n + 1, n + 1], sel: (n) => [n + 1, n + 1], prepend: () => [1, 1], change: () => [1, 3],
  deferlow: () => [1, 1], unpack: (n) => [1, n], pack: (n) => [n, 1], pipe: (n) => [Math.max(2, n), Math.max(1, n - 1)], makenote: (n) => (n > 2 ? [4, 3] : [3, 2]), noteout: () => [3, 0], notein: () => [1, 3],
  midiin: () => [1, 1], midiout: () => [1, 0], midiparse: () => [1, 8], stripnote: () => [2, 2], transport: () => [2, 9], metro: () => [2, 1], qmetro: () => [2, 1], delay: () => [2, 1], gate: (n, a) => [2, +a[0] || 1],
  int: () => [2, 1], float: () => [2, 1], random: () => [2, 1], clip: () => [3, 1], scale: () => [6, 1], coll: () => [1, 4], pattr: () => [1, 3], thispatcher: () => [1, 2], pcontrol: () => [1, 1],
  expr: (n, a) => [Math.max(1, ...[...a.join(' ').matchAll(/\$[ifs](\d+)/g)].map((m) => +m[1])), 1], 'zl.iter': () => [2, 2], 'zl.change': () => [2, 2], 'zl.reg': () => [2, 2], 'zl.join': () => [2, 2],
  'live.thisdevice': () => [1, 3], 'live.path': () => [1, 3], 'live.observer': () => [2, 2], 'live.object': () => [2, 1], 'plugin~': () => [2, 2], 'plugout~': () => [2, 2] };
'+ - * / % > < >= <= == != && || !- !/'.split(' ').forEach((k) => { IO[k] = () => [2, 1]; });
const OUTS = { 'live.dial': 2, 'live.numbox': 2, 'live.slider': 2, 'live.toggle': 1, 'live.menu': 3, 'live.tab': 3, 'live.text': 2 };
const LOOK = { // control colours; c = the colour of its section
  'live.dial': (c) => ({ activedialcolor: c, activeneedlecolor: INK, textcolor: INK, bordercolor: LINE }), 'live.numbox': (c) => ({ activebgcolor: WELL, activeslidercolor: c.slice(0, 3).concat(0.45), textcolor: INK, bordercolor: LINE, appearance: 2 }),
  'live.menu': () => ({ activebgcolor: WELL, textcolor: INK, bordercolor: LINE, tricolor: SOFT }), 'live.tab': (c) => ({ activebgcolor: WELL, activebgoncolor: c, textcolor: INK, textoncolor: DARK, bordercolor: LINE, rounded: 6 }),
  'live.text': (c) => ({ activebgcolor: WELL, activebgoncolor: c, activetextcolor: INK, activetextoncolor: DARK, bordercolor: LINE, rounded: 6 }), 'live.slider': () => ({}), 'live.toggle': () => ({}) };
const UNIT = { int: 0, float: 1, ms: 2, hz: 3, db: 4, '%': 5, pan: 6, st: 7, note: 8 };
const wide = (t) => Math.max(36, Math.round(t.length * 6.3 + 14));
const port = (r, i, n) => (n < 2 ? r[0] + 9.5 : r[0] + 9.5 + i * (r[2] - 19) / (n - 1)); // x of an inlet or outlet

class Patch {
  // old: true makes the variant for Live before 12.2, whose scripts are separate .js files beside the device
  constructor(title, about, { old = false, type = 'midi' } = {}) {
    Object.assign(this, { title, about, old, type, front: [], back: [], lines: [], cards: [], files: {}, blocks: [], n: 0 });
    this.add({ maxclass: 'comment', text: title.toUpperCase(), fontsize: 26, fontface: 1, numinlets: 1, numoutlets: 0, patching_rect: [30, 16, 700, 36] });
    this.say(about + ' Read the blocks in the order of their numbers. Blocks are joined by named sends (s / r), not by long cords.', 30, 54, 1100);
  }
  add(box, list = this.front) { const id = 'obj-' + ++this.n; list.push({ box: { id, ...box } }); return id; }
  get(id) { return this.front.concat(this.back).map((q) => q.box).find((b) => b.id === id || b.varname === id); }
  toFront(id) { const i = this.front.findIndex((q) => q.box.id === id); this.front.unshift(this.front.splice(i, 1)[0]); } // the first box of the list lies in front of all others
  // An object. opts: w = width, io = [inlets, outlets], note = comment at its right, more = further box attributes
  obj(text, x, y, { w, io, note, more } = {}) {
    const [op, ...rest] = text.split(' '), cut = rest.findIndex((a) => a[0] === '@'), args = cut < 0 ? rest : rest.slice(0, cut), size = io || (IO[op] && IO[op](args.length, args));
    if (!size) throw Error('say how many inlets and outlets it has, {io: [in, out]}: ' + text);
    const kind = op === 't' ? args.map((a) => ({ b: 'bang', i: 'int', f: 'float' }[a] || '')) : Array(size[1]).fill(/~$/.test(op) ? 'signal' : /metro$/.test(op) ? 'bang' : '');
    const width = w || Math.max(wide(text), 19 + 14 * (Math.max(...size) - 1));
    const id = this.add({ maxclass: 'newobj', text, numinlets: size[0], numoutlets: size[1], outlettype: kind, patching_rect: [x, y, width, 22], ...more });
    if (note) this.say(note, x + width + 8, y + 1);
    return id;
  }
  msg(text, x, y, { note } = {}) { const w = wide(text); if (note) this.say(note, x + w + 8, y + 1); return this.add({ maxclass: 'message', text, numinlets: 2, numoutlets: 1, outlettype: [''], patching_rect: [x, y, w, 22] }); }
  say(text, x, y, w = Math.round(text.length * 6.2 + 12), h = 20) { return this.add({ maxclass: 'comment', text, numinlets: 1, numoutlets: 0, linecount: Math.round(h / 14), patching_rect: [x, y, w, h], textcolor: [0.25, 0.25, 0.32, 1] }); }
  // A numbered, coloured panel with a title and an explanation. Put its objects from y + 75 down.
  block(title, about, x, y, w, h, colour) {
    this.blocks.push([x, y, w, h, title, about]);
    this.add({ maxclass: 'panel', background: 1, mode: 0, numinlets: 1, numoutlets: 0, rounded: 10, border: 1, bordercolor: hex(colour), bgcolor: hex(colour, 0.13), patching_rect: [x, y, w, h] }, this.back);
    this.add({ maxclass: 'comment', text: this.blocks.length + '  ' + title.toUpperCase(), fontsize: 15, fontface: 1, numinlets: 1, numoutlets: 0, patching_rect: [x + 12, y + 8, w - 24, 23], textcolor: [0.1, 0.1, 0.15, 1] });
    this.say(about, x + 12, y + 32, w - 24, 34);
  }
  wire(a, ao, b, bi = 0) { this.lines.push({ patchline: { source: [a, ao], destination: [b, bi] } }); }
  chain(...ids) { ids.slice(1).forEach((b, i) => this.wire(ids[i], 0, b)); } // first outlet to first inlet, one after the other
  under(id, outlet = 0) { const b = this.get(id); return port(b.patching_rect, outlet, b.numoutlets) - 9.5; } // x for an object whose first inlet stands exactly below that outlet
  // Script inside the device (Max 9, Live 12.2) or, in the old variant, a file beside it. ui = draws and takes clicks.
  script(file, code, x, y, w, h, { io, ui, more } = {}) {
    if (this.old) this.files[file] = code;
    const base = { numinlets: io[0], numoutlets: io[1], outlettype: Array(io[1]).fill(''), patching_rect: [x, y, w, this.old && !ui ? 22 : h], parameter_enable: 0, ...more };
    if (ui) return this.add({ ...(this.old ? { maxclass: 'jsui', filename: file } : { maxclass: 'v8ui', filename: 'none', textfile: { text: code, filename: 'none', flags: 0, embed: 1, autowatch: 1 } }), border: 0, ...base }, more && more.background ? this.back : this.front);
    return this.add(this.old ? { maxclass: 'newobj', text: 'js ' + file, ...base, saved_object_attributes: { filename: file, parameter_enable: 0 } }
      : { maxclass: 'v8.codebox', code, filename: 'none', fontname: '<Monospaced>', fontsize: 11, ...base, saved_object_attributes: { parameter_enable: 0 } });
  }
  // A section of the panel. w = open width with its name strip; small = width when folded (STRIP = only the name); 0 = it never folds.
  card(name, colour, w, small = 0) { this.cards.push({ name, colour, w, small }); }
  // A control. rect counts from the left edge of its section; small = its rect while the section is small (leave out: hidden).
  // v: {type: 'int' | 'float' | 'enum', min, max, list, init, unit, help}
  control(cls, name, long, short, x, y, { card, rect, small, v, more }) {
    const val = { parameter_longname: long, parameter_shortname: short, parameter_type: { float: 0, int: 1, enum: 2 }[v.type], parameter_initial_enable: 1, parameter_initial: [v.init || 0], parameter_annotation_name: long };
    if (v.list) val.parameter_enum = v.list; else Object.assign(val, { parameter_mmin: v.min || 0, parameter_mmax: v.max, parameter_unitstyle: UNIT[v.unit || v.type] });
    return this.add({ maxclass: cls, varname: name, numinlets: 1, numoutlets: OUTS[cls], outlettype: Array(OUTS[cls]).fill(''), parameter_enable: 1, patching_rect: [x, y, rect[2], rect[3]], presentation: 1, panel: [card, rect, small || 0],
      annotation: v.help, annotation_name: long, saved_attribute_attributes: { valueof: val }, ...LOOK[cls](hex(this.cards.find((c) => c.name === card).colour)), ...more });
  }
  label(text, x, y, { card, rect, small, name = 'label_' + this.n, more }) { // a text on the panel, or a message line
    return this.add({ maxclass: 'live.comment', varname: name, text, numinlets: 1, numoutlets: 0, fontsize: 8.5, textcolor: SOFT, patching_rect: [x, y, Math.max(40, rect[2]), 18], presentation: 1, panel: [card, rect, small || 0], ...more });
  }
  // Last: draws the background, adds the folding, lays the cords. (x, y) = where these blocks go. Returns the patcher.
  finish(x, y) {
    let at = EDGE; this.cards.forEach((c) => { c.x = at; at += c.w + GAP; });
    const folds = this.cards.filter((c) => c.small), panelW = 620 + folds.length * 130;
    const list = () => this.front.concat(this.back).map((q) => q.box).filter((b) => b.panel).map((b) => [b.varname, this.cards.findIndex((c) => c.name === b.panel[0]), b.panel[1], b.panel[2]]);
    if (this.cards.length) {
      this.block('Background', 'Draws the sections and their names. It only decorates' + (folds.length ? '; a click on a name folds that section.' : '.'), x, y, 560, 200, '#8f90a6');
      this.skin = this.script('skin.js', SKIN.replace('[/*names*/]', () => JSON.stringify(this.cards.map((c) => [c.name.toUpperCase(), hex(c.colour), c.small]))), x + 20, y + 110, 200, 40, { io: [1, 1], ui: true, more: { varname: 'skin', background: 1, presentation: 1 } });
      this.say('the picture behind the controls', x + 230, y + 120);
      if (folds.length) { this.chain(this.obj('r ---skin', x + 20, y + 75, { note: 'where the sections are now' }), this.skin); this.wire(this.skin, 0, this.obj('s ---fold', x + 20, y + 165, { note: 'which name was clicked' })); }
      y += 220;
    }
    if (folds.length) { // the switches are Live parameters, so the set remembers them
      this.block('Folding', 'Each switch makes a section small or open. The script works out where everything goes, moves the boxes and tells Live the new width.', x, y, panelW, 525, '#8f90a6');
      const r = this.obj('r ---switch', x + 20, y + 75, { note: 'the script can move the switches' }), ro = this.obj('route ' + folds.map((c) => 'fold_' + c.name).join(' '), x + 20, y + 105, { w: folds.length * 130 + 19 }); this.wire(r, 0, ro);
      folds.forEach((c, i) => {
        const X = x + 20 + i * 130, sw = this.control('live.text', 'fold_' + c.name, 'Fold ' + c.name, 'Fold ' + c.name, X, y + 150, { card: c.name, rect: [1, 5, 13, 13], small: [1, 5, 13, 13], v: { type: 'enum', list: ['open', 'small'], init: 1, help: 'Shows all of ' + c.name + ', or only its most useful controls.' }, more: { mode: 1, text: '-', texton: '+' } });
        this.wire(ro, i, sw); this.say(c.name, X + 20, y + 147);
        this.chain(sw, this.obj('prepend fold ' + c.name, X, y + 180, { w: 118 }), this.obj('s ---fold', X, y + 215));
      });
      this.say('to the script', x + 20 + folds.length * 130, y + 216);
      const code = FOLD.replace('{/*layout*/}', () => JSON.stringify({ cards: this.cards.map((c) => [c.name, c.w, c.small]), boxes: list() })), Y = y + 265;
      const rf = this.obj('r ---fold', x + 20, Y), js = this.script('fold.js', code, x + 20, Y + 70, 420, 60, { io: [1, 3] }), td = this.obj('live.thisdevice', x + 210, Y, { note: 'device ready' }), ask = this.msg('ask', x + 210, Y + 33, { note: 'where do the switches stand?' });
      this.chain(td, ask, js); this.wire(rf, 0, js); this.say('commented code: double-click to read', x + 450, Y + 90);
      const sp = this.obj('route setwidth', this.under(js, 0), Y + 148, { w: 189 }); this.wire(js, 0, sp);
      const s1 = this.obj('s ---switch', this.under(js, 1), Y + 148), s2 = this.obj('s ---skin', this.under(js, 2), Y + 148, { note: 'for the background' }); this.wire(js, 1, s1); this.wire(js, 2, s2);
      const pw = this.obj('prepend setwidth', x + 20, Y + 181), tp = this.obj('thispatcher', this.under(sp, 1), Y + 181, { note: 'moves the boxes' }), t2 = this.obj('live.thisdevice', x + 20, Y + 214, { note: 'the new width goes to Live' }); this.wire(sp, 0, pw); this.wire(sp, 1, tp); this.wire(pw, 0, t2);
      const world = vm.createContext({ outlet: (o, ...m) => { m = m.flat(); if (o) { if (o === 2) this.shape = m.slice(1); } else if (m[0] === 'setwidth') this.width = m[1]; else this.get(m[2])[m[3]] = m.slice(4); }, Task: function () {} });
      vm.runInContext(code + '\nfor (var i = 0; i < LAYOUT.cards.length; i++) small[i] = 1;\narrange();', world); // saved the way it opens the first time
    } else {
      this.shape = this.cards.flatMap((c) => [c.x, c.w, 0]); this.width = at - GAP + EDGE;
      list().forEach(([name, c, r]) => { this.get(name).presentation_rect = [this.cards[c].x + r[0], ...r.slice(1)]; });
    }
    if (this.cards.length) {
      const s = this.get(this.skin), text = (t) => t.replace('[/*shape*/]', () => JSON.stringify(this.shape)); s.presentation_rect = [0, 0, this.width, HIGH];
      if (this.old) this.files['skin.js'] = text(this.files['skin.js']); else s.textfile.text = text(s.textfile.text);
    }
    this.layout = list(); this.front.concat(this.back).forEach((q) => { delete q.box.panel; });
    const boxes = this.front.concat(this.back); // earlier in the list = in front
    this.lost = route(boxes, this.lines);
    return { fileversion: 1, appversion: { major: this.old ? 8 : 9, minor: this.old ? 5 : 0, revision: 0, architecture: 'x64', modernui: 1 }, classnamespace: 'box', rect: [60, 90, 1400, 900], openrect: [0, 0, this.width || 300, HIGH], openinpresentation: 1, devicewidth: this.width || 300,
      default_fontsize: 12, default_fontface: 0, default_fontname: 'Arial', gridonopen: 1, gridsize: [10, 10], gridsnaponopen: 1, toolbarvisible: 1, description: this.about, digest: this.title, tags: '', boxes, lines: this.lines, autosave: 0,
      dependency_cache: Object.keys(this.files).map((name) => ({ name, bootpath: '.', patcherrelativepath: '.', type: 'TEXT', implicit: 1 })) };
  }
}

// ---- background of the panel (runs in Max)
const SKIN = `// Background of the panel: one card per section, its name on a strip at the left.
autowatch = 1; inlets = 1; outlets = 1;
mgraphics.init(); mgraphics.relative_coords = 0; mgraphics.autofill = 0;
var NAMES = [/*names*/];   // name, colour, width when small (0 = never folds)
var layout = [/*shape*/];  // x, width, small? for each section
var STRIP = 15;
function cards() { layout = arrayfromargs(arguments); mgraphics.redraw(); }
function onclick(x) { for (var i = 0; i < NAMES.length; i++) if (NAMES[i][2] && x >= layout[i * 3] && x < layout[i * 3] + STRIP) outlet(0, "flip", i); }
function paint() {
  var W = mgraphics.size[0], H = mgraphics.size[1], i, c, x, w;
  mgraphics.set_source_rgba(0.055, 0.055, 0.075, 1); mgraphics.rectangle(0, 0, W, H); mgraphics.fill();
  mgraphics.select_font_face("Arial", "bold"); mgraphics.set_font_size(9);
  for (i = 0; i < NAMES.length; i++) {
    c = NAMES[i][1]; x = layout[i * 3]; w = layout[i * 3 + 1];
    mgraphics.set_source_rgba(0.105, 0.105, 0.14, 1); mgraphics.rectangle_rounded(x, 2, w, H - 4, 8, 8); mgraphics.fill();
    mgraphics.set_source_rgba(c[0], c[1], c[2], 0.18); mgraphics.rectangle_rounded(x, 2, STRIP, H - 4, 8, 8); mgraphics.fill();
    mgraphics.save(); mgraphics.translate(x + 11, H - 9); mgraphics.rotate(-Math.PI / 2); // the name, from bottom to top
    mgraphics.set_source_rgba(c[0], c[1], c[2], 1); mgraphics.move_to(0, 0); mgraphics.show_text(NAMES[i][0]); mgraphics.restore();
  }
}
`;
// ---- folding (runs in Max)
const FOLD = `// Makes sections small or open: works out where everything goes and moves it.
// Outlet 0: to thispatcher and live.thisdevice. Outlet 1: to the switches. Outlet 2: to the background.
autowatch = 1; inlets = 1; outlets = 3;
var LAYOUT = {/*layout*/};  // cards: [name, width, small width or 0]; boxes: [name, card, open rect, small rect or 0]
var GAP = 4, EDGE = 3, AWAY = 400;  // AWAY = parked below the visible part of the device
var small = [], sent = {}, task = null;
function ask() { sent = {}; LAYOUT.cards.forEach(function (c) { if (c[2]) outlet(1, "fold_" + c[0], "outputvalue"); }); soon(); }
function fold(name, value) { LAYOUT.cards.forEach(function (c, i) { if (c[0] === name) small[i] = value ? 1 : 0; }); soon(); }
function flip(i) { outlet(1, "fold_" + LAYOUT.cards[i][0], small[i] ? 0 : 1); }  // a click on a name
function soon() { if (!task) task = new Task(arrange, this); task.cancel(); task.schedule(20); }  // several switches make one move
function arrange() {
  var x = EDGE, at = [], shape = [];
  LAYOUT.cards.forEach(function (c, i) { var s = small[i] && c[2] ? 1 : 0, w = s ? c[2] : c[1]; at[i] = x; shape.push(x, w, s); x += w + GAP; });
  LAYOUT.boxes.forEach(function (b) {
    var s = shape[b[1] * 3 + 2], r = s && b[3] ? b[3] : b[2], hidden = s && !b[3];
    set(b[0], [at[b[1]] + r[0], r[1] + (hidden ? AWAY : 0), r[2], r[3]]);
  });
  set("skin", [0, 0, x - GAP + EDGE, 169]);
  outlet(2, ["cards"].concat(shape));
  if (sent.width !== x) { sent.width = x; outlet(0, "setwidth", x - GAP + EDGE); }
}
function set(name, rect) { if (sent[name] === rect.join()) return; sent[name] = rect.join(); outlet(0, ["script", "sendbox", name, "presentation_rect"].concat(rect)); }
`;

// ---- cords: right angles only, round the objects, few bends and crossings, never on top of a stranger's cord
// Cords from the same outlet, or into the same inlet, may share a line.
const STEP = 5, KEEP = 4;                      // raster in pixels; distance from objects
const COST = { bend: 14, cross: 12, comment: 6, share: -0.4 }; // compared with 1 per pixel of length
function route(boxes, lines) {
  const byId = {}; boxes.forEach((q) => { byId[q.box.id] = q.box; });
  const solid = boxes.map((q) => q.box).filter((b) => b.maxclass !== 'panel' && b.maxclass !== 'comment').map((b) => b.patching_rect);
  const texts = boxes.map((q) => q.box).filter((b) => b.maxclass === 'comment').map((b) => {
    const [x, y, w, h] = b.patching_rect; return [x, y, h > 24 ? w : Math.min(w, b.text.length * (b.fontsize || 12) * 0.52 + 8), h]; });
  const laid = []; // segments so far: {v: upright?, at, from, to, out, into}
  const jobs = lines.map((l) => {
    const { source: [a, ao], destination: [b, bi] } = l.patchline, A = byId[a], B = byId[b];
    const x1 = port(A.patching_rect, ao, A.numoutlets), y1 = A.patching_rect[1] + A.patching_rect[3], x2 = port(B.patching_rect, bi, B.numinlets), y2 = B.patching_rect[1];
    return { l, x1, y1, x2, y2, out: a + ':' + ao, into: b + ':' + bi, size: Math.abs(x1 - x2) + Math.abs(y1 - y2) + (x1 === x2 && y2 > y1 ? -1e4 : 0) };
  }).sort((p, q) => p.size - q.size); // straight and short ones first
  const lost = [];
  for (const j of jobs) {
    const path = find(j, solid, texts, laid);
    if (!path) { lost.push([j.l.patchline.source[0], j.l.patchline.destination[0]].map((k) => byId[k].text || byId[k].varname || byId[k].maxclass).join(' -> ')); continue; }
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1], [bx, by] = path[i], v = ax === bx;
      laid.push({ v, at: v ? ax : ay, from: v ? Math.min(ay, by) : Math.min(ax, bx), to: v ? Math.max(ay, by) : Math.max(ax, bx), out: j.out, into: j.into });
    }
    const mid = path.slice(1, -1);
    if (mid.length) j.l.patchline.midpoints = mid.flat();
  }
  return lost;
}

// Cheapest way from outlet to inlet over a raster around the two objects.
function find(j, solid, texts, laid) {
  for (const room of [60, 160, 400]) {
    const L = Math.min(j.x1, j.x2) - room, R = Math.max(j.x1, j.x2) + room, T = Math.min(j.y1, j.y2) - room / 2, D = Math.max(j.y1, j.y2) + room / 2;
    const near = (r) => r[0] < R && r[0] + r[2] > L && r[1] < D && r[1] + r[3] > T;
    const S = solid.filter(near), C = texts.filter(near), G = laid.filter((s) => s.v ? s.at > L - 9 && s.at < R + 9 && s.to > T && s.from < D : s.at > T - 9 && s.at < D + 9 && s.to > L && s.from < R);
    const axis = (from, to, extra) => { const o = new Set(extra); for (let p = Math.ceil(from / STEP) * STEP; p <= to; p += STEP) if (!extra.some((e) => e !== p && Math.abs(e - p) < STEP)) o.add(p); return [...o].sort((a, b) => a - b); };
    const xs = axis(L, R, [j.x1, j.x2]), ys = axis(T, D, [j.y1, j.y2]), nx = xs.length, ny = ys.length;
    const inside = (x, y) => S.some((r) => x > r[0] - KEEP && x < r[0] + r[2] + KEEP && y > r[1] - KEEP && y < r[1] + r[3] + KEEP);
    const sx = xs.indexOf(j.x1), sy = ys.indexOf(j.y1), tx = xs.indexOf(j.x2), ty = ys.indexOf(j.y2);
    const blocked = new Int8Array(nx * ny).fill(-1), test = (x, y) => { const k = y * nx + x; if (blocked[k] < 0) blocked[k] = inside(xs[x], ys[y]) ? 1 : 0; return blocked[k]; };
    const kin = (s) => s.out === j.out || s.into === j.into;
    const price = (x, y, X, Y) => { // one raster step
      const v = x === X, at = v ? xs[x] : ys[y], a = v ? Math.min(ys[y], ys[Y]) : Math.min(xs[x], xs[X]), b = v ? Math.max(ys[y], ys[Y]) : Math.max(xs[x], xs[X]);
      let c = b - a;
      for (const s of G) {
        if (s.v === v) { if (s.to > a && s.from < b) { const d = Math.abs(s.at - at); if (kin(s)) { if (d === 0) c += COST.share * (b - a); else if (d < 5) c += 40; } else if (d < 4) c += 400; else if (d < 7) c += 3; } }
        else if (!kin(s) && s.at > a && s.at <= b && s.from <= at && s.to >= at) c += COST.cross;
      }
      for (const r of C) if (v ? at > r[0] && at < r[0] + r[2] && b > r[1] && a < r[1] + r[3] : at > r[1] && at < r[1] + r[3] && b > r[0] && a < r[0] + r[2]) c += COST.comment * (b - a);
      return c;
    };
    // state = point and direction (0 down, 1 up, 2 left, 3 right)
    const DX = [0, 0, -1, 1], DY = [1, -1, 0, 0], N = nx * ny * 4, best = new Float64Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), heap = [];
    const push = (c, s) => { let i = heap.push([c, s]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k][0] < heap[m][0]) m = k; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const start = (sy * nx + sx) * 4, goal = (ty * nx + tx) * 4; best[start] = 0; push(0, start);
    while (heap.length) {
      const [c, s] = pop(); if (c > best[s]) continue;
      if (s === goal) {
        const p = []; for (let q = s; q >= 0; q = from[q]) { const k = q >> 2; p.push([xs[k % nx], ys[Math.floor(k / nx)]]); }
        p.reverse(); return p.filter((a, i) => !i || i === p.length - 1 || !((p[i - 1][0] === a[0] && a[0] === p[i + 1][0]) || (p[i - 1][1] === a[1] && a[1] === p[i + 1][1])));
      }
      const k = s >> 2, d = s & 3, x = k % nx, y = Math.floor(k / nx);
      for (let e = 0; e < 4; e++) {
        if ((e ^ 1) === d || (s === start && e)) continue; // no turning back; first step goes down
        const X = x + DX[e], Y = y + DY[e]; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue;
        const end = X === tx && Y === ty; if (end && e) continue; // last step goes down
        const own = (X === sx && xs[X] === j.x1 && ys[Y] >= j.y1 && ys[Y] <= j.y1 + KEEP + 1) || (X === tx && ys[Y] <= j.y2 && ys[Y] >= j.y2 - KEEP - 1);
        if (!end && test(X, Y) && !(own && e === 0)) continue;
        const t = (Y * nx + X) * 4 + e, w = c + price(x, y, X, Y) + (e !== d ? COST.bend : 0);
        if (w < best[t]) { best[t] = w; from[t] = s; push(w, t); }
      }
    }
  }
  return null;
}

// ---- checks: returns a list of problems, empty = tidy
function check(p, patcher) {
  const bad = p.lost.map((t) => 'no way for the cord ' + t), all = patcher.boxes.map((q) => q.box), name = (b) => b.text || b.varname || b.maxclass, B = {}; all.forEach((b) => { B[b.id] = b; });
  const solid = all.filter((b) => !['panel', 'comment'].includes(b.maxclass)), notes = all.filter((b) => b.maxclass === 'comment'), over = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  const things = solid.concat(notes); things.forEach((a, i) => things.slice(i + 1).forEach((b) => { if (over(a.patching_rect, b.patching_rect)) bad.push('overlap in the patch: ' + name(a) + ' | ' + name(b)); }));
  for (const b of solid) {
    const [x, y, w, h] = b.patching_rect, home = p.blocks.find((q) => x >= q[0] && y >= q[1] + 66 && x + w <= q[0] + q[2] && y + h <= q[1] + q[3]);
    if (!home) bad.push('not inside a block: ' + name(b));
    if (b.maxclass !== 'live.comment' && !/^(s|r|prepend) /.test(b.text) && !notes.some((c) => { const r = c.patching_rect; return over([x - 130, y - 24, w + 260, h + 48], r) && r[3] < 34; })) bad.push('no note near: ' + name(b));
  }
  p.blocks.forEach((a, i) => { if (!a[5]) bad.push('no explanation: ' + a[4]); p.blocks.slice(i + 1).forEach((b) => { if (over(a, b)) bad.push('blocks overlap: ' + a[4] + ' | ' + b[4]); }); });
  const seg = [], io = new Set();
  for (const { patchline: l } of patcher.lines) {
    const [a, ao] = l.source, [b, bi] = l.destination, A = B[a], Z = B[b], m = l.midpoints || [], who = name(A) + ' -> ' + name(Z); io.add(a); io.add(b);
    if (ao >= A.numoutlets || bi >= Z.numinlets) { bad.push('no such inlet or outlet: ' + who); continue; }
    const pts = [[port(A.patching_rect, ao, A.numoutlets), A.patching_rect[1] + A.patching_rect[3]]]; for (let i = 0; i < m.length; i += 2) pts.push([m[i], m[i + 1]]); pts.push([port(Z.patching_rect, bi, Z.numinlets), Z.patching_rect[1]]);
    pts.slice(1).forEach(([X, Y], i) => {
      const [x, y] = pts[i], r = [Math.min(x, X) + 0.01, Math.min(y, Y) + 0.01, Math.abs(X - x) - 0.02, Math.abs(Y - y) - 0.02].map((v, k) => (k > 1 ? Math.max(0, v) : v));
      if (Math.abs(x - X) > 0.01 && Math.abs(y - Y) > 0.01) bad.push('slanted cord: ' + who);
      solid.forEach((o) => { const q = o.patching_rect; if (over(r, [q[0] + 1, q[1] + 1, q[2] - 2, q[3] - 2])) bad.push('cord through ' + name(o) + ': ' + who); });
      seg.push({ v: Math.abs(x - X) < 0.01, at: Math.abs(x - X) < 0.01 ? x : y, r, out: a + ':' + ao, into: b + ':' + bi, who });
    });
  }
  seg.forEach((s, i) => seg.slice(i + 1).forEach((t) => { if (s.v !== t.v || s.out === t.out || s.into === t.into || Math.abs(s.at - t.at) >= 3) return; const k = s.v ? 1 : 0; if (Math.min(s.r[k] + s.r[k + 2], t.r[k] + t.r[k + 2]) - Math.max(s.r[k], t.r[k]) > 1) bad.push('cords on top of each other: ' + s.who + ' | ' + t.who); }));
  solid.filter((b) => !io.has(b.id) && b.maxclass !== 'live.comment' && b.varname !== 'skin').forEach((b) => bad.push('not connected: ' + name(b)));
  for (const s of [0, 1]) p.cards.forEach((c, i) => { // the panel, open and small
    if (s && !c.small) return; const w = s ? c.small : c.w, here = p.layout.filter((b) => b[1] === i && (!s || b[3])).map((b) => [b[0], s ? b[3] : b[2]]);
    here.forEach(([n, r], k) => { if (r[0] < 0 || r[1] < 0 || r[0] + r[2] > w || r[1] + r[3] > HIGH) bad.push('sticks out of ' + c.name + (s ? ' (small)' : '') + ': ' + n); here.slice(k + 1).forEach(([m, q]) => { if (over(r, q) && ![n, m].some((t) => p.get(t).hidden || p.get(t).ignoreclick || p.get(t).background)) bad.push('overlap on the panel' + (s ? ' (small)' : '') + ': ' + n + ' | ' + m); }); });
  });
  const long = all.filter((b) => b.saved_attribute_attributes).map((b) => b.saved_attribute_attributes.valueof.parameter_longname); long.forEach((t, i) => { if (long.indexOf(t) !== i) bad.push('two parameters called ' + t); });
  all.filter((b) => b.parameter_enable && /^live\./.test(b.maxclass) && !b.annotation).forEach((b) => bad.push('no help text: ' + name(b)));
  return [...new Set(bad)];
}

// ---- drawings (SVG): of the patch, or of the panel (open: true draws every section open)
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'), rgb = (c) => `rgb(${c.slice(0, 3).map((v) => Math.round(v * 255))})`;
function drawPatch(patcher) {
  const all = patcher.boxes.map((q) => q.box), B = {}; all.forEach((b) => { B[b.id] = b; });
  const W = Math.max(...all.map((b) => b.patching_rect[0] + b.patching_rect[2])) + 30, H = Math.max(...all.map((b) => b.patching_rect[1] + b.patching_rect[3])) + 30, out = [];
  for (const b of all.slice().reverse()) {
    const [x, y, w, h] = b.patching_rect;
    if (b.maxclass === 'panel') out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${rgb(b.bgcolor)}" fill-opacity="${b.bgcolor[3]}" stroke="${rgb(b.bordercolor)}"/>`);
    else if (b.maxclass === 'comment') { const f = b.fontsize || 12, most = w / (f * 0.5); let row = '', n = 0; const put = () => out.push(`<text x="${x + 3}" y="${y + f + 2 + 14 * n++}" font-size="${f}" font-weight="${b.fontface ? 700 : 400}" fill="#333">${esc(row)}</text>`); b.text.split(' ').forEach((t) => { if (row && (row + ' ' + t).length > most) { put(); row = t; } else row += (row ? ' ' : '') + t; }); put(); }
    else out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${b.maxclass === 'message' ? 5 : 1}" fill="${/^v8|jsui/.test(b.maxclass) ? '#223' : b.maxclass === 'message' ? '#eef' : '#fff'}" stroke="#777"/><text x="${x + 4}" y="${y + 15}" font-size="11" fill="${/^v8|jsui/.test(b.maxclass) ? '#8dd' : '#000'}">${esc(b.maxclass === 'newobj' || b.maxclass === 'message' ? b.text : b.maxclass)}</text>`);
  }
  for (const { patchline: l } of patcher.lines) { const A = B[l.source[0]], Z = B[l.destination[0]], p = [port(A.patching_rect, l.source[1], A.numoutlets), A.patching_rect[1] + A.patching_rect[3], ...(l.midpoints || []), port(Z.patching_rect, l.destination[1], Z.numinlets), Z.patching_rect[1]]; out.push(`<polyline points="${p.join(' ')}" fill="none" stroke="#8a2be2" stroke-width="2"/>`); }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Arial,Liberation Sans,sans-serif"><rect width="100%" height="100%" fill="#d8d8dc"/>${out.join('\n')}</svg>`;
}
function drawPanel(p, open = false) {
  const out = []; let x = EDGE;
  p.cards.forEach((c, i) => {
    const s = !open && c.small ? 1 : 0, w = s ? c.small : c.w;
    out.push(`<rect x="${x}" y="2" width="${w}" height="${HIGH - 4}" rx="8" fill="#1b1b24"/><rect x="${x}" y="2" width="${STRIP}" height="${HIGH - 4}" rx="8" fill="${c.colour}" fill-opacity=".2"/><text transform="translate(${x + 11} ${HIGH - 9}) rotate(-90)" font-size="9" font-weight="700" fill="${c.colour}">${esc(c.name.toUpperCase())}</text>`);
    p.layout.filter((b) => b[1] === i && (!s || b[3]) && !p.get(b[0]).hidden).reverse().forEach((b) => { // what is last in the list lies behind
      const box = p.get(b[0]), [rx, y, rw, h] = s ? b[3] : b[2], X = x + rx, mid = `x="${X + rw / 2}" text-anchor="middle"`, v = box.saved_attribute_attributes && box.saved_attribute_attributes.valueof, now = v && (v.parameter_enum ? v.parameter_enum[v.parameter_initial[0]] : v.parameter_initial[0]), T = (t, yy, f = 8.5, col = '#ececf4') => `<text ${mid} y="${yy}" font-size="${f}" fill="${col}">${esc(t)}</text>`;
      if (box.maxclass === 'live.comment') out.push(`<text x="${X + 1}" y="${y + 9}" font-size="8.5" fill="#8f90a6">${esc(box.text)}</text>`);
      else if (box.maxclass === 'live.dial') out.push(T(v.parameter_shortname, y + 9), `<path d="M${X + rw / 2 - 8} ${y + 32} A11 11 0 1 1 ${X + rw / 2 + 8} ${y + 32}" fill="none" stroke="${c.colour}" stroke-width="3"/>`, T(now, y + h - 3));
      else if (box.maxclass === 'live.tab') { const L = v.parameter_enum, rows = box.num_lines_presentation > 1 ? L.length : 1, cols = Math.ceil(L.length / rows); L.forEach((t, k) => { const cw = rw / cols, ch = h / rows, on = k === v.parameter_initial[0], cx = X + (k % cols) * cw, cy = y + Math.floor(k / cols) * ch; out.push(`<rect x="${cx + 1}" y="${cy + 1}" width="${cw - 2}" height="${ch - 2}" rx="4" fill="${on ? c.colour : '#0f0f15'}" stroke="#33344a"/><text x="${cx + cw / 2}" y="${cy + ch / 2 + 3}" text-anchor="middle" font-size="8.5" fill="${on ? '#101018' : '#ececf4'}">${esc(t)}</text>`); }); }
      else { const on = box.maxclass === 'live.text' && v.parameter_initial[0]; out.push(`<rect x="${X}" y="${y}" width="${rw}" height="${h}" rx="4" fill="${on && !/^fold_/.test(b[0]) ? c.colour : '#0f0f15'}" stroke="#33344a"/>` + T(/^fold_/.test(b[0]) ? (s ? '+' : '-') : box.maxclass === 'live.text' ? (on ? box.texton : box.text) : now, y + h / 2 + 3, 8.5, on && !/^fold_/.test(b[0]) ? '#101018' : '#ececf4')); }
    });
    x += w + GAP;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${(x - GAP + EDGE) * 2}" height="${HIGH * 2}" viewBox="0 0 ${x - GAP + EDGE} ${HIGH}" font-family="Arial,Liberation Sans,sans-serif"><rect width="100%" height="100%" fill="#0e0e13"/>${out.join('\n')}</svg>`;
}

// ---- the .amxd file: a short header, then the patcher as JSON with a closing zero
function save(file, p, patcher) {
  const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; }, body = Buffer.concat([Buffer.from(JSON.stringify({ patcher }, null, '\t') + '\n'), Buffer.from([0])]);
  fs.writeFileSync(file, Buffer.concat([Buffer.from('ampf'), u32(4), Buffer.from(TYPES[p.type]), Buffer.from('meta'), u32(4), u32(0), Buffer.from('ptch'), u32(body.length), body]));
  for (const [name, text] of Object.entries(p.files)) fs.writeFileSync(require('path').join(require('path').dirname(file), name), text);
}
function load(file) { const b = fs.readFileSync(file), n = b.readUInt32LE(28); return JSON.parse(b.subarray(32, 32 + n - 1).toString()).patcher; }
module.exports = { Patch, check, drawPatch, drawPanel, save, load, STRIP };
