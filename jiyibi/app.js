'use strict';
const L = Logic;
const $ = s => document.querySelector(s);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US');
const thisMonth = () => L.ymd(new Date()).slice(0, 7);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// 建立元素。文字一律用 textContent，使用者輸入不會被當成 HTML
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}

// ---------- 資料 ----------
let db, S; // S = { txs, cats, rules, budget, lastBackup, since }

function openDB() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('jiyibi', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('tx', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
function readAll() {
  return new Promise((ok, no) => {
    const t = db.transaction(['tx', 'kv']), txs = t.objectStore('tx').getAll();
    const kv = {}, names = ['cats', 'rules', 'budget', 'lastBackup', 'since'];
    for (const n of names) { const r = t.objectStore('kv').get(n); r.onsuccess = () => { kv[n] = r.result; }; }
    t.oncomplete = () => ok({ txs: txs.result, cats: kv.cats || L.defaultCats(), rules: kv.rules || {}, budget: kv.budget || 0, lastBackup: kv.lastBackup || 0, since: kv.since || 0 });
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
const failed = e => { console.error(e); toast('沒有存成功，請再試一次'); };

const catOf = t => S.cats.find(c => c.id === t.cat);
const subOf = t => { const c = catOf(t); return c && c.subs.find(s => s.id === t.sub); };
const path = t => { const c = catOf(t), s = subOf(t); return c.name + (s ? '／' + s.name : c.subs.length ? '／未細分' : ''); };
const sum = f => S.txs.reduce((n, t) => f(t) ? n + t.amount : n, 0);
const dayLabel = d => {
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d === L.ymd(new Date())) return '今天';
  if (d === L.ymd(y)) return '昨天';
  const [Y, m, n] = d.split('-').map(Number);
  return (Y === new Date().getFullYear() ? '' : Y + '/') + m + '/' + n;
};

// ---------- 小工具 ----------
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}
function dialog(title, body, buttons) {
  const err = h('p', { className: 'err', role: 'alert', hidden: true });
  const d = h('dialog', {}, h('h2', {}, title));
  const close = () => { d.close(); d.remove(); };
  const f = h('form', { onsubmit: async e => {
    e.preventDefault();
    const b = buttons.find(x => x.submit);
    if (!b || f.dataset.busy) return;
    f.dataset.busy = 1; err.hidden = true;
    try { await b.run(); close(); }
    catch (x) { err.textContent = x.userMessage || '沒有存成功，請再試一次'; err.hidden = false; if (!x.userMessage) console.error(x); }
    delete f.dataset.busy;
  } }, body, err, h('div', { className: 'btns' }, h('button', { type: 'button', onclick: close }, '取消'),
    buttons.map(b => h('button', { type: b.submit ? 'submit' : 'button', className: b.cls || 'primary', onclick: b.submit ? null : () => { close(); b.run(); } }, b.label))));
  d.append(f);
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  return d;
}
const oops = m => Object.assign(new Error(m), { userMessage: m });
const confirmBox = (title, text, label, run, danger) => dialog(title, h('p', {}, text), [{ label, submit: true, run, cls: danger ? 'danger plain' : 'primary' }]);

// ---------- 記帳 ----------
let feed = [], pending = null;

function loadFeed() {
  pending = null;
  feed = [...S.txs].sort((a, b) => a.created - b.created).slice(-40).map(t => ({ id: t.id, me: t.raw }));
}
const say = text => feed.push({ bot: text });

async function submitEntry(text) {
  const now = new Date();
  let p = L.parse(text, now), raw = text;
  if (p.badDate) { feed.push({ me: text }); say('這個日期不存在，請再輸入一次，例如「12/20 午餐 120」。'); return; }
  if (pending) {
    const q = pending;
    if (q.amount == null && p.amount != null && !p.item) p = { ...p, item: q.item, date: q.dateGiven ? q.date : p.date, plus: p.plus || q.plus };
    else if (!q.item && p.item && p.amount == null) p = { ...q, item: p.item, date: p.dateGiven ? p.date : q.date };
    if (p.item && p.amount != null && (p.item === q.item || p.amount === q.amount)) raw = q.raw + ' ' + text;
  }
  if (p.amount == null || !p.item) {
    feed.push({ me: text });
    if (p.amount == null && !p.item) { say('可以這樣記：「午餐 120」。'); pending = null; return; }
    say(p.amount == null ? `「${p.item}」多少錢？` : `${money(p.amount)} 是花在什麼？`);
    pending = { ...p, raw: text };
    return;
  }
  const c = L.classify(p.item, { plus: p.plus, date: p.date, now, cats: S.cats, rules: S.rules });
  const t = { id: newId(), date: p.date, item: p.item, amount: p.amount, ...c, created: Date.now(), raw };
  const month = thisMonth(), spent = () => sum(x => x.type === 'expense' && x.date.startsWith(month));
  const before = spent();
  await commit({ put: [t], kv: S.since ? {} : { since: Date.now() } });
  if (S.txs.length === 1 && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  pending = null;
  feed.push({ me: text, id: t.id, fresh: true });
  const after = spent(), B = S.budget;
  if (B && before <= B && after > B) say(`本月已超過預算 ${money(after - B)}。`);
  else if (B && before < B * .8 && after >= B * .8 && after <= B) say(`本月已用掉預算的 ${Math.floor(after / B * 100)}%，還剩 ${money(B - after)}。`);
}

function replyCard(m) {
  const t = S.txs.find(x => x.id === m.id);
  if (!t) return h('div', { className: 'bot' }, h('p', {}, '這筆已刪除'),
    m.undo && h('div', { className: 'acts' }, h('button', { className: 'link', onclick: () => commit({ put: [m.undo] }).then(render, failed) }, '復原')));
  const lines = [h('p', {}, '已記錄：', h('strong', {}, `${path(t)} ${t.type === 'income' ? '+' : ''}${money(t.amount)}`))];
  if (t.date !== L.ymd(new Date(t.created))) lines.push(h('p', { className: 'muted' }, '日期：' + dayLabel(t.date)));
  if (m.fresh) {
    const mon = t.date.slice(0, 7), name = mon === thisMonth() ? '本月' : `${+mon.slice(5)} 月`;
    const c = catOf(t), s = subOf(t), inMon = x => x.date.startsWith(mon) && x.cat === t.cat;
    lines.push(h('p', { className: 'muted' }, name + (s ? `${s.name}共 ${money(sum(x => inMon(x) && x.sub === t.sub))}，` : '') + `${c.name}共 ${money(sum(inMon))}`));
  }
  return h('div', { className: 'bot' }, lines, h('div', { className: 'acts' },
    h('button', { className: 'link', onclick: () => editTx(t) }, '修改'),
    h('button', { className: 'link', onclick: () => removeTx(t) }, '刪除')));
}
function removeTx(t) {
  return commit({ del: [t.id] }).then(() => {
    let m = feed.find(x => x.id === t.id);
    if (!m) feed.push(m = { id: t.id, me: t.raw });
    m.undo = t; render(); toast('已刪除，可在記帳頁復原');
  }, failed);
}

function renderChat(toEnd) {
  const spent = sum(t => t.type === 'expense' && t.date.startsWith(thisMonth()));
  $('#head-total').textContent = money(spent);
  $('#head-budget').textContent = !S.budget ? '' : spent > S.budget ? `超過預算 ${money(spent - S.budget)}` : `預算剩 ${money(S.budget - spent)}`;
  const box = $('#feed'), top = box.scrollTop;
  const kids = [];
  const basis = S.lastBackup || S.since;
  if (S.txs.length && basis && Date.now() - basis > 30 * 864e5)
    kids.push(h('div', { className: 'warn' }, h('span', {}, '超過 30 天沒備份了'), h('button', { className: 'link', onclick: backup }, '立即備份')));
  if (!feed.length) kids.push(h('div', { className: 'bot' }, h('p', {}, '打一句話就能記帳，寫上項目和金額就好。試試看：'),
    h('div', { className: 'examples' }, ['午餐 120', '昨天 計程車 250', '生活費 +10000'].map(x =>
      h('button', { className: 'plain', onclick: () => { $('#entry-text').value = x; $('#entry-text').focus(); } }, x)))));
  let day = '';
  for (const m of feed) {
    const t = m.id && (S.txs.find(x => x.id === m.id) || m.undo);
    const d = t ? dayLabel(L.ymd(new Date(t.created))) : day;
    if (d !== day) kids.push(h('div', { className: 'day' }, day = d));
    if (m.me) kids.push(h('div', { className: 'me' }, m.me));
    kids.push(m.id ? replyCard(m) : m.bot ? h('div', { className: 'bot' }, m.bot) : null);
  }
  box.replaceChildren(...kids.filter(Boolean));
  box.scrollTop = toEnd ? box.scrollHeight : top;
}

function editTx(t) {
  const item = h('input', { value: t.item, required: true, maxLength: 80 });
  const amount = h('input', { value: t.amount, inputMode: 'numeric', required: true });
  const date = h('input', { type: 'date', value: t.date, required: true });
  const group = type => h('optgroup', { label: type === 'income' ? '收入' : '支出' }, S.cats.filter(c => c.type === type).map(c => h('option', { value: c.id }, c.name)));
  const cat = h('select', {}, group('expense'), group('income'));
  cat.value = t.cat;
  const sub = h('select'), fresh = h('input', { maxLength: 20 });
  const subL = h('label', {}, '小分類', sub), freshL = h('label', { hidden: true }, '新小分類名稱', fresh);
  const fill = v => {
    const c = S.cats.find(x => x.id === cat.value);
    sub.replaceChildren(h('option', { value: '' }, '未細分'), ...c.subs.map(s => h('option', { value: s.id }, s.name)), h('option', { value: '+' }, '＋新增小分類'));
    sub.value = v || ''; subL.hidden = c.type === 'income'; freshL.hidden = true;
  };
  cat.onchange = () => fill(''); sub.onchange = () => { freshL.hidden = sub.value !== '+'; if (!freshL.hidden) fresh.focus(); };
  fill(t.sub);
  dialog('修改這筆', [h('label', {}, '項目', item), h('label', {}, '金額', amount), h('label', {}, '日期', date), h('label', {}, '大分類', cat), subL, freshL], [
    { label: '刪除', cls: 'danger', run: () => removeTx(t) },
    { label: '儲存', submit: true, run: async () => {
      const n = Number(L.norm(amount.value).replace(/,/g, '')), name = L.norm(item.value);
      if (!name) throw oops('請填項目');
      if (!Number.isInteger(n) || n <= 0 || n > 99999999) throw oops('金額要是大於 0 的整數');
      if (!/^\d{4}-\d\d-\d\d$/.test(date.value)) throw oops('請選日期');
      const kv = {};
      let c = S.cats.find(x => x.id === cat.value), sid = c.type === 'income' ? null : sub.value || null;
      if (sid === '+') { const r = withNewSub(c.id, fresh.value); kv.cats = r.cats; sid = r.id; }
      if (c.id !== t.cat || sid !== t.sub) kv.rules = { ...S.rules, [L.key(name)]: { cat: c.id, sub: sid } };
      await commit({ put: [{ ...t, item: name, amount: n, date: date.value, type: c.type, cat: c.id, sub: sid }], kv });
      render(); toast('已儲存');
    } }]);
}

// ---------- 分類 ----------
function checkName(cats, catId, raw, except) {
  const name = L.norm(raw || '');
  if (!name) throw oops('請填名稱');
  if (name === '未細分' || cats.find(c => c.id === catId).subs.some(s => s.id !== except && L.key(s.name) === L.key(name))) throw oops(`已經有「${name}」了`);
  return name;
}
function withNewSub(catId, raw) {
  const cats = structuredClone(S.cats), name = checkName(cats, catId, raw), id = newId();
  cats.find(c => c.id === catId).subs.push({ id, name, kw: [] });
  return { cats, id };
}
function addSub(c) {
  const name = h('input', { maxLength: 20, required: true });
  dialog(`在「${c.name}」新增小分類`, h('label', {}, '名稱', name), [{ label: '新增', submit: true, run: async () => {
    await commit({ kv: { cats: withNewSub(c.id, name.value).cats } }); render(); toast('已新增');
  } }]);
}
function manageSub(c, s) {
  const from = { cat: c.id, sub: s.id }, n = S.txs.filter(t => t.cat === c.id && t.sub === s.id).length;
  const others = S.cats.filter(x => x.type === 'expense');
  const d = dialog(`${c.name}／${s.name}`, [h('p', { className: 'muted' }, `目前有 ${n} 筆帳`), h('div', { className: 'stack' },
    h('button', { type: 'button', className: 'plain', onclick: () => { d.close(); d.remove(); rename(); } }, '改名'),
    h('button', { type: 'button', className: 'plain', onclick: () => { d.close(); d.remove(); merge(); } }, '合併到另一個小分類'),
    h('button', { type: 'button', className: 'plain', onclick: () => { d.close(); d.remove(); move(); } }, '移到別的大分類'))], []);
  function rename() {
    const name = h('input', { value: s.name, maxLength: 20, required: true });
    dialog('改名', h('label', {}, '新名稱', name), [{ label: '儲存', submit: true, run: async () => {
      const cats = structuredClone(S.cats), v = checkName(cats, c.id, name.value, s.id);
      const x = cats.find(y => y.id === c.id).subs.find(y => y.id === s.id);
      if (v !== x.name) { x.kw.push(x.name); x.name = v; }
      await commit({ kv: { cats } }); render(); toast('已改名');
    } }]);
  }
  function merge() {
    const sel = h('select', {}, others.map(x => h('optgroup', { label: x.name },
      h('option', { value: x.id + '|' }, x.name + (x.subs.length ? '／未細分' : '')), x.subs.filter(y => y.id !== s.id).map(y => h('option', { value: x.id + '|' + y.id }, y.name)))));
    sel.value = c.id + '|';
    dialog(`合併「${s.name}」`, [h('p', {}, `${n} 筆帳會移過去，「${s.name}」這個小分類會消失，不能還原。`), h('label', {}, '合併到', sel)], [{ label: '合併', submit: true, run: async () => {
      const [cat, sub] = sel.value.split('|');
      await apply(L.mergeSub(S, from, { cat, sub: sub || null })); toast('已合併');
    } }]);
  }
  function move() {
    const sel = h('select', {}, others.filter(x => x.id !== c.id && x.id !== 'other').map(x => h('option', { value: x.id }, x.name)));
    dialog(`移動「${s.name}」`, h('label', {}, '移到', sel), [{ label: '移動', submit: true, run: async () => {
      checkName(S.cats, sel.value, s.name);
      await apply(L.moveSub(S, from, sel.value)); toast('已移動');
    } }]);
  }
  const apply = async r => { await commit({ all: r.txs, kv: { cats: r.cats, rules: r.rules } }); render(); };
}

// ---------- 統計 ----------
let month = thisMonth();
const open = new Set();

function renderStats() {
  const [y, m] = month.split('-').map(Number);
  $('#month').textContent = `${y} 年 ${m} 月`;
  $('#next').disabled = month >= thisMonth() && !S.txs.some(t => t.date.slice(0, 7) > month);
  const r = L.summarize(S.txs, S.cats, month), out = [];
  out.push(h('div', { className: 'totals' }, [['支出', r.expense], ['收入', r.income], ['結餘', r.balance]].map(([a, b]) => h('div', {}, h('span', { className: 'muted' }, a), h('strong', {}, money(b))))));
  if (S.budget) out.push(h('div', { className: 'budget' }, h('p', { className: 'muted' }, `每月預算 ${money(S.budget)}，已用 ${Math.floor(r.expense / S.budget * 100)}%`), bar(r.expense / S.budget, r.expense > S.budget)));
  if (r.expenseCats.length) out.push(h('h2', {}, '支出'), h('div', { className: 'group' }, r.expenseCats.map(c => catNode(c, r.expense))));
  if (r.incomeCats.length) out.push(h('h2', {}, '收入'), h('div', { className: 'group' }, r.incomeCats.map(c => catNode(c, r.income))));
  if (r.expenseCats.length + r.incomeCats.length === 0) out.push(h('p', { className: 'empty' }, '這個月還沒有記帳'));
  $('#stats').replaceChildren(...out);
}
const bar = (x, over) => { const i = h('i'); i.style.width = Math.min(100, x * 100) + '%'; return h('div', { className: 'bar' + (over ? ' over' : ''), 'aria-hidden': 'true' }, i); };
const pct = (a, b) => { const p = a / b * 100; return p > 0 && p < 1 ? '<1%' : Math.round(p) + '%'; };
function expander(id, name, total, of, kids) {
  const on = open.has(id);
  const btn = h('button', { className: 'row', 'aria-expanded': String(on), 'data-key': id, onclick: () => {
    on ? open.delete(id) : open.add(id); renderStats();
    const b = [...document.querySelectorAll('[data-key]')].find(x => x.dataset.key === id); if (b) b.focus({ preventScroll: true });
  } }, h('span', { className: 'chev', 'aria-hidden': 'true' }, '›'), h('span', { className: 'name' }, name), h('span', { className: 'amt' }, money(total)), h('span', { className: 'pct muted' }, pct(total, of)));
  return [btn, on ? kids() : null];
}
const itemRow = t => h('button', { className: 'row', onclick: () => editTx(t) }, h('span', { className: 'muted' }, `${+t.date.slice(5, 7)}/${+t.date.slice(8)}`), h('span', { className: 'name' }, t.item), h('span', { className: 'amt' }, money(t.amount)));
function catNode(c, of) {
  const items = a => h('div', { className: 'items' }, a.map(itemRow));
  const [btn, kids] = expander(c.id, c.name, c.total, of, () => c.flat ? items(c.items) :
    h('div', { className: 'subs' }, c.subs.map(s => h('div', {}, expander(c.id + '/' + s.id, s.name, s.total, c.total, () => items(s.items)).filter(Boolean)))));
  return h('div', { className: 'catrow' }, btn, bar(c.total / of), kids);
}
function shift(n) { const [y, m] = month.split('-').map(Number); month = L.ymd(new Date(y, m - 1 + n, 1)).slice(0, 7); renderStats(); $('#stats').scrollTop = 0; }

// ---------- 設定 ----------
function renderSettings() {
  const row = (name, value, run, cls = '') => h('button', { className: 'row', onclick: run }, h('span', { className: 'name ' + cls }, name), h('span', { className: 'muted' }, value));
  const top = $('#settings').scrollTop;
  $('#settings').replaceChildren(
    h('div', { className: 'group' }, row('每月預算', S.budget ? money(S.budget) : '未設定', editBudget)),
    h('h2', {}, '備份'),
    h('div', { className: 'group' },
      row('備份', S.lastBackup ? '上次 ' + dayLabel(L.ymd(new Date(S.lastBackup))) : '還沒備份過', backup),
      row('從備份還原', '', restore), row('匯出 CSV', '可用 Excel 開', () => exportCSV())),
    h('p', { className: 'note' }, '帳目只存在這支手機。刪除 App 或清除瀏覽器資料後，只能靠備份檔救回來。'),
    h('h2', {}, '小分類'),
    ...S.cats.filter(c => c.type === 'expense' && c.id !== 'other').map(c => h('details', { className: 'group', open: open.has('set-' + c.id), ontoggle: e => open[e.target.open ? 'add' : 'delete']('set-' + c.id) },
      h('summary', { className: 'row' }, h('span', { className: 'name' }, c.name), h('span', { className: 'muted' }, c.subs.length + ' 個')),
      ...c.subs.map(s => row(s.name, '', () => manageSub(c, s))), row('＋新增', '', () => addSub(c), 'link'))),
    h('h2', {}, '其他'),
    h('div', { className: 'group' }, row('清除所有資料', '', wipe, 'danger')));
  $('#settings').scrollTop = top;
}
function editBudget() {
  const v = h('input', { inputMode: 'numeric', value: S.budget || '', placeholder: '例如 15000' });
  dialog('每月預算', h('label', {}, '金額，留空代表不設預算', v), [{ label: '儲存', submit: true, run: async () => {
    const n = Number(L.norm(v.value).replace(/[,$]/g, '') || 0);
    if (!Number.isInteger(n) || n < 0 || n > 99999999) throw oops('請填整數金額');
    await commit({ kv: { budget: n } }); render(); toast(n ? '已設定預算' : '已取消預算');
  } }]);
}
// 手機用分享選單存檔（iPhone 主畫面 App 不一定能直接下載），電腦直接下載。使用者取消就回傳 false
async function saveFile(name, text, type) {
  const file = new File([text], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
async function backup() {
  const { txs, cats, rules, budget } = S;
  // 用 .txt 結尾，因為手機分享選單通常不接受 .json
  const ok = await saveFile(`記一筆備份-${L.ymd(new Date())}.txt`, JSON.stringify({ app: 'jiyibi', version: 1, txs, cats, rules, budget }), 'text/plain');
  if (ok) await commit({ kv: { lastBackup: Date.now() } }).then(() => { render(); toast('備份檔已匯出，請確認有存好'); }, failed);
}
const exportCSV = () => saveFile(`記一筆-${L.ymd(new Date())}.csv`, L.toCSV(S.txs, S.cats), 'text/csv');
function restore() {
  const input = h('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', hidden: true, onchange: async () => {
    const f = input.files[0]; input.remove();
    if (!f) return;
    let b;
    try { b = L.readBackup(await f.text()); } catch (e) { toast(e.message); return; }
    confirmBox('從備份還原', `備份裡有 ${b.txs.length} 筆帳，會取代現在的 ${S.txs.length} 筆，不能復原。`, '還原', async () => {
      await commit({ all: b.txs, kv: { cats: b.cats, rules: b.rules, budget: b.budget, since: Date.now() } });
      loadFeed(); render(true); toast(`已還原 ${b.txs.length} 筆`);
    }, S.txs.length > 0);
  } });
  document.body.append(input); input.click();
}
function wipe() {
  confirmBox('清除所有資料', `會永久刪除 ${S.txs.length} 筆帳、分類調整和預算。沒有備份就救不回來。`, '全部刪除', async () => {
    await commit({ all: [], kv: { cats: L.defaultCats(), rules: {}, budget: 0, lastBackup: 0, since: 0 } });
    loadFeed(); render(true); toast('已清除');
  }, true);
}

// ---------- 啟動 ----------
let page = 'chat';
function render(toEnd) { renderChat(toEnd === true); renderStats(); renderSettings(); }
function show(p) {
  page = p;
  for (const x of ['chat', 'stats', 'settings']) $('#page-' + x).hidden = x !== p;
  document.querySelectorAll('nav button').forEach(b => b.dataset.page === p ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  render(p === 'chat');
}
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.page)));
$('#prev').onclick = () => shift(-1);
$('#next').onclick = () => shift(1);
let sending = false;
$('#entry').addEventListener('submit', async e => {
  e.preventDefault();
  const i = $('#entry-text'), text = i.value.trim();
  if (!text || sending || !S) return;
  sending = true;
  try { await submitEntry(text); i.value = ''; render(true); } catch (x) { failed(x); }
  sending = false; i.focus();
});
// 打字時收起下方分頁，畫面縮到鍵盤上方。
// iPhone 主畫面 App 的 innerHeight 會跟著鍵盤一起變小，所以改和「沒有鍵盤時的高度」比；
// iPhone 收鍵盤一定會離開輸入框，因此那裡只看輸入框有沒有被點選就好
const isIOS = 'standalone' in navigator && navigator.maxTouchPoints > 0;
const fullHeight = {}; // 直向、橫向分開記，用寬度當索引
function fitKeyboard() {
  const v = window.visualViewport, height = v ? v.height : innerHeight;
  const full = fullHeight[innerWidth] = Math.max(fullHeight[innerWidth] || 0, height, innerHeight);
  const typing = document.activeElement === $('#entry-text') && (isIOS || full - height > 120);
  const was = document.body.classList.contains('typing');
  document.body.classList.toggle('typing', typing);
  document.documentElement.style.setProperty('--vh', typing ? height + 'px' : '100dvh');
  if (typing || was) scrollTo(0, 0); // iPhone 會自己把整頁往上推，推回來
  if (typing) $('#feed').scrollTop = 1e9;
}
fitKeyboard();
if (window.visualViewport) { visualViewport.addEventListener('resize', fitKeyboard); visualViewport.addEventListener('scroll', fitKeyboard); }
$('#entry-text').addEventListener('focus', fitKeyboard);
$('#entry-text').addEventListener('blur', () => setTimeout(fitKeyboard, 100));
// 按「送出」時不離開輸入框，鍵盤才不會收起又彈出
$('#entry button').addEventListener('mousedown', e => e.preventDefault());
// 隔天再切回來時，更新「今天」和本月的數字
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && !document.querySelector('dialog[open]')) render(); });

(async () => {
  try { db = await openDB(); S = await readAll(); loadFeed(); show('chat'); }
  catch (e) { console.error(e); $('#feed').replaceChildren(h('div', { className: 'bot' }, '無法開啟帳本。如果正在用無痕模式，請改用一般模式再打開。')); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
})();
