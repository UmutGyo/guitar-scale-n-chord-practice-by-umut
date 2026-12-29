const chordDraw=(()=>{const GX = 72, GY = 88, SG = 268 / 5, FG = 344 / 5, R = 17, font = s => `700 ${s}px "Segoe UI",sans-serif`;
const DARK = { card: "#141419", bd: "#27272F", fg: "#FFFFFF" };
function draw(c, data, name, col, edit) {
  const circle = (x, y, r, fill, stroke, dash) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.setLineDash(dash || []); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.6; c.stroke(); } c.setLineDash([]); };
  const text = (t, x, y, s, color, al = "center") => { c.fillStyle = color; c.font = font(s); c.textAlign = al; c.textBaseline = "middle"; c.fillText(t, x, y); };
  const line = (x1, y1, x2, y2, w, color) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = color; c.stroke(); };
  const bar = (a, b, f, fill) => { c.beginPath(); c.roundRect(GX + a * SG - R, GY + (f - .5) * FG - R * .85, (b - a) * SG + 2 * R, R * 1.7, R * .85); c.fillStyle = fill; c.fill(); };
  c.beginPath(); c.roundRect(0, 0, 412, 480, 14); c.fillStyle = col.card; c.fill(); c.strokeStyle = col.bd; c.lineWidth = 1.5; c.stroke();
  text(name || "Akor", 206, 34, 29, col.fg);
  data.string_states.forEach((s, i) => { const x = GX + i * SG; if (s) text(s, x, GY - 18, 18, s === "O" ? "#22C55E" : "#EF4444"); else if (edit) circle(x, GY - 18, 9, null, "#71717A", [3, 3]); });
  for (let f = 0; f <= 5; f++) { const nut = !f && data.start_fret === 1; line(GX, GY + f * FG, GX + 268, GY + f * FG, nut ? 5.5 : 1.6, nut ? col.fg : "#6B7280"); }
  ["E", "A", "D", "G", "B", "e"].forEach((n, i) => { const x = GX + i * SG; line(x, GY, x, GY + 344, 2.6 - i * .28, "#9CA3AF"); text(n, x, GY + 364, 13, "#71717A"); });
  data.barres.forEach(b => { bar(b.from_s, b.to_s, b.fret, "#2563EB"); if (b.finger !== "•") text(b.finger, GX + (b.from_s + b.to_s) / 2 * SG, GY + (b.fret - .5) * FG, 15, "#fff"); });
  for (const [k, v] of Object.entries(data.dots)) { const [s, f] = k.split(",").map(Number), x = GX + s * SG, y = GY + (f - .5) * FG; circle(x, y, R, "#EF4444", "#FCA5A5"); if (v !== "•") text(v, x, y, 15, "#fff"); }
  if (data.start_fret > 1) text(data.start_fret + "fr", GX - R - 8, GY + FG / 2, 15, col.fg, "right");
}
return draw})();