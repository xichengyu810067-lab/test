// 院子裡的活動：你擺了什麼就玩什麼；什麼都沒擺，也有風箏、泡泡和跳房子。純計算：人在哪、什麼姿勢、球飛到哪，全是時間的函數，前後拉都對得上。東西怎麼畫在 yardplay.js。
import { ITEMS } from './catalog.js';
import { spin } from './nav.js';
import { rail, RAIL, USE_YARD } from './yarduse.js';
import { SOIL, soilOf } from './yard.js';

const { sin, cos, abs, PI, hypot, floor: down, min, max, sign } = Math, TAU = PI * 2, D2R = PI / 180, W = -PI / 2; // W：面向鏡頭
export const unit = (v) => min(1, max(0, v)), ease = (v) => { const q = unit(v); return q * q * (3 - 2 * q); }, mix = (a, b, k) => a + (b - a) * k, lerp = (a, b, k) => a.map((v, n) => mix(v, b[n], k));
export const arc = (a, b, q, h) => { const p = lerp(a, b, q); p[1] += 4 * h * q * (1 - q); return p; }; // 拋物線：從 a 到 b，中間高出 h
export const ahead = ([x, z], r, f, s = 0) => [x + sin(r) * f + cos(r) * s, z + cos(r) * f - sin(r) * s]; // 面向 r 的人，往前 f、往右手邊 s
const lift = (p, y) => [p[0], y, p[1]], bump = (c, at, w) => { const q = max(0, 1 - abs(c - at) / w); return q * q * (3 - 2 * q); }, apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
const inside = (i, x, z) => { const a = i.r * D2R, X = x - i.x, Z = z - i.z; return [X * cos(a) - Z * sin(a), X * sin(a) + Z * cos(a)]; }; // 房子的座標換回家具自己的
// 一連串的動作：[第幾秒開始, 姿勢]。換姿勢的時候補 0.22 秒。loop：一輪幾秒，第二輪開始才有「上一個姿勢」可以接
export function flow(c, keys, loop = 0) {
  let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= c) i++; const get = (j, t) => { const p = keys[j][1]; return typeof p === 'function' ? p(t - keys[j][0]) : typeof p === 'string' ? { name: p } : p; }, q = (c - keys[i][0]) / 0.22, prev = i ? i - 1 : loop ? keys.length - 1 : -1;
  return q < 1 && prev >= 0 ? { pose: get(i, c), was: get(prev, prev > i ? c + loop : c), mix: max(0, q) } : { pose: get(i, c) };
}

// ---------- 找地方 ----------
export const asked = (d) => { const [a = '', k = '', ...id] = (d.wish || '').split('_'); return [a, k, id.join('_')]; }; // 指定今天要做哪一樣：[哪一件行程, 哪一種活動, 用哪一件東西]，像 play_hoop_hoop-1
const first = (d) => { const id = asked(d)[2]; return (a, b) => (id ? (b.i.id === id) - (a.i.id === id) : 0) || a.far - b.far; };
export function have(d, t) { d.got ||= {}; return (d.got[t] ||= d.yard(t).map((o) => ({ ...o, far: min(...d.exits().map((e) => apart(e.out, [o.i.x, o.i.z]))) })).sort(first(d))); } // 院子裡走得到的這一種，指定的那一件排最前面，再來是離門口近的
const paved = (d, x, z) => z < 0 && abs(x - d.fr.f - 0.9) < 0.75; // 走到大門的那一排石板
function field(d) { // 院子每一格離最近的東西多遠：往右下掃一遍，再往左上掃一遍。石板路也算，才不會在上面鋪墊子、畫格子
  if (d.open) return d.open; const nav = d.nav('yard'), S = 0.25, [x0, z0, x1, z1] = d.lot, nx = down((x1 - x0) / S) + 1, nz = down((z1 - z0) / S) + 1, A = new Float32Array(nx * nz), at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? 0 : A[j * nx + i]), q = S * 1.414;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) A[j * nx + i] = nav.cost(x0 + i * S, z0 + j * S) < 45 && !paved(d, x0 + i * S, z0 + j * S) ? min(x0 + i * S - nav.rim[0], z0 + j * S - nav.rim[1], nav.rim[2] - x0 - i * S, nav.rim[3] - z0 - j * S, at(i - 1, j) + S, at(i, j - 1) + S, at(i - 1, j - 1) + q, at(i + 1, j - 1) + q) : 0;
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) A[j * nx + i] = min(A[j * nx + i], at(i + 1, j) + S, at(i, j + 1) + S, at(i + 1, j + 1) + q, at(i - 1, j + 1) + q); return (d.open = { S, x0, z0, nx, nz, A });
}
const zone = (d, z) => (z < 0 ? 'f' : z > d.fr.d ? 'b' : 's');
const soft = (d, z) => !!SOIL[soilOf(d.D)[zone(d, z)]]?.soft; // 這一塊是草地、沙地，還是石板
export function place(d, want, least = 0.55, lawn = 0) { // 院子裡一塊空地：半徑最好有 want，離門口近一點。[x, z]，r：實際空多大。lawn：比較想要軟的（正）還是硬的（負）地面
  const F = field(d), nav = d.nav('yard'), E = d.exits().map((e) => e.out), T = (d.crowns ||= d.things('yard').filter((i) => TRUNK[i.t]).map((i) => [i.x, i.z, ITEMS[i.t].s[0] / 2 + 0.3])); let b = null; for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) { const r = F.A[j * F.nx + i]; if (r < least) continue; const p = [F.x0 + i * F.S, F.z0 + j * F.S], s = min(r, want) * 3 - min(...E.map((e) => apart(e, p))) * 0.17 - (zone(d, p[1]) === 's' ? 0.8 : 0) + (soft(d, p[1]) ? lawn : -lawn) - T.reduce((m, [x, z, R]) => m + 1.6 * max(0, 1 - hypot(p[0] - x, p[1] - z) / R), 0); if ((!b || s > b.s) && nav.open(p)) b = { p, r, s, z: zone(d, p[1]) }; } return b; // 盡量不要站在樹冠底下，臉才不會被葉子遮住
}
function strip(d, wide, L, lawn = 0) { // 一條空的地：寬 wide、長 L。順著 z 的先，鏡頭從旁邊才拍得到整條。[這一頭, 那一頭]
  const nav = d.nav('yard'), [x0, z0, x1, z1] = d.lot, E = d.exits().map((e) => e.out), S = 0.3, n = Math.ceil(L / S), side = Array.from({ length: Math.ceil(wide / S) + 1 }, (_, k, m = Math.ceil(wide / S)) => (k / m - 0.5) * wide); let b = null;
  for (const [ux, uz] of [[0, 1], [1, 0]]) { for (let x = x0 + 0.3; x + ux * L <= x1 - 0.3; x += S) for (let z = z0 + 0.3; z + uz * L <= z1 - 0.3; z += S) { const s = min(...E.map((e) => apart(e, [x + (ux * L) / 2, z + (uz * L) / 2]))) - (soft(d, z) ? lawn : -lawn); if (b && s >= b.s) continue; let ok = nav.open([x, z]); for (let k = 0; ok && k <= n; k++) for (const v of side) { const X = x + ((ux * L) / n) * k + uz * v, Z = z + ((uz * L) / n) * k + ux * v; if (nav.cost(X, Z) > 1.35 || paved(d, X, Z)) { ok = false; break; } } if (ok) b = { s, a: [x, z], b: [x + ux * L, z + uz * L] }; } if (b) break; }
  if (!b) return null; const near = (p) => min(...E.map((e) => apart(e, p))); return near(b.a) <= near(b.b) ? [b.a, b.b] : [b.b, b.a];
}
const stand = (p, r = W, o = {}) => ({ f: 'yard', s: p, y: 0, h: 0, r, ...o });
const turn = (d, p) => (zone(d, p[1]) === 'b' ? 0 : PI); // 面向外面：前院朝馬路，後院朝後面。鏡頭拍得到側臉

// ---------- 會重複用到的玩具 ----------
const water = (P, R, h = 0.5, w = 0.24) => ({ kind: 'drops', look: 'water', n: 48, T: 0.34, h: 0, wide: 0.17, from: (u) => lift(ahead(P, R, 0.78, 0.19 + 0.15 * sin(u * 1.1)), 0.87), to: (u) => lift(ahead(P, R, 1, 0.21 + w * sin(u * 1.1)), h) }); // 澆花的水：從壺嘴出來，跟著手左右灑
const clip = (P, R, tint, h = 1.05) => ({ kind: 'drops', look: 'leaf', tint, n: 9, T: 0.9, h: 0.12, wide: 0.5, from: (u) => lift(ahead(P, R, 0.55, 0.3 * sin(u * 0.9)), h), to: (u) => lift(ahead(P, R, 0.42, 0.3 * sin(u * 0.9)), 0.03) }); // 剪下來的葉子
const LEAF = { shade: ['#8fb95e', '#b7a045', '#7fae5a'], bigtree: ['#8fb95e', '#c49a3f', '#7fae5a'], maple: ['#e2572b', '#d9402a', '#f08a3c'], cherry: ['#f9c4d2', '#f7aebf', '#fde3ea'], frangi: ['#fff6e2', '#ffe9a8', '#8fb95e'] };

function raking(d, at, i) { // 掃落葉：站在樹下，往旁邊空的那一邊掃
  const nav = d.nav('yard'), P = at.s, R = [1.35, -1.35, 2.1, -2.1, 0].map((a) => at.r + a).sort((a, b) => nav.cost(...ahead(P, a, 1.05)) + abs(sin(a - W)) * 0 - nav.cost(...ahead(P, b, 1.05)))[0], p = ahead(P, R, 0.98, -0.02), away = turn(d, P);
  return { at: { ...at, r: R }, pose: 'rake', prop: 'rake', beats: [[0.72, { pose: 'gasp', prop: null }]], toys: [{ kind: 'pile', p, tint: LEAF[i.t], grow: (u, k) => ease(k / 0.62), gust: (u, k) => unit((k - 0.68) / 0.32), dir: [sin(away) * 2.6 + 0.8, cos(away) * 2.6], pre: 'go' }] };
}
const RIGHT = { f: [-0.41, 0.91], b: [0.3, 0.955], s: [-0.124, 0.992] }; // 跟著走的鏡頭看過去，畫面右邊是房子的哪個方向
function aside(d, at, i) { // 人剛好擋在鏡頭和它中間的話，繞到旁邊一點，兩個都拍得到
  const nav = d.nav('yard'), [ex, ez] = RIGHT[zone(d, at.s[1])], off = (p) => abs((i.x - p[0]) * ex + (i.z - p[1]) * ez), x = at.s[0] - i.x, z = at.s[1] - i.z; if (at.p || x * ez - z * ex > 0 || off(at.s) > 0.45) return at;
  for (const a of [1, -1, 1.25, -1.25, 0.7, -0.7]) { const p = [i.x + x * cos(a) + z * sin(a), i.z - x * sin(a) + z * cos(a)]; if (off(p) > 0.45 && nav.open(p) && nav.link(p, at.s)) return { ...at, s: p, r: Math.atan2(i.x - p[0], i.z - p[1]) }; } return at;
}
const local = (at, [x, y, z]) => { const [px, pz] = at.p || at.s, a = x - px, b = z - pz, c = cos(at.r), s = sin(at.r); return [a * c - b * s, y - (at.y || 0), a * s + b * c]; }; // 房子裡的一點，從小人自己看是哪裡
const tilted = ([x, y, z], { rx = 0, rz = 0, y: up = 0 } = {}, [a, b, c] = [0, 0, 0]) => { const X = (x - a) * cos(rz) - (y - b) * sin(rz), Y = (x - a) * sin(rz) + (y - b) * cos(rz), Z = z - c; return [a + X, b + Y * cos(rx) - Z * sin(rx) + up, c + Y * sin(rx) + Z * cos(rx)]; }; // 東西自己在晃：它上面的這一點晃到哪裡。最後一個是轉軸
function holding(at, i, pts, move = () => ({}), axis) { // 兩隻手抓著它的這兩點，它晃手就跟著晃。u → [左手, 右手]
  const to = (p) => { const [x, z] = spin(i, p[0], p[2]); return local(at, [x, p[1], z]); }, L = [...pts].sort((a, b) => to(a)[0] - to(b)[0]); return (u) => L.map((p) => to(tilted(p, move(u), axis)));
}
const beside = (at, [x, z]) => ({ ...at, p: null, y: 0, h: 0, r: Math.atan2(x - at.s[0], z - at.s[1]) }); // 站在旁邊，面向它，不坐上去
function scrub(d, at, i) { // 洗車：泡泡從他站的這一邊長出來，再長到車頂和另一邊
  const [w, l, tall] = ITEMS[i.t].s, [x, z] = inside(i, ...at.s), q = [min(w / 2, max(-w / 2, x)), min(l / 2, max(-l / 2, z))], n = hypot(x - q[0], z - q[1]) || 1, N = [(x - q[0]) / n, (z - q[1]) / n], H = min(1.05, tall * 0.72);
  return { at: beside(at, spin(i, ...q)), pose: 'wipe', prop: 'sponge', toys: [{ kind: 'suds', i, list: Array.from({ length: w > 1.2 ? 40 : 18 }, (_, k) => { const v = (((k * 7) % 16) / 15 - 0.5) * 1.5, h = H * (0.42 + 0.58 * ((k * 5) % 16) / 15), far = k >= 16 && k % 2 && abs(N[0]) > 0.7 ? -1 : 1, top = k >= 16 && far > 0, d = top ? -0.12 - 0.75 * ((k * 5) % 13) / 12 : 0.5, u = top ? v * 0.5 : v; return [[far * (q[0] + N[0] * d) - N[1] * u, top ? tall + 0.5 : h, q[1] + N[1] * d + N[0] * u], top ? [0, -1, 0] : [-far * N[0], 0, -N[1]], 0.05 + 0.055 * ((k * 3) % 5) / 4]; }) }] }; // 每一顆：[從哪裡, 往哪個方向碰到車身就黏在那裡, 多大]，都是車子自己的座標
}
function mower(d, at, i) { // 割草機器人自己出去繞一趟。挑人不在的那一邊開
  const nav = d.nav('yard'), me = inside(i, ...at.s), shy = Math.atan2(me[0], me[1]), free = (a) => { let L = 0; while (L < 3 && nav.cost(...spin(i, sin(a) * (L + 0.8), cos(a) * (L + 0.8))) < 45) L += 0.1; return L; }, [a, L] = Array.from({ length: 12 }, (_, k) => (k * PI) / 6).filter((v) => cos(v - shy) < 0.6).map((v) => [v > PI ? v - TAU : v, free(v)]).sort((p, q) => q[1] - p[1])[0];
  return { pose: 'look', bits: [{ i, name: 'body', at: (u, k) => { const go = ease((k - 0.1) / 0.36), home = ease((k - 0.56) / 0.34), s = L * (go - home); return { p: [sin(a) * s, 0, cos(a) * s], ry: a * ease(k / 0.1) + PI * ease((k - 0.46) / 0.1) + (PI - a) * ease((k - 0.9) / 0.1) }; } }], toys: [{ kind: 'drops', look: 'leaf', tint: ['#7fae5a', '#9cc56a'], n: 14, T: 0.5, h: 0.2, wide: 0.3, from: (u, k) => { const s = L * (ease((k - 0.1) / 0.36) - ease((k - 0.56) / 0.34)); return lift(spin(i, sin(a) * s, cos(a) * s), 0.06); }, to: (u, k) => { const s = L * (ease((k - 0.1) / 0.36) - ease((k - 0.56) / 0.34)); return lift(spin(i, sin(a) * s, cos(a) * s), 0.02); } }] };
}

// ---------- 早上：照顧院子 ----------
// 每一種：name 行程的名字、say 幾組台詞輪著說、of 這幾種東西都算、do 怎麼做
const CHORES = {
  mailbox: { name: '拿信', say: [['一封廣告，一封也是廣告。', '信箱比我有人緣。'], ['明信片，寄件人是我。', '我比它早到。'], ['信箱裡住了一隻蜘蛛。', '牠先來的，不要吵牠。']], do: () => ({ pose: 'tap', beats: [[0.3, { pose: 'letter', prop: 'letter' }]] }) },
  planter: { name: '澆花', turn: 1, say: [['跟它說早安。', '它動了一下，應該是風。'], ['一人一杯，不要搶。', '最小那棵喝最多。']], do: (d, { s, r }) => ({ pose: 'pour', prop: 'can', hat: 1, sync: 1, toys: [water(s, r, 0.62)] }) },
  flowerbed: { name: '澆花', say: [['彩虹三秒鐘，免費。'], ['蜜蜂先到了。', '牠上早班。']], do: (d, { s, r }, i) => ({ pose: 'pour', prop: 'can', hat: 1, sync: 1, toys: [water(s, r, 0.4, 0.36), { kind: 'rainbow', p: lift(ahead(s, r, 0.95), 0.35) }, { kind: 'flutter', look: 'bee', n: 2, p: lift([i.x, i.z], 0.75) }] }) },
  veggie: { name: '巡菜園', say: [['高麗菜又胖了。', '它是故意的。'], ['蝸牛排第一個吃。', '牠走了一個晚上。']], do: (d, { s, r }, i) => ({ pose: 'crouch', hat: 1, sync: 1, beats: [[0.45, { pose: 'pour', prop: 'can' }]], toys: [{ ...water(s, r, 0.45), since: 0.5 }, { kind: 'flutter', look: 'white', n: 2, p: lift([i.x, i.z], 0.85) }] }) },
  fruit: { name: '採芒果', say: [['採到一顆。', '還有三顆在跟我比耐心。'], ['芒果說它還沒準備好。', '我說我準備好了。']], do: () => ({ pose: 'reach', hat: 1, beats: [[0.5, { pose: 'look', prop: 'fruit' }]] }) },
  greenhouse: { name: '顧溫室', say: [['溫室裡三十度。', '番茄很開心，我先出去。'], ['外面還沒醒。', '裡面已經夏天了。']], do: (d, { p, r }) => ({ pose: 'pour', prop: 'can', sync: 1, toys: [water(p, r, 0.6)] }) },
  topiary: { name: '修兔子', turn: 1, say: [['修一下耳朵。', '左邊修多了，右邊也修一點。'], ['兔子說牠要剪短一點。', '⋯⋯好像太短了。']], do: (d, { s, r }) => ({ pose: 'snip', prop: 'shears', hat: 1, toys: [clip(s, r, ['#5f9a4a', '#7fb35a'], 1.15)] }) },
  hedge: { name: '修綠籬', say: [['遠看是直的。', '近看不要看。']], do: (d, { s, r }) => ({ pose: 'snip', prop: 'shears', hat: 1, toys: [clip(s, r, ['#5f9a4a', '#7fb35a'], 1.2)] }) },
  bush: { name: '修樹叢', turn: 1, say: [['修成一顆球。', '本來就是球。']], do: (d, { s, r }) => ({ pose: 'snip', prop: 'shears', hat: 1, toys: [clip(s, r, ['#5f9a4a', '#7fb35a'], 0.95)] }) },
  pine: { name: '修松樹', say: [['大師說要留白。', '我剪太多，現在很白。']], do: (d, { s, r }) => ({ pose: 'snip', prop: 'shears', hat: 1, toys: [clip(s, r, ['#3f7a4a', '#5f9a4a'], 1.2)] }) },
  bamboo: { name: '聽竹子', say: [['竹子在說話。', '內容都是沙沙沙。']], do: () => ({ pose: 'look' }) },
  rake: { name: '掃落葉', of: ['shade', 'bigtree', 'maple', 'frangi'], say: [['掃成一堆。', '風：謝謝，我再來一次。'], ['掃完了。', '樹：等一下，還有。']], do: raking },
  cherry: { name: '掃花瓣', say: [['掃成一堆，好漂亮。', '⋯⋯好，不用掃了。']], do: raking },
  palm: { name: '看椰子', say: [['不要站在正下方。', '它很重，它自己知道。']], do: () => ({ pose: 'point', hat: 1 }) },
  koi: { name: '餵魚', turn: 1, say: [['一喊吃飯，全部都到。', '比開會準時。'], ['最胖那隻吃兩次。', '牠以為我不知道。']], do: (d, { s, r }, i) => ({ pose: 'sow', toys: [{ kind: 'drops', look: 'grain', n: 12, T: 0.62, h: 0.32, wide: 0.3, from: () => lift(ahead(s, r, 0.45, 0.3), 1.05), to: () => lift(ahead(s, r, 1.12), 0.12) }, { kind: 'koi', i, p: lift(ahead(s, r, 1.12), 0.122) }] }) },
  coop: { name: '撿雞蛋', say: [['今天兩顆蛋。', '明天的早餐有了。'], ['雞看著我。', '我看著蛋。']], do: (d, at, i) => ({ pose: 'crouch', beats: [[0.5, { prop: 'egg' }]], bits: [{ i, name: 'hen', at: (u) => ({ rx: 0.55 * max(0, sin(u * 7)) * (sin(u * 1.3) > -0.2) }) }] }) },
  catrun: { name: '看貓', say: [['貓在曬太陽。', '我在曬貓。']], do: () => ({ pose: 'crouch' }) },
  doghouse: { name: '看狗屋', say: [['狗屋好了。', '狗還在面試。']], do: () => ({ pose: 'crouch' }) },
  shrine: { name: '拜土地公', say: [['報告土地公，今天也在家。', '祂說祂也是。']], do: (d, at, i) => ({ pose: 'pray', toys: [{ kind: 'puff', look: 'incense', p: lift(spin(i, 0, 0.31), 0.72) }] }) },
  flagpole: { name: '升旗', say: [['升旗典禮，全員到齊。', '全員一位。解散。']], do: (d, at, i) => ({ pose: 'hoist', grip: (u) => [-1, 1].map((s) => [0.02 * s, 1.3 + 0.2 * s * sin(u * 4.4), 0.4]), beats: [[0.62, { pose: 'salute', grip: null }]], bits: [{ i, name: 'flag', pre: 'day', at: (u, k) => ({ p: [0, -3.55 * (1 - ease(k / 0.6)), 0] }) }] }) },
  robotmower: { name: '割草', say: [['它上班，我監工。', '它沒打卡，但很準時。'], ['全家最勤勞的，就是它。', '我負責站著。']], do: mower },
  fountain: { name: '許願', turn: 1, say: [['丟一塊錢，許一個願。', '願望：撈回那一塊錢。']], do: (d, { s, r }, i) => { const a = lift(ahead(s, r, 0.45, 0.24), 1.1), b = [i.x, 0.42, i.z]; return { pose: 'flick', prop: 'coin', beats: [[0.17, { prop: null }], [0.36, { pose: 'pray', prop: null }]], toys: [{ kind: 'ball', look: 'coin', at: (u) => (u < 0.78 || u > 1.5 ? null : { p: arc(a, b, (u - 0.78) / 0.72, 0.75), r: [u * 14, 0, 0] }) }, { kind: 'ripple', p: b, at: 1.5, size: 0.55 }] }; } },
  rockery: { name: '看瀑布', say: [['瀑布很小，很認真。', '一秒都沒有休息。']], do: () => ({ pose: 'look' }) },
  outsink: { name: '洗把臉', say: [['水很冰，人醒了。']], do: () => ({ pose: 'use' }) },
  stonelamp: { name: '擦石燈籠', turn: 1, say: [['擦一擦，沒有精靈。', '再擦一下。']], do: () => ({ pose: 'pet', prop: 'sponge' }) },
  wash: { name: '洗車', of: ['minicar', 'sportscar', 'camper', 'scooter', 'moto', 'golfcart'], say: [['洗車。', '洗完就會下雨。'], ['車比我乾淨。', '輪到我了。']], do: scrub },
  boat: { name: '洗船', say: [['洗船。', '它一直在陸地上，怎麼會髒？']], do: scrub },
  gnome: { name: '巡院子', turn: 1, say: [['昨天明明面向那一邊。', '⋯⋯先不要看他。']], do: (d, { r }, i) => ({ pose: 'look', beats: [[0.55, { pose: 'stand', r: r + PI }]], bits: [{ i, stay: 1, at: (u, k) => ({ ry: -1.1 * ease((k - 0.7) / 0.05) }) }] }) },
  scarecrow: { name: '交班', turn: 1, say: [['辛苦了，站一整晚。', '他說習慣了。']], do: () => ({ pose: 'salute' }) },
  moai: { name: '跟摩艾聊天', turn: 1, say: [['早。', '⋯⋯', '跟他聊天很省力。']], do: () => ({ pose: 'look' }) },
  giantcat: { name: '摸貓', say: [['摸一下肚子。', '牠沒咬我，好貓。']], do: () => ({ pose: 'pet' }) },
  dino: { name: '摸恐龍', how: 'dino:pet', say: [['乖，今天也不要咬人。', '牠很乖，都不動。']], do: (d, at) => at.p && { pose: 'pet', grip: (u) => [null, [0.05 + 0.05 * sin(u * 3), 1.5 + 0.03 * sin(u * 6), 0.36]] } },
  drill: { name: '做早操', of: [], say: [['一二三四，二二三四。', '骨頭的聲音，比廣播大聲。'], ['伸展運動，預備，起。', '⋯⋯好，解散。']], do: (d) => { const q = place(d, 1); return q && { at: stand(q.p, W - 0.35), pose: 'drill' }; } },
};
function make(d, T, k, n, base) { // 把一種活動變成一件行程。擺了好幾個就挑離門口最近的
  const g = T[k], o = g.of ? g.of.map((t) => have(d, t)[0]).filter(Boolean).sort(first(d))[0] : have(d, k)[0], spot = o && d.put(o, g.how), at = spot && g.turn ? aside(d, spot, o.i) : spot, x = g.do(d, at, o?.i, n); if (!x) return null; const { toys = [], bits = [], cam, ...e } = x; if (e.pals) e.pals = e.pals.map((p) => ({ sync: 1, ...p })); // 朋友一起玩的，等大家都到了才開始
  return { secs: 4.6, sync: 1, ...base, name: g.name, at, say: g.say[n % g.say.length], ...e, keep: { key: k, play: { toys, bits, cam } } };
}
const list = (d, T) => Object.keys(T).filter((k) => (T[k].of ? T[k].of.some((t) => have(d, t).length) : have(d, k).length));
const queue = (d, id, L, n) => { const [a, k] = asked(d), Q = L.map((_, j) => L[(n + j) % L.length]); return a === id && L.includes(k) ? [k, ...Q] : Q; }; // 今天輪到哪一樣，後面是做不成的時候換哪一樣。有指定的先做
function turns(d, T, more, base, n = d.n) {
  const L = [...list(d, T), ...more]; for (const k of queue(d, base.id, L, n)) { const e = make(d, T, k, down(n / L.length), base); if (e) { d.care = k; return e; } } return null;
}
export const chore = (d, h) => turns(d, CHORES, ['drill'], { id: 'chore', h, m: 15 });

// ---------- 下午：玩 ----------
const own = (i, [x, y, z]) => { const [a, b] = inside(i, x, z); return [a, y, b]; }; // 房子裡的這一點，在家具自己的座標是哪裡
const SHOT = 3.6;
function shooter(P, r, rim, plan) { // 一個人投籃：運球、出手、進網、彈回來。plan：每一球是投進（0）還是彈框（1）
  const hand = lift(ahead(P, r, 0.42, 0.28), 0.82), up = lift(ahead(P, r, 0.22), 1.98), hole = lift(rim, 3.05), foot = lift(rim, 0.15), lip = lift(ahead(rim, r, -0.27), 3.16), half = lift(lerp(rim, P, 0.5), 0.15), tap = (c) => abs(cos((PI * c) / 0.35));
  const ball = (u) => { const n = down(u / SHOT), c = u - n * SHOT; if (c < 1.05) return [hand[0], mix(0.15, 0.82, tap(c)), hand[2]]; if (c < 1.5) return lerp(hand, up, ease((c - 1.05) / 0.45)); if (plan[n % plan.length]) return c < 2.3 ? arc(up, lip, (c - 1.5) / 0.8, 0.9) : c < 3.05 ? arc(lip, half, (c - 2.3) / 0.75, 0.95) : arc(half, hand, (c - 3.05) / 0.55, 0.3); return c < 2.3 ? arc(up, hole, (c - 1.5) / 0.8, 0.95) : c < 2.85 ? lift(rim, mix(3.05, 0.15, ((c - 2.3) / 0.55) ** 2)) : arc(foot, hand, (c - 2.85) / 0.75, 0.45); };
  const pose = (u) => { const n = down(u / SHOT), miss = plan[n % plan.length]; return flow(u - n * SHOT, [[0, (c) => ({ name: 'dribble', q: tap(c) })], [1.05, (c) => ({ name: 'shoot', q: 0.72 * ease((c - 0.12) / 0.33) + 0.28 * unit((c - 0.45) / 0.2) })], [2.0, 'ready'], [2.36, miss ? 'gasp' : 'cheer'], [3.15, 'ready']], n ? SHOT : 0); }; return { ball, pose };
}
const KICK = 3.3;
const clear = (d, a, b, most = 45) => d.nav('yard').along(a, b)[1] < most; // 這兩點中間沒有東西擋著
function kicker(d, at, i) { // 從哪裡射門：助跑的路上、球到球門之間都要空著。都不行就不踢了
  const nav = d.nav('yard'); for (const s of [at.s, ...USE_YARD.goal.s.map((p) => spin(i, ...p))]) { if (nav.cost(...s) >= 9 || !nav.open(s)) continue; const G = striker(i, s, [1, -1]); if (clear(d, s, G.plant, 9) && clear(d, G.spot, spin(i, inside(i, ...G.spot)[0] * 0.6, 0.62))) return { ...G, s }; } return null;
}
function striker(i, s, plan) { // 射門：助跑、踢、進網，球再慢慢滾回來。plan：每一球踢左邊還是右邊
  const [x, z] = inside(i, ...s), B = [x * 0.5, 0.16, max(1, z - 0.88)], away = Math.atan2(B[0], B[2] - 0.2), side = [cos(away) * 0.1, -sin(away) * 0.1], plant = [B[0] + sin(away) * 0.3 + side[0], B[2] + cos(away) * 0.3 + side[1]], r = i.r * D2R + away + PI, net = plan.map((v) => [0.78 * v, 0.95, -0.12]);
  const ball = (u) => { const n = down(u / KICK), c = u - n * KICK, N = net[n % net.length], low = [N[0], 0.16, N[2] - 0.1]; return c < 1.08 ? B : c < 1.5 ? arc(B, N, (c - 1.08) / 0.42, 0.22) : c < 1.85 ? lerp(N, low, ((c - 1.5) / 0.35) ** 2) : lerp(low, B, ease((c - 1.85) / 1.25)); };
  const run = (u) => { const n = down(u / KICK), c = u - n * KICK, q = c < 0.95 ? ease((c - 0.5) / 0.45) : 1 - ease((c - 2.3) / 0.8), p = spin(i, mix(x, plant[0], q), mix(z, plant[1], q)); return { x: p[0], z: p[1], r, ...flow(c, [[0, 'ready'], [0.5, (t) => ({ name: 'run', t: t * 12 })], [0.93, (t) => ({ name: 'kick', q: unit(t / 0.24) })], [1.5, 'cheer'], [2.3, (t) => ({ name: 'walk', t: -t * 7 })], [3.05, 'ready']], n ? KICK : 0) }; }; return { ball, run, r, plant: spin(i, ...plant), spot: spin(i, B[0], B[2]) };
}
const swung = (u, T, rest, top = 0.62) => { const e = ease(u / 2.4) * ease((T - u) / 1.3); return rest * (1 - e) + top * e * sin((TAU / 2.35) * u); }, SWING = { a: [-0.6, 0.144, 0.48], b: [0.6, 0, 0.5] }; // 鞦韆盪到幾度：慢慢盪高，最後慢慢停。a 是木板、b 是輪胎：[在哪, 沒人盪的時候幾度, 坐多高]
const swinger = (i, side, T, top) => { const [x, rest, h] = SWING[side], L = 1.885 - h, [w, f] = side === 'a' ? [0.25, 0] : [0.21, 0.14], up = 1.16; return { roam: (k, u) => { const a = swung(u, T, rest, top), [X, Z] = spin(i, x, L * sin(a)), grip = [-w, w].map((v) => [v, 1.975 - L * (1 - cos(a)) - up * cos(a) + f * sin(a), (up - L) * sin(a) + f * cos(a)]); return { x: X, z: Z, y: L * (1 - cos(a)), pose: { name: 'swinging', q: a, h, grip } }; }, bits: [{ i, name: side, at: (u) => ({ rx: rest - swung(u, T, rest, top) }) }] }; };
const tipped = (i, side, tau) => (k, u) => { const a = tau(u, k), [X, Z] = spin(i, side * 0.86 * cos(a), 0), y = 0.375 + side * 0.86 * sin(a) + 0.02 - (side < 0 ? 0.2 : 0.63) + (side < 0 ? 0.03 : -0.01); return { x: X, z: Z, y, pose: { name: 'board', q: -side * a, grip: [-0.12, 0.12].map((v) => [v, 0.375 + side * 0.56 * sin(a) + 0.24 * cos(a) - y, 0.3 * cos(a) + side * 0.24 * sin(a)]) } }; }; // 坐在翹翹板的一頭。side：-1 左邊、1 右邊
const LAP = (k) => { const a = 0.16, v = 1 / (1 - a); return RAIL * (k < a ? (v * k * k) / (2 * a) : k > 1 - a ? 1 - (v * (1 - k) ** 2) / (2 * a) : v * (k - a / 2)); }; // 小火車：慢慢開、一路開、慢慢停，剛好繞一圈
const CARS = [['loco', 0.3, 0.26], ['car1', -0.62, 0.2], ['car2', -1.38, 0.2]], railed = (i) => CARS.map(([name, s, d]) => ({ i, name, at: (u, k) => { const [x, z, h] = rail(s + LAP(k), d); return { p: [x, 0, z], ry: h }; } }));
const aboard = (i, s) => (k, u) => { const [x, z, h] = rail(s + LAP(k), 0.2), p = spin(i, x - cos(h) * 0.05, z + sin(h) * 0.05); return { x: p[0], z: p[1], r: i.r * D2R + h + PI / 2, pose: { name: 'kart', h: 0.36, t: LAP(k) } }; };
const smoke = (i) => ({ kind: 'puff', look: 'steam', p: (u, k) => { const [x, z, h] = rail(0.3 + LAP(k), 0.26); return lift(spin(i, x + cos(h) * 0.24, z - sin(h) * 0.24), 0.92); } });

const flying = (d, q) => { const r = turn(d, q.p), way = cos(r) < 0 ? -1 : 1, hand = lift(ahead(q.p, r, 0.4, 0.06), 1.42), rise = (k) => ease(k / 0.2) * ease((1 - k) / 0.12), far = zone(d, q.p[1]) === 's' ? -1.2 : 2.4, sky = (u) => [q.p[0] + far + 0.5 * sin(u * 0.7), 5.1 + 0.32 * sin(u * 1.3), q.p[1] + way * (2.7 + 0.45 * sin(u * 0.53 + 1))]; return { r, way, toy: { kind: 'kite', hand: () => hand, at: (u, k) => lerp(hand, sky(u), rise(k)) } }; };
function juggle(P, r) { // 踢毽子：三下，漏一下，撿起來再踢
  const foot = lift(ahead(P, r, 0.32, 0.22), 0.27), hand = lift(ahead(P, r, 0.32, 0.24), 1.05), floor = lift(ahead(P, r, 0.52, 0.34), 0.05), K = [0.55, 1.45, 2.35, 5.0, 5.9, 6.8], leg = (c) => max(...K.map((t) => bump(c, t, 0.3)));
  const at = (u) => { if (u < 0.55) return arc(hand, foot, u / 0.55, 0.12); for (const [a, b] of [[0.55, 1.45], [1.45, 2.35], [5.0, 5.9], [5.9, 6.8]]) if (u < b && u >= a) return arc(foot, foot, (u - a) / 0.9, 1.15); if (u < 3.15) return arc(foot, floor, (u - 2.35) / 0.8, 1.1); if (u < 4.0) return floor; if (u < 4.6) return lerp(floor, hand, ease((u - 4.0) / 0.6)); if (u < 5) return arc(hand, foot, (u - 4.6) / 0.4, 0.1); return arc(foot, foot, unit((u - 6.8) / 0.9), 1.15); };
  return { at, pose: (u) => flow(u, [[0, () => ({ name: 'shuttle', q: leg(u) })], [3.0, 'gasp'], [3.6, 'crouch'], [4.45, () => ({ name: 'shuttle', q: leg(u) })]]) };
}
const SQ = 0.54; // 跳房子一格多長
function court([a, b]) { // 跳房子：一樓到五樓單腳跳，頂樓是泳池，兩腳跳過去
  const r = Math.atan2(b[0] - a[0], b[1] - a[1]), at = (s) => ahead(a, r, s), step = (n) => 0.42 + SQ * (n + 0.5), end = 0.42 + SQ * 5 + 1.3, t0 = 0.75, T = 0.5, go = t0 + T * 5 + 0.3;
  return { r, end: at(end), secs: go + 2.1, roam: (k, u) => { let s = 0, y = 0, pose = { name: 'ready' }; if (u >= t0 && u < t0 + T * 5) { const n = down((u - t0) / T), q = ((u - t0) / T) % 1, m = ease(q); s = mix(n ? step(n - 1) : 0, step(n), m); y = 0.24 * 4 * q * (1 - q); pose = { name: 'hop', q: 4 * q * (1 - q) }; } else if (u >= t0 && u < go) { s = step(4); pose = { name: 'leap', q: 0 }; } else if (u >= go) { const q = unit((u - go) / 0.72); s = mix(step(4), end, q); y = 0.5 * 4 * q * (1 - q); pose = q < 1 ? { name: 'leap', q: 4 * q * (1 - q) } : { name: 'cheer' }; } const p = at(s); return { x: p[0], z: p[1], y, r, pose }; } };
}
const ROPE = 0.62;
const PLAY = {
  hoop: { name: '投籃', say: [['關鍵一球，倒數三秒。', '再倒數一次。'], ['看好，要投了。', '空心！剛剛有人看到嗎？']], do: (d, a0, i, n) => { const rim = spin(i, 0, 0.32), low = spin(i, 0, 0.8), nav = d.nav('yard'), s = [a0.s, ...USE_YARD.hoop.s.map((p) => spin(i, ...p))].find((p) => nav.cost(...p) < 9 && nav.open(p) && clear(d, p, low)) || a0.s, at = { ...a0, s }, r = Math.atan2(rim[0] - s[0], rim[1] - s[1]), G = shooter(s, r, rim, n % 2 ? [0, 0] : [1, 0]); return { at: { ...at, r }, pose: 'ready', secs: SHOT * 2, roam: (k, u) => G.pose(u), bits: [{ i, name: 'ball', at: (u) => ({ p: own(i, G.ball(u)), rx: u * 7 }) }], cam: { wide: 1.5, up: 0.75, at: lerp(at.s, rim, 0.45) } }; } },
  goal: { name: '射門', say: [['十二碼罰球。', '守門員是風。'], ['深呼吸，瞄準。', '進了！自己歡呼，自己撿球。']], do: (d, at, i) => { const G = kicker(d, at, i); return G && { at: { ...at, s: G.s, r: G.r }, pose: 'ready', secs: KICK * 2, roam: (k, u) => G.run(u), bits: [{ i, name: 'ball', at: (u) => ({ p: G.ball(u), rx: -u * 6 }) }], cam: { wide: 1.35, at: spin(i, 0, 1.5) } }; } },
  kidswing: { name: '盪鞦韆', say: [['大人也可以盪。', '繩子說它再想想。'], ['盪到最高，看得到三樓。', '看不到，但有風。']], do: (d, at, i) => ({ pose: 'swinging', secs: 7, ...swinger(i, inside(i, ...at.p)[0] < 0 ? 'a' : 'b', 7), cam: { wide: 1.15 } }) },
  seesaw: { name: '玩翹翹板', say: [['翹翹板要兩個人。', '我這邊一直贏。'], ['我坐這邊。', '那邊坐的是空氣。']], do: (d, at, i) => { const tau = (u) => 0.26 - 0.13 * abs(sin(u * 2.1)) ** 1.5 * unit(u / 0.6), left = d.seats('yard', 'seesaw').find((s) => s.i === i && s.h < 0.4); return left && { at: left, pose: 'board', roam: tipped(i, -1, tau), secs: 1.5 * PI, bits: [{ i, name: 'board', at: (u) => ({ rz: tau(u) - 0.26 }) }] }; } },
  sandbox: { name: '堆沙堡', say: [['五層透天，沙做的。', '頂樓也有泳池。']], do: (d, at, i) => ({ pose: 'scoop', prop: 'spade', secs: 6, beats: [[0.8, { pose: 'sit', prop: null }]], bits: [{ i, name: 'castle', stay: 1, at: () => ({ s: 0 }) }], toys: [{ kind: 'tower', stay: 1, i, x: -0.12, z: -0.12, y: 0.1 }] }) },
  bigtramp: { name: '跳彈跳床', say: [['跳起來看得到隔壁。', '隔壁也看得到我。'], ['這裡重力比較小。', '是真的，我剛剛量過。']], do: (d, at) => ({ pose: 'bounce', secs: 6.6, roam: (k, u) => { const T = 0.94, n = down(u / T), q = (u / T) % 1, e = ease(u / 1.2) * ease((6.6 - u) / 1), v = 4 * q * (1 - q) * e; return { y: 0.795 + 0.95 * v, r: at.r + (n % 3 === 2 ? TAU * ease(q) : 0), pose: { name: 'leap', q: v } }; }, cam: { wide: 1.25, up: 0.5 } }) },
  playset: { name: '溜滑梯', say: [['排隊。', '前面沒有人，後面也沒有。'], ['溜下來一秒。', '爬上去一個下午。']], do: (d, at, i) => {
    const nav = d.nav('yard'), end = [[1.98, 0], [1.9, 0.7], [1.9, -0.7]].map((p) => spin(i, ...p)).find((p) => nav.cost(...p) < 9 && nav.link(p, at.s)), [sx, sz] = inside(i, ...at.s); if (!end) return null; const [ex, ez] = inside(i, ...end), R = i.r * D2R, K = [[0, sx, 0, sz], [0.7, sx, 0, sz], [1.3, -1.74, 0, 0], [2.12, -1.47, 0.56, 0], [2.6, -0.82, 1.22, 0], [2.95, -0.12, 1.24, 0], [3.2, -0.02, 1.29, 0], [4.15, 1.56, 0.19, 0], [4.55, ex, 0, ez]], slip = (t) => 0.192 + 1.1 * (1 - t) ** 1.05 + 0.075 * sin(t * TAU * 1.5) * (1 - t * 0.6); // slip：滑道的弧度，跟模型同一條
    return { pose: 'look', secs: 5.6, end, roam: (k, u) => { let n = 0; while (n < K.length - 2 && K[n + 1][0] <= u) n++; const [t, ...a] = K[n], [v, ...b] = K[n + 1], q = unit((u - t) / (v - t)), p = lerp(a, b, n === 6 ? q * q : q), s = spin(i, p[0], p[2]); return { x: s[0], y: n === 6 ? slip(q * q) : p[1], z: s[1], r: R + PI / 2, ...flow(u, [[0, 'look'], [0.7, (c) => ({ name: 'walk', t: c * 6 })], [1.3, (c) => ({ name: 'climb', t: c })], [2.12, { name: 'crouch' }], [2.8, (c) => ({ name: 'glide', h: 0.02, q: ease((c - 0.55) / 0.3) })], [4.15, 'cheer']]) }; }, cam: { wide: 1.3, up: 0.2, at: spin(i, 0.4, 0) } }; } },
  treehouse: { name: '爬樹屋', say: [['樹屋規定：大人要先敲門。', '我敲了，我說請進。'], ['樓上風景不錯。', '這裡是二樓半。']], do: () => ({ pose: 'perch', cam: { wide: 1.15 } }) },
  putting: { name: '推桿', say: [['這是第八桿。', '一桿進洞！前面的不算。'], ['瞄準左邊一點。', '⋯⋯左邊有點太左。']], do: (d, at, i, n) => { const B = [-0.02, 0.094, 0.62], H = [-0.12, 0.094, -1.42], miss = n % 2, stop = miss ? [-0.34, 0.094, -1.36] : H, t = 1.42; return { at: { ...at, s: at.s, r: i.r * D2R + 1.5 * PI }, pose: 'putt', prop: 'club', secs: 5.2, roam: (k, u) => flow(u, [[0, (c) => ({ name: 'putt', q: 0.75 * ease((c - 0.6) / 0.6) - 1.35 * ease((c - 1.28) / 0.22) })], [3.2, miss ? 'gasp' : 'cheer']]), bits: [{ i, name: 'club', at: () => ({ s: 0 }) }, { i, name: 'ball', at: (u) => { const q = unit((u - t) / 1.65), e = 1 - (1 - q) ** 2; return { p: [mix(B[0], stop[0], e), 0.094 - (!miss && u > t + 1.62 ? 0.12 : 0), mix(B[2], stop[2], e)], s: !miss && u > t + 1.72 ? 0 : 1 }; } }] }; } },
  minitrain: { name: '開小火車', say: [['下一站，還是這一站。', '本列車準時，因為沒人等。'], ['往院子的旅客，請上車。', '全車客滿，一位。']], do: (d, at, i) => ({ pose: 'kart', secs: 7, roam: aboard(i, -0.62), bits: railed(i), toys: [smoke(i)], cam: { wide: 1.2, at: [i.x, i.z] } }) },
  wadepool: { name: '泡小泳池', say: [['頂樓有大的。', '我選小的。'], ['水深三十公分。', '還是要先暖身。']], do: (d, at, i, n) => ({ pose: 'soak', wear: 'swim', on: 'robe', wet: 1, ...(n % 2 || d.C.pool.area > 0 ? {} : { say: ['泳池不用大。', '坐得下就好。'] }) }) },
  container: { name: '開店', say: [['今天營業。', '客人一位，老闆一位，同一位。']], do: () => ({ pose: 'sip', prop: 'cup' }) },
  icecart: { name: '賣冰淇淋', how: 'icecart:sell', say: [['叭噗——', '第一支賣給自己。'], ['今天賣完了。', '都是我買的。']], do: () => ({ pose: 'wave', beats: [[0.42, { pose: 'munch', prop: 'cone' }]] }) },
  pizza: { name: '烤披薩', say: [['窯裡很熱，九十秒就好。', '我數到九十，它數到黑。']], do: (d, at, i) => ({ pose: 'use', prop: 'pan', toys: [{ kind: 'puff', look: 'steam', p: lift([i.x, i.z], 1.95) }] }) },
  boat: { name: '出航', say: [['出航！', '船還在拖車上，不急。'], ['風平浪靜。', '因為沒有浪。']], do: (d, at) => ({ at: { ...at }, pose: 'drive', cam: { wide: 1.25 } }) },
  golfcart: { name: '開球車', say: [['全速前進。', '時速零公里。']], do: () => ({ pose: 'drive' }) },
  bikes: { name: '發動機車', of: ['scooter', 'moto'], say: [['發動了。', '用嘴巴發動的。']], do: (d, at, i) => ({ pose: i.t === 'moto' ? 'race' : 'ride', grip: i.t === 'moto' ? [[-0.33, 1.04, 0.48], [0.33, 1.04, 0.48]] : [[-0.27, 0.94, 0.47], [0.27, 0.94, 0.47]], bits: i.t === 'scooter' ? [{ i, name: 'helmet', at: () => ({ s: 0 }) }] : [] }) },
  camper: { name: '在院子露營', say: [['露營車出發。', '目的地：院子。'], ['在自己家露營。', '導航說：已經到了。']], do: () => ({ pose: 'point', beats: [[0.5, { pose: 'cheer' }]] }) },
  cars: { name: '跟車合照', of: ['sportscar', 'minicar'], say: [['跟車合照一張。', '車比較上相。']], do: (d, at) => ({ pose: 'snap', prop: 'phone', beats: [[0.55, { pose: 'peace', prop: 'vee', r: at.r + PI }]] }) },
  giantcat: { name: '跟貓自拍', say: [['一、二、三。', '牠又沒看鏡頭。']], do: (d, at) => ({ pose: 'peace', prop: 'vee', at: { ...at, r: at.r + PI } }) },
  moai: { name: '比賽不笑', turn: 1, say: [['誰先笑誰輸。', '⋯⋯', '他又贏了。']], do: () => ({ pose: 'look', beats: [[0.66, { pose: 'gasp' }]] }) },
  dino: { name: '比大聲', say: [['我跟恐龍比大聲。', '牠沒出聲，我贏了。']], do: () => ({ pose: 'roar', beats: [[0.6, { pose: 'cheer' }]] }) },
};
const FREE = { // 什麼都沒擺也能玩的
  kite: { name: '放風箏', of: [], say: [['今天的風，剛剛好。', '它飛得比我的計畫高。'], ['再高一點，再高一點。', '好，那是鄰居的電線。']], do: (d) => { const q = place(d, 2.2, 0.8); if (!q) return null; const f = flying(d, q); return { at: stand(q.p, f.r), pose: 'fly', prop: 'reel', secs: 7, toys: [f.toy], cam: { wide: 1.75, up: 1.5, z: f.way * 1.1 } }; } },
  court: { name: '跳房子', of: [], say: [['一樓、二樓、三樓⋯⋯', '頂樓有泳池，要跳過去。']], do: (d) => { const s = strip(d, 0.8, 4.6, -2); if (!s) return null; const c = court(s); return { at: stand(s[0], c.r), pose: 'ready', secs: c.secs, end: c.end, roam: c.roam, toys: [{ kind: 'court', a: s[0], r: c.r, sq: SQ, pre: 'go', stay: 1 }], cam: { wide: 1.4, at: ahead(s[0], c.r, 2.3) } }; } },
  bubble: { name: '吹泡泡', of: [], say: [['吹了一顆超大的。', '它往隔壁去了。'], ['泡泡很有禮貌。', '破掉都不出聲。']], do: (d) => { const q = place(d, 1.8); if (!q) return null; const r = turn(d, q.p); return { at: stand(q.p, r), pose: 'blow', prop: 'wand', secs: 6, toys: [{ kind: 'bubbles', p: lift(ahead(q.p, r, 0.56, 0.1), 1.36), dir: ahead([0, 0], r, 1) }], cam: { wide: 1.2, up: 0.3, z: cos(r) * 0.7 } }; } },
  shuttle: { name: '踢毽子', of: [], say: [['一、二、三⋯⋯', '重來。']], do: (d) => { const q = place(d, 1.1); if (!q) return null; const r = W - 0.3, J = juggle(q.p, r); return { at: stand(q.p, r), pose: 'shuttle', secs: 7, roam: (k, u) => J.pose(u), toys: [{ kind: 'ball', look: 'shuttle', at: (u) => ({ p: J.at(u) }) }] }; } },
  rope: { name: '跳繩', of: [], say: [['跳一百下。', '八、九、十⋯⋯好，一百。'], ['繩子跳得比我好。']], do: (d) => { const q = place(d, 1.2, 0.8); if (!q) return null; const spun = (u) => (TAU * u) / ROPE; return { at: stand(q.p, W), pose: 'skip', secs: 6, roam: (k, u) => ({ pose: { name: 'skip', q: max(0, cos(spun(u))) ** 0.8 } }), toys: [{ kind: 'rope', p: q.p, r: W, turn: spun }] }; } },
};
export const toyed = (d) => list(d, PLAY).length > 0; // 院子裡有沒有可以玩的
export function play(d, h) { // 有玩具就輪著玩，每輪一圈再穿插一樣不用道具的
  const T = list(d, PLAY), F = Object.keys(FREE), n = T.length + 1, k = d.n % n, lap = down(d.n / n), base = { id: 'play', h, m: 38, gain: 4 }, [a, w] = asked(d);
  if (a === 'play') { const Q = T.includes(w) ? PLAY : FREE[w] && FREE, e = Q && make(d, Q, w, Q === PLAY ? lap : down(d.n / F.length), base); if (e) { d.fun = w; return e; } }
  if (T.length && k < T.length) for (let j = 0; j < T.length; j++) { const t = T[(k + j) % T.length], e = make(d, PLAY, t, lap, base); if (e) { d.fun = t; return e; } }
  for (let j = 0; j < F.length; j++) { const t = F[((T.length ? lap : d.n) + j) % F.length], e = make(d, FREE, t, down((T.length ? lap : d.n) / F.length), base); if (e) { d.fun = t; return e; } } return null;
}

// ---------- 耍廢日：在院子躺平 ----------
const TRUNK = { shade: [0, 0, 0.24], cherry: [0, 0, 0.22], maple: [0, 0, 0.26], bigtree: [0, 0, 0.5], palm: [-0.32, 0.04, 0.2] }; // 樹幹在哪、多粗
function under(d, i) { // 靠著樹幹坐：挑一個腳伸得出去、鏡頭拍得到臉的方向
  const nav = d.nav('yard'), [x, z, R] = TRUNK[i.t], c = spin(i, x, z), go = (a, f) => ahead(c, a, f); let b = null; for (let n = 0; n < 24; n++) { const a = (n * PI) / 12, s = [R + 0.75, R + 1.05, R + 1.35].reduce((m, f) => m + nav.cost(...go(a, f)), 0) + abs(abs(Math.atan2(sin(a - W), cos(a - W))) - 0.75) * 1.6; if (!b || s < b.s) b = { a, s }; } if (nav.cost(...go(b.a, R + 1.3)) >= 45) return null;
  return { f: 'yard', s: go(b.a, R + 1.3), p: go(b.a, R + 0.3), y: 0, h: 0, r: b.a, t: i.t, i };
}
const lie = { do: () => ({ pose: 'sun', hat: 1 }) };
const LAZE = {
  hammock: { name: '躺吊床', say: [['吊床晃一下。', '今天就過去了。'], ['要起來的話，', '得先想好怎麼起來。']], do: (d, at, i) => { const a = (u, k) => 0.15 * sin(u * 1.9) * ease(u / 1.2) * ease((1 - k) / 0.12); return { pose: 'cradle', hat: 'face', secs: 6.6, roam: (k, u) => { const v = a(u, k), [x, z] = spin(i, 0, 0.66 * sin(v)); return { x, z, y: 0.66 * (1 - cos(v)) }; }, bits: [{ i, name: 'cloth', at: (u, k) => ({ rx: -a(u, k) }) }, { i, name: 'hat', at: () => ({ s: 0 }) }] }; } },
  beachset: { name: '曬太陽', say: [['海浪聲，', '是隔壁的冷氣。'], ['陽光、沙灘、海浪。', '有一樣就很好了。']], ...lie },
  lounger: { name: '曬太陽', say: [['翻面。', '兩面都要均勻。'], ['曬五分鐘。', '睡四十分鐘。']], ...lie },
  pergola: { name: '葡萄架下發呆', say: [['葡萄還很酸。', '我等它，反正沒事。']], do: () => ({ pose: 'sip', prop: 'cup' }) },
  picnic: { name: '在院子喝下午茶', say: [['螞蟻也來了。', '好，一起吃。']], do: () => ({ pose: 'sip', prop: 'cup' }) },
  tree: { name: '樹下打盹', of: ['shade', 'bigtree', 'maple', 'cherry', 'palm'], say: [['樹負責遮陽。', '我負責躺。'], ['看書，看到第三行。', '⋯⋯'], ['葉子掉下來，帽子接住了。', '謝謝帽子。']], do: (d, at, i, n) => { const s = under(d, i); return s && { at: s, pose: n % 3 === 1 ? 'leaf' : 'snooze', prop: n % 3 === 1 ? 'book' : null, hat: n % 3 === 1 ? null : 1, beats: n % 3 === 1 ? [[0.5, { pose: 'snooze', prop: null }]] : [] }; } },
  outtub: { name: '露天泡澡', say: [['露天風呂。', '天花板是真的雲。'], ['檜木很香。', '我也開始香了。']], do: (d, at, i) => ({ pose: 'huddle', grip: [[-0.42, 0.72, 0.2], [0.42, 0.72, 0.2]], wear: 'bath', on: 'robe', wet: 1, toys: [{ kind: 'puff', look: 'steam', p: lift([i.x, i.z], 0.75), wide: 0.35 }] }) },
  hottub: { name: '露天泡澡', say: [['泡泡很吵。', '腦袋很安靜。']], do: () => ({ pose: 'soak', wear: 'bath', on: 'robe', wet: 1 }) },
  chairs: { name: '在院子發呆', of: ['swing', 'gazebo', 'hangchair', 'outsofa'], say: [['坐著坐著，', '忘記要幹嘛。'], ['今天的行程：', '坐著。']], do: (d, at) => ({ pose: at.t === 'swing' ? 'sway' : 'lounge' }) },
  lawn: { name: '躺著看雲', of: [], say: [['那朵像貓。', '那朵像機櫃。', '今天先不要像機櫃。'], ['雲走得很慢。', '我連走都沒有。']], do: (d) => { const q = place(d, 1.5, 0.9, 1); if (!q) return null; const nav = d.nav('yard'), s = [[-0.85, 0.1], [0.85, 0.1], [0, 1.15], [0, -1.15]].map(([x, z]) => [q.p[0] + x, q.p[1] + z]).find((p) => nav.cost(...p) < 3); return s && { at: { ...stand(s, 0), p: q.p }, pose: 'gaze', secs: 6.6, toys: [{ kind: 'blanket', p: [q.p[0], q.p[1] - 0.06], pre: 'go' }] }; } },
};
export const laze = (d, h) => turns(d, LAZE, ['lawn'], { id: 'laze', h, m: 60, gain: 10, secs: 5.6 });

// ---------- 颱風天 ----------
const shook = (rz = 0.05, up = 0.03) => (u) => ({ rz: rz * sin(u * 9) * sin(u * 2.3), rx: rz * 0.7 * sin(u * 7.3), y: up * max(0, sin(u * 4.1)) }), shaky = (i, rz, up) => [{ i, at: shook(rz, up) }]; // 被風吹得一直晃的東西
function berth(d, i, p, a, L, most) { // 要貼著它站在 p：先走到旁邊哪裡，才能一步靠過去。a 是往外的方向、L 退幾公尺；正後方站不下就從斜的靠過去
  const nav = d.nav('yard'); if (nav.near(p, i) < 0.14) return null; for (const v of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) for (const more of [0, 0.25, 0.5]) { const q = ahead(p, a + v, L + more); if (nav.cost(...q) < most && nav.open(q) && [0.2, 0.4, 0.6, 0.8].every((k) => nav.near([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], i) > 0.1)) return q; } return null;
}
function post(d, i, ways, most = 45) { // 站到它旁邊，手碰得到的地方。ways：[正面走過去站哪, 再靠近到哪, 面向幾度]，照喜好排。哪一面都不行就算了
  for (const lim of most > 9 ? [9, most] : [most]) for (const [s, p, r] of ways) { const S = spin(i, ...s), P = spin(i, ...p), q = berth(d, i, P, Math.atan2(S[0] - P[0], S[1] - P[1]), Math.hypot(S[0] - P[0], S[1] - P[1]), lim); if (q) return { f: 'yard', s: q, p: P, y: 0, h: 0, r: (i.r + r) * D2R, t: i.t, i }; } return null;
}
function hold(d, i, sides, [gap, y, wide, deep = 0], move, axis) { // 兩隻手按在它的邊上。sides：[哪一邊（幾度）, 那一邊離中心多遠, 這一邊兩手要張開多少, 伸進去多少]。gap 人離邊多遠、y 手多高、wide 兩手各張開多少、deep 手伸進去多少
  const at = (a, x, z) => [x * cos(a * D2R) + z * sin(a * D2R), z * cos(a * D2R) - x * sin(a * D2R)]; for (const most of [9, 45]) for (const [a, R, W2 = wide, D2 = deep] of sides) { const o = post(d, i, [[at(a, 0, R + max(gap + 0.3, 0.5)), at(a, 0, R + gap), a + 180]], most); if (!o) continue; const g = holding(o, i, [-W2, W2].map((x) => { const p = at(a, x, R - D2); return [p[0], y, p[1]]; }), move, axis); return { at: o, held: 1, pose: 'brace', roam: (k, u) => ({ pose: { name: 'brace', q: y, grip: g(u) } }) }; } return null;
}
function clasp(d, i, poles, [lo, hi], move) { // 兩隻手一上一下握住一根直的柱子。poles：[柱子在哪 x, z, 多粗, 站在哪一邊（幾度）]
  for (const most of [9, 45]) for (const [x, z, R, a] of poles) { const s = sin(a * D2R), c = cos(a * D2R), o = post(d, i, [[[x + s * (R + 0.9), z + c * (R + 0.9)], [x + s * (R + 0.4), z + c * (R + 0.4)], a + 180]], most); if (!o) continue; const g = holding(o, i, [[lo, 0.03], [hi, -0.03]].map(([y, w]) => [x + s * R + c * w, y, z + c * R - s * w]), move); return { at: o, held: 1, pose: 'brace', roam: (k, u) => ({ pose: { name: 'brace', q: 1.05, grip: g(u) } }) }; } return null;
}
const HUG = { shade: [0.02, 0, 0.12, 1], cherry: [0, -0.02, 0.13, 1], maple: [-0.02, -0.02, 0.2, 1], frangi: [0.02, -0.02, 0.15, 1], bigtree: [0, 0, 0.32], palm: [-0.32, 0.04, 0.11] }; // 手抱的那個高度，樹幹在哪、多粗。1：樹葉長得低，蹲著抱，頭才不會埋進樹葉裡
function hug(d, at, i) { // 抱住樹幹：先走到旁邊，再貼上去，兩隻手環過去
  const [x, z, R, low] = HUG[i.t], c = spin(i, x, z), back = Math.atan2(at.s[0] - c[0], at.s[1] - c[1]), D = R + (low ? 0.3 : 0.26), y = low ? 0.64 : 1;
  for (const most of [9, 45]) for (const v of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, PI]) {
    const a = back + v, p = ahead(c, a, D), s = berth(d, i, p, a, 0.6, most); if (!s) continue;
    const r = a + PI, f = R > 0.25 ? 1.1 : R > 0.15 ? 1.5 : 1.75, w = R + 0.045, turnTo = sin(W - r) > 0 ? 0.55 : -0.55; return { at: { f: 'yard', s, p, y: 0, h: 0, r, t: i.t, i }, held: 1, pose: low ? 'clutch' : 'hug', roam: (k, u) => ({ pose: { name: low ? 'clutch' : 'hug', q: turnTo, grip: [[-w * sin(f), y + 0.02 * sin(u * 5), D - w * cos(f)], [w * sin(f), y + 0.13 + 0.02 * sin(u * 5), D - w * cos(f)]] } }) };
  } return null;
}
const RESCUE = {
  bigtramp: { name: '抓住彈跳床', say: [['大彈跳床想飛去彰化。', '我不同意。']], do: (d, at, i) => { const h = hold(d, i, [[0, 1.3], [270, 1.37], [90, 1.37], [180, 1.43]], [0.46, 0.83, 0.26, -0.01], shook(0.025, 0.08)); return h && { ...h, bits: shaky(i, 0.025, 0.08) }; } },
  wadepool: { name: '壓住小泳池', say: [['充氣泳池想當飛碟。', '不准起飛。']], do: (d, at, i) => { const h = hold(d, i, [[270, 1.38], [90, 1.38], [0, 0.93], [180, 0.93]], [0.3, 0.5, 0.26, 0.13], shook(0.06, 0.1)); return h && { ...h, bits: shaky(i, 0.06, 0.1) }; } },
  beachset: { name: '收洋傘', say: [['洋傘先收，', '夏天先暫停。']], do: (d, at, i) => { const o = post(d, i, [[[0, -1.35], [0, -0.66], 0], [[0, 0.75], [0, 0.24], 180]]), g = o && holding(o, i, [[-0.02, 1.2, -0.2], [0.02, 1.0, -0.2]], shook(0.04, 0.03)); return o && { at: o, held: 1, pose: 'brace', roam: (k, u) => ({ pose: { name: 'brace', q: 1, grip: g(u) } }), bits: shaky(i, 0.04, 0.03) }; } },
  hammock: { name: '綁好吊床', say: [['吊床被颱風先躺走了。', '請它起來，它不肯。']], do: (d, at, i) => { const v = (u) => ({ rx: 0.2 * sin(u * 3.4) }), h = hold(d, i, [[0, 0.47], [180, 0.47]], [0.38, 0.63, 0.24], v, [0, 1.17, 0]); return h && { ...h, bits: [{ i, name: 'cloth', at: v }, { i, name: 'hat', at: () => ({ s: 0 }) }] }; } },
  kidswing: { name: '綁好鞦韆', say: [['鞦韆自己盪起來了。', '颱風在玩，不給我玩。']], do: (d, at, i) => { const v = (u) => ({ rx: 0.09 * sin(u * 2.9) }), o = post(d, i, [[[-0.6, 1.15], [-0.6, 0.64], 180], [[-0.6, -1], [-0.6, -0.4], 0]]), g = o && holding(o, i, [[-0.85, 1.2, 0.113], [-0.35, 1.2, 0.113]], v, [-0.6, 1.975, 0]); return o && { at: o, held: 1, pose: 'brace', roam: (k, u) => ({ pose: { name: 'brace', q: 1, grip: g(u) } }), bits: [{ i, name: 'a', at: v }, { i, name: 'b', at: (u) => ({ rx: 0.5 * sin(u * 2.9 + 1) }) }] }; } }, // 抓著木板那一座的繩子，輪胎那一座自己在旁邊盪
  mailbox: { name: '巡信箱', say: [['信箱一直晃。', '颱風在找信。']], do: (d, at, i) => { const h = hold(d, i, [[0, 0.17], [180, 0.19], [90, 0.17], [270, 0.19]], [0.32, 1.06, 0.2, 0.12], shook(0.05, 0)); return h && { ...h, bits: shaky(i, 0.05, 0) }; } },
  scarecrow: { name: '扶稻草人', say: [['稻草人站得比我穩。', '換他來扶我。']], do: (d, at, i) => { const h = hold(d, i, [[0, 0.14], [180, 0.14], [90, 0.58, 0.05], [270, 0.58, 0.05]], [0.34, 1.24, 0.28, 0.02], shook(0.04, 0)); return h && { ...h, bits: shaky(i, 0.04, 0) }; } },
  gnome: { name: '救小矮人', say: [['小矮人戴著帽子。', '準備得比我好。']], do: (d, at, i) => { const h = hold(d, i, [[0, 0.13], [180, 0.13], [90, 0.36, 0.07], [270, 0.36, 0.07]], [0.36, 0.42, 0.11, 0.06], shook(0.05, 0)); return h && { ...h, bits: shaky(i, 0.05, 0) }; } },
  dino: { name: '看恐龍', say: [['恐龍不怕颱風。', '牠怕隕石。']], do: () => ({ pose: 'look' }) },
  coop: { name: '雞舍點名', say: [['雞都進去了。', '點名：一、二。']], do: (d, at, i) => ({ pose: 'crouch', bits: [{ i, name: 'hen', at: () => ({ s: 0 }) }] }) },
  goal: { name: '抓住球門', say: [['球門想自己跑去進球。', '不可以，這樣犯規。']], do: (d, at, i) => { const v = shook(0.025, 0.05), h = hold(d, i, [[0, 0.44], [180, 0.02]], [0.4, 1.56, 0.32], v) || clasp(d, i, [[1.13, 0.43, 0.05, 90], [-1.13, 0.43, 0.05, 270], [1.13, 0.43, 0.05, 45], [-1.13, 0.43, 0.05, 315]], [0.92, 1.14], v); return h && { ...h, bits: shaky(i, 0.025, 0.05) }; } },
  planter: { name: '搶救花台', say: [['花台搬不動。', '好，那就是安全。']], do: (d, at, i) => hold(d, i, [[0, 0.21], [180, 0.21], [90, 0.8, 0.15, 0.05], [270, 0.8, 0.15, 0.05]], [0.4, 0.44, 0.3, 0.03]) },
  tree: { name: '抱住大樹', of: ['bigtree', 'shade', 'maple', 'cherry', 'frangi', 'palm'], say: [['大樹不要倒。', '它說：你也是。']], do: hug },
};
export const rescue = (d, h, n = d.n) => { const e = turns(d, RESCUE, [], { id: 'rescue', h, m: 15, pose: 'cling', wear: 'rain', on: 'rain' }, n); return e && (e.held ? e : { ...e, at: beside(e.at, e.at.i ? [e.at.i.x, e.at.i.z] : e.at.s) }); };
export function puddle(d, h) { // 颱風眼：雨停二十分鐘，剛好踩水坑
  const q = place(d, 1.9, 1.2), S = q ? null : strip(d, 0.7, 2.8); if (!q && !S) return null; // 空地不夠大，就沿著一長條放水坑
  const mid = q ? q.p : lerp(S[0], S[1], 0.5), face = q ? turn(d, mid) : d.face(...S), m = q ? min(1, (q.r - 0.12) / 1.4) : 0.8, P = [[0.16, -0.98, 0.37], [-0.12, 0.08, 0.45], [0.2, 1.14, 0.34]].map(([a, b, r]) => [...ahead(mid, face, b * m, a * m), r * m]), start = ahead(mid, face, -1.75 * m, 0.05), nav = d.nav('yard'), s0 = nav.cost(...start) < 9 ? start : [P[0][0], P[0][1]], T = [1.3, 2.4, 3.5], fall = 0.5, hops = [...T.map((t, n) => [t, n]), [4.3, 2], [4.95, 2]];
  const roam = (k, u) => { let from = s0, to = s0, v = 0, pose = { name: 'look' }; for (const [t, n] of hops) { if (u >= t + fall) { from = to = P[n]; pose = { name: 'ready' }; } else if (u >= t) { from = t === hops[0][0] ? s0 : P[hops[hops.findIndex((o) => o[0] === t) - 1][1]]; to = P[n]; v = (u - t) / fall; pose = { name: 'leap', q: 4 * v * (1 - v) }; break; } } if (u > 5.6) pose = { name: 'cheer' }; return { x: mix(from[0], to[0], v), z: mix(from[1], to[1], v), y: 0.36 * 4 * v * (1 - v), r: face, pose }; };
  return { id: 'puddle', h, m: 20, name: '颱風眼踩水坑', at: stand(s0, face), pose: 'look', wear: 'rain', on: 'rain', secs: 6.6, sync: 1, gain: 5, end: [P[2][0], P[2][1]], roam, say: d.n % 2 ? ['雨停了。', '趁現在，踩一下。', '褲子：早知道你會這樣。'] : ['颱風眼，休息二十分鐘。', '水坑一號，踩。', '水坑二號，也踩。'], keep: { play: { bits: [], toys: [{ kind: 'puddles', list: P, hits: hops.map(([t, n]) => [t + fall, n]), pre: 'day', stay: 1 }], cam: { wide: 1.25, at: mid } } } };
}

// ---------- 開趴：四個人在院子玩 ----------
const on = (at, pose, o = {}) => ({ at, pose, ...o });
const crowd = (d, c, n, o) => d.ring('yard', c, n, o), snap = { prop: 'phone', beats: [[0.55, { pose: 'clap', prop: null }]] }, bite = { prop: 'snack' };
function duel(d, at, i) { // 籃球：屋主運球、傳球，小麥投籃。鏡頭在側邊，小麥挑前後錯得最開的位子，兩個人才不會疊在一起
  const rim = spin(i, 0, 0.32), nav = d.nav('yard'), Q = [[1.7, 1.9], [-1.7, 1.9], [1.9, 1.3], [-1.9, 1.3], [1.3, 2.7], [-1.3, 2.7]].map((p) => spin(i, ...p)).filter((p) => nav.cost(...p) < 3 && apart(p, at.s) > 1.3).sort((p, q) => Math.round(8 * (abs(q[1] - at.s[1]) - abs(p[1] - at.s[1]))))[0]; if (!Q) return null; const M = at.s, rm = d.face(M, Q), rq = d.face(Q, rim), T = 3.9, tap = (c) => abs(cos((PI * c) / 0.36));
  const hand = lift(ahead(M, rm, 0.42, 0.28), 0.82), chest = lift(ahead(M, rm, 0.52), 1.15), grab = lift(ahead(Q, d.face(Q, M), 0.42), 1.15), up = lift(ahead(Q, rq, 0.22), 1.98), hole = lift(rim, 3.05), foot = lift(rim, 0.15), ball = (u) => { const c = u % T; return c < 0.9 ? [hand[0], mix(0.15, 0.82, tap(c)), hand[2]] : c < 1.1 ? lerp(hand, chest, ease((c - 0.9) / 0.2)) : c < 1.5 ? arc(chest, grab, (c - 1.1) / 0.4, 0.12) : c < 2 ? lerp(grab, up, ease((c - 1.5) / 0.5)) : c < 2.75 ? arc(up, hole, (c - 2) / 0.75, 0.9) : c < 3.25 ? lift(rim, mix(3.05, 0.15, ((c - 2.75) / 0.5) ** 2)) : arc(foot, hand, (c - 3.25) / 0.65, 0.5); };
  const me = (k, u) => flow(u % T, [[0, (c) => ({ name: 'dribble', q: tap(c) })], [0.9, (c) => ({ name: 'shove', q: unit(c / 0.2) })], [1.4, 'ready'], [2.75, 'cheer'], [3.5, 'ready']], u > T ? T : 0), pal = (k, u) => { const c = u % T; return { r: mix(d.face(Q, M), d.face(Q, M) + Math.atan2(sin(rq - d.face(Q, M)), cos(rq - d.face(Q, M))), ease((c - 1.5) / 0.4) * (1 - ease((c - 3.4) / 0.4))), ...flow(c, [[0, 'ready'], [1.55, (t) => ({ name: 'shoot', q: 0.72 * unit(t / 0.42) + 0.28 * unit((t - 0.45) / 0.2) })], [2.6, 'cheer'], [3.5, 'ready']], u > T ? T : 0) }; };
  const c = lerp(M, Q, 0.5), [a, b] = crowd(d, ahead(c, d.face(rim, c), 0.4), 2, { look: rim, near: 1.1, far: 2.6, taken: [M, Q, rim, c] }); return { at: { ...at, r: rm }, pose: 'ready', secs: T * 2, roam: me, pals: [on(a, 'munch', bite), on({ ...stand(Q, d.face(Q, M)) }, 'ready', { sync: 1, roam: pal }), on(b, 'snap', snap)], bits: [{ i, name: 'ball', at: (u) => ({ p: own(i, ball(u)), rx: u * 7 }) }], cam: { wide: 1.65, up: 0.75, at: lerp(c, rim, 0.35) } };
}
const ROMP = {
  hoop: { name: '籃球鬥牛', say: [['1>傳給我！', '0>我在吃東西，不要傳。', '1>空心！'], ['1>這球算三分。', '你踩線了。', '1>那算兩分半。']], do: duel },
  goal: { name: '足球 PK', say: [['1>放馬過來！', '進了。', '1>我剛剛在暖身。'], ['0>守門員可以吃東西嗎？', '1>不行。', '0>那我當觀眾。']], do: (d, at, i) => { const G = kicker(d, at, i), g = d.put({ f: 'yard', i }, 'goal:keep'); if (!G) return null; const dive = (k, u) => { const n = down(u / KICK), c = u - n * KICK, s = n % 2 ? 1 : -1, q = ease((c - 1.05) / 0.35) * (1 - ease((c - 2.4) / 0.6)), p = spin(i, inside(i, ...g.s)[0] + 0.62 * s * q + 0.12 * sin(u * 3) * (1 - q), inside(i, ...g.s)[1]); return { x: p[0], z: p[1], y: 0.22 * 4 * unit((c - 1.05) / 0.5) * (1 - unit((c - 1.05) / 0.5)), ...flow(c, [[0, 'ready'], [1.02, 'statue1'], [1.75, 'gasp'], [2.5, 'ready']], n ? KICK : 0) }; }, [a, b] = crowd(d, spin(i, 0, 1.7), 2, { look: [i.x, i.z], near: 1.3, far: 2.6, taken: [G.s, g.s, spin(i, 0, 1.7), spin(i, 0, 2.6)] }); return { at: { ...at, s: G.s, r: G.r }, pose: 'ready', secs: KICK * 2, roam: (k, u) => G.run(u), pals: [on(a, 'munch', bite), on(g, 'ready', { sync: 1, roam: dive }), on(b, 'snap', snap)], bits: [{ i, name: 'ball', at: (u) => ({ p: G.ball(u), rx: -u * 6 }) }], cam: { wide: 1.5, at: spin(i, 0, 1.5) } }; } },
  seesaw: { name: '玩翹翹板', say: [['1>一、二、三，上！', '0>我下不來了。', '那你先住上面。'], ['0>我這裡看得到馬路。', '有看到什麼嗎？', '0>鹹酥雞。']], do: (d, at, i) => { const [L, H] = d.seats('yard', 'seesaw').filter((s) => s.i === i); if (!H) return null; const tau = (u) => (u < 3.9 ? 0.26 * cos((TAU / 1.95) * u) : 0.26 - 0.035 * abs(sin((u - 3.9) * 3)) * ease((6.8 - u) / 1)), [a, b] = crowd(d, [i.x, i.z], 2, { near: 1.2, far: 2.4, taken: [L.p, H.p, L.s, H.s, [i.x, i.z]] }); return { at: L, pose: 'board', secs: 7.4, roam: tipped(i, -1, tau), pals: [on(H, 'board', { sync: 1, roam: tipped(i, 1, tau) }), on(a, 'clap', { beats: [[0.36, { pose: 'cheer' }]] }), on(b, 'snap', { prop: 'phone' })], bits: [{ i, name: 'board', at: (u) => ({ rz: tau(u) - 0.26 }) }], cam: { wide: 1.2 } }; } },
  bigtramp: { name: '比誰跳得高', say: [['2>跳高一點，拍不到。', '再高就到二樓了。'], ['0>我可以帶零食跳嗎？', '它會跳得比你高。', '0>那我接得到嗎？']], do: (d, at, i) => { const S = d.seats('yard', 'bigtramp').filter((s) => s.i === i); if (S.length < 2) return null; const air = (o, r) => (k, u) => { const T = 0.94, v0 = u / T + o, n = down(v0), q = v0 % 1, v = 4 * q * (1 - q) * ease(u / 1.1) * ease((1 - k) / 0.14); return { y: 0.795 + 0.95 * v, r: r + ((n + (o ? 1 : 0)) % 3 === 2 ? TAU * ease(q) : 0), pose: { name: 'leap', q: v } }; }, [a, b] = crowd(d, at.s, 2, { look: [i.x, i.z], near: 0.8, far: 2.2, taken: S.map((s) => s.s) }); return { at: S[0], pose: 'bounce', secs: 7.2, roam: air(0, S[0].r), pals: [on(a, 'munch', bite), on(S[1], 'bounce', { sync: 1, roam: air(0.5, S[1].r) }), on(b, 'snap', snap)], cam: { wide: 1.35, up: 0.5 } }; } },
  picnic: { name: '野餐', say: [['0>先吃再玩。', '1>你剛剛也先吃。', '0>那是暖身。'], ['2>先不要動，我拍一下。', '0>我的手已經動了。']], do: (d, at, i) => { const S = d.seats('yard', 'picnic').filter((s) => s.i === i); return { at: S[0], pose: 'eat', prop: 'fork', secs: 7, pals: [on(S[1], 'eat', { prop: 'fork' }), on(S[2], 'sip', { prop: 'tea' }), on(S[3], 'film', { prop: 'phone', beats: [[0.45, { pose: 'eat', prop: 'fork' }]] })], toys: [{ kind: 'spread', p: lift([i.x, i.z], 0.765), r: i.r * D2R }] }; } },
  minitrain: { name: '坐小火車', say: [['0>這班車有餐車嗎？', '沒有。', '0>那我自己就是餐車。'], ['1>旅客請往車廂內移動。', '0>裡面就我一個。']], do: (d, at, i) => { const S = d.seats('yard', 'minitrain').filter((s) => s.i === i), [a, b] = crowd(d, at.s, 2, { look: [i.x, i.z], near: 0.8, far: 2.4, taken: S.map((s) => s.s) }); return { at: S[0], pose: 'kart', secs: 8, roam: aboard(i, -0.62), pals: [on(S[1], 'kart', { sync: 1, roam: aboard(i, -1.38) }), on(a, 'wave'), on(b, 'snap', { prop: 'phone' })], bits: railed(i), toys: [smoke(i)], cam: { wide: 1.35, at: [i.x, i.z] } }; } },
  kidswing: { name: '盪鞦韆', say: [['1>推高一點！', '再高就看到屋頂了。', '1>好，那繼續。'], ['0>我推累了。', '你剛剛都在吃。', '0>吃也很累。']], do: (d, at, i) => { const S = d.seats('yard', 'kidswing').filter((s) => s.i === i), G = swinger(i, 'a', 8, 0.55), P = spin(i, -0.6, -1.22); if (S.length < 2 || d.nav('yard').cost(...P) >= 9) return null; const w = TAU / 2.35, push = (k, u) => ({ pose: { name: 'shove', q: u > 0.8 && u < 6.6 ? max(0, sin(w * u - 1.5 * PI + 0.5)) ** 2 : 0 } }), [a, b] = crowd(d, S[0].s, 2, { look: [i.x, i.z], near: 0.8, far: 2.4, taken: [...S.map((s) => s.s), spin(i, -0.6, 1.5)] }); return { at: stand(P, i.r * D2R, { i }), pose: 'shove', secs: 8, roam: push, pals: [on(a, 'munch', bite), on(S[0], 'swinging', { sync: 1, roam: G.roam }), on(b, 'snap', snap)], bits: G.bits, cam: { wide: 1.35 } }; } },
};
const GAMES = { // 空地上玩的
  disc: { name: '射飛盤', of: [], say: [['接好！', '1>換你接！', '0>飛去隔壁了。隔壁有烤肉嗎？'], ['看我的迴旋。', '1>我也會。', '2>它沒有要回來。我有拍到。']], do: (d) => {
    const s = strip(d, 0.9, 4); if (!s) return null; const [A, B] = s, ra = d.face(A, B), rb = d.face(B, A), T = 2.1, ha = lift(ahead(A, ra, 0.4, 0.3), 1.2), hb = lift(ahead(B, rb, 0.42, 0.1), 1.25), hb2 = lift(ahead(B, rb, 0.4, 0.3), 1.2), ha2 = lift(ahead(A, ra, 0.42, 0.1), 1.25), way = sign(B[1] - A[1]) || 1, over = ([x, z]) => [...Array(30)].some((_, n) => { const X = mix(A[0], x, n / 29), Z = mix(A[1], z, n / 29); return X > -0.3 && X < d.fr.w + 0.3 && Z > -0.3 && Z < d.fr.d + 0.3; }), off = [[A[0] + 13, (A[1] + B[1]) / 2 + (B[1] - A[1]) * 0.9], [A[0] - 1.5, B[1] + way * 10], [A[0] - 12, B[1]]].find((p) => !over(p)) || [A[0] - 12, B[1]], gone = lift(off, 6.5), curve = (a, b, q) => { const p = arc(a, b, q, 0.35); p[0] += 0.7 * sin(PI * q); return p; };
    const at = (u) => (u < 0.5 ? ha : u < 1.5 ? curve(ha, hb, u - 0.5) : u < T + 0.5 ? lerp(hb, hb2, ease((u - 1.5) / 0.6)) : u < T + 1.5 ? curve(hb2, ha2, u - T - 0.5) : u < 2 * T + 0.5 ? lerp(ha2, ha, ease((u - T - 1.5) / 0.6)) : u < 2 * T + 2.6 ? arc(ha, gone, (u - 2 * T - 0.5) / 2.1, 0.8) : null), fling = (c) => ({ name: 'fling', q: ease((c - 0.28) / 0.24) });
    const c = lerp(A, B, 0.5), [x, y] = crowd(d, [[c[0] + 1, c[1]], [c[0] - 1, c[1]]].find((p) => d.nav('yard').cost(...p) < 9) || c, 2, { look: c, near: 0.6, far: 2.6, taken: [A, B, c, lerp(A, B, 0.25), lerp(A, B, 0.75)] }); return { at: stand(A, ra), pose: 'ready', secs: 7.2, roam: (k, u) => flow(u, [[0, fling], [1.0, 'ready'], [T + 1.7, fling], [T * 2 + 1.2, 'gasp']]), pals: [on(x, 'munch', bite), on(stand(B, rb), 'ready', { sync: 1, roam: (k, u) => flow(u, [[0, 'ready'], [T - 0.1, (t) => fling(t - 0.1)], [T + 1, 'ready'], [T * 2 + 1.1, 'gasp'], [T * 2 + 2.1, 'point']]) }), on(y, 'snap', snap)], toys: [{ kind: 'ball', look: 'disc', at: (u) => { const p = at(u); return p && { p, r: [0.12, u * 15, 0] }; } }], cam: { wide: 1.55, up: 0.3 } }; } },
  statue: { name: '一二三木頭人', of: [], say: [['一、二、三，木頭人！', '0>我沒有動。', '你在嚼東西。'], ['一、二、三，木頭人！', '2>我剛剛有眨眼。', '我沒看到，你幹嘛講。']], do: (d) => {
    const s = strip(d, 1.6, 4.4); if (!s) return null; const [A, B] = s, r = d.face(A, B), T = [2.1, 3.7, 5.3], go = (u) => 0.85 * ease(u / 2) + 0.85 * ease((u - T[1]) / 1.6), pal = (n, side) => { const p0 = ahead(A, r, [0, 1.05, 0.5][n], side); return on(stand(p0, r), 'creep', { sync: 1, roam: (k, u) => { const v = go(u) * (n === 1 ? 1.15 : 1), p = ahead(p0, r, v); return { x: p[0], z: p[1], ...flow(u, [[0, (t) => ({ name: 'creep', t: t * 5 })], [T[0], { name: `statue${n}` }], [T[1] + 0.05, (t) => ({ name: 'creep', t: t * 5 })], [T[2], n ? { name: `statue${(n + 1) % 3}` } : (t) => ({ name: 'munch', t })]]) }; }, end: ahead(p0, r, 1.7 * (n === 1 ? 1.15 : 1)), ...(n === 0 ? { prop: 'snack' } : {}) }); };
    return { at: stand(B, r), pose: 'chant', secs: 7.2, roam: (k, u) => { const v = ease((u - T[0] + 0.1) / 0.3) - ease((u - T[1] + 0.05) / 0.3) + ease((u - T[2] + 0.1) / 0.3); return { r: r + PI * v, ...flow(u, [[0, 'chant'], [T[0] - 0.05, 'point'], [T[1] - 0.05, 'chant'], [T[2] - 0.05, 'point']]) }; }, pals: [pal(0, 0.72), pal(1, 0), pal(2, -0.72)], cam: { wide: 1.5, at: lerp(A, B, 0.52) } }; } },
  beachball: { name: '拍沙灘球', of: [], say: [['1>不要讓它落地！', '0>它長得好像西瓜。', '不可以咬。'], ['2>第七下！', '是第六下。', '2>我數得比較好看。']], do: (d) => {
    const q = place(d, 2, 1.3); if (!q) return null; const R = min(1.35, q.r - 0.2), P = [0, 1, 2, 3].map((n) => [q.p[0] + R * sin(0.5 + (n * PI) / 2), q.p[1] + R * cos(0.5 + (n * PI) / 2)]), T = 0.9, seq = [0, 2, 1, 3], hit = (n, u) => max(...[0, 1, 2].map((m) => bump(u, (seq.indexOf(n) + m * 4) * T, 0.34))), top = (n) => lift(ahead(P[n], d.face(P[n], q.p), 0.2), 1.98), body = (n) => (k, u) => ({ pose: { name: 'bump', q: hit(n, u) } });
    return { at: stand(P[0], d.face(P[0], q.p)), pose: 'bump', secs: 7.2, roam: body(0), pals: [1, 2, 3].map((n) => on(stand(P[n], d.face(P[n], q.p)), 'bump', { sync: 1, roam: body(n) })), toys: [{ kind: 'ball', look: 'beach', at: (u) => { const n = down(u / T), c = (u / T) % 1; return { p: arc(top(seq[n % 4]), top(seq[(n + 1) % 4]), c, 0.85), r: [u * 2.4, u, 0] }; } }], cam: { wide: 1.45, up: 0.4 } }; } },
};
function group(d, T, L, base) { for (const k of queue(d, base.id, L, d.n)) { const e = make(d, T, k, down(d.n / L.length), base); if (e) { d.romp = k; return e; } } return null; }
export const romp = (d, h) => { const T = { ...ROMP, ...GAMES }; return group(d, T, [...list(d, ROMP), ...Object.keys(GAMES)], { id: 'romp', h, m: 24, gain: -4 }); };
export function spark(d, h) { // 送客之前：在院子點仙女棒
  const q = place(d, 1.8, 0.9); if (!q) return null; const R = min(0.95, q.r - 0.1), P = [0, 1, 2, 3].map((n) => [q.p[0] + R * sin(0.8 + (n * PI) / 2), q.p[1] + R * cos(0.8 + (n * PI) / 2)]), o = { prop: 'sparkler', sync: 1 }, out = d.face, [a, b, c] = [1, 2, 3].map((n) => stand(P[n], out(P[n], q.p)));
  return { id: 'spark', h, m: 14, name: '玩仙女棒', at: stand(P[0], out(P[0], q.p)), pose: 'twirl', ...o, secs: 7.2, gain: 3, say: d.n % 2 ? ['許願要快。', '1>希望下次還來。', '0>希望下次有點心。'] : ['2>寫一個字，我拍。', '0>我寫「餓」。', '筆畫太多，燒完了。'], pals: [on(a, 'twirl', o), on(b, 'twirl', { ...o, beats: [[0.6, { pose: 'cheer' }]] }), on(c, 'snap', { prop: 'phone', beats: [[0.4, { pose: 'twirl', prop: 'sparkler' }]] })], keep: { play: { bits: [], toys: [-1, 0, 1, 2].map((who) => ({ kind: 'sparks', who })), cam: { wide: 1.1 } } } };
}

// ---------- 點了就玩 ----------
const TODAY = { normal: [['play', PLAY], ['play', FREE], ['chore', CHORES]], lazy: [['laze', LAZE]], party: [['romp', ROMP], ['romp', GAMES]], storm: [['rescue', RESCUE]] }; // 每一種日子，院子裡的事是哪一件行程、有哪些可以挑
export function menu(d) { // 這個院子、這種日子，做得成的有哪些：[{ v 給 wish 用的, n 叫什麼, s 兩個同名的時候寫是哪一件東西 }]
  const L = (TODAY[d.kind] || []).flatMap(([id, T]) => [...list(d, T), ...Object.keys(T).filter((k) => T[k].of && !T[k].of.length)].filter((k) => make(d, T, k, 0, {})).map((k) => ({ v: `${id}_${k}`, n: T[k].name, k }))); return L.map(({ v, n, k }) => ({ v, n, s: L.filter((o) => o.n === n).length > 1 && ITEMS[k] ? ITEMS[k].n : '' }));
}
export function calls(t, kind) { // 這種東西可以做什麼：先看現在這種日子，再看別種。颱風天排最後。[{ kind 哪種日子, v 給 wish 用的, n 叫什麼 }]
  return [...new Set([!kind || kind === 'storm' ? 'normal' : kind, 'normal', 'lazy', 'party', 'storm'])].flatMap((k) => TODAY[k].flatMap(([id, T]) => Object.keys(T).filter((q) => (T[q].of ? T[q].of.includes(t) : q === t)).map((q) => ({ kind: k, v: `${id}_${q}`, n: T[q].name }))));
}
