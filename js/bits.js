// 劇本共用的小工具：挑一句、樓層叫什麼、門口在哪、哪裡可以吃飯、傍晚在屋頂看到什麼。
export const ZH = ['一樓', '二樓', '三樓', '四樓', '五樓', '屋頂', '院子'], NUM = ['零', '一', '兩', '三', '四', '五'], WARM = 26; // WARM：池水幾度以上算舒服
export const pick = (d, ...list) => list[d.n % list.length], floor = (d, f) => ZH[d.tier(f)], ping = (d) => Math.round(d.C.floor);
export const VIEW = { z14: '球場燈亮了，今天有比賽。', z13: '火車過去了。你不用趕。', nt: '路很寬，車很少，你很閒。', sn: '以前這裡停飛機，現在停你。', z7: '看得到百貨。先不要看。', bz: '大坑在那邊。明天再爬。', old: '聞到宵夜了。還不到六點。', tp: '山很近。早起很遠。', sl: '夕陽免費，風也免費。' }; // 傍晚在屋頂看到什麼
export const view = (d) => VIEW[d.D.area] || pick(d, '整個台中都在發光。', '風很舒服，不想下樓。', '遠遠有人在放煙火。');
export const door = (d) => d.spot({ f: 'garage', s: [[d.fr.f + 0.9, 0.7]], r: 180 }), out = (d) => [d.fr.f + 0.9, -1.3], tables = ['dining', 'longtable', 'island', 'meet', 'outdining', 'tatami', 'teatable', 'picnic', 'pergola', 'outsofa', 'cornersofa', 'sofa'];
export const outside = (f) => f === 'pool' || f === 'yard', skyed = (f, x) => (outside(f) ? x.replace('天花板', '雲') : x); // 搬到戶外就沒有天花板了
export const boiler = ({ C: { heat: h, give, push } }) => (!give && !push && h.burn < 0.05 ? '太陽' : h.burn > Math.max(h.run, Math.min(give, h.want)) ? '鍋爐' : h.share < 0.5 ? '熱泵' : '機櫃'); // 池水主要是誰燒的
