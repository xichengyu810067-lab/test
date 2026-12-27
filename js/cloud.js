// 存檔：這台裝置記一份，雲端記一份，換裝置打開也在。
// 新版存在 design/home。舊版那份 design/current 只讀不寫：新的還沒存過，就把舊的搬過來，原稿留著當備份。
import { clean, defaults, mend } from './design.js';

const KEY = 'taichung-house-v2', OLD = 'taichung-house-v1', J = JSON.stringify, $ = (id) => document.getElementById(id);
const GONE = ['revoked', 'not_granted', 'capability_disabled', 'capability_removed'], REFUSED = ['invalid_argument', 'quota_exceeded', 'transform_error'];
const backoff = (n) => Math.min(60000, 2000 * 2 ** n) * (1 + Math.random() / 2), within = (p, ms) => Promise.race([p, new Promise((_, no) => { setTimeout(no, ms, { code: 'slow' }); })]); // 雲端一直不回話，就當作這次沒成，等一下再試
const atOf = (s) => (s.exists && s.data()?.state ? Math.max(1, Number(s.data().at) || 1) : 0); // 有設計但時間壞掉的也算數，才不會被蓋掉
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

export function saver(app) { // app：{ at() 現在這份的時間, settled() 沒有拖到一半的設計, idle(), adopt(state, at, keep) 換成別份, summary(d), toast, quiet }
  // base：這份設計從雲端哪一版改來的，at 比它新就是還有沒存上去的修改。seed：搬過來的那份舊版。sent：這台送出去過的幾個版本，逾時的可能晚一點才寫進去
  // look：雲端好像變回舊的，去看一眼。over：上一次被別台換掉以後的版本。own：換掉的裡面有這台改的。told：已經浮出來說過存不到。blank：這台原本沒有存檔，畫面是預設的樣子。full：這台記得的這份，院子和水電是真的（不是從舊版的存檔補出來的預設）
  const c = { doc: null, old: null, known: false, asking: false, busy: false, again: false, look: false, timer: 0, late: 0, base: 0, seed: 0, sent: [], miss: 0, unsure: false, wait: false, over: -1, own: false, slow: false, told: false, blank: false, full: false };
  let trouble = false; const say = (t, bad = false) => { trouble = bad; $('save').textContent = t; }; // bad：連線恢復以後要自己換掉的話
  const stash = () => { try { localStorage.setItem(KEY, J({ ...app.settled(), base: c.base, sent: c.sent, seed: c.seed })); return true; } catch { return false; } }, dirty = () => app.at() > c.base;
  const alarm = (t) => { say(t); app.toast(t, { keep: true, once: true }); }, kept = () => (stash() ? '修改先記在這台裝置' : '這個瀏覽器也不讓網頁存檔，關掉後修改會不見'), meanwhile = () => `${stash() ? '修改先記在這台裝置' : '先別關掉這一頁'}，連上以後會自動存。`;
  const worry = (t) => { say(t, true); if (!c.told) { c.told = true; app.toast(t, { keep: true, stay: true }); } }, calm = (t) => { say(t); if (c.told) { c.told = false; app.toast('連上雲端了，修改都存好了。'); } }; // 一直存不到：浮出來說一次，存到了再說一聲
  const heard = () => { clearTimeout(c.late); c.known = true; if (c.slow || (c.told && !dirty())) { c.slow = c.told = false; app.quiet(true); } };
  const soon = (ms) => { clearTimeout(c.timer); c.timer = setTimeout(push, ms); };

  function open(data) { // 一打開先用這台記住的。舊版搬過來的不算修改，等真的改了什麼才存
    const hot = data?.D, mine = hot?.v === 2 ? { ...hot, base: data.base, sent: data.sent, seed: data.seed } : read(KEY);
    if (mine?.v === 2) { c.base = Number(mine.base) || 0; c.seed = Number(mine.seed) || 0; c.sent = [].concat(mine.sent || []).map(Number).filter(Boolean); c.full = mine.util !== undefined; return clean(mine); }
    const was = [hot, read(OLD)].filter((x) => x && typeof x === 'object' && Number(x.at) > 0).sort((a, b) => b.at - a.at)[0]; if (!was) return defaults(); const D = clean(was); c.seed = Number(was.at); D.at = 0; return D;
  }
  function touch() { // 剛改了什麼
    c.full = true; const ok = stash(); if (!c.doc) return ok ? say('修改已記在這台裝置') : alarm('這個瀏覽器不讓網頁存檔，關掉後修改會不見');
    if (c.known) say('存檔中'); else if (ok) say('修改已記在這台裝置'); else worry(`還沒連上雲端，${meanwhile()}`); c.miss = 0; soon(1200);
  }
  function dropped(e, text) { if (!GONE.includes(e?.code)) return false; c.doc = null; clearTimeout(c.late); alarm(text || `雲端存檔關掉了，${kept()}`); return true; }
  async function push() {
    clearTimeout(c.timer); c.timer = 0; if (!c.doc || !c.known || !(dirty() || c.look)) return; if (c.busy) { c.again = true; return; }
    c.busy = true; c.again = false; let fresh = null; const at = app.at();
    try {
      const s = await within(c.doc.get(), 15000); if (s.metadata.fromCache) throw { code: 'unavailable' }; // 離線時讀到的可能是舊的，不能當作別台沒改過
      c.unsure = c.look = false; const r = atOf(s); if (r <= c.base || c.sent.includes(r)) c.base = r; else fresh = s; // 每次寫之前先看一眼：別台裝置存過新的，就不能蓋掉；變回比較舊的，是晚到的舊存檔，要再寫一次
      if (!fresh && dirty()) { const d = app.settled(); c.sent = [...new Set([at, ...c.sent])].slice(0, 9); stash(); await within(c.doc.set({ v: 2, at, summary: app.summary(d), state: d }), 20000); c.base = at; c.miss = 0; stash(); }
      if (!fresh && !dirty()) calm('已存檔，換裝置打開也在');
    } catch (e) {
      if (dropped(e)) { /* 說過了 */ } else if (REFUSED.includes(e?.code)) alarm(`雲端存不進去，${kept()}`);
      else { c.unsure = true; soon(e?.code === 'resource_exhausted' ? 30000 : backoff(Math.min(5, c.miss))); if (++c.miss < 3) say('連線不穩，等一下再存', true); else worry(`雲端暫時存不進去，${meanwhile()}`); }
    }
    c.busy = false; if (fresh) return arrive(fresh); if (c.wait) return settle(); if (c.again || (c.doc && !c.timer && !c.unsure && (c.look || app.at() > at))) push();
  }
  async function inherit(n = 0) { // 新的那份還沒存過：看一下舊版那份，比這台記得的新，就搬過來
    if (c.asking || c.known || !c.old) return; c.asking = true; let s = null, e = null; try { s = await within(c.old.get(), 15000); if (s.metadata.fromCache) throw { code: 'unavailable' }; } catch (x) { e = x; s = null; } c.asking = false;
    if (c.known || !c.doc) return; if (!s) { if (!dropped(e)) setTimeout(() => inherit(n + 1), backoff(Math.min(5, n))); return; } if (!app.idle()) { setTimeout(() => inherit(n), 500); return; }
    const at = atOf(s), mine = app.at() > 0, blank = c.blank; heard(); c.base = 0;
    if (at > c.seed) { c.seed = at; app.adopt(s.data().state, mine ? Date.now() : 0, mine); stash(); if (mine) app.toast(blank ? '讀到你存的設計，已經換過來了。剛才的修改是在預設的樣子上改的。' : '讀到你存的設計，已經換過來了。', { back: '換回剛才改的', keep: true }); }
    say(c.seed ? '已載入上次的設計' : ''); if (dirty()) soon(600);
  }
  function arrive(s) { // 雲端的版本到了
    if (s.metadata.fromCache || s.metadata.hasPendingWrites) return; const at = atOf(s); if (!at && !c.known) return void inherit();
    const now = app.at(), old = at && at < c.base, same = at && !old && (c.sent.includes(at) || at === now), news = at && !old && !same && at !== c.base; if (news && (!app.idle() || c.busy)) { c.wait = true; return; } // 正在拖家具、拉滑桿或存檔：等放手再看
    const first = !c.known, mine = dirty(); heard();
    if (news) { // 別台裝置存了新的：以雲端為準，這台改過的放進復原；連續換掉兩次，復原也要回到這台自己的那一份
      c.told = false; const again = now === c.over, own = mine || (again && c.own), keep = mine || !first; c.base = at; c.over = keep ? at : -1; c.own = own; clearTimeout(c.timer); c.timer = 0; const got = s.data().state, whole = c.full && mend(got, app.settled()); app.adopt(whole || got, whole ? Math.max(Date.now(), at + 1) : at, keep && !again); c.full ||= got?.util !== undefined; stash(); // 還開著舊版頁面的那台存的：院子和水電照這台記得的補上，再存回去
      if (whole) { soon(600); app.toast('另一台裝置還開著舊的頁面，存進來的設計少了院子和水電。已經照這台記得的補回去了。', { keep: true, ...(keep && { back: '換回剛才這份' }) }); return say('存檔中'); }
      if (own && first && c.blank) app.toast('讀到你存的設計，已經換過來了。剛才的修改是在預設的樣子上改的。', { back: '換回剛才改的', keep: true }); else if (own) app.toast('別台裝置存過新的設計，已經換成那一份。', { back: '換回剛才這份', keep: true }); else if (!first) app.toast('已換成別台裝置剛存的設計。', { back: '換回剛才這份' });
      return say(own ? '已換成雲端存的設計，按復原可以換回來' : first ? '已載入上次的設計' : '已載入最新的設計');
    }
    if (old) { c.look = true; if (!c.busy) soon(600); return; } // 比已知的還舊：不是別台存的新設計
    if (same) { c.base = at; stash(); } else if (!at) c.base = 0;
    if (dirty()) { if (!c.busy) soon(600); } else if (first) say(at ? '已載入上次的設計' : ''); else if (trouble) calm(at ? '已存檔，換裝置打開也在' : '');
  }
  function settle() { if (!c.wait || !c.doc || !app.idle() || c.busy) return; c.wait = false; within(c.doc.get(), 15000).then((s) => (s.metadata.fromCache ? Promise.reject() : s)).then(arrive, () => { c.wait = true; setTimeout(settle, backoff(2)); }); } // 放手以後，補看剛才先擱著的雲端版本
  function listen(n = 0) {
    clearTimeout(c.late); if (!c.known) c.late = setTimeout(() => { if (c.known) return; if (c.blank && !app.at()) worry('還沒讀到你存的設計，現在看到的是預設的樣子。連上以後會自動換過來。'); else if (dirty()) worry(`雲端還沒回應，${meanwhile()}`); else say('雲端還沒回應，先用這台裝置記住的設計', true); }, 10000);
    c.doc.onSnapshot((s) => { if (s.metadata.fromCache) return; n = 0; arrive(s); }, (e) => { if (dropped(e)) return; say('雲端存檔斷線，正在重新連線', true); setTimeout(() => c.doc && listen(n + 1), backoff(n)); });
  }
  async function connect() {
    if (!window.claude?.use) return; const fresh = c.blank = !app.at() && !c.seed, late = fresh && setTimeout(() => { if (!c.known) { c.slow = true; app.toast('正在讀取你存的設計，現在看到的是預設的樣子。', { keep: true, stay: true }); } }, 1500); // 新裝置第一次打開又遇到網路慢
    let db = null; try { db = await window.claude.use('db'); } catch { /* 沒有雲端存檔也能用 */ }
    if (!db) { clearTimeout(late); c.slow = false; if (fresh) app.toast('讀不到雲端存檔，現在看到的是預設的樣子。重新整理可以再試一次。', { keep: true, stay: true }); return; }
    c.doc = db.doc('design/home'); c.old = db.doc('design/current'); say('正在讀取你存的設計'); listen();
    window.addEventListener('online', () => { if (c.known && dirty()) soon(500); }); document.addEventListener('visibilitychange', () => { if (document.hidden && c.known && dirty()) push(); });
  }
  return { open, connect, touch, settle, say, keep: () => ({ base: c.base, sent: c.sent, seed: c.seed }) };
}
