// 每一層自己分配空間：房間用途、切在哪裡、隔間怎麼做，再算出牆、門、窗和地板。純計算，單位是公尺。
// 每一層都有一份 plan：
//   L 左邊那一整片，從臨街排到後院，每間記自己的後緣 z、隔間 w（open 開放、low 矮牆、glass 玻璃、wall 實牆）、gap（留門洞，不裝門）
//   N 樓梯前的角落，R 電梯後面那一條（衛浴、洗衣、儲藏……）
const r2 = (n) => Math.round(n * 100) / 100;

// n 名稱、s 電梯按鈕上的短名、g 分類、at 可以放哪裡、min 至少多深才擺得下（mr：放在電梯後面那條時）、fl 地板、win 窗戶大小（0 不開到 3 落地）、w 一開始的隔間、v 多重要（決定樓層叫什麼）
export const USES = {
  bedroom: { n: '臥室', g: '睡覺', at: 'L', min: 2.7, fl: 'main', win: 2, w: 'wall', v: 3 },
  kids: { n: '小孩房', g: '睡覺', at: 'L', min: 2.4, fl: 'main', win: 2, w: 'wall', v: 3 },
  elder: { n: '孝親房', g: '睡覺', at: 'L', min: 2.7, fl: 'main', win: 2, w: 'wall', v: 3 },
  guest: { n: '客房', g: '睡覺', at: 'L', min: 2.2, fl: 'main', win: 2, w: 'wall', v: 2.6 },
  closet: { n: '更衣室', g: '睡覺', at: 'LR', min: 1.5, mr: 1.6, fl: 'main', win: 1, w: 'wall', v: 1.2 },
  bath: { n: '衛浴', g: '洗香香', at: 'LR', min: 1.9, mr: 2, fl: 'wet', win: 1, w: 'wall', v: 0.6 },
  spa: { n: '湯屋', g: '洗香香', at: 'LR', min: 2.4, mr: 2.1, fl: 'wet', win: 2, w: 'wall', v: 2 },
  sauna: { n: '三溫暖', g: '洗香香', at: 'LR', min: 2.1, mr: 2.1, fl: 'wet', win: 1, w: 'wall', v: 2 },
  laundry: { n: '洗衣間', g: '洗香香', at: 'LR', min: 1.4, mr: 1.3, fl: 'wet', win: 1, w: 'wall', v: 0.7 },
  living: { n: '客廳', g: '吃喝聊天', at: 'L', min: 3, fl: 'main', win: 3, w: 'open', v: 3 },
  dining: { n: '餐廳', g: '吃喝聊天', at: 'L', min: 2.3, fl: 'main', win: 2, w: 'open', v: 2 },
  kitchen: { n: '廚房', g: '吃喝聊天', at: 'LR', min: 2.4, mr: 1.9, fl: 'stone', win: 2, w: 'open', v: 2.4 },
  bar: { n: '吧台', g: '吃喝聊天', at: 'LRN', min: 1.7, mr: 1.4, fl: 'main', win: 3, w: 'open', v: 1.6 },
  tea: { n: '和室茶間', s: '和室', g: '吃喝聊天', at: 'L', min: 2.3, fl: 'main', win: 3, w: 'low', v: 2 },
  cinema: { n: '劇院', g: '玩', at: 'L', min: 3.3, fl: 'carpet', win: 0, w: 'wall', v: 3 },
  ktv: { n: 'KTV 包廂', s: 'KTV', g: '玩', at: 'L', min: 3.3, fl: 'carpet', win: 0, w: 'wall', v: 3 },
  game: { n: '遊戲房', g: '玩', at: 'L', min: 2.4, fl: 'carpet', win: 2, w: 'glass', v: 3 },
  mahjong: { n: '麻將間', g: '玩', at: 'L', min: 2.6, fl: 'main', win: 2, w: 'glass', v: 2.6 },
  billiards: { n: '撞球間', g: '玩', at: 'L', min: 2.8, fl: 'carpet', win: 2, w: 'open', v: 2.8 },
  pingpong: { n: '桌球間', g: '玩', at: 'L', min: 3, fl: 'rubber', win: 3, w: 'open', v: 2.8 },
  music: { n: '音樂室', g: '玩', at: 'L', min: 2.6, fl: 'main', win: 2, w: 'glass', v: 2.8 },
  playground: { n: '室內遊樂場', s: '遊樂場', g: '玩', at: 'L', min: 2.6, fl: 'rubber', win: 3, w: 'low', v: 3 },
  gym: { n: '健身房', g: '玩', at: 'L', min: 2.6, fl: 'rubber', win: 3, w: 'glass', v: 2.8 },
  yoga: { n: '瑜珈室', g: '玩', at: 'L', min: 2.2, fl: 'main', win: 3, w: 'glass', v: 2.4 },
  studio: { n: '工作室', g: '工作', at: 'L', min: 3, fl: 'main', win: 3, w: 'open', v: 2.8 },
  study: { n: '書房', g: '工作', at: 'LR', min: 1.7, mr: 1.6, fl: 'main', win: 2, w: 'glass', v: 2.2 },
  den: { n: '書房客房', g: '工作', at: 'L', min: 2.6, fl: 'main', win: 3, w: 'open', v: 2.2 },
  workshop: { n: '工坊', g: '工作', at: 'L', min: 2.2, fl: 'epoxy', win: 2, w: 'glass', v: 2.4 },
  server: { n: 'AI 機房', g: '工作', at: 'L', min: 3.25, fl: 'raised', win: 1, w: 'glass', v: 4 },
  power: { n: '電力間', g: '工作', at: 'LR', min: 1.6, mr: 1.35, fl: 'raised', win: 1, w: 'wall', v: 0.2 },
  garage: { n: '車庫', g: '其他', at: '', min: 5.6, fl: 'epoxy', win: 0, w: 'wall', v: 3 },
  storage: { n: '儲藏室', g: '其他', at: 'LR', min: 1.3, mr: 1.3, fl: 'stone', win: 0, w: 'wall', v: 0.5 },
  shrine: { n: '神明廳', g: '其他', at: 'LRN', min: 1.6, mr: 1.6, fl: 'stone', win: 2, w: 'open', v: 1.8 },
  green: { n: '植物溫室', s: '溫室', g: '其他', at: 'LRN', min: 1.6, mr: 1.4, fl: 'stone', win: 3, w: 'glass', v: 2 },
  pet: { n: '毛小孩房', s: '毛小孩', g: '其他', at: 'LRN', min: 1.6, mr: 1.8, fl: 'main', win: 2, w: 'low', v: 2 },
  hall: { n: '梯廳', g: '其他', at: 'L', min: 1.2, fl: 'main', win: 2, w: 'open', v: 0.3 },
  pipe: { n: '管道間', g: '其他', at: 'R', min: 1.2, fl: 'wet', win: 0, w: 'wall', v: 0 },
  empty: { n: '空房間', g: '其他', at: 'LRN', min: 1.2, fl: 'main', win: 2, w: 'open', v: 0.1 },
  entry: { n: '玄關', g: '其他', at: '', min: 0, fl: 'stone', win: 2, w: 'open', v: 1 },
  coffee: { n: '咖啡角', g: '吃喝聊天', at: 'N', min: 0, fl: 'main', win: 2, w: 'open', v: 0.5 },
  vanity: { n: '梳妝角', g: '睡覺', at: 'N', min: 0, fl: 'main', win: 2, w: 'open', v: 0.4 },
  read: { n: '閱讀角', g: '工作', at: 'N', min: 0, fl: 'main', win: 2, w: 'open', v: 0.4 },
  arcade: { n: '電玩角', g: '玩', at: 'N', min: 0, fl: 'main', win: 2, w: 'open', v: 0.5 },
};
export const USE_GROUPS = [...new Set(Object.values(USES).map((u) => u.g))];
export const WALLS = { open: '開放', low: '矮牆', glass: '玻璃', wall: '實牆' }, LEVEL_OF = { open: 0, low: 1, glass: 2, wall: 3 };
export const MAX = { L: 6, R: 3 }, MIN = 1.2; // 最多切幾間、一間至少多深
export const shut = (r) => r.u === 'garage' || ((r.w === 'glass' || r.w === 'wall') && !r.gap); // 關得起來的房間要裝門，旁邊也要讓出走道
export const usesFor = (side, floor) => Object.keys(USES).filter((k) => USES[k].at.includes(side)).concat(side === 'L' && floor === 'garage' ? ['garage'] : []);
export const needs = (u, side) => (side === 'R' ? USES[u].mr || MIN : side === 'N' ? 0 : Math.max(MIN, USES[u].min));
export const least = (r) => (r.u === 'server' ? USES.server.min : MIN); // 牆最多可以拉到剩多深：機房的機櫃不能擠
export const garageEnd = (fr) => Math.max(fr.zones.F[3], 5.6);

// 哪裡可以切：電梯門口和衛浴門口不能有牆，靠太近就跳到旁邊那一條線
export function snapCut(z, fr) { const A = fr.zones.F[3], B = fr.zones.B[1], C = r2(fr.lift + 1.05), on = [A, B, C].find((v) => Math.abs(v - z) < 0.006); if (on) return r2(on); z = r2(Math.round(z * 20) / 20); if (z <= A || z >= C) return z; return z < B ? (z - A < B - z ? A : B) : z - B < C - z ? B : C; }

// 示範屋的五種格局
export function classicPlan(floor, fr) {
  const [, , , F1] = fr.zones.F, [, H1] = fr.zones.B, { d, bath } = fr, L = (...l) => l.map(([u, z, w = 'open', gap], i) => ({ id: 'abcdef'[i], u, z: r2(z), w, ...(gap && { gap: 1 }) })), R = (...l) => l.map(([u, z], i) => ({ id: 'rst'[i], u, z: r2(z) })), N = (u) => ({ id: 'n', u });
  if (floor === 'garage') return { L: L(['garage', garageEnd(fr), 'wall'], ['hall', H1], ['gym', d, 'glass', 1]), N: N('entry'), R: R(['bath', bath], ['power', d]) };
  if (floor === 'ai') return { L: fr.key === 's' ? L(['studio', H1], ['server', d, 'glass']) : L(['studio', H1], ['server', H1 + 3.3, 'glass'], ['power', d, 'wall']), N: N('coffee'), R: R(['bath', bath], ['pipe', d]) };
  if (floor === 'play') return { L: L(['den', H1], ['cinema', d, 'wall']), N: N('bar'), R: R(['bath', bath], ['pipe', d]) };
  if (floor === 'bed') return { L: L(['bedroom', F1 * 0.72, 'low'], ['closet', H1], ['spa', d, 'wall', 1]), N: N('vanity'), R: R(['bath', bath], ['laundry', d]) };
  return { L: L(['living', F1], ['dining', H1], ['kitchen', d]), N: N('bar'), R: R(['bath', bath], ['pipe', d]) };
}
export const planOf = (floor, fr) => fr.plans?.[floor] || classicPlan(floor, fr);
// 空屋：一整片空地，電梯後面也空著，只有管道間
export const blankPlan = (fr) => ({ L: [{ id: 'a', u: 'empty', z: fr.d, w: 'open' }], N: { id: 'n', u: 'empty' }, R: [{ id: 'r', u: 'empty', z: fr.bath }, { id: 's', u: 'pipe', z: fr.d }] });
export const isBlank = (p) => [...p.L, ...p.R, p.N].every((r) => r.u === 'empty' || r.u === 'pipe' || r.u === 'entry');

// 存檔裡的 plan 不一定是好的：整理成能用的樣子，真的不行就回到原本的格局
export function cleanPlan(p, floor, fr) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.L) || !p.L.length) return null; const seen = new Set(['n']), id = (v, k) => { let s = typeof v === 'string' && /^[a-z]\d?$/.test(v) && !seen.has(v) ? v : ''; for (let i = 0; !s; i++) { const t = 'abcdefghijklmopqrstuvwxyz'[(k + i) % 25] + (i > 24 ? i % 10 : ''); if (!seen.has(t)) s = t; } seen.add(s); return s; }, keep = (r) => ({ ...(typeof r?.n === 'string' && r.n.trim() && { n: r.n.trim().slice(0, 8) }), ...(r?.own && { own: 1 }), ...(Number.isInteger(r?.t) && r.t > 0 && r.t < 1e6 && { t: r.t }), ...(r?.u === 'empty' && typeof r.was === 'string' && Object.hasOwn(USES, r.was) && { was: r.was }) }); // own：家具是從舊版搬來的，不要自動重擺。t：第幾個加的。was：剛剛空出來的，之前是什麼
  const list = (raw, side, a0) => {
    const ok = usesFor(side, floor), out = []; let a = a0; const l = raw.filter((r) => r && typeof r === 'object').slice(0, MAX[side]);
    l.forEach((r, i) => { const u = ok.includes(r.u) && (r.u !== 'garage' || i === 0) ? r.u : 'empty', last = i === l.length - 1 && u !== 'garage'; let z = last ? fr.d : Number.isFinite(r.z) ? r.z : a + 2; if (!last) { z = u === 'garage' ? garageEnd(fr) : side === 'L' ? snapCut(z, fr) : r2(z); if (z < a + MIN - 0.01 || z > fr.d - MIN + 0.01) { if (z > fr.d - MIN) return; z = side === 'L' ? snapCut(a + MIN + 0.04, fr) : r2(a + MIN); if (z < a + MIN - 0.01) z = r2(fr.lift + 1.05); if (z > fr.d - MIN) return; } } out.push({ id: id(r.id, side === 'L' ? i : 17 + i), u, z: r2(z), ...(side === 'L' && { w: typeof r.w === 'string' && Object.hasOwn(WALLS, r.w) ? r.w : USES[u].w, ...(r.gap && { gap: 1 }) }), ...keep(r) }); a = z; });
    if (out.length) { const e = out[out.length - 1]; if (e.u === 'garage') out.push({ id: id('', out.length), u: 'empty', z: fr.d, w: 'open' }); else e.z = fr.d; } return out;
  };
  const L = list(p.L, 'L', 0), R = list(Array.isArray(p.R) && p.R.length ? p.R : [{ u: 'bath' }], 'R', fr.lift), n = p.N?.u; if (!L.length || !R.length) return null;
  const u = floor === 'garage' ? 'entry' : typeof n === 'string' && Object.hasOwn(USES, n) && USES[n].at.includes('N') ? n : 'empty'; return { L, N: { id: 'n', u, ...keep({ ...p.N, u }) }, R };
}

// 第 i 間和第 i + 1 間中間實際上是哪一種牆：兩間要的不一樣，就用比較實的那種。關得起來的那間說了算
export const between = (l, i) => { const A = l[i], B = l[i + 1]; if (A.u === 'garage') return 'wall'; return [A, B].filter((r) => shut(A) === shut(B) || shut(r)).map((r) => r.w).sort((p, q) => LEVEL_OF[q] - LEVEL_OF[p])[0]; };
export const softer = (a, b) => LEVEL_OF[a] < LEVEL_OF[b];
const memo = new WeakMap(); // 同一份 plan 只算一次。plan 改了就換新的一份，不在原地修改
export function lay(floor, fr, plan = planOf(floor, fr)) {
  const key = fr.key + floor; let m = memo.get(plan); if (!m) memo.set(plan, (m = {})); return (m[key] ||= make(floor, fr, plan));
}
function make(floor, fr, plan) {
  const { f, w, d, nook, stair, lift } = fr, car = plan.L[0].u === 'garage', cx = r2(f - (car ? 1.25 : 1.1)), first = floor === 'garage', zS = r2(first ? nook - 1.05 : Math.max(0, nook - 2.06)), zB = r2(lift + 1.05), g = (stair + lift) / 2, n = plan.L.length, walls = [], put = (axis) => (at, a, b, open = [], o = {}) => b - a > 0.02 && walls.push({ axis, at: r2(at), a: r2(a), b: r2(b), open, ...o }), X = put('x'), Z = put('z');
  // 左邊每一間：關起來的房間，要讓出一條走道通到樓梯和衛浴。二樓以上多留 1 公尺：排到頂樓時，往屋頂的樓梯會佔掉一段，窗邊那個角落還是走得進去
  let a = 0; const L = plan.L.map((r, i) => {
    const b = i === n - 1 ? d : r.z, s = shut(r), back = plan.L[i + 1]?.u === 'power' && i === n - 2 && r.u === 'server', o = { ...r, side: 'L', a, b, shut: s, c: null }; // 電力間就在機房後面：從機房走進去。機房旁邊有走道通到底的時候，就從走道進去
    if (car && !i) o.c = [0, b]; else if (s) { const lo = i ? a : b > zS + 0.01 ? Math.max(0, Math.min(zS, r2(b - 1.15))) : null, hi = i < n - 1 && !(back && a >= g) ? b : zB > a + 0.01 ? zB : null, c = b <= g ? [lo, b] : a >= g ? [a, hi] : [lo, hi]; if (c[0] != null && c[1] != null) o.c = c; }
    if (i && plan.L[i - 1].u === 'server' && r.u === 'power' && i === n - 1 && (plan.L[i - 2]?.z ?? 0) >= g) { o.via = plan.L[i - 1].id; o.c = null; o.shut = true; }
    a = b; return o;
  });
  for (const r of L) { // 房間的形狀：box 是每一塊完整的長方形，main 是最大那塊，走道不算在裡面
    const { c } = r; r.box = c ? [[0, r.a, cx, r.b], ...(c[0] > r.a + 0.3 ? [[0, r.a, f, c[0]]] : []), ...(c[1] < r.b - 0.3 ? [[0, c[1], f, r.b]] : [])] : [[0, r.a, f, r.b]]; r.main = r.box[0];
    r.cells = c ? [[0, r.a, cx, r.b], ...(c[0] > r.a + 0.01 ? [[cx, r.a, f, c[0]]] : []), ...(c[1] < r.b - 0.01 ? [[cx, c[1], f, r.b]] : [])] : [[0, r.a, f, r.b]]; // 不重疊的小塊，鋪地板用
  }
  const door = (a1, b1, end, to, o) => ({ a: r2(a1), b: r2(b1), kind: 'door', swing: { end, to }, ...o }), pane = (a1, b1) => (b1 - a1 > 0.45 ? [{ a: r2(a1), b: r2(b1), sill: 0.08, head: 2.6, kind: 'glass' }] : []), tint = (r) => (r.u === 'server' || r.via ? { color: '#3a4749' } : {});
  // 房間之間的牆
  for (let i = 0; i < n - 1; i++) {
    const A = L[i], B = L[i + 1], z = A.b, runs = (!A.shut || (A.c && A.c[1] >= z - 0.01)) && (!B.shut || (B.c && B.c[0] <= z + 0.01)); const k = between(plan.L, i);
    if (!A.shut && !B.shut) { if (k === 'low') X(z, 0.35, f - 1.25, [], { t: 0.16, low: 1.7 }); else if (k !== 'open') X(z, 0, f, [...(k === 'glass' ? [{ a: 0.3, b: r2(f - 1.3), sill: 0.1, head: 2.5, kind: 'glass' }] : []), { a: r2(f - 1.15), b: r2(f - 0.25), sill: 0, head: 2.4, kind: 'gap' }]); continue; }
    if (runs) { X(z, 0, cx, k === 'glass' ? pane(0.15, cx - 0.15) : []); continue; }
    const own = B.via || (B.shut && !(B.c && B.c[0] <= z + 0.01)) ? B : A, o = door(f - 1.02, f - 0.1, 'b', own === B ? 1 : -1, tint(own)); X(z, 0, f, [...(k === 'glass' ? pane(0.15, f - 1.2) : []), o]); own.door = { axis: 'x', at: z, a: o.a, b: o.b, to: own === B ? 1 : -1 };
  }
  // 走道旁邊的牆和門，走道盡頭收掉
  for (const r of L) {
    if (!r.c) { if (r.shut && r === L[0]) Z(f, 0, r.b); continue; } const [c0, c1] = r.c, D = 0.85, glass = r.w === 'glass';
    if (car && r === L[0]) { Z(cx, 0, r.b, [{ a: 0.3, b: r2(r.b - 1.1), sill: 0.1, head: 2.5, kind: 'glass' }, { a: r2(r.b - 1), b: r2(r.b - 0.15), kind: 'door' }]); r.door = { axis: 'z', at: cx, a: r2(r.b - 1), b: r2(r.b - 0.15), to: -1 }; continue; }
    const [u, end] = r.b <= g ? [c1 - 0.2 - D, 'b'] : r.a >= g ? [c0 + 0.2, 'a'] : [Math.min(c1 - 0.2 - D, Math.max(c0 + 0.2, g - D / 2)), 'a'], o = door(u, u + D, end, -1, tint(r)); Z(cx, c0, c1, [...(glass ? pane(c0 + 0.12, o.a - 0.12) : []), o, ...(glass ? pane(o.b + 0.12, c1 - 0.12) : [])]); r.door = { axis: 'z', at: cx, a: o.a, b: o.b, to: -1 };
    if (c0 > r.a + 0.01) X(c0, cx, f); if (c1 < r.b - 0.01) X(c1, cx, f); if (r === L[0]) Z(f, 0, c0);
  }
  // 樓梯旁邊：矮牆；客廳在旁邊就做滿，才有地方掛電視
  const tv = L.some((r) => !r.shut && ['living', 'ktv', 'cinema'].includes(r.u) && Math.min(r.b, stair) - Math.max(r.a, nook) > 2.5); Z(f, nook, stair, [], tv ? {} : { low: 1.1, t: 0.1 });
  // 電梯後面那一條。第一間的門永遠在走道上；後面幾間從旁邊的房間進去，管道間從前一間進去
  let y = lift; const R = plan.R.map((r, i) => { const o = { ...r, side: 'R', a: y, b: i === plan.R.length - 1 ? d : r.z, w: 'wall', shut: true, c: null }; o.box = o.cells = [[f, o.a, w, o.b]]; o.main = o.box[0]; y = o.b; return o; }); X(lift, f, w);
  R.forEach((r, i) => {
    let at = null, host = null; if (!i) at = lift + 0.12; else if (r.u !== 'pipe') { const spots = []; for (let t = r.a + 0.12; t + 0.78 <= r.b - 0.08; t += 0.1) { const h = L.find((q) => q.a <= t - 0.08 && q.b >= t + 0.86), c = h?.c; if (h && !(c && c[1] > t - 0.1 && c[1] < t + 0.9)) spots.push([h, t, !h.shut || (c && c[1] >= t + 0.9)]); } const s = spots.find((x) => x[2]) || (['laundry', 'storage', 'power'].includes(r.u) ? null : spots[0]); if (s) { at = s[1]; if (!s[2]) host = s[0]; } }
    if (at == null && i) { X(r.a, f, w, [door(f + 1.45, w - 0.13, 'b', 1)]); r.via = R[i - 1].id; r.door = { axis: 'x', at: r.a, a: r2(f + 1.45), b: r2(w - 0.13), to: 1 }; Z(f, r.a, r.b); }
    else { if (i) X(r.a, f, w); const o = door(at, at + (i ? 0.78 : 0.8), 'a', 1); Z(f, r.a, r.b, [o]); r.door = { axis: 'z', at: f, a: o.a, b: o.b, to: 1 }; if (host) r.in = host.id; }
  });
  let sp = 0; L.forEach((r, i) => { const p = L[i - 1]; if (p && (p.shut || r.shut || Math.max(LEVEL_OF[p.w], LEVEL_OF[r.w]) > 1)) sp++; r.sp = sp; }); R.forEach((r, i) => { r.sp = 10 + i; }); // sp 一樣的就是同一個空間，中間沒有隔開
  const N = { ...plan.N, sp: L[0].shut ? 9 : 0, side: 'N', a: 0, b: nook, w: 'open', shut: false, c: null, box: [[f, 0, w, nook]], cells: [[f, 0, w, nook]], main: [f, 0, w, nook] };
  // 地板：走道跟著大廳走
  const lane = L.filter((r) => r.c).map((r) => [cx, r.c[0], f, r.c[1]]), raw = isBlank(plan), kind = (r) => r.fl || (first && ['hall', 'empty'].includes(r.u) ? 'stone' : USES[r.u].fl), floors = [...L.flatMap((r) => r.cells.map((q) => [q, kind(r), r])), ...lane.map((q) => [q, first ? 'stone' : 'main', null]), [first ? [f, 0, w, lift] : [f, 0, w, nook], first ? 'stone' : kind(N), N], ...R.map((r) => [r.main, kind(r), r])];
  const hall = { id: 'hall', n: '走道和樓梯', side: 'H', main: [f, nook, w, lift], cells: [...lane, ...(first ? [[f, nook, w, lift]] : [])] }; // 不算一間，裝潢的時候可以自己挑地板和牆。樓上的樓梯口沒有地板
  return { floor, L, N, R, all: [...L, N, ...R], hall, walls, lane, cx, floors, raw, skin: windows(floor, fr, L, R, car, raw) };
}
// 外牆的窗：臨街和後院看最靠近的那一間要多大，左牆一間一扇，右牆只能用玻璃磚
function windows(floor, fr, L, R, car, raw) { // raw：整層還空著，窗戶開到最大
  const { f, w, d, nook } = fr, first = floor === 'garage', A = L[0], B = L[L.length - 1], size = (r) => (raw && r.side === 'L' ? 3 : USES[r.u].win), front = [], back = [], left = [], right = [{ a: nook + 0.5, b: nook + 2.7, sill: 0.9, head: 2.7, kind: 'block' }];
  if (car) front.push({ a: 0.12, b: f - 1.32, sill: 0, head: 2.6, kind: 'gap' }, { a: f - 1.1, b: f - 0.15, sill: 0.4, head: 2.6, kind: 'window' }); else front.push([{ a: 0.9, b: f - 0.9, sill: 2, head: 2.7, kind: 'window' }, { a: 0.8, b: f - 0.8, sill: 1.9, head: 2.7, kind: 'window' }, { a: 0.4, b: f - 0.4, sill: 0.8, head: 2.7, kind: 'window' }, { a: 0.3, b: f - 0.3, sill: first ? 0.3 : 0.02, head: first ? 2.6 : 2.8, kind: 'glass' }][size(A)]); if (A.c && A.c[0] < 0.2 && !car) { const o = front.pop(), m = r2(f - 1.1); front.push({ ...o, b: r2(m - 0.2) }, { ...o, a: r2(m + 0.2), b: r2(f - 0.2) }); }
  front.push(...(first ? [{ a: f + 0.35, b: f + 1.4, sill: 0, head: 2.5, kind: 'door', swing: { end: 'b', to: 1 } }, { a: f + 1.5, b: w - 0.3, sill: 0.2, head: 2.5, kind: 'window' }] : [{ a: f + 0.35, b: w - 0.35, sill: 0.45, head: 2.7, kind: 'window' }]));
  if (!(car && L.length === 1)) { const k = [null, { a: f - 1.5, b: f - 0.6, sill: 2.1, head: 2.7, kind: 'window' }, { a: 0.6, b: f - 0.6, sill: 0.95, head: 2.6, kind: 'window' }, { a: 0.4, b: f - 0.4, sill: first ? 0.02 : 0.35, head: 2.7, kind: 'glass', ...(first && { slide: 1 }) }][size(B)]; if (k) back.push(k); }
  for (const r of L) { const m = (r.a + r.b) / 2, h = Math.min(1.1, (r.b - r.a) / 2 - 0.45), k = size(r); if (r.u !== 'garage' && k && h > 0.3) left.push({ a: r2(m - h), b: r2(m + h), sill: k > 1 ? 1.1 : 1.9, head: 2.5 }); }
  for (const r of R) if (size(r)) { const m = (r.a + r.b) / 2; right.push({ a: r2(m - 0.4), b: r2(m + 0.4), sill: 1.6, head: 2.3, kind: 'block' }); }
  return { front, back, left, right };
}
export const roomAt = (lo, x, z) => lo.all.find((r) => r.cells.some(([a, b, c, e]) => x >= a && x <= c && z >= b && z <= e)) || null;
export const spotsOf = (lo) => [...lo.all, lo.hall]; // 可以挑地板和牆的每一塊
export const roomName = (r) => r.n || USES[r.u].n;
export const areaIn = (r) => r.cells.reduce((s, [a, b, c, e]) => s + (c - a) * (e - b), 0);
