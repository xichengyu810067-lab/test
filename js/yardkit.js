// 一鍵佈置院子：六種主題，地面、圍牆、大門和擺設一次換好。院子小就少擺幾樣，不會硬塞。
import { ITEMS } from './catalog.js';
import { hasCar, footprint } from './plan.js';
import { roomy, outs } from './nav.js';
import { yardFrame, zonesOf, cleanYard } from './yard.js';
import { fresh, tidyYard } from './design.js';

// ground、wall：照 yard.js 的代號。items：想擺的東西，前面的先擺；@f、@b、@s 是前院、後院、側院
export const KITS = {
  zen: { n: '日式庭園', say: '光是聽水聲，就覺得自己很有修養。', ground: { f: 'slate', b: 'zen', s: 'pebble' }, wall: { f: 'bamboo', b: 'bamboo', l: 'bamboo', r: 'bamboo', h: 2.1 }, gate: 'wood', items: 'koi@b maple@b pine@f stonelamp@f rockery@b stonelamp@b maple@f bamboo@s bamboo@s outtub@b pine@b bush@f bamboo@s stonelamp@s bush@b maple@b bamboo@b bamboo@b bush@f bush@s pine@f maple@f stonelamp@f' },
  resort: { n: '海島度假', say: '把手機關掉，這裡就是普吉島。', ground: { f: 'grass', b: 'deck', s: 'pebble' }, wall: { f: 'plaster', b: 'plaster', l: 'plaster', r: 'plaster', h: 2.1 }, gate: 'slide', items: 'palm@f beachset@b palm@b palm@b wadepool@b frangi@f lounger@b lounger@b flowerbed@f bulbs@b palm@s outshower@b palm@f frangi@b frangi@s flowerbed@f palm@s frangi@s flowerbed@b frangi@f palm@f' },
  kids: { n: '小孩樂園', say: '從早玩到晚，晚上會睡得很沉。', ground: { f: 'turf', b: 'rubber', s: 'turf' }, wall: { f: 'wood', b: 'wood', l: 'wood', r: 'wood', h: 0.9 }, gate: 'fold', items: 'mailbox@f playset@b sandbox@b kidswing@b bigtramp@f seesaw@b treehouse@s goal@f sandbox@s shade@b doghouse@f minitrain@s gnome@f shade@f gnome@s shade@s flowerbed@f' },
  farm: { n: '小小農場', say: '早餐的蛋，自己走去雞舍拿。', ground: { f: 'gravel', b: 'soil', s: 'grass' }, wall: { f: 'wood', b: 'wood', l: 'wood', r: 'wood', h: 1.3 }, gate: 'swing', items: 'mailbox@f greenhouse@b coop@b veggie@b veggie@b scarecrow@b fruit@b veggie@b veggie@b shed@s fruit@f doghouse@f fruit@s fruit@s veggie@s veggie@s flowerbed@f fruit@f pergola@s fruit@b fruit@f' },
  party: { n: '烤肉派對', say: '朋友說下次換他家，然後永遠都在你家。', ground: { f: 'conc', b: 'slate', s: 'slate' }, wall: { f: 'none', b: 'brick', l: 'brick', r: 'brick', h: 1.3 }, gate: 'none', items: 'mailbox@f bbq@b firepit@b outsofa@b pizza@b picnic@b bulbs@b hoop@f icecart@f outscreen@b hammock@s bulbs@s picnic@s shade@b shade@f picnic@s planter@s planter@b planter@f shade@f' },
  odd: { n: '怪奇花園', say: '外送員一定找得到這一家。', ground: { f: 'grass', b: 'grass', s: 'gravel' }, wall: { f: 'hedge', b: 'hedge', l: 'hedge', r: 'hedge', h: 0.9 }, gate: 'torii', items: 'dino@f minitrain@b giantcat@b moai@s moai@s moai@s flagpole@f topiary@f topiary@f gnome@f topiary@b topiary@b shrine@b gnome@b fountain@b giantcat@f topiary@b gnome@s moai@s topiary@f' },
};
const STAY = (i) => ITEMS[i.t].g === '水電設備' || ITEMS[i.t].g === '車' || i.t === 'car' || i.t === 'charger', MID = new Set('koi minitrain sandbox firepit picnic bigtramp wadepool fountain beachset lounger dino giantcat seesaw veggie pergola outdining goal'.split(' ')); // STAY：發電機、水塔和車不會被收走。MID：放中間好看的，其他的靠牆
const gap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3])), hit = (a, b) => a[0] < b[2] - 0.02 && b[0] < a[2] - 0.02 && a[1] < b[3] - 0.02 && b[1] < a[3] - 0.02;
export const kitNow = (D) => { const J = JSON.stringify, now = J([D.ground, D.wall, D.gate]); return Object.keys(KITS).find((id) => { const c = cleanYard({ ...D, ground: KITS[id].ground, wall: KITS[id].wall, gate: KITS[id].gate }); return J([c.ground, c.wall, c.gate]) === now; }); };
// 幫一樣東西找好看的位置：樹、小屋這種靠牆、面向院子；桌子、水池這種放中間；彼此隔開一點，車道和走道空著
function spot(t, fr, list, k, Z, n, back) { // back：1F 後面的落地窗，外面要走得出去
  const [a, b, c, e] = Z[k], B = fr.box, [w, d, h] = ITEMS[t].s, x0 = Math.max(a, B[0]) + 0.08, x1 = Math.min(c, B[2]) - 0.08, z0 = Math.max(b, B[1]) + 0.08, z1 = Math.min(e, B[3]) - 0.08, has = list.filter((i) => !ITEMS[i.t].flat).map(footprint), no = [...fr.bl.filter((q) => !q[3] || h > q[3]).map((q) => q[0]), ...(hasCar(fr) ? [[0.1, -99, fr.f - 1.3, -0.2]] : [])], room = roomy(fr, list, [back]), off = t === 'kidswing' ? 0.7 : 0; let best = null; // off：鞦韆後面留一步，朋友才能站在那裡推
  const add = (x, z, r, v) => { const i = { x: Math.round(x * 20) / 20, z: Math.round(z * 20) / 20, r }, p = footprint({ ...i, t }); if (p[0] < x0 - 0.06 || p[1] < z0 - 0.06 || p[2] > x1 + 0.06 || p[3] > z1 + 0.06 || no.some((q) => hit(p, q)) || has.some((q) => hit(p, q))) return; if (!room.fits({ ...i, t })) return; const near = Math.min(2, ...has.map((q) => gap(p, q))), s = v + (near < 0.35 ? near * 2 - 0.7 : 0) + near * 0.5 + (((Math.sin(x * 12.9 + z * 78.2 + n * 3.7) * 437.5) % 1) + 1) * 0.12 - (room.push({ ...i, t }) ? 0 : 1.2); if (!best || s > best.s) best = { s, ...i }; };
  if (t === 'mailbox') for (let x = fr.f + 1.7; x < x1; x += 0.2) add(x, z0 + d / 2, 180, 3 - Math.abs(x - fr.f - 1.75));
  else if (MID.has(t)) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, S = Math.max(x1 - x0, z1 - z0); for (const r of t === 'dino' || t === 'giantcat' ? [k === 'f' ? 180 : k === 's' ? 90 : 180] : [0, 90]) for (let z = z0 + 0.4; z < z1; z += 0.3) for (let x = x0 + 0.4; x < x1; x += 0.3) add(x, z, r, 1 - (Math.hypot(x - cx, z - cz) / S) * 1.6); }
  else { // 靠牆：背貼牆，面朝院子。角落多一點分數，靠房子的那一面少一點
    const row = (axis, at, r, v) => { const [p, q] = axis === 'x' ? [x0, x1] : [z0, z1]; for (let u = p + w / 2; u <= q - w / 2 + 0.01; u += 0.25) { const v2 = v + (Math.min(u - p - w / 2, q - w / 2 - u) < 0.3 ? 0.25 : 0); if (axis === 'x') add(u, at, r, v2); else add(at, u, r, v2); } };
    row('z', x0 + d / 2 + off, 90, 0.8); if (k !== 's') row('z', x1 - d / 2 - off, 270, 0.8); else row('z', -0.3 - d / 2, 270, 0.2); if (k === 'b') row('x', z1 - d / 2 - off, 180, 1); if (k === 'f') { row('x', z0 + d / 2, 0, 0.6); row('x', -0.3 - d / 2, 180, 0.3); }
  }
  return best && { x: best.x, z: best.z, r: best.r };
}
export function dressYard(D, id) {
  const k = KITS[id]; Object.assign(D, cleanYard({ ...D, ground: k.ground, wall: k.wall, gate: k.gate })); const old = D.away.yard || [], { yard: _, ...cut } = D.cut || {}; D.cut = cut; D.items.yard = D.items.yard.filter(STAY); D.away = { ...D.away, yard: old.filter(STAY) }; tidyYard(D); const Z = zonesOf(D), fr = yardFrame(D), kept = D.items.yard.length, back = outs(D); let left = 0, n = 0; // 先讓收起來的發電機和車回來，再擺新的
  for (const w of k.items.split(' ')) { const [t, z] = w.split('@'), s = spot(t, fr, D.items.yard, z, Z, n++, back); if (s) D.items.yard = [...D.items.yard, { id: fresh(t, [...old, ...D.items.yard]), t, ...s }]; else left++; } return { put: D.items.yard.length - kept, left };
}
