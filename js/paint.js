// 顏色和材質的總表：整棟的外觀、每個房間的地板和牆、家具換色，能選什麼都在這裡。
import { STYLES } from './styles.js';

export const HUES = {
  snow: ['雪白', '#fbfbf8'], milk: ['米白', '#f3ecdf'], oat: ['燕麥', '#ddcfb8'], latte: ['奶茶', '#c6a98a'], caramel: ['焦糖', '#b0763f'], walnut: ['胡桃', '#6d4a34'], cocoa: ['深咖啡', '#44302a'],
  butter: ['奶油黃', '#f8e4a0'], mustard: ['芥末黃', '#d8a32f'], peach: ['蜜桃', '#f7c9ae'], coral: ['珊瑚橘', '#ef7653'], brick: ['磚紅', '#ad5038'], sakura: ['櫻花粉', '#f2c3cd'], wine: ['酒紅', '#74303c'],
  matcha: ['抹茶', '#b3c48c'], sage: ['鼠尾草綠', '#8fa58f'], forest: ['森林綠', '#335c49'], mint: ['薄荷', '#bde4d4'], lake: ['湖水綠', '#4fb5b0'], sky: ['天空藍', '#afd5ea'], ocean: ['海藍', '#2d6f9a'],
  navy: ['深藍', '#26365a'], lilac: ['薰衣草紫', '#c8b9e0'], grape: ['葡萄紫', '#5f4579'], mist: ['淺灰', '#d2d7d5'], stone: ['水泥灰', '#979f9d'], slate: ['鐵灰', '#4a5355'], ink: ['墨黑', '#20272a'],
};
// 地板：名字、花樣、顏色、多霧（1 是完全不反光）
export const GROUND = {
  oak: ['橡木', 'wood', '#c79d6d', 0.6], ash: ['洗白木', 'wood', '#dccdb4', 0.6], teak: ['胡桃木', 'wood', '#74503a', 0.55], ebony: ['炭黑木', 'wood', '#3d3835', 0.55], herring: ['人字拼', 'herring', '#c3996b', 0.55], herring2: ['深色人字拼', 'herring', '#7a543c', 0.55],
  tatami: ['榻榻米', 'tatami', '#c2c28c', 0.95], terrazzo: ['磨石子', 'terrazzo', '#e6e0d4', 0.4], terrazzo2: ['墨綠磨石子', 'terrazzo', '#3c574c', 0.4], flower: ['復古花磚', 'flower', '#2d6d8c', 0.55], flower2: ['磚紅花磚', 'flower', '#a34c36,#f0e6d2,#3f6f60', 0.55],
  marble: ['白大理石', 'marble', '#f1efeb', 0.22], marble2: ['黑大理石', 'marble', '#2c2f31', 0.22], hex: ['六角磚', 'hex', '#e6ebe6', 0.55], check: ['黑白棋盤', 'check', '#2a2e2f', 0.45], check2: ['粉紅棋盤', 'check', '#e79fab,#fbf4ee', 0.45],
  travertine: ['米色石磚', 'tile', '#dbd2c3', 0.7], slab: ['灰石板', 'tile', '#7c8685', 0.7], pool: ['湖水馬賽克', 'mosaic', '#7fcac1', 0.4], cement: ['水泥', 'noise', '#b3bab8', 0.75],
  rugw: ['米白地毯', 'pile', '#e4dbcb', 1], rugg: ['灰地毯', 'pile', '#7d8384', 1], rugn: ['深藍地毯', 'pile', '#31456b', 1], rugr: ['紅地毯', 'pile', '#9a3536', 1], rugf: ['森林綠地毯', 'pile', '#3d5f4e', 1], grass: ['假草皮', 'grass', '#6ba257', 1], lava: ['地板是岩漿', 'lava', '#ff5a1f', 0.8],
};
// 牆面材質：名字、花樣、顏色、遠看的平均色、用在哪（i 室內，o 外牆）
export const COVER = {
  redbrick: ['紅磚', 'brick', '#a9583f', '#a45f49', 'io'], whitebrick: ['白磚', 'brick', '#ece7de', '#e2dcd1', 'io'], blackbrick: ['黑磚', 'brick', '#41474a', '#3d4346', 'io'], ding: ['米色二丁掛', 'ding', '#c9b79c', '#c1af95', 'o'], ding2: ['灰色二丁掛', 'ding', '#8b9795', '#85908e', 'o'], ding3: ['紅褐二丁掛', 'ding', '#8d4c39', '#874a38', 'o'],
  conc: ['清水模', 'conc', '#bcc2c0', '#b6bcba', 'io'], plank: ['木牆板', 'plank', '#b78658', '#b08154', 'io'], plank2: ['深色木牆板', 'plank', '#5f4535', '#5b4233', 'io'], rock: ['石材', 'rock', '#cfc6b6', '#c6bdad', 'io'], subway: ['白色小磚', 'subway', '#f3f5f2', '#eceeeb', 'io'], subway2: ['綠色小磚', 'subway', '#2f6b57', '#37705d', 'io'],
  scale: ['魚鱗磚', 'scale', '#4fb0ab', '#66b6b0', 'io'], scale2: ['粉紅魚鱗磚', 'scale', '#eeaab6', '#eeb6bf', 'io'], stripe: ['條紋壁紙', 'stripe', '#a3bfb1', '#ccd8cb', 'i'], stripe2: ['粉紅條紋', 'stripe', '#efb7b9', '#f3d6d0', 'i'], dot: ['點點壁紙', 'dot', '#f0a98f', '#f7ddcf', 'i'], star: ['星空', 'star', '#1f2b52', '#26325a', 'io'], jungle: ['叢林壁紙', 'jungle', '#3a7358', '#356650', 'i'],
};
// 晚上的燈。每層不同色：車庫、AI、娛樂、臥室、客廳、屋頂
export const LIGHTS = { warm: ['暖黃', '#ffcf96'], day: ['白光', '#f2f5ff'], amber: ['琥珀', '#ff9a42'], pink: ['粉紅', '#ff7db0'], purple: ['紫光', '#a884ff'], blue: ['海藍', '#58aaff'], green: ['極光綠', '#6dffbd'], red: ['火鍋紅', '#ff5a48'], rainbow: ['每層不同色', '#ff6a5a,#ffb23e,#ffe45c,#5cf0a0,#58b4ff,#b58aff'] };
export const STRINGS = { bulb: ['暖黃小燈泡', '#ffd58a'], bulbs: ['彩色小燈泡', '#ff6a5a,#ffd23c,#5cf0a0,#58b4ff,#ff8ad0'] };
export const BALCONY = { cafe: ['小桌椅', 'cafe'], wash: ['曬衣服', 'wash'], herb: ['滿滿的盆栽', 'herb'], duck: ['一排小鴨', 'duck'], bare: ['什麼都不放', 'bare'] };

// 整棟能換的部位。kind 是選項從哪張表來：hue 純色、outer 純色加外牆材質、inner 純色加室內材質、ground 地板
export const DECO = {
  外觀: [['facade', '外牆', 'outer'], ['frame', '窗框', 'hue'], ['louver', '格柵和車庫門', 'hue'], ['rail', '欄杆', 'hue'], ['balcony', '陽台', 'balcony']],
  室內: [['main', '主要地板', 'ground'], ['wall', '牆', 'inner'], ['wet', '浴室地板', 'ground'], ['door', '房門', 'hue'], ['stair', '樓梯', 'hue'], ['cabin', '電梯車廂', 'hue']],
  屋頂: [['tile', '泳池', 'hue'], ['deck', '甲板', 'hue']],
  燈光: [['lamp', '晚上的燈', 'light'], ['string', '燈串', 'string']],
};
export const PARTS = Object.fromEntries(Object.entries(DECO).flatMap(([group, l]) => l.map(([id, name, kind]) => [id, { id, name, kind, group }])));
const LIST = { hue: [HUES], outer: [HUES, COVER], inner: [HUES, COVER], ground: [GROUND], light: [LIGHTS], string: [STRINGS], balcony: [BALCONY] };
export const choices = (kind) => LIST[kind].map((t) => Object.entries(t).filter(([, v]) => t !== COVER || v[4].includes(kind === 'outer' ? 'o' : 'i')));
const has = (kind, v) => typeof v === 'string' && choices(kind).some((l) => l.some(([k]) => k === v));
export const nameOf = (v) => (HUES[v] || GROUND[v] || COVER[v] || LIGHTS[v] || STRINGS[v] || BALCONY[v] || [''])[0];

// 現成的整棟配色
export const SETS = {
  taichung: ['老台中洋樓', { facade: 'redbrick', frame: 'snow', louver: 'forest', rail: 'forest', balcony: 'herb', main: 'terrazzo', wall: 'milk', wet: 'flower', door: 'forest', stair: 'walnut', cabin: 'walnut', tile: 'lake', deck: 'walnut' }],
  greece: ['希臘小島', { facade: 'snow', frame: 'ocean', louver: 'ocean', rail: 'ocean', balcony: 'cafe', main: 'travertine', wall: 'snow', wet: 'flower', door: 'ocean', stair: 'snow', cabin: 'sky', tile: 'ocean', deck: 'snow' }],
  kyoto: ['京都町家', { facade: 'plank2', frame: 'cocoa', louver: 'walnut', rail: 'cocoa', main: 'tatami', wall: 'oat', wet: 'slab', door: 'walnut', stair: 'walnut', cabin: 'walnut', tile: 'forest', deck: 'cocoa', lamp: 'amber' }],
  loft: ['工業風', { facade: 'conc', frame: 'ink', louver: 'ink', rail: 'ink', balcony: 'bare', main: 'cement', wall: 'redbrick', wet: 'slab', door: 'slate', stair: 'slate', cabin: 'slate', tile: 'ocean', deck: 'walnut', lamp: 'amber', string: 'bulb' }],
  jungle: ['叢林樹屋', { facade: 'plank', frame: 'walnut', louver: 'forest', rail: 'walnut', balcony: 'herb', main: 'herring2', wall: 'jungle', wet: 'hex', door: 'caramel', stair: 'caramel', cabin: 'forest', tile: 'forest', deck: 'caramel', lamp: 'green' }],
  candy: ['棉花糖', { facade: 'sakura', frame: 'snow', louver: 'lilac', rail: 'snow', main: 'ash', wall: 'stripe2', wet: 'check2', door: 'sky', stair: 'milk', cabin: 'sakura', tile: 'sakura', deck: 'milk', lamp: 'pink' }],
  night: ['暗夜騎士', { facade: 'blackbrick', frame: 'ink', louver: 'ink', rail: 'mustard', balcony: 'bare', main: 'marble2', wall: 'slate', wet: 'marble2', door: 'ink', stair: 'ink', cabin: 'mustard', tile: 'navy', deck: 'slate', lamp: 'purple' }],
  space: ['太空基地', { facade: 'star', frame: 'mist', louver: 'mist', rail: 'lilac', balcony: 'bare', main: 'rugn', wall: 'star', wet: 'marble2', door: 'lilac', stair: 'mist', cabin: 'grape', tile: 'grape', deck: 'slate', lamp: 'blue', string: 'bulb' }],
  xmas: ['聖誕節', { facade: 'snow', frame: 'forest', louver: 'forest', rail: 'mustard', main: 'herring', wall: 'milk', wet: 'check', door: 'wine', stair: 'wine', cabin: 'forest', tile: 'mint', deck: 'snow', lamp: 'warm', string: 'bulbs' }],
  party: ['彩虹派對', { facade: 'scale2', frame: 'snow', louver: 'lake', rail: 'mustard', balcony: 'duck', main: 'check2', wall: 'dot', wet: 'pool', door: 'lake', stair: 'mustard', cabin: 'lilac', tile: 'grape', deck: 'peach', lamp: 'rainbow', string: 'bulbs' }],
};
const flat = (d) => JSON.stringify(Object.entries(d).sort()); export const kitOf = (deco) => Object.keys(SETS).find((id) => flat(SETS[id][1]) === flat(deco)); // 現在剛好是哪一套
export const inkOf = (v) => (HUES[v] || LIGHTS[v] || STRINGS[v])?.[1].split(',')[0] || COVER[v]?.[3] || GROUND[v]?.[2].split(',')[0] || '';

// ---------- 換成 3D 用的顏色 ----------
export const wallOf = (v) => (COVER[v] ? { color: COVER[v][3], kind: COVER[v][1], ink: COVER[v][2] } : HUES[v] ? { color: HUES[v][1] } : null);
const ground = (v) => (GROUND[v] ? GROUND[v].slice(1) : null);
export function styled(style, deco = {}) { // 風格打底，自己挑的蓋上去。id 不變：家具的造型還是同一套
  const S = STYLES[style], hue = (k, d) => (deco[k] ? HUES[deco[k]][1] : d), out = wallOf(deco.facade), inn = wallOf(deco.wall);
  return { ...S, facade: out?.color || S.facade, clad: out?.kind ? out : null, wall: inn?.color || S.wall, wrap: inn?.kind ? inn : null, frame: hue('frame', '#22302f'), louver: hue('louver', S.louver), rail: hue('rail', S.metal), door: hue('door', '#8a5a3a'), stair: hue('stair', S.wood), cabin: hue('cabin', S.wood), lid: hue('cabin', S.metal), deck: hue('deck', S.wood), tile: hue('tile', '#4fc3bd'), dyed: !!deco.tile,
    main: ground(deco.main) || S.main, wet: ground(deco.wet) || S.wet, lamps: deco.lamp ? LIGHTS[deco.lamp][1].split(',') : null, bulbs: deco.string ? STRINGS[deco.string][1].split(',') : null, balcony: deco.balcony || '' };
}

// ---------- 家具能換的部位 ----------
// 鍵是風格裡的顏色名稱，或造型裡寫死的顏色（後面跟著同色系的深淺）
const RAW = {
  sofa: 'fabric:布面 cushion:坐墊', armchair: 'fabric2:布面', coffee: 'stone:桌面 wood:桌腳', tv: 'wood:電視櫃', lamp: '#ffe2b0:燈罩 metal:燈桿', cornersofa: 'fabric:布面 cushion:坐墊', massage: 'leather:皮面 cushion:內墊', hangchair: 'wood:藤編 cushion:坐墊', beanbag: 'fabric2:布面', fireplace: 'white:外框',
  shelf: 'wood:書架 dark:背板', rackshelf: 'metal:架子', plant: '#e9e4da:花盆', rug: 'rug:外圈 rug2:中間', roundrug: 'rug:外圈 rug2:中間', tree: 'pot:花盆', pendant: '#ffe2b0,#ffd699,#fff0cf:燈泡 metal:燈架', neon: 'dark:底板', telescope: 'white:鏡筒 wood:腳架', growshelf: 'metal:架子', giantduck: '#ffd23c,#ffc125:身體',
  dining: 'wood:桌子 fabric2:椅子', island: 'dark:櫃體 stone:檯面', kitchen: 'wood:下櫃 white:上櫃', fridge: '#c9d0ce:機身', bar: 'dark:櫃體 stone:檯面', longtable: 'wood:桌子 fabric2:椅子', sideboard: 'wood:櫃體', minikitchen: 'wood:下櫃 white:上櫃', vending: 'accent:機身',
  bed: 'wood:床架 fabric:床頭', wardrobe: 'wood:櫃體', dresser: 'wood,white:桌子 fabric2:椅子', islandCloset: 'white:櫃體 stone:檯面', singlebed: 'wood:床架 fabric2:被子', bunk: 'wood:床架 fabric2,accent:被子', mirror: 'wood:鏡框', tent: 'accent:帳布 cushion:裡面', slide: '#ffd23c:滑道 #7fd9d2:架子', toys: 'wood:櫃子',
  tub: 'ceramic:缸身', vanity: 'wood:櫃子 stone:檯面', shower: 'stone:地板', toilet: 'ceramic:外殼', basin: 'wood:櫃子 ceramic:臉盆', washer: '#eef1ef:機身', sauna: 'wood:木頭', laundry: 'wood:櫃子 stone:檯面', dryrack: 'fabric2:大毛巾 accent:T_恤',
  desk: 'wood:桌面 dark:椅子', smalldesk: 'wood:桌子 fabric2:椅子', board: 'metal:外框', bench: '#3c4948,#5b6a69:櫃體 wood:檯面', printer: 'wood:櫃子', easel: 'wood:木頭', meet: 'fabric2:椅子 wood:桌子', coffeebar: 'dark:櫃體 stone:檯面',
  recliner: 'leather:皮面', sofabed: 'fabric2:布面', piano: '#1d2527:琴身 leather:琴椅', arcade: 'accent:機身', popcorn: '#ff5b3a,accent:機身', karaoke: 'dark:機身', esports: 'accent:椅子 metal:桌腳', claw: 'accent:機身', mahjong: '#2f8f6c:桌布 leather:椅子', billiard: '#2f9c86,#25806f:桌布 wood:桌身', pingpong: '#2b8d9b:桌面', darts: 'accent:面板 dark:機身', drums: 'accent:鼓身 rug,rug2:地毯', guitar: '#f0c98a:木吉他', grandpiano: 'dark:琴身', dj: 'dark:台子 accent:面板',
  treadmill: '#2a3436:機身', powerrack: '#2a3436:架子', dumbbell: '#3c4948:架子', mat: 'accent:墊面', punchbag: 'accent:袋子', spinbike: 'accent:車身', climbwall: 'wood:牆板 accent:軟墊', trampoline: 'accent:護墊',
  tatami: 'wood:木框 #c3c48c,#b7ba80:榻榻米', teatable: 'wood:木頭 accent:凳面', altar: 'leather:桌子', cattree: 'fabric2:布面 fabric:貓屋', dogbed: 'fabric2:布面', aquarium: 'wood:櫃子 dark:框', car: 'car:車身', charger: '#f3f6f5:機身', toolcab: '#3c4948,#5b6a69:櫃體', bike: 'accent:車架', shoes: 'wood:櫃體', stool: 'fabric2:坐墊',
  lounger: 'white:布面 wood:木架', umbrella: 'accent:傘面', bbq: 'dark:櫃體 stone:檯面', outsofa: 'white:坐墊 wood:木架', outdining: 'wood:桌子 fabric2:椅子', hottub: 'wood:外殼 #5fd3cb:水光', planter: 'pot:外框', gazebo: 'wood:木架 cushion:布幔', swing: 'wood:架子 fabric2:坐墊', firepit: 'stone:石頭', veggie: 'wood:木框', outscreen: 'dark:外框',
  shade: 'leaf,leaf2:葉子', bigtree: 'leaf,leaf2:葉子', palm: 'leaf,leaf2:葉子', pine: 'leaf,leaf2:葉子', hedge: 'leaf,leaf2:葉子', putting: 'leaf,leaf2:草地', cherry: '#f7b9c6,#fbcbd6,#f28fa6,#fff1f3,#e8718f:花', maple: '#d8492f,#ef7a3c,#f2a13f:葉子', frangi: '#fffaf0:花 leaf,leaf2:葉子', fruit: '#ffb02e,#ff7a45,#ffd23c:果子 leaf,leaf2:葉子', bamboo: '#a8c060,#bccb6e,#94b356:竹子 leaf,leaf2:葉子', bush: 'leaf,leaf2:葉子 #fff4e4,#ffb02e:小花', topiary: 'leaf,leaf2:葉子 pot:花盆', flowerbed: '#ff5b3a,#ffd23c,#f28fa6,#f4f6f4:花 stone:外框',
  pathlight: 'metal:燈柱', uplight: 'metal,dark:燈殼', bulbs: '#ffe2b0,#ffd699:燈泡 wood:柱子', stonelamp: 'stone:石頭', outtub: 'wood:木頭', wadepool: '#ff5b3a:一圈 #f4f6f4:另一圈', koi: '#ff7a2e:魚 stone:石頭', fountain: 'stone:石頭', rockery: 'stone:石頭', outsink: 'white:檯子 wood:木頭', pizza: 'accent:窯身 stone:檯面', picnic: 'wood:木頭 accent:桌巾', hammock: 'accent:布面 wood:木架', beachset: 'accent:傘面 fabric2:毛巾', pergola: 'wood:木架', icecart: 'accent:車身 white:棚子',
  hoop: 'accent:籃框', kidswing: 'accent:坐墊 wood:架子', playset: 'accent:屋頂 wood:木頭', sandbox: 'wood:木框', bigtramp: 'accent:護墊', goal: 'white:門柱', seesaw: 'accent:板子', treehouse: 'wood:木頭 accent:屋頂', minitrain: 'accent:車頭 #2f7f86:車廂', shed: 'wood:牆板 accent:門', greenhouse: 'white:框架', carport: 'metal:架子', container: 'accent:外殼 #ffb02e:門', doghouse: 'accent:屋頂 wood:牆板', catrun: 'wood:框架', coop: 'accent:屋頂 wood:牆板',
  dino: '#6f9f62:身體 #48734a:條紋', giantcat: '#f2953f:身體 #c9662a:條紋', moai: 'stone:石頭', gnome: '#ff5b3a:帽子 #1fc7bd:衣服', scarecrow: 'accent:衣服 fabric2:褲子', shrine: '#f08a3c:屋頂 stone:石頭', mailbox: 'accent:信箱 wood:柱子', flagpole: 'accent:旗子', robotmower: 'accent:外殼', minicar: 'accent:車身', sportscar: 'accent:車身', camper: 'white:車身 accent:腰線', scooter: 'accent:車身 leather:坐墊', moto: 'accent:車身 leather:坐墊', golfcart: 'white:車身 accent:腰線', boat: 'white:船身 accent:腰線',
};
const PIECES = {}; export const pieces = (t) => (PIECES[t] ??= (RAW[t] || '').split(' ').filter(Boolean).map((p) => { const [k, name] = p.split(':'); return { keys: k.split(','), name: name.replace('_', ' ') }; }));
const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) || 1; }, dim = (h, k) => `#${[16, 8, 0].map((b) => Math.min(255, Math.round(((parseInt(h.slice(1), 16) >> b) & 255) * k)).toString(16).padStart(2, '0')).join('')}`;
export function dye(i, S) { // 這件家具換過色：回傳換好的風格，和造型裡寫死的顏色要換成什麼
  const T = { ...S, swap: {} }; [i.c, i.c2].forEach((v, k) => { const p = v && pieces(i.t)[k], h = v && HUES[v]?.[1]; if (!p || !h) return; for (const key of p.keys) if (key[0] === '#') T.swap[key] = dim(h, Math.min(1.25, lum(key) / lum(p.keys[0]))); else T[key] = h; }); return T;
}
export const plain = ({ c, c2, ...i }) => i; // 不看顏色的那件家具
export const wear = (i, from) => { for (const k of ['c', 'c2']) if (from[k]) i[k] = from[k]; return i; };
export function dyed(list, was) { // 重擺以後沿用原本挑的顏色：同一件先認，新來的才接手同一種、已經收走的那件，本來就在的不會被染到
  const ids = new Set(list.map((i) => i.id)), old = new Map(was.map((i) => [i.id, i])), spare = was.filter((i) => (i.c || i.c2) && !ids.has(i.id));
  return list.map((i) => { if (i.c || i.c2) return i; const o = old.get(i.id); if (o?.t === i.t) return o.c || o.c2 ? wear({ ...i }, o) : i; const k = spare.findIndex((p) => p.t === i.t); return k < 0 ? i : wear({ ...i }, spare.splice(k, 1)[0]); });
}

// ---------- 存檔：只留認得的 ----------
export function cleanDeco(x) { const out = {}; if (x && typeof x === 'object') for (const [k, p] of Object.entries(PARTS)) if (Object.hasOwn(x, k) && has(p.kind, x[k])) out[k] = x[k]; return out; }
export function cleanPaint(x, ids) { // ids(floor)：那一層現在有哪些房間
  const out = {}; if (!x || typeof x !== 'object') return out;
  for (const f of ['garage', 'ai', 'play', 'bed', 'live']) { const p = Object.hasOwn(x, f) && x[f]; if (!p || typeof p !== 'object') continue; const q = {}; for (const id of ids(f)) { const r = Object.hasOwn(p, id) && p[id]; if (!r || typeof r !== 'object') continue; const v = { ...(has('ground', r.f) && { f: r.f }), ...(has('inner', r.w) && { w: r.w }) }; if (v.f || v.w) q[id] = v; } if (Object.keys(q).length) out[f] = q; }
  return out;
}
export const cleanHues = (i) => { const n = pieces(i.t).length, ok = (v) => typeof v === 'string' && Object.hasOwn(HUES, v); return { ...(n > 0 && ok(i.c) && { c: i.c }), ...(n > 1 && ok(i.c2) && { c2: i.c2 }) }; };
