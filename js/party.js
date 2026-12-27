// 朋友來開趴：三個朋友，每一幕誰在哪裡、做什麼、說什麼。房子裡有什麼就玩什麼，沒有的話也有沒有的玩法。
import { poolBox } from './plan.js';
import { spin } from './nav.js';
import { lay } from './rooms.js';
import { WARM, pick, floor, door, out, tables, boiler, skyed } from './bits.js';
import { romp, spark } from './garden.js';

export const PALS = [ // 名字可以改，只是預設。台詞前面的「0>」「1>」「2>」就是照這個順序
  { name: '阿飽', job: '愛吃的', tag: '#ffd765', shirt: '#f4b92e', robe: '#f6cd68', hair: '#5a3a24', skin: '#dfa580', cut: 'curl', poke: ['有吃的嗎？', '我不餓，嘴巴餓。', '冰箱在幾樓？', '這個可以吃嗎？'] },
  { name: '小麥', job: '愛唱的', tag: '#a9d3fb', shirt: '#3d8fe0', robe: '#93c4f4', hair: '#2b2320', skin: '#f0c4a2', cut: 'tail', poke: ['下一首我的。', '誰切我歌？', '我還沒開嗓。', '這裡有回音，讚。'] },
  { name: '拍拍', job: '愛拍的', tag: '#d9c4f8', shirt: '#9b6bdf', robe: '#c5a8f0', hair: '#c9854a', skin: '#c98d66', cut: 'bob', poke: ['笑一個。', '你剛剛閉眼了。', '這張不能發。', '別動，光很好。'] },
];
const on = (at, pose, o = {}) => ({ at, pose, ...o }), P = (f, s, r = 0) => ({ f, s, y: 0, h: 0, r }), W = -Math.PI / 2; // P：站在某個點；W：面向鏡頭那一側
const street = (d) => { // 他們從路的那一頭走過來。站的地方要在院子裡，前院窄或那裡擺了東西，就在門口附近另外找
  const X = d.fr.f + 0.9, F = d.C.lot.front, z = -F - 1, nav = d.nav('yard'), spots = [[X - 0.7, -2.2], [X - 0.95, -0.62], [X - 0.2, -2.95]].map((p) => (p[1] > 0.4 - F && nav.cost(...p) < 45 ? p : null)), door = [[X, -1.3], [X + 0.42, -1.2]];
  spots.forEach((p, k) => { if (!p) spots[k] = d.ring('yard', door[0], 1, { near: 0.65, far: 3, taken: [...door, ...spots.filter(Boolean)] })[0].s; }); return { X, turn: [X + 0.5, z], far: [d.fr.w + 16, z], spots };
};
const TOP = { dining: 0.76, longtable: 0.76, island: 0.93, meet: 0.76, outdining: 0.76, tatami: 0.47, teatable: 0.76 }; // 可以圍著吃飯的桌子，桌面多高
function hall(d, f, i) { // 這一層哪一塊適合跳舞：有螢幕就在螢幕那一間，沒有就挑最大間的
  if (f === 'yard') return Object.assign(d.wide(f, i && spin(i, 0, 1.6)), { u: f, n: '院子' }); // 搬到院子唱，就在它前面
  const { L } = lay(f, d.fr), r = (i && L.find((q) => i.z >= q.a && i.z <= q.b)) || L.filter((q) => !['server', 'power', 'garage', 'bath'].includes(q.u)).sort((a, b) => b.b - b.a - a.b + a.a)[0] || L[0], [x0, z0, x1, z1] = r.main, x = Math.min(0.75, (x1 - x0) / 2), z = Math.min(0.75, (z1 - z0) / 2); return Object.assign([x0 + x, z0 + z, x1 - x, z1 - z], { u: r.u, n: r.n });
}

// ---------- 朋友到之前 ----------
export function* before(d) {
  const a = d.near('wardrobe', 'shelf', 'toolcab', 'sofa'), c = d.nav('pool').best([[d.fr.f - 0.75, d.fr.lift + 0.9], [d.fr.f - 0.6, d.fr.lift + 1.6], [d.fr.f - 0.9, d.fr.stair]]);
  yield { id: 'tidy', h: 11.7, m: 70, name: '大掃除', at: !a ? P(d.me.f, d.me.at, W) : a.p ? { ...a, p: null, r: a.r + Math.PI } : a, pose: a ? 'stuff' : 'look', secs: 3.8, say: { wardrobe: '收納祕訣：全部塞進去，關門。', shelf: '難的書擺前面，看起來很有深度。', toolcab: '看不懂的工具擺出來，比較專業。', sofa: '地上的東西，踢到沙發底下。' }[a?.t] || '家裡很空，十秒掃完。' };
  yield { id: 'deco', h: 13.6, m: 50, name: '掛燈串', at: P('pool', c, W), pose: 'hang', secs: 4.6, say: pick(d, ['燈串掛好了。', '插頭在另一頭。'], ['遠看是正的。', '所以請站遠一點。']) };
}

// ---------- 朋友來了 ----------
function arrive(d, h, yard) { // yard：等一下直接在院子玩，先不進屋
  const { X, turn, far, spots } = street(d), host = [X, -1.3], back = yard ? null : [out(d), door(d).s], come = (k, late, pose, o) => ({ ...on(P('garage', spots[k], d.face(spots[k], host)), pose, o), enter: [far, turn], back, late, yard }), up = d.first('fridge');
  return { id: 'arrive', h, m: 15, name: '朋友到了', at: door(d), via: [host], yard, pose: 'wave', beats: [[0.45, { pose: 'stand' }]], secs: 7.4, gain: 4, going: '♪ 叮咚，叮咚叮咚', say: pick(d, ['說好兩點。', '2>現在三點。很準時。', '0>珍奶排了一小時。'], ['1>打擾了！', '0>冰箱在幾樓？', up ? `在${floor(d, up.f)}。` : '沒有冰箱。', up ? (up.f === 'garage' ? '0>那我先冰。' : '0>有電梯，沒問題。') : '0>我們先走了。'], ['2>你家太高，拍不進去。', '0>珍奶帶四杯，剩三杯。', '有一杯在路上走丟了。']),
    pals: [come(0, 1.5, 'carry', { prop: 'box', bring: 'box' }), come(1, 0.3, 'wave', { beats: [[0.4, { pose: 'stand' }]] }), come(2, 0.8, 'snap', { prop: 'phone', beats: [[0.55, { pose: 'stand', prop: null }]] })] };
}
function tour(d, h, m = 30) { // 參觀機房。順便認識貓
  const a = d.spot('rack'); if (!a) return null; const { f, s: c, i } = a, look = [i.x, i.z], bz = lay(f, d.fr).L.find((r) => r.u === 'server')?.a ?? c[1] + 1.2, glass = [Math.min(c[0] + 0.7, d.fr.f - 1.7), bz - 0.55], ok = d.nav(f).cost(...glass) <= 3, near = d.ring(f, c, ok ? 2 : 3, { look, near: 0.6, far: 2.1 }), n = d.all('rack').length;
  return { id: 'rounds', h, m, name: '參觀機房', at: a, pose: 'look', secs: 7.2, gain: -5, fx: 'pulse', going: (k) => (k < 0.42 ? '' : k < 0.72 ? '電梯限乘四人。' : '剛剛好。'), say: d.cat === 1 ? ['2>上面有一隻貓耶。', '我沒有養貓。', '0>牠看起來不同意。'] : d.cat ? pick(d, ['這是我的伺服器。', '2>有貓！', '來看機房的，都在看貓。'], ['1>這顆按下去會怎樣？', '不要按。', '2>貓按下去了。'], ['0>這台可以打電動嗎？', '可以，但它只想算數學。', '2>貓也在算嗎？']) : pick(d, ['0>這台可以打電動嗎？', '可以，但它只想算數學。', '2>燈好漂亮，我拍一張。'], [`這裡有${n > 1 ? `${n} 櫃` : '一台'}。`, '0>裡面可以冰飲料嗎？', '它是熱的。'], ['1>這顆按下去會怎樣？', '不要按。', '1>我只是問問。']),
    pals: [on(near[0], 'look'), on(near[1], 'point', { beats: [[0.5, { pose: 'look' }]] }), on(ok ? P(f, glass, 0) : near[2], 'snap', { prop: 'phone' })] };
}
const FUN = { // 一起玩的大玩具。at：四個人各站哪裡 [x, z, 面向]，屋主是第一個；do：各自在做什麼
  billiard: { name: '撞球大賽', at: [[0.4, 1.02, 180], [-1.5, 0.1, 90], [-0.4, -1.02, 0], [1.5, -0.1, -90]], do: [['cue', { prop: 'cue' }], ['munch', { prop: 'snack' }], ['cue', { prop: 'cue', beats: [[0.55, { pose: 'cheer', prop: null }]] }], ['snap', { prop: 'phone' }]], say: [['0>這個要怎麼拿？', '反過來。', '0>難怪。'], ['1>我瞄準很久了。', '2>球也等很久了。', '白球先回家了。']] },
  pingpong: { name: '桌球大賽', at: [[1.78, 0.2, -90], [0.5, 1.2, 180], [-1.78, -0.2, 90], [-0.4, 1.2, 180]], do: [['paddle', { prop: 'bat' }], ['munch', { prop: 'snack' }], ['paddle', { prop: 'bat' }], ['snap', { prop: 'phone', beats: [[0.5, { pose: 'clap', prop: null }]] }]], say: [['1>二十比三。', '誰二十？', '1>不是你。'], ['0>球滾進電梯了。', '1>它要去頂樓。', '這局算電梯贏。']] },
  mahjong: { name: '打麻將', do: [['type'], ['type'], ['type', { beats: [[0.7, { pose: 'cheer' }]] }], ['type']], say: [['0>我要吃。', '吃牌還是吃飯？', '0>都要。'], ['1>碰！', '那是桌角。', '2>我胡了，繼續聊。']] },
  darts: { name: '飛鏢大賽', do: [['throw'], ['munch', { prop: 'snack' }], ['clap', { beats: [[0.6, { pose: 'cheer' }]] }], ['snap', { prop: 'phone' }]], say: [['1>看我的！', '那是我的牆。', '1>對不起。'], ['0>丟中有獎嗎？', '有，再丟一次。', '0>那我不丟了。']] },
  claw: { name: '夾娃娃大賽', first: 1, do: [['look', { beats: [[0.6, { pose: 'gasp' }]] }], ['arcade'], ['clap'], ['snap', { prop: 'phone' }]], say: [['0>差一點！', '它每次都差一點。', '0>再一次，最後一次。'], ['2>夾到了！', '0>又掉了。', '它就是這樣賺錢的。']] },
  grandpiano: { name: '點歌時間', do: [['piano'], ['munch', { prop: 'snack' }], ['groove', { beats: [[0.4, { pose: 'dance' }]] }], ['snap', { prop: 'phone' }]], say: [['可以點歌。', '1>要快歌。', '我只有慢歌。'], ['2>你會彈喔？', '會一首。', '2>聽得出來。']] },
  drums: { name: '組樂團', do: [['drum', { prop: 'stick' }], ['munch', { prop: 'snack', beats: [[0.4, { pose: 'clap', prop: null }]] }], ['sing', { prop: 'mic' }], ['dance']], say: [['1>我是主唱。', '0>我負責吃。', '那誰是樂團？'], ['團名想好了嗎？', '2>「電梯剛好坐滿」。', '1>我投一票。']] },
  slide: { name: '溜滑梯大賽', do: [['glide'], ['munch', { prop: 'snack' }], ['clap', { beats: [[0.5, { pose: 'cheer' }]] }], ['snap', { prop: 'phone' }]], say: [['0>換我換我！', '排隊。', '1>大人也可以溜喔？'], ['2>慢一點，拍不到。', '它就兩秒。', '2>那再來一次。']] },
  climbwall: { name: '攀岩大賽', do: [['climb'], ['munch', { prop: 'snack' }], ['point', { beats: [[0.6, { pose: 'cheer' }]] }], ['snap', { prop: 'phone' }]], say: [['1>左邊！', '哪個左邊？', '1>另一個左邊。'], ['0>上面有東西吃嗎？', '只有天花板。', '0>那我不爬了。']] },
  trampoline: { name: '彈跳床大賽', do: [['bounce'], ['munch', { prop: 'snack' }], ['clap', { beats: [[0.6, { pose: 'cheer' }]] }], ['snap', { prop: 'phone' }]], say: [['2>跳高一點。', '天花板快到了。', '2>很好，停在那裡。'], ['0>我剛吃飽。', '那你先不要。', '0>好，我再吃一點。']] },
  tatami: { name: '泡茶聊天', do: [['sip', { prop: 'cup' }], ['eat', { prop: 'fork' }], ['sip', { prop: 'cup' }], ['film', { prop: 'phone' }]], say: [['0>茶很香。', '那杯是空的。', '0>空的也很香。'], ['1>腳麻了。', '2>我也是。', '誰先站起來誰輸。']] },
  aquarium: { name: '看魚', do: [['look'], ['munch', { prop: 'snack' }], ['point', { beats: [[0.5, { pose: 'look' }]] }], ['snap', { prop: 'phone' }]], say: [['1>最胖那隻叫什麼？', `叫${PALS[0].name}。`, '0>為什麼？'], ['2>牠們在看我們。', '0>看起來很好吃。', '這缸不行。']] },
};
function play(d, t, e) { // 位子被牆或家具擋到，就改站在旁邊圍一圈
  const g = FUN[t], a = d.spot(t), { f, i } = a, nav = d.nav(f), D = Math.PI / 180, S = d.seats(f, t).slice(0, 4), sit = S.length > 3; let list = sit ? S : g.at ? g.at.map(([x, z, r]) => { const s = spin(i, x, z); return nav.cost(...s) <= 3 ? { ...P(f, s, (i.r + r) * D), i } : null; }) : [a, null, null, null]; const taken = list.filter(Boolean).map((p) => p.s), more = d.ring(f, taken[0] || a.s, 4 - taken.length, { look: [i.x, i.z], near: 0.75, far: 2.2, taken: taken.length ? taken : [[i.x, i.z]] });
  list = list.map((p) => p || more.shift()); if (g.first) list = [{ ...list[1], i }, list[0], list[2], list[3]]; const who = list.map((s, k) => { const [pose, o = {}] = g.do[k]; return on(s, pose, o); }); d.game = t; return { ...e, name: g.name, ...who[0], say: pick(d, ...g.say).map((x) => skyed(f, x)), pals: who.slice(1) };
}
function game(d, h, m = 40) { // 有機台打機台，有鋼琴點歌，有大螢幕接手把，都沒有就看牆。大玩具每次輪著玩
  const e = { id: 'game', h, m, gain: -5, secs: 7.4 }, a = d.spot('arcade'), b = d.spot('piano'), big = d.first('cinema', 'tv'), fun = Object.keys(FUN).filter((t) => d.all(t).length), turn = d.n % (fun.length + (a || b || big ? 1 : 0) || 1); if (fun[turn]) return play(d, fun[turn], e);
  if (a) { const [x, y, z] = d.ring(a.f, a.s, 3, { look: [a.i.x, a.i.z], near: 0.75 }); d.beaten = true; return { ...e, name: '電玩大賽', at: { ...x, i: a.i }, pose: 'look', beats: [[0.4, { pose: 'gasp' }]], say: pick(d, ['最高分是我，因為只有我在玩。', '0>現在不是了。', '0>我只用一隻手。'], ['四個人，一台機台。', '0>猜拳，屋主排最後。', '0>咦，破紀錄了。'], ['0>最高分這個人是誰？', '我。', '0>現在是我。']), pals: [on(a, 'onehand', { prop: 'snack', beats: [[0.72, { pose: 'cheer', prop: null }]] }), on(y, 'clap', { beats: [[0.36, { pose: 'cheer' }]] }), on(z, 'snap', { prop: 'phone' })] }; }
  if (b) { const [x, y, z] = d.ring(b.f, b.s, 3, { look: b.p, near: 0.75 }); return { ...e, name: '點歌時間', at: b, pose: 'piano', say: pick(d, ['可以點歌。', '1>隨便。', '那我彈會的那一首。'], ['1>這首我會！', '我只會這首。', '2>剛好。']), pals: [on(x, 'munch', { prop: 'snack' }), on(y, 'groove', { beats: [[0.4, { pose: 'dance' }]] }), on(z, 'snap', { prop: 'phone' })] }; }
  if (big) { const S = sit4(d, big.f, ['recliner', 'sofa', 'cornersofa', 'sofabed', 'armchair', 'beanbag'], big.i); return { ...e, name: '電玩大賽', at: S[0], pose: S[0].pose || 'pad', prop: 'pad', say: pick(d, ['四支手把，一支會自己往左走。', '0>那支給屋主。', '我剛剛是自己走下去的。'], ['1>我第一次玩。', '1>咦，我贏了？', '最怕這種人。']), pals: [on(S[1], 'pad', { prop: 'pad' }), on(S[2], 'pad', { prop: 'pad' }), on(S[3], 'pad', { prop: 'pad' })] }; }
  const w = d.hub(), c = d.clear(w, hall(d, w)), [x, y, z] = d.ring(w, c, 3, { near: 0.7 }), r = Math.PI / 2; return { ...e, name: '一起看牆', at: P(w, c, r), pose: 'stand', say: ['今天的活動：看牆。', '2>拍起來很有質感。', '0>有得吃嗎？'], pals: [on({ ...x, r }, 'stand'), on({ ...y, r }, 'stand'), on({ ...z, r }, 'snap', { prop: 'phone' })] };
}
function sit4(d, f, types, scr) { // 四個人的位子：先坐椅子，不夠的坐地上
  const S = d.seats(f, ...types).filter((s) => !scr || (d.nav(f).along(s.p, [scr.x, scr.z])[1] < 400 && d.off(s, scr) < 1.3)), look = scr && [scr.x, scr.z], c = S[0] ? S[0].s : d.clear(f, undefined, scr && spin(scr, 0, 1.75)), more = d.ring(f, c, Math.max(0, 4 - S.length), { look: look || c, near: S[0] ? 0.7 : 0.6, taken: S.map((s) => s.s) }); return [...S, ...more.map((s) => ({ ...s, p: s.s, h: 0.03, low: 1 }))];
}
function dip(d, h) { // 泳池趴：冬天的水溫看機房
  const { D, C, fr } = d, q = poolBox(fr, D.pool), w = Math.round(C.water), e = { id: 'swim', h, m: 38, name: '泳池趴', gain: -5, on: 'robe', secs: 9.4, keep: { warm: C.water }, going: (k) => (k < 0.35 ? '' : k < 0.75 ? '2>四件浴袍搭電梯，好像飯店。' : '') };
  if (!q) { const S = d.all('hottub').length ? d.seats(d.spot('hottub').f, 'hottub') : []; if (!S.length) return null; d.dip = 'tub'; return { ...e, name: '擠按摩浴缸', at: S[0], bring: 'duck', pose: 'soak', wear: 'bath', wet: 1, say: pick(d, ['四個人一缸，剛剛好。', '0>這鍋什麼湯底？', '1>我們。'], ['1>誰踢我？', '2>不是我。', '0>不是我。', '小鴨也說不是牠。']), pals: [1, 2, 3].map((k, j) => on(S[k], j === 2 ? 'film' : 'soak', { on: 'robe', wear: 'bath', wet: 1, prop: j === 2 ? 'phone' : null })) }; }
  const Z = (k) => q.z0 + q.len * k, X = q.x1 + 0.42, cx = (q.x0 + q.x1) / 2, side = (z, p, r, o) => ({ f: 'pool', s: [X, z], p, y: 0, h: 0, r, ...o }), deep = -0.11 - Math.min(q.depth, 1.22);
  if (w < 20) { d.dip = 'cold'; const s = (k) => P('pool', d.nav('pool').best([[X + 0.1, Z(0.28) + k * 0.72], [X + 0.4, Z(0.28) + k * 0.72]]), W); return { ...e, name: '泳池邊', at: s(1), pose: 'shiver', wear: 'robe', say: [`池水 ${w} 度。誰先下？`, '0>屋主先。', '1>屋主先。', '2>我負責拍。'], pals: [on(s(0), 'shiver', { on: 'robe', wear: 'robe' }), on(s(2), 'point', { on: 'robe', wear: 'robe', beats: [[0.6, { pose: 'shiver' }]] }), on(s(3), 'snap', { on: 'robe', wear: 'robe', prop: 'phone' })] }; }
  d.dip = 'pool'; return { ...e, bring: 'duck', at: side(Z(0.8), [cx - 0.05, Z(0.8)], Math.PI), pose: 'float', sink: -0.13, wear: 'swim', wet: 1, say: w >= 32 ? [`${w} 度。`, '0>這鍋什麼湯底？', '1>我們。'] : pick(d, ['1>讓開讓開！', '2>鏡頭濕了。', '0>甜甜圈能浮，不能吃。'], [C.water >= WARM ? `${boiler(d)}燒的水，剛剛好。` : `水是${boiler(d)}燒的，它盡力了。`, `1>${boiler(d)}有放鹽嗎？`, '沒有。你不要喝。'], ['0>這個甜甜圈是我的。', '1>借我浮一下。', '2>不要擋到夕陽。']),
    pals: [on(side(Z(0.42), [cx, Z(0.42)], W), 'soak', { on: 'robe', wear: 'swim', wet: 1, sink: -0.36, ring: 1 }), on(side(Z(0.13), [cx + 0.1, Z(0.13)], W, { y: deep }), 'splash', { on: 'robe', wear: 'swim', wet: 1, dive: 1, beats: [[0.4, { pose: 'tread' }]] }), on(side(Z(0.6), [q.x1 + 0.12, Z(0.6)], W, { h: 0.02 }), 'film', { on: 'robe', wear: 'swim', prop: 'phone' })] };
}
function photo(d, h) { // 夕陽下的大合照，四個人都看鏡頭。照現在站的順序排成一排，先走到隊伍後面再往前站一步，才不會從站好的人身上穿過去。blink：誰閉眼；說「這張我最好看」的那天，閉眼的不會是她自己
  const q = poolBox(d.fr, d.D.pool), R = d.row('pool', 4, 0.64, q ? q.z1 - 0.9 : -9), wear = d.dip ? 'robe' : 'day', o = { on: wear, wear }, z = (p) => (p.me.f === 'pool' ? p.me.at[1] : p === d ? 0.5 : d.crew.indexOf(p)), N = [d, ...d.crew].sort((a, b) => z(a) - z(b)), nav = d.nav('pool'), gap = [0.6, -0.6].find((k) => R.every(({ s: [x, y] }) => nav.cost(x + k, y) < 3)) || 0, at = (p) => { const r = R[N.indexOf(p)]; return { ...r, s: [r.s[0] + gap, r.s[1]] }; }, via = (p) => [R[N.indexOf(p)].s]; return { id: 'photo', h, m: 15, name: '大合照', at: at(d), via: via(d), ...o, pose: 'stand', beats: [[0.3, { pose: 'cheer' }], [0.72, { pose: 'stand' }]], secs: 6.6, gain: 3, fx: 'photo', keep: { spots: R.map((p) => p.s), line: N.map((p) => d.crew.indexOf(p)), blink: d.n % 2 ? (d.n >> 1) % 2 : d.n % 3 }, say: pick(d, ['2>我按了，十秒。', '三、二、一。', '2>有人閉眼，再一張。'], ['2>靠近一點，再靠近一點。', '三、二、一。', '2>這張我最好看，就發這張。']),
    pals: [on(at(d.crew[0]), 'stand', { ...o, via: via(d.crew[0]), beats: [[0.3, { pose: 'peace', prop: 'vee' }]] }), on(at(d.crew[1]), 'stand', { ...o, via: via(d.crew[1]), beats: [[0.3, { pose: 'wave' }]] }), on(at(d.crew[2]), 'point', { ...o, via: via(d.crew[2]), beats: [[0.3, { pose: 'peace', prop: 'vee' }], [0.72, { pose: 'point', prop: null }]] })] };
}
function feast(d, h) { // 晚餐：烤肉、火鍋，都沒有就叫披薩
  const g = d.first('bbq'), k = d.first('kitchen', 'minikitchen'), T = k && ['dining', 'longtable', 'island', 'meet', 'outdining', 'tatami', 'teatable'].map((t) => d.all(t)[0] && { t, f: d.spot(t).f }).find(Boolean), way = pick(d, ...[g && 'grill', T && 'pot'].filter(Boolean)), e = { id: 'dinner', h, m: 75, gain: -4, secs: 7.6 };
  if (way === 'grill') { const R = d.ring(g.f, g.s, 3, { look: [g.i.x, g.i.z], near: 0.7, far: 2.3 }); d.grill = true; d.ate = g.f; const talk = pick(d, ['0>這片好了嗎？', '還沒。', '0>好，我吃掉了。'], ['剩最後一片。', '1>你吃。', '2>你吃。', '0>好。'], ['烤的人負責烤。', '0>吃的人負責吃。', '很公平。']); return { ...e, name: g.f === 'yard' ? '院子烤肉' : g.f === 'pool' ? '屋頂烤肉' : '烤肉', at: g, pose: 'cook', prop: 'tongs', beats: talk.map((x, i) => [i / talk.length + 0.01, /^\d>/.test(x) ? {} : { r: W, pose: 'stand' }]), keep: { smoke: spin(g.i, -0.3, 0) }, say: talk, pals: [on(R[0], 'munch', { prop: 'fork' }), on(R[1], 'drink', { prop: 'tea' }), on(R[2], 'snap', { prop: 'phone', beats: [[0.45, { pose: 'munch', prop: 'fork' }]] })] }; }
  if (way === 'pot') { const S = d.seats(T.f, T.t), c = [S[0].i.x, S[0].i.z], more = d.ring(T.f, S[0].s, Math.max(0, 4 - S.length), { look: c, near: 0.8, taken: S.map((s) => s.s) }), all = [...S, ...more], how = (s) => (s.p ? 'eat' : 'munch'); d.ate = T.f; d.soup = true; return { ...e, name: '圍爐吃火鍋', at: all[0], pose: 'eat', prop: 'fork', keep: { pot: [...c, TOP[T.t]] }, say: pick(d, ['1>誰放香菜？', '0>我。', '1>你去坐那邊。'], ['火鍋只有一條規則。', '0>先撈先贏。', '我撈到湯匙。'], ['0>我的肉呢？', '鍋子裡沒有「我的」。', '1>剛剛那是你的？']), pals: [1, 2, 3].map((n, j) => on(all[n], how(all[n]), { prop: 'fork', ...(j === 2 ? { beats: [[0.3, { prop: 'phone', pose: all[n].p ? 'film' : 'snap' }], [0.6, {}]] } : {}) })) }; }
  const f = d.near(...tables)?.f || d.hub(), S = sit4(d, f, tables), T1 = d.things(f).find((i) => TOP[i.t]), o = S[0].i && spin(S[0].i, 0, 1.05), low = o && d.things(f).find((i) => i.t === 'coffee' && Math.hypot(i.x - o[0], i.z - o[1]) < 0.9), c = T1 ? [T1.x, T1.z, TOP[T1.t]] : low ? [low.x, low.z, 0.42] : o || d.clear(f); d.ate = f; return { ...e, name: '叫披薩', at: S[0], pose: 'eat', prop: 'fork', bring: 'box', keep: { pizza: c }, say: ['披薩八片，四個人。', '0>所以我三片。', '數學不是這樣算的。'], pals: [1, 2, 3].map((n) => on(S[n], 'eat', { prop: 'fork' })) };
}
function sing(d, h) { // 唱歌跳舞：有大螢幕就在大螢幕前面，沒有就把手機放進杯子裡
  const big = d.first('karaoke', 'cinema', 'tv'), f = big ? big.f : d.hub(), i = big?.i, box = hall(d, f, i), front = i && spin(i, 0, 1.75), hold = i ? d.nav(f).best([[0.75, 1], [-0.75, 1], [0, 1.05], [1.1, 1.2]].map((p) => spin(i, ...p)).sort((a, b) => b[0] - a[0])) : null, mic = hold && d.nav(f).cost(...hold) < 45 ? hold : null, c = d.clear(f, box, front || null, mic), R = d.ring(f, c, mic ? 2 : 3, { near: 0.75, far: 1.8, taken: mic ? [c, mic] : [c] }), [a, b, x] = mic ? [R[0], P(f, mic, d.face(mic, [c[0] - 1.2, c[1]])), R[1]] : R;
  return { id: 'sing', h, m: 110, name: !big ? '跳舞' : box?.n ? `${box.n} KTV` : big.t === 'karaoke' || box?.u === 'ktv' ? 'KTV 包廂' : box?.u === 'cinema' ? '劇院 KTV' : box?.u === 'living' ? '客廳 KTV' : '自己的 KTV', at: P(f, c, W), pose: 'dance', secs: 9.6, gain: -8, fx: 'disco', keep: { floor: c }, going: '1>副歌留給我。', say: big ? pick(d, ['1>這首我的。', '2>前面五首也是你的。', '1>副歌一起來！'], ['1>會不會太大聲？', '樓上樓下都是我家。', '1>那再大聲一點！'], ['1>這首太高，誰幫我？', '0>我只會和聲。', '你那是在嚼東西。']) : ['手機放進杯子，就是喇叭。', '0>那是我的杯子。', '1>副歌一起來！'],
    pals: [on({ ...a, r: W }, 'munch', { prop: 'snack', beats: big && d.n % 3 === 2 ? [] : [[0.3, { pose: 'dance', prop: null }]] }), on(b, 'sing', { prop: 'mic' }), on({ ...x, r: W + 0.4 }, 'snap', { prop: 'phone', beats: [[0.35, { pose: 'dance', prop: null }], [0.75, { pose: 'cheer', prop: null }]] })] };
}
function bye(d, h) { // 送客。有沙發床的話，會有一個人沒走
  const { X, turn, far, spots } = street(d), at = door(d), host = [X + 0.42, -1.2], k = d.all('sofabed').length && d.bed.t !== 'sofabed' ? d.n % 3 : -1, yard = d.me.f === 'yard'; d.stay = k; const mate = (j) => ({ ...(yard ? on(P('yard', spots[j], d.face(spots[j], host)), 'wave') : { ...on({ ...at, r: d.face(spots[j], host) }, 'wave'), via: [[X - 0.05, -1.25], spots[j]] }), ...(j === k ? {} : { leave: j === 2 ? [turn, far] : [[X + 0.25, -2.5], turn, far], off: 0.5 + j * 0.05 }) });
  return { id: 'bye', h, m: 15, name: '送客', ...(yard ? { at: P('yard', host, Math.PI) } : { at, via: [host] }), pose: 'wave', secs: 7, gain: 2, say: [...pick(d, ['1>下次換我家。', '你每次都這樣說。'], ['2>照片等等傳群組。', '上次的還沒傳。'], [d.first('fridge') ? '0>冰箱我幫你清空了。' : '0>下次我帶一台冰箱來。', '謝謝，真的不用。']), '到家說一聲。'], pals: [0, 1, 2].map(mate) };
}
export function* party(d) { d.cups = 11 + ((d.n * 5) % 9); const fun = romp(d, 15.35); yield arrive(d, 15, !!fun); if (fun) yield fun; yield fun ? tour(d, 15.85, 24) : tour(d, 15.3); yield fun ? game(d, 16.3, 24) : game(d, 15.95); yield dip(d, 16.75); yield photo(d, 17.4); yield feast(d, 18.3); yield sing(d, 20); yield spark(d, 21.9); yield bye(d, 22.2); }

// ---------- 大家回家以後 ----------
export function* after(d) {
  const k = d.stay, party = d.events.find((e) => e.id === 'sing'), c = party.floor;
  if (k >= 0) { const a = d.spot('sofabed:lie'), [host] = d.ring(a.f, a.s, 1, { look: a.p, near: 0.6, taken: [a.s] }); yield { id: 'stay', h: 22.55, m: 10, name: '有人沒走', at: host, pose: 'carry', prop: 'pillow', beats: [[0.5, { pose: 'stand', prop: null }]], secs: 5.4, say: ['末班車走了。', `${k}>好可惜。`, '看起來一點都不可惜。'], pals: [0, 1, 2].map((j) => (j === k ? on(a, 'sleep', { quilt: 1, last: 1 }) : null)) }; }
  yield { id: 'clean', h: 22.85, m: 20, name: '收拾', at: P(party.f, c, W), pose: 'stoop', prop: 'bag', secs: 4.8, gain: -2, say: pick(d, [`杯子 ${d.cups} 個。`, '來的只有三個人。'], ['地上一隻襪子。', '不是我的。'], [`杯子 ${d.cups} 個。`, '每一個都只喝一半。']) };
}
