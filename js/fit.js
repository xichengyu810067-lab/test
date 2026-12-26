// 擺放檢查：家具有沒有撞在一起、擋到門、卡到樓梯。純計算，不碰畫面。
import { ITEMS, gapTo } from './catalog.js';
import { footprint, partitions, fixedItems, poolBox, showerZ, TOP } from './plan.js';
import { lay } from './rooms.js';

const r2 = (n) => Math.round(n * 100) / 100;
const over = (a, b, gap = 0) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > gap && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > gap;

// 不能放東西的範圍：[矩形, 說明]。top 是「上面就是屋頂」的那一層，樓梯多佔一段
export function blocks(floor, fr, racks, pool, top) {
  const { f, w, d, nook, stair, lift } = fr, out = [], lifts = [[f - 0.75, stair + 0.3, f, lift - 0.3], '擋到電梯門', 1];
  if (floor === 'pool') {
    const q = poolBox(fr, pool), sz = showerZ(fr); if (q) out.push([[q.x0, q.z0, q.x1, q.z1], '在水裡'], [[f + 0.2, lift + 0.25, w - 0.2, lift + 1.25], '過濾設備']);
    out.push([[f, nook, w, lift], '樓梯間或電梯'], [[w - 1.05, sz - 0.45, w - 0.15, sz + 0.45], '戶外淋浴'], [[f - 0.8, nook, f, nook + TOP.arrive], '擋到樓梯間的門', 1], lifts); return out;
  }
  const own = !!fr.plans[floor]; out.push([[f, nook, w, lift], '樓梯或電梯'], ...(own ? [] : [[[f, lift, w, d], '衛浴或管道間']]), lifts); if (own) for (const q of lay(floor, fr).lane) out.push([q, '擋到走道', 1]);
  if (top) { const z = nook - TOP.front; out.push([[f, z, f + 1, nook], '往屋頂的樓梯'], [[f, z - 0.6, f + 1, z], '擋到樓梯口', 1], [[f + 1, nook - 0.6, w - 0.1, nook], '擋到樓梯口', 1]); } else out.push([[f + 0.1, nook - 0.6, w - 0.1, nook], '擋到樓梯口', 1]);
  for (const p of partitions(floor, fr)) {
    const t = (p.t || 0.14) / 2, box = (a, b, g) => (p.axis === 'x' ? [a, p.at - g, b, p.at + g] : [p.at - g, a, p.at + g, b]); let u = p.a;
    for (const o of [...p.open].sort((a, b) => a.a - b.a)) { if (o.kind === 'door' || o.kind === 'gap') { if (o.a > u) out.push([box(u, o.a, t), '牆']); const q = box(o.a + 0.08, o.b - 0.08, 0.5); if (own && o.swing) q[(p.axis === 'x' ? 1 : 0) + (o.swing.to > 0 ? 2 : 0)] += o.swing.to * 0.3; out.push([q, '擋到門', 1]); u = o.b; } }
    if (p.b > u) out.push([box(u, p.b, t), '牆']);
  }
  if (floor === 'garage') out.push([[f + 0.35, 0, f + 1.4, 0.8], '擋到大門', 1]);
  for (const i of fixedItems(floor, fr, racks)) out.push([footprint(i), ITEMS[i.t].n]);
  return out;
}

// 回傳 { 家具 id: 問題說明 }
export function issues(items, bl, fr) {
  const out = {}, solid = items.filter((i) => !ITEMS[i.t].flat);
  for (const i of solid) {
    const a = footprint(i); if (a[0] < -0.03 || a[1] < -0.03 || a[2] > fr.w + 0.03 || a[3] > fr.d + 0.03) { out[i.id] = '超出牆外'; continue; }
    const hit = bl.find(([b]) => over(a, b, 0.03)); if (hit) { out[i.id] = hit[1].startsWith('擋') || hit[1].startsWith('在') ? hit[1] : `和${gapTo(hit[1])}重疊`; continue; }
    const o = solid.find((j) => j !== i && over(a, footprint(j), 0.03)); if (o) out[i.id] = `和${gapTo(ITEMS[o.t].n)}重疊`;
  }
  return out;
}

// 限制在樓地板內，並吸附到 5 公分格線與牆邊；一格一格微調時不吸牆，不然離不開
export function snap(item, x, z, fr, magnet = true) {
  const p = footprint({ ...item, x: 0, z: 0 }), hw = p[2], hd = p[3], grid = (n) => Math.round(n * 20) / 20;
  x = Math.min(fr.w - hw - 0.02, Math.max(hw + 0.02, grid(x))); z = Math.min(fr.d - hd - 0.02, Math.max(hd + 0.02, grid(z)));
  if (magnet) for (const e of [hw + 0.04, fr.f - hw - 0.04, fr.w - hw - 0.04]) if (Math.abs(x - e) < 0.11) x = e;
  if (magnet) for (const e of [hd + 0.04, fr.d - hd - 0.04]) if (Math.abs(z - e) < 0.11) z = e;
  return { x: r2(x), z: r2(z) };
}

// 找一個放得下的空位。near 有給就找離它最近的，方向也盡量照原本的
export function freeSpot(type, floor, fr, items, bl, near) {
  const flat = ITEMS[type].flat, cx = near?.x ?? fr.f / 2, cz = near?.z ?? fr.d / 2, first = near?.r ?? 0; let best = null;
  for (const r of [first, (first + 90) % 360]) for (let z = 0.4; z < fr.d; z += 0.25) for (let x = 0.4; x < fr.w; x += 0.25) {
    const i = { id: '?', t: type, x, z, r }, s = snap(i, x, z, fr); i.x = s.x; i.z = s.z; const a = footprint(i);
    if (bl.some(([b]) => over(a, b, 0.02))) continue; if (!flat && items.some((j) => !ITEMS[j.t].flat && over(a, footprint(j), near ? 0.02 : -0.05))) continue;
    const k = Math.abs(i.x - cx) + Math.abs(i.z - cz) * (near ? 1 : 0.5) + (r === first ? 0 : 0.2); if (!best || k < best.k) best = { k, x: i.x, z: i.z, r };
  }
  return best ? { x: best.x, z: best.z, r: best.r } : { x: r2(near?.x ?? fr.f / 2), z: r2(near?.z ?? cz), r: first };
}
