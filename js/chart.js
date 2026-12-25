// 存款水位圖：一條線，看得出哪一天最緊。滑鼠或手指移動可以讀每個月的數字。
const NS = 'http://www.w3.org/2000/svg';
const el = (t, a = {}, text) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; return e; };
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), k = v / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p; };

// box 容器；line [{t 月, v 萬}]；marks [{t, name, hot}]；axis 刻度文字
export function waterline(box, { line, marks, axis, tip }) {
  const W = Math.max(280, box.clientWidth), H = 236, L = 66, R = 12, T = 44, B = 30, end = line[line.length - 1].t, top = Math.max(1, ...line.map((p) => p.v)), step = nice(top / 3), max = Math.ceil(top / step) * step;
  const x = (t) => L + (t / end) * (W - L - R), y = (v) => H - B - (Math.max(0, v) / max) * (H - T - B), svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': tip.label });
  for (let v = 0; v <= max + 1e-6; v += step) { svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }), el('text', { x: L - 8, y: y(v) + 5, 'text-anchor': 'end' }, axis(v))); }
  const years = end / 12, gap = years > 18 ? 5 : years > 9 ? 3 : years > 5 ? 2 : 1; for (let k = 0; k <= years + 0.01; k += gap) svg.append(el('text', { x: x(k * 12), y: H - 8, 'text-anchor': k ? 'middle' : 'start' }, k ? `${k} 年` : '現在'));
  const d = line.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
  svg.append(el('path', { d: `${d}L${x(end)} ${y(0)}L${x(0)} ${y(0)}Z`, class: 'wash' }), el('path', { d, class: 'line' }));
  // 事件標記：太擠的文字往上錯開一行
  let row = [-1e3, -1e3]; for (const m of marks) {
    const p = line.reduce((a, b) => (Math.abs(b.t - m.t) < Math.abs(a.t - m.t) ? b : a)), px = x(p.t), w = m.name.length * 14, anchor = px + w / 2 > W - R ? 'end' : px - w / 2 < L ? 'start' : 'middle', x0 = anchor === 'end' ? px - w : anchor === 'start' ? px : px - w / 2, k = x0 > row[0] + 6 ? 0 : x0 > row[1] + 6 ? 1 : -1;
    svg.append(el('line', { x1: px, x2: px, y1: k === 1 ? 20 : 36, y2: y(p.v) - 7, class: 'stem' }), el('circle', { cx: px, cy: y(p.v), r: 5.5, class: m.hot ? 'dot hot' : 'dot' }));
    if (k >= 0) { row[k] = x0 + w; svg.append(el('text', { x: px, y: k ? 15 : 31, 'text-anchor': anchor, class: m.hot ? 'name hot' : 'name' }, m.name)); }
  }
  const hair = el('line', { y1: T, y2: H - B, class: 'hair', visibility: 'hidden' }), dot = el('circle', { r: 5, class: 'dot', visibility: 'hidden' }); svg.append(hair, dot);
  const note = document.createElement('p'); note.className = 'read'; note.textContent = tip.idle;
  const read = (e) => { const r = svg.getBoundingClientRect(), t = Math.round(((e.clientX - r.left - L) / (W - L - R)) * end), p = line[Math.max(0, Math.min(line.length - 1, t))]; for (const k of [hair, dot]) k.setAttribute('visibility', 'visible'); hair.setAttribute('x1', x(p.t)); hair.setAttribute('x2', x(p.t)); dot.setAttribute('cx', x(p.t)); dot.setAttribute('cy', y(p.v)); note.textContent = tip.at(p); };
  svg.addEventListener('pointermove', read); svg.addEventListener('pointerdown', read); svg.addEventListener('pointerleave', () => { for (const k of [hair, dot]) k.setAttribute('visibility', 'hidden'); note.textContent = tip.idle; });
  box.replaceChildren(svg, note);
}
