// Picture of the loaded sound: the waveform, a line where each slice starts, and the slice that sounds now lit up.
// In: wave + 120 heights (0..1); marks + slice starts (0..1); lit + the sounding slice, counted from 1 (0 = none).
// Clicks pass through to nothing: it only shows.
autowatch = 1; inlets = 1; outlets = 0;
mgraphics.init(); mgraphics.relative_coords = 0; mgraphics.autofill = 0;
var H = [], M = [], L = 0;
function wave() { H = arrayfromargs(arguments); mgraphics.redraw(); }
function marks() { M = arrayfromargs(arguments); mgraphics.redraw(); }
function lit(n) { if (n !== L) { L = n; mgraphics.redraw(); } }
function paint() {
  var W = mgraphics.size[0], Y = mgraphics.size[1], mid = Y / 2, i, x;
  mgraphics.set_source_rgba(0.06, 0.06, 0.08, 1); mgraphics.rectangle_rounded(0, 0, W, Y, 6, 6); mgraphics.fill();
  if (!H.length) {
    mgraphics.set_source_rgba(0.56, 0.56, 0.65, 1); mgraphics.select_font_face('Arial'); mgraphics.set_font_size(9);
    mgraphics.move_to(8, mid + 3); mgraphics.show_text('Drop any file above'); return;
  }
  if (L > 0 && M.length) { // the sounding slice
    var a = M[L - 1] * W, b = (L < M.length ? M[L] : 1) * W;
    mgraphics.set_source_rgba(0.24, 0.88, 0.5, 0.22); mgraphics.rectangle(a, 0, b - a, Y); mgraphics.fill();
  }
  mgraphics.set_source_rgba(0.24, 0.88, 0.5, 1); // the waveform, mirrored around the middle
  for (i = 0; i < H.length; i++) { x = i * W / H.length; var h = Math.max(0.5, H[i] * (mid - 2)); mgraphics.rectangle(x, mid - h, Math.max(1, W / H.length - 0.5), h * 2); }
  mgraphics.fill();
  mgraphics.set_source_rgba(1, 0.31, 0.85, 0.85); // slice starts
  for (i = 1; i < M.length; i++) { x = Math.round(M[i] * W) + 0.5; mgraphics.move_to(x, 0); mgraphics.line_to(x, Y); }
  mgraphics.set_line_width(1); mgraphics.stroke();
}
