'use strict';
// 資料：讀寫 IndexedDB。試用版和正式版用不同的帳本，不會互相影響
const L = Logic;
const PREVIEW = location.pathname.includes('/preview/');
const DB_NAME = PREVIEW ? 'jiyibi-preview' : 'jiyibi';
const KV = ['cats', 'rules', 'budget', 'catBudgets', 'startDay', 'quick', 'theme', 'recurring', 'events', 'evOn', 'noQuick', 'lastBackup', 'since'];
let db, S;

const today = () => L.ymd(new Date());
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function openDB() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('tx', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
function readAll() {
  return new Promise((ok, no) => {
    const t = db.transaction(['tx', 'kv']), txs = t.objectStore('tx').getAll(), kv = {};
    for (const n of KV) { const r = t.objectStore('kv').get(n); r.onsuccess = () => { kv[n] = r.result; }; }
    t.oncomplete = () => {
      const cats = kv.cats ? L.withLook(kv.cats) : L.defaultCats();
      ok({ txs: txs.result.map(t => ({ ...t, ...L.fixRef(t, cats) })), cats, rules: kv.rules || {}, ...L.cleanPrefs(kv, cats), lastBackup: kv.lastBackup || 0, since: kv.since || 0 });
    };
    t.onerror = () => no(t.error);
  });
}
// 一次寫入全部成功或全部不變；寫成功後才更新畫面用的資料
function commit({ put = [], del = [], all = null, kv = {} }) {
  return new Promise((ok, no) => {
    const t = db.transaction(['tx', 'kv'], 'readwrite'), tx = t.objectStore('tx');
    if (all) { tx.clear(); all.forEach(x => tx.put(x)); }
    put.forEach(x => tx.put(x));
    del.forEach(id => tx.delete(id));
    for (const [k, v] of Object.entries(kv)) t.objectStore('kv').put(v, k);
    t.oncomplete = () => {
      if (all) S.txs = all;
      const drop = new Set([...del, ...put.map(x => x.id)]);
      if (drop.size) S.txs = [...S.txs.filter(x => !drop.has(x.id)), ...put];
      Object.assign(S, kv);
      ok();
    };
    t.onerror = t.onabort = () => no(t.error);
  });
}
// 套用會同時改到分類和帳目的結果（合併、移動、刪除分類）
const applyState = async r => {
  await commit({ all: r.txs, kv: { cats: r.cats, rules: r.rules, recurring: r.recurring, ...(r.catBudgets ? { catBudgets: r.catBudgets } : {}) } });
  resetStats();
};

const catById = id => S.cats.find(c => c.id === id) || S.cats.find(c => c.id === 'other');
const subName = (c, id) => { const s = c.subs.find(x => x.id === id); return s ? s.name : c.subs.length ? '未細分' : ''; };
const pathOf = t => { const c = catById(t.cat), s = subName(c, t.sub); return c.name + (s ? '／' + s : ''); };
const sumOf = f => S.txs.reduce((n, t) => f(t) ? n + t.amount : n, 0);
const nowPeriod = () => L.periodOf(today(), S.startDay);
const inRange = k => { const r = L.periodRange(k, S.startDay); return t => t.date >= r.from && t.date < r.to; };

const money = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US');
const md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
const WEEK = '日一二三四五六';
function dayLabel(d, week) {
  const y = new Date(); y.setDate(y.getDate() - 1);
  const [Y, m, n] = d.split('-').map(Number), w = week ? ` 週${WEEK[new Date(Y, m - 1, n).getDay()]}` : '';
  if (d === today()) return '今天' + w;
  if (d === L.ymd(y)) return '昨天' + w;
  return (Y === new Date().getFullYear() ? '' : Y + '/') + md(d) + w;
}
function periodLabel(k) {
  const [y, m] = k.split('-').map(Number), Y = new Date().getFullYear();
  return (y === Y ? '' : y + ' 年 ') + m + ' 月';
}
const periodNote = k => { if (S.startDay === 1) return ''; const d = L.periodDays(k, S.startDay); return `${md(d[0])} – ${md(d[d.length - 1])}`; };

function toNumber(text) {
  const n = Number(L.norm(String(text)).replace(/[,$\s]/g, ''));
  return Number.isInteger(n) && n > 0 && n <= 99999999 ? n : null;
}
