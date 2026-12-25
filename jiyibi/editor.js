'use strict';
// 新增／修改一筆帳，以及選分類的元件

function checkName(cats, catId, raw, except) {
  const name = L.norm(raw || '');
  if (!name) throw oops('請填名稱');
  if (name === '未細分' || cats.find(c => c.id === catId).subs.some(s => s.id !== except && L.key(s.name) === L.key(name))) throw oops(`已經有「${name}」了`);
  return name;
}
async function createSub(catId, raw) {
  const cats = structuredClone(S.cats), name = checkName(cats, catId, raw), id = newId();
  cats.find(c => c.id === catId).subs.push({ id, name, kw: [] });
  await commit({ kv: { cats } });
  return id;
}

// 圖示格子選大分類，下面用小按鈕選小分類。v = { type, cat, sub }
function catPicker(v, onPick) {
  const box = h('div', { className: 'picker' });
  const draw = () => {
    const c = S.cats.find(x => x.id === v.cat);
    box.replaceChildren(
      h('div', { className: 'cat-grid', role: 'group', 'aria-label': '大分類' }, S.cats.filter(x => x.type === v.type).map(x =>
        h('button', { type: 'button', 'aria-pressed': String(x.id === v.cat), onclick: () => { v.cat = x.id; v.sub = null; draw(); onPick(); } }, catIcon(x, 'big'), h('span', {}, x.name)))),
      c && c.type === 'expense' && c.id !== 'other' ? h('div', { className: 'chips wrap', role: 'group', 'aria-label': '小分類' },
        [{ id: null, name: '未細分' }, ...c.subs].map(s => h('button', { type: 'button', className: 'chip', 'aria-pressed': String(s.id === v.sub), onclick: () => { v.sub = s.id; draw(); onPick(); } }, s.name)),
        h('button', { type: 'button', className: 'chip add', onclick: () => askText(`在「${c.name}」新增小分類`, '', '新增', async name => { v.sub = await createSub(c.id, name); draw(); onPick(); }) }, '＋ 新增')) : '');
  };
  draw();
  return { el: box, draw };
}
const firstCat = type => S.cats.find(c => c.type === type).id;

function amountInput(value) {
  // 後面藏一份一樣的字來撐開寬度，字多寬欄位就多寬
  const size = h('span', { 'aria-hidden': 'true' }), fit = () => { size.textContent = i.value || '0'; };
  const i = h('input', { className: 'amount', oninput: () => fit(), inputMode: 'numeric', value: value || '', placeholder: '0', maxLength: 11, 'aria-label': '金額', enterkeyhint: 'done', autocomplete: 'off' });
  fit();
  i.row = h('div', { className: 'amount-row' }, h('span', { 'aria-hidden': 'true' }, '$'), h('label', { className: 'amount-fit' }, size, i));
  return i;
}

// t 是要修改的帳；沒有給就是新增
function editTx(t) {
  const v = t ? { type: t.type, cat: t.cat, sub: t.sub } : { type: 'expense', cat: 'other', sub: null };
  let touched = false, copied = false;
  const amount = amountInput(t && t.amount);
  const item = h('input', { value: t ? t.item : '', maxLength: 80, placeholder: '例如 午餐', autocomplete: 'off' });
  const date = h('input', { type: 'date', value: t ? t.date : today() });
  const memo = h('input', { value: t && t.note || '', maxLength: 200, placeholder: '可以不填', autocomplete: 'off' });
  const pick = catPicker(v, () => { touched = true; }), ev = eventSelect(t ? t.ev : S.evOn);
  const seg = h('div');
  const drawSeg = () => seg.replaceChildren(segmented([['expense', '支出'], ['income', '收入']], v.type, x => {
    if (x === v.type) return;
    v.type = x; v.cat = x === 'income' ? firstCat('income') : 'other'; v.sub = null; touched = true; drawSeg(); pick.draw();
  }, '支出或收入'));
  drawSeg();
  // 新增時，打完項目自動選好分類；自己選過就不再改
  item.addEventListener('input', () => {
    if (t || touched || !item.value.trim()) return;
    Object.assign(v, L.classify(L.norm(item.value), { date: date.value, cats: S.cats, rules: S.rules }));
    drawSeg(); pick.draw();
  });
  const s = sheet(t ? '修改' : '新增一筆', [
    amount.row, seg,
    group(field('項目', item), field('日期', date), field('備註', memo), field('活動', ev)), pick.el,
    t && group(row({ label: '今天再記一筆一樣的', cls: 'center link', arrow: false, run: async () => {
      if (copied) return; copied = true;
      const { rec: _, ev: _e, est: _s, ...same } = t, x = { ...(S.evOn && t.type === 'expense' ? { ev: S.evOn } : {}), ...same, ...L.fixRef(same, S.cats), id: newId(), date: today(), created: Date.now(), raw: `${t.item} ${t.amount}` };
      s.close(); try { await commit({ put: [x] }); feed.push({ id: x.id, me: x.raw, fresh: true }); refresh(true); toast(`已記「${x.item}」${money(x.amount)}`, { label: '復原', run: () => removeTx(x) }); } catch (e) { failed(e); }
    } }), row({ label: '刪除這筆', cls: 'center danger', arrow: false, run: () => { s.close(); removeTx(t); } })),
  ], { focus: t ? null : amount, done: { label: '儲存', run: async () => {
    const n = toNumber(amount.value), name = L.norm(item.value) || (t ? '' : subName(catById(v.cat), v.sub).replace('未細分', '') || catById(v.cat).name);
    if (!n) throw oops('金額要是大於 0 的整數');
    if (!name) throw oops('請填項目');
    if (!/^\d{4}-\d\d-\d\d$/.test(date.value)) throw oops('請選日期');
    const changed = t ? v.cat !== t.cat || v.sub !== t.sub : touched;
    const { note: _, ev: _e, est: _s, ...old } = t || { id: newId(), created: Date.now(), raw: `${name} ${n}` };
    const x = { ...old, item: name, amount: n, date: date.value, type: v.type, cat: v.cat, sub: v.sub };
    if (memo.value.trim()) x.note = memo.value.trim();
    if (S.events.some(e => e.id === ev.value)) x.ev = ev.value;
    const kv = changed && item.value.trim() ? { rules: { ...S.rules, [L.key(name)]: { cat: v.cat, sub: v.sub } } } : {};
    // 外幣訂閱看到帳單改成實際金額後，下次就用這個金額估計
    const plan = t && t.est && n !== t.amount && S.recurring.find(r => r.id === t.rec && r.cur);
    if (plan) kv.recurring = S.recurring.map(r => r === plan ? { ...r, amount: n } : r);
    if (!S.since) kv.since = Date.now();
    await commit({ put: [x], kv });
    if (!t) feed.push({ id: x.id, me: x.raw, fresh: true });
    refresh(!t); toast(plan ? `已儲存，下次先用 ${money(n)} 估計` : '已儲存');
  } } });
}

function removeTx(t) {
  return commit({ del: [t.id] }).then(() => {
    let m = feed.find(x => x.id === t.id);
    if (!m) feed.push(m = { id: t.id, me: t.raw, hidden: true });
    m.undo = t; refresh();
    toast(`已刪除「${t.item}」`, { label: '復原', run: () => undoDelete(m) });
  }, failed);
}
// 刪除之後分類可能被改過，復原時要對上現在的分類
const undoDelete = m => !m.undo ? null : commit({ put: [{ ...m.undo, ...L.fixRef(m.undo, S.cats) }] }).then(() => { m.undo = null; refresh(); }, failed);

// 一筆帳的列。點一下修改，左滑刪除
function txRow(t, { showDate } = {}) {
  const c = catById(t.cat), s = subName(c, t.sub);
  return swipe(h('button', { className: 'row tx', onclick: () => editTx(t) }, catIcon(c),
    h('span', { className: 'name' }, t.item, h('small', {}, [showDate && dayLabel(t.date), c.name + (s && s !== t.item ? '／' + s : ''), evName(t), t.note, t.est && '估計'].filter(Boolean).join(' · '))),
    h('span', { className: 'amt' + (t.type === 'income' ? ' plus' : '') }, (t.type === 'income' ? '+' : '') + money(t.amount))), () => removeTx(t));
}
