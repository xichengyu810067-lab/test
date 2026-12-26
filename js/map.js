// 一層樓的平面圖：左邊臨街、右邊後院，樓梯電梯那一條在上面。點房間就能改，拉圓點就能移牆。
import { ITEMS } from './catalog.js';
import { USES, USE_GROUPS, lay, roomName, areaIn, spotsOf } from './rooms.js';
import { skin, PING, partitions } from './plan.js';
import { cutRange } from './replan.js';
import { spin } from './nav.js';
import { esc, n1 } from './ui.js';

const r2 = (n) => Math.round(n * 100) / 100, pct = (v) => `${r2(v * 100)}%`, ROUND = new Set(['plant', 'lamp', 'roundrug', 'coffee', 'firepit', 'tree', 'pendant', 'disco', 'trampoline', 'umbrella', 'beanbag', 'hangchair', 'stool', 'giantduck']);
const tone = (r) => USE_GROUPS.indexOf(USES[r.u].g); // 同一類的房間用同一個底色

// 牆、門、窗、家具。單位就是公尺，樓的左右翻成圖的上下
function drawing(floor, fr, lo, items, sel) {
  const { f, w, d, nook, stair, lift } = fr, Y = (x) => r2(w - x), box = ([x0, z0, x1, z1]) => `M${r2(z0)} ${Y(x0)}H${r2(z1)}V${Y(x1)}H${r2(z0)}z`, line = (axis, at, a, b) => (axis === 'x' ? `M${r2(at)} ${Y(a)}V${Y(b)}` : `M${r2(a)} ${Y(at)}H${r2(b)}`), solid = [], low = [], pane = [], door = [];
  const swing = (axis, at, o) => { const h = o.swing.end === 'b' ? o.b : o.a, e = o.swing.end === 'b' ? o.a : o.b, L = o.b - o.a, P = axis === 'x' ? [at, w - h] : [h, w - at], Q = axis === 'x' ? [at + o.swing.to * L, w - h] : [h, w - at - o.swing.to * L], R = axis === 'x' ? [at, w - e] : [e, w - at], turn = (Q[0] - P[0]) * (R[1] - P[1]) - (Q[1] - P[1]) * (R[0] - P[0]) > 0 ? 1 : 0; return `M${P.map(r2)}L${Q.map(r2)}A${r2(L)} ${r2(L)} 0 0 ${turn} ${R.map(r2)}`; };
  const wall = ({ axis, at, a, b, open = [], low: short }) => { let u = a; const to = short ? low : solid; for (const o of [...open].sort((p, q) => p.a - q.a)) { if (o.a > u + 0.01) to.push(line(axis, at, u, o.a)); if (o.kind === 'door') door.push(o.swing ? swing(axis, at, o) : line(axis, at, o.a, o.b)); else if (o.kind !== 'gap') pane.push(line(axis, at, o.a, o.b)); u = Math.max(u, o.b); } if (b > u + 0.01) to.push(line(axis, at, u, b)); };
  const sk = skin(floor, fr), out = [['x', 0, 0, w, 'front'], ['x', d, 0, w, 'back'], ['z', 0, 0, d, 'left'], ['z', w, 0, d, 'right']].map(([axis, at, a, b, k]) => ({ axis, at, a, b, open: sk[k] })); for (const q of [...partitions(floor, fr), ...out]) wall(q);
  const put = (i) => { const [a, b] = ITEMS[i.t].s.map((v) => v / 2), c = ITEMS[i.t].flat ? ' class="flat"' : ''; if (ROUND.has(i.t)) return `<ellipse${c} cx="${r2(i.z)}" cy="${Y(i.x)}" rx="${r2(b)}" ry="${r2(a)}"/>`; return `<path${c} d="${[[-a, -b], [a, -b], [a, b], [-a, b]].map((v, k) => { const [x, z] = spin(i, ...v); return `${k ? 'L' : 'M'}${r2(z)} ${Y(x)}`; }).join('')}z"/>`; };
  const steps = []; for (let z = nook + 0.3; z < stair - 0.2; z += 0.3) steps.push(line('x', z, f + 0.12, w - 0.12)); steps.push(line('z', (f + w) / 2, nook + 0.1, stair - 0.6), box([f + 0.15, stair + 0.15, f + 1.75, lift - 0.15]), `M${r2(stair + 0.15)} ${Y(f + 0.15)}L${r2(lift - 0.15)} ${Y(f + 1.75)}M${r2(stair + 0.15)} ${Y(f + 1.75)}L${r2(lift - 0.15)} ${Y(f + 0.15)}`);
  const flat = (i) => (ITEMS[i.t].flat ? 0 : 1), on = spotsOf(lo).find((r) => r.id === sel);
  return `<svg viewBox="0 0 ${d} ${w}" aria-hidden="true">${lo.all.map((r) => `<path class="z g${tone(r)}" d="${r.cells.map(box).join('')}"/>`).join('')}<path class="cut" d="${lo.L.slice(1).map((r) => line('x', r.a, 0, f)).join('')}"/><path class="step" d="${steps.join('')}"/><g class="it">${[...items].sort((a, b) => flat(a) - flat(b)).map(put).join('')}</g><path class="pane" d="${pane.join('')}"/><path class="low" d="${low.join('')}"/><path class="door" d="${door.join('')}"/><path class="wall" d="${solid.join('')}"/>${on ? `<path class="on" d="${on.side === 'H' ? [on.main, ...lo.lane].map(box).join('') : box(on.side === 'L' ? [0, on.a, f, on.b] : on.main)}"/>` : ''}</svg>`;
}
// 圖本身，加上蓋在上面的房間按鈕
export function floorHTML(floor, fr, plan, items, sel, still) { // still：裝潢的時候，走道和樓梯也點得到
  const lo = lay(floor, fr, plan), { f, w, d, nook, stair, lift } = fr, at = (z0, z1, x0, x1) => `left:${pct(z0 / d)};width:${pct((z1 - z0) / d)};top:${pct((w - x1) / w)};height:${pct((x1 - x0) / w)}`;
  return `${drawing(floor, fr, lo, items, sel)}${lo.all.map((r) => { const ping = n1(areaIn(r) / PING); return `<button class="spot" id="rm-${r.id}" data-do="room" data-v="${r.id}" aria-pressed="${r.id === sel}" aria-label="${esc(roomName(r))}，${ping} 坪" style="${r.side === 'L' ? at(r.a, r.b, 0, f) : at(r.main[1], r.main[3], f, w)}"><span><b>${esc(roomName(r))}</b><small>${ping} 坪</small></span></button>`; }).join('')}${still ? `${lo.lane.map(([x0, z0, x1, z1]) => `<button class="spot lane" tabindex="-1" aria-hidden="true" data-do="room" data-v="hall" style="${at(z0, z1, x0, x1)}"></button>`).join('')}<button class="spot" id="rm-hall" data-do="room" data-v="hall" aria-pressed="${sel === 'hall'}" aria-label="${lo.hall.n}" style="${at(nook, stair, f, w)}"><span><b>走道<br>和樓梯</b></span></button>` : `<i class="fix" style="${at(nook, stair, f, w)}"><span>樓梯</span></i>`}<i class="fix" style="${at(stair, lift, f, f + 1.9)}"><span>電梯</span></i>`;
}
const knobs = (plan, side, fr) => plan[side].map((r, i) => (cutRange(plan, side, i, fr) ? `<i class="knob" data-i="${i}" style="left:${pct(r.z / fr.d)}"></i>` : '')).join('');
export const mapHTML = (floor, fr, plan, items, sel, still) => { const R = still ? '' : knobs(plan, 'R', fr); return `<div class="map" id="map" role="group" aria-label="這一層的平面圖"><p class="ends" aria-hidden="true"><span>馬路</span><span>後院</span></p>${R ? `<div class="rail up" data-rail="R">${R}</div>` : ''}<div class="floor" id="floor" style="aspect-ratio:${fr.d}/${fr.w}">${floorHTML(floor, fr, plan, items, sel, still)}</div>${still ? '' : `<div class="rail" data-rail="L">${knobs(plan, 'L', fr)}</div>`}</div>`; }; // still：只選房間，不能拉牆
export const onMap = (D, floor) => D.items[floor]; // 圖上要畫的家具
