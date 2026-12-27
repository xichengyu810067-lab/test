// 擺放檢查：家具有沒有撞在一起、擋到門、卡到樓梯。純計算，不碰畫面。
import { ITEMS, kin, gapTo } from './catalog.js';
import { footprint, partitions, poolBox, aloft, solarOn, tankOn, TOP } from './plan.js';
import { roomy } from './nav.js';
import { lay } from './rooms.js';
import { laneOf, onLane, wheels } from './yard.js';

const r2 = (n) => Math.round(n * 100) / 100;
const over = (a, b, gap = 0) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > gap && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > gap;

const boxOf = (fr) => fr.box || [0, 0, fr.w, fr.d]; // 擺得到的範圍：院子的 fr 自己帶著（yard.js 的 yardFrame），其他就是四面牆裡面
// 不能放東西的範圍：[矩形, 說明, 不是實心的, 高過幾公尺才會碰到]。top 是「上面就是屋頂」的那一層，樓梯多佔一段
export function blocks(floor, fr, pool, top) {
  if (floor === 'yard') return fr.bl;
  const { f, w, d, nook, stair, lift } = fr, out = [], lifts = [[f - 0.75, stair + 0.3, f, lift - 0.3], '擋到電梯門', 1];
  if (floor === 'pool') {
    const q = poolBox(fr, pool); if (q) out.push([[q.x0, q.z0, q.x1, q.z1], '在水裡'], [[f + 0.2, lift + 0.25, w - 0.2, lift + 1.25], '過濾設備']);
    out.push([[f, nook, w, lift], '樓梯間或電梯'], [[f - 0.8, nook, f, nook + TOP.arrive], '擋到樓梯間的門', 1], lifts); return out;
  }
  out.push([[f, nook, w, lift], '樓梯或電梯'], lifts); for (const q of lay(floor, fr).lane) out.push([q, '擋到走道', 1]);
  if (top) { const z = nook - TOP.front; out.push([[f, z, f + 1, nook], '往屋頂的樓梯'], [[f, z - 0.6, f + 1, z], '擋到樓梯口', 1], [[f + 1, nook - 0.6, w - 0.1, nook], '擋到樓梯口', 1]); } else out.push([[f + 0.1, nook - 0.6, w - 0.1, nook], '擋到樓梯口', 1]);
  for (const p of partitions(floor, fr)) {
    const t = (p.t || 0.14) / 2, box = (a, b, g) => (p.axis === 'x' ? [a, p.at - g, b, p.at + g] : [p.at - g, a, p.at + g, b]); let u = p.a;
    for (const o of [...p.open].sort((a, b) => a.a - b.a)) { if (o.kind === 'door' || o.kind === 'gap') { if (o.a > u) out.push([box(u, o.a, t), '牆']); const q = box(o.a + 0.08, o.b - 0.08, 0.5); if (o.swing) q[(p.axis === 'x' ? 1 : 0) + (o.swing.to > 0 ? 2 : 0)] += o.swing.to * 0.3; out.push([q, '擋到門', 1]); u = o.b; } }
    if (p.b > u) out.push([box(u, p.b, t), '牆']);
  }
  if (floor === 'garage') out.push([[f + 0.35, 0, f + 1.4, 0.8], '擋到大門', 1]);
  return out;
}

// 家具佔的地方先量好：up 是放在樓梯間或電梯塔屋頂上的，跟下面的東西碰不到
const sized = (items, fr) => items.filter((i) => !ITEMS[i.t].flat).map((i) => ({ i, a: footprint(i), up: fr.yard ? 0 : aloft(i, fr) }));
function wrong({ i, a, up }, all, bl, fr, B = boxOf(fr)) {
  if (a[0] < B[0] - 0.03 || a[1] < B[1] - 0.03 || a[2] > B[2] + 0.03 || a[3] > B[3] + 0.03) return fr.yard ? '超出院子' : '超出牆外';
  const hit = !up && bl.find(([b, , , tall]) => (!tall || ITEMS[i.t].s[2] > tall) && over(a, b, 0.03)); if (hit) return /^[擋在碰]/.test(hit[1]) ? hit[1] : `跟${gapTo(hit[1])}重疊`;
  const o = all.find((q) => q.i !== i && q.up === up && over(a, q.a, 0.03)); return o ? `跟${gapTo(ITEMS[o.i.t].n)}重疊` : '';
}
// 地毯可以鋪在家具底下，但是不能鋪出院子，也不能塞到房子底下
const flatOff = (i, bl, fr) => { if (!fr.yard) return ''; const a = footprint(i), B = boxOf(fr); return a[0] < B[0] - 0.03 || a[1] < B[1] - 0.03 || a[2] > B[2] + 0.03 || a[3] > B[3] + 0.03 ? '超出院子' : over(a, bl[0][0], 0.03) ? '跟房子重疊' : ''; };
// 回傳 { 家具 id: 問題說明 }
export function issues(items, bl, fr) { const out = {}, all = sized(items, fr), B = boxOf(fr); for (const q of all) { const w = wrong(q, all, bl, fr, B); if (w) out[q.i.id] = w; } if (fr.yard) for (const i of items) if (ITEMS[i.t].flat) { const w = flatOff(i, bl, fr); if (w) out[i.id] = w; } return out; }
// 只問一件：放在這裡有什麼問題，沒有就是空字串
export const clash = (i, items, bl, fr) => { const [q] = sized([i], fr); return q ? wrong(q, sized(items.filter((j) => j !== i), fr), bl, fr) : flatOff(i, bl, fr); };

// 限制在樓地板內，並吸附到 5 公分格線與牆邊；一格一格微調時不吸牆，不然離不開
export function snap(item, x, z, fr, magnet = true) {
  const p = footprint({ ...item, x: 0, z: 0 }), hw = p[2], hd = p[3], grid = (n) => Math.round(n * 20) / 20;
  const [x0, z0, x1, z1] = boxOf(fr), near = (v, list) => list.find((e) => Math.abs(v - e) < 0.11) ?? v; x = Math.min(x1 - hw - 0.02, Math.max(x0 + hw + 0.02, grid(x))); z = Math.min(z1 - hd - 0.02, Math.max(z0 + hd + 0.02, grid(z)));
  if (magnet) { x = near(x, [x0 + hw + 0.04, x1 - hw - 0.04, fr.yard ? -0.24 - hw : fr.f - hw - 0.08]); z = near(z, [z0 + hd + 0.04, z1 - hd - 0.04, ...(fr.yard ? [-0.24 - hd, fr.d + 0.24 + hd] : [])]); } // 院子裡靠著房子的外牆也會吸
  return { x: r2(x), z: r2(z) };
}

// 這塊地的每一格，中心吸附以後落在哪裡。同一塊地、同一個尺寸只算一次
const grids = new WeakMap(), close = (a, b) => a[0] - b[0] || a[2] - b[2];
function cells(i, fr) {
  const [, , W, H] = footprint({ ...i, x: 0, z: 0 }), [x0, z0, x1, z1] = boxOf(fr), key = [W, H, x0, z0, x1, z1, fr.f, fr.d].join(), mine = grids.get(fr) || new Map(); grids.set(fr, mine); let g = mine.get(key); if (g) return g;
  g = { W, H, xs: [], zs: [] }; for (let x = x0 + 0.4; x < x1; x += 0.25) g.xs.push(snap(i, x, 0, fr).x); for (let z = z0 + 0.4; z < z1; z += 0.25) g.zs.push(snap(i, 0, z, fr).z); mine.set(key, g); return g;
}
// 找一個放得下的空位。near 有給就找離它最近的，方向也盡量照原本的。strict：真的沒位子就回傳 null
export function freeSpot(type, floor, fr, items, bl, near, strict, want) { // want：還要符合什麼才算好位置
  const flat = ITEMS[type].flat, high = ITEMS[type].s[2], cx = near?.x ?? fr.f / 2, cz = near?.z ?? fr.d / 2, first = near?.r ?? 0, far = near ? 1 : 0.5; let best = null;
  const full = [...bl.filter((b) => !b[3] || high > b[3]).map(([b]) => [b, 0.02]), ...(flat ? [] : items.filter((j) => !ITEMS[j.t].flat).map((j) => [footprint(j), near ? 0.02 : -0.05]))];
  [first, (first + 90) % 360].forEach((r, turn) => { // 每一格都看得到，但是從最近的開始看：找到以後，比它遠的就不用看了。一樣遠的，前面的優先
    const { W, H, xs, zs } = cells({ t: type, r }, fr), more = turn ? 0.2 : 0, cols = xs.map((x, n) => [Math.abs(x - cx), x, n]).sort(close), rows = zs.map((z, n) => [Math.abs(z - cz) * far, z, n]).sort(close); if (!cols.length) return;
    for (const [dz, z, row] of rows) { if (best && cols[0][0] + dz + more > best.k + 1e-9) break;
      const lo = z - H, hi = z + H, wall = full.filter(([b, g]) => Math.min(hi, b[3]) - Math.max(lo, b[1]) > g), shut = wall.filter(([b, g]) => b[2] - b[0] > g).map(([b, g]) => [b[0] - W + g + 1e-6, b[2] + W - g - 1e-6]); // shut：這一排裡一定會撞到的範圍
      for (const [dx, x, col] of cols) { const k = dx + dz + more, at = (turn * 1e4 + row) * 1e4 + col; if (best && k > best.k) break; if ((best && k === best.k && at > best.at) || shut.some(([p, q]) => x > p && x < q)) continue; const a = [x - W, lo, x + W, hi]; if (!wall.some(([b, g]) => over(a, b, g)) && (!want || want({ t: type, x, z, r }))) best = { k, at, x, z, r }; }
    }
  });
  return best ? { x: best.x, z: best.z, r: best.r } : strict ? null : { x: r2(near?.x ?? fr.f / 2), z: r2(near?.z ?? cz), r: first };
}

// 院子裡找最近的空位：先避開車道，真的沒地方才放車道。本來就放在車道上的不用避
const clear = (t, bl, fr) => { const q = laneOf(fr); return q && !wheels(t) ? [...bl, [q, '車道']] : null; };
export const nearSpot = (t, fr, items, bl, near) => { const no = onLane(fr, { ...near, t }) ? null : clear(t, bl, fr); return (no && freeSpot(t, 'yard', fr, items, no, near, true)) || freeSpot(t, 'yard', fr, items, bl, near, true); };
// 屋頂的東西各有習慣的位置：太陽能板先放樓梯間的屋頂，水塔放電梯塔上面，熱泵和發電機靠過濾設備那一側的牆，其他的找甲板中間
export function roofSpot(type, fr, items, pool) {
  const bl = blocks('pool', fr, pool), { f, w, d, nook, lift } = fr, ok = (i) => !clash(i, items, bl, fr), make = (x, z, r) => ({ id: '?', t: type, x: r2(x), z: r2(z), r });
  if (type === 'solar') for (const s of solarOn(fr)) { const i = make(s.x, s.z, 0); if (ok(i)) return { x: i.x, z: i.z, r: 0 }; }
  if (kin(type) === 'tank') { const t = tankOn(fr), up = [make(t.x, t.z, 0), ...[0.72, 1.9, 1.3, 2.4].map((k) => make(fr.f + 0.9, nook + k, 0))].find((i) => aloft(i, fr) && ok(i)); if (up) return { x: up.x, z: up.z, r: 0 }; } // 水塔越高水壓越夠：電梯塔、樓梯間，都滿了才放甲板
  if (type.startsWith('hp_') || kin(type) === 'genset' || kin(type) === 'tank' || ['oiltank', 'gasrack'].includes(type)) { const [a, b] = ITEMS[type].s, cand = []; for (const side of [[w - b / 2 - 0.1, 270], [f + b / 2 + 0.2, 90]]) for (let z = lift + 1.5 + a / 2; z < d - a / 2 - 0.05; z += 0.1) cand.push(make(side[0], z, side[1])); for (let x = a / 2 + 0.1; x < w - a / 2 - 0.05; x += 0.1) cand.push(make(x, d - b / 2 - 0.1, 180)); for (let z = a / 2 + 0.1; z < nook - a / 2; z += 0.1) cand.push(make(w - b / 2 - 0.1, z, 270)); const i = cand.find(ok); if (i) return { x: i.x, z: i.z, r: i.r }; }
  return freeSpot(type, 'pool', fr, items, bl, { x: f * 0.6, z: (d + (pool.kind === 'none' ? 0 : poolBox(fr, pool).z1)) / 2 }, true);
}
// 院子的東西：有選前院後院就放那一塊，沒選就看是什麼。車停前面，發電機和水塔靠邊，其他放後院
export function yardSpot(type, fr, items, zone, Z, back = []) { // back：1F 後面的落地窗，外面要走得出去
  const g = ITEMS[type].g, k = zone || (wheels(type) || type === 'mailbox' || type === 'charger' ? 'f' : g === '水電設備' && Z.s[2] - Z.s[0] > 1.6 ? 's' : Z.b[3] - Z.b[1] >= Math.min(...ITEMS[type].s.slice(0, 2)) + 0.4 ? 'b' : 'f'), [x0, z0, x1, z1] = Z[k], r = k === 'f' ? 180 : k === 's' ? 270 : 180, x = wheels(type) ? fr.f / 2 - 0.6 : g === '水電設備' && k === 'b' ? x0 + 1.4 : (x0 + x1) / 2, bl = blocks('yard', fr);
  const rest = Object.entries(Z).filter(([q]) => q !== k).map(([, b]) => [b, '']), at = { x, z: (z0 + z1) / 2, r: wheels(type) ? 180 : r }, no = clear(type, bl, fr), room = roomy(fr, items, [back]), tries = g === '水電設備' || ITEMS[type].flat ? [null] : [(i) => room.fits(i) && room.push(i), room.fits, null];
  for (const l of [no, bl]) for (const want of tries) { if (!l) continue; const s = freeSpot(type, 'yard', fr, items, [...l, ...rest], at, true, want) || (zone ? null : freeSpot(type, 'yard', fr, items, l, { ...at, r }, true, want)); if (s) return s; } return null; // 找法：先避開車道，真的沒地方才放車道；那一塊、整個院子都找，先找玩得到又不擋路的，再找放得下的
}
