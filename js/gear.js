// 整棟共用的設備：每一樣都能單獨換、單獨關。o 是幾選一、max 是可以裝幾台、都沒有就是裝或不裝。d 是一開始的樣子，g 是哪一類，u 是放在「水電」那一站選的
export const GEAR = [
  { id: 'lift', g: '電梯和門窗', n: '電梯', o: { s: '四人小電梯', m: '六人電梯', l: '八人大電梯', glass: '玻璃電梯' }, d: 'm', w: '五層樓，靠它活命。' },
  { id: 'window', g: '電梯和門窗', n: '窗戶', o: { std: '一般氣密窗', quiet: '隔音窗' }, d: 'std', w: '隔音窗關起來，機車和鄰居都消失。' },
  { id: 'ac', g: '空氣和水', n: '冷氣', o: { fan: '電風扇就好', s: '壁掛冷氣', duct: '藏進天花板' }, d: 's', w: '台中的夏天不開玩笑。' },
  { id: 'curtain', g: '電梯和門窗', n: '窗簾', o: { none: '不裝', hand: '手動', auto: '電動' }, d: 'hand', w: '電動的會自己打開，也算鬧鐘。' },
  { id: 'boiler', g: '空氣和水', n: '熱水器', o: { gas: '瓦斯', heat: '熱泵', elec: '電熱' }, d: 'gas', w: '熱泵熱水器比較省電，放在一樓後院。', u: 1 },
  { id: 'shutter', g: '電梯和門窗', n: '車庫門', o: { none: '不裝', roll: '電動鐵捲門', fancy: '木紋造型門' }, d: 'roll', w: '按一下遙控器，像蝙蝠俠回家。' },
  { id: 'lock', g: '電梯和門窗', n: '電子鎖', d: 1, w: '忘記帶鑰匙的人專用。' },
  { id: 'cam', g: '會連網的', n: '監視器', max: 12, d: 4, w: '主要用來看貓在幹嘛。' },
  { id: 'robot', g: '會連網的', n: '掃地機器人', max: 6, d: 2, w: '不會爬樓梯，一層一台最省事。' },
  { id: 'dehumid', g: '空氣和水', n: '除濕機', max: 6, d: 1, w: '梅雨季的救星。' },
  { id: 'wifi', g: '會連網的', n: '全棟 Wi-Fi', d: 1, w: '廁所也要滿格。' },
  { id: 'smart', g: '會連網的', n: '智慧燈光', d: 0, w: '說一聲就關燈，不用離開被窩。' },
  { id: 'erv', g: '空氣和水', n: '換氣系統', d: 0, w: '不開窗也有新鮮空氣。' },
  { id: 'water', g: '空氣和水', n: '全棟淨水', d: 0, w: '連洗澡水都過濾過。', u: 1 },
  { id: 'rain', g: '空氣和水', n: '雨水回收', d: 0, w: '下雨就是免費的澆花水。', u: 1 },
];
export const gearNow = (D) => Object.fromEntries(GEAR.map((g) => [g.id, D.gear?.[g.id] ?? g.d]));
export const boilerNow = (D) => { const b = gearNow(D).boiler; return b === 'gas' && D.util?.gas === 'none' ? 'heat' : b; }; // 沒有瓦斯就用不了瓦斯熱水器
export function cleanGear(x) { const out = {}; if (x && typeof x === 'object') for (const g of GEAR) { const v = x[g.id]; if (g.o ? typeof v === 'string' && Object.hasOwn(g.o, v) : Number.isInteger(v) && v >= 0 && v <= (g.max || 1)) { if (v !== g.d) out[g.id] = v; } } return out; }
