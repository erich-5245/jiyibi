'use strict';
// 活動標籤：把一場演唱會、一趟旅行分散在各分類的帳放在一起看
const evName = t => { const e = t.ev && S.events.find(x => x.id === t.ev); return e ? '#' + e.name : ''; };
const evTxs = id => S.txs.filter(t => t.ev === id);
const spentIn = list => list.reduce((n, t) => t.type === 'expense' ? n + t.amount : n, 0);
function checkEvent(raw, except) {
  const name = L.norm(raw || '').replace(/^#+/, '').replace(/[\s#,、;]+/g, '');
  if (!name) throw oops('請填名稱');
  if (/^\d+$/.test(name)) throw oops('名稱不能只有數字');
  if (S.events.some(e => e.id !== except && L.key(e.name) === L.key(name))) throw oops(`已經有「${name}」了`);
  return name;
}
const askEvent = then => askText('新增活動', '', '新增', async v => { const e = { id: newId(), name: checkEvent(v) }; await commit({ kv: { events: [...S.events, e] } }); then(e); }, { placeholder: '例如 首爾行' });

// 記帳表單裡的活動選單
function eventSelect(value) {
  const s = h('select', { 'aria-label': '活動' }); let last = S.events.some(e => e.id === value) ? value : '';
  const draw = () => { s.replaceChildren(h('option', { value: '' }, '沒有'), ...[...S.events].reverse().map(e => h('option', { value: e.id }, e.name)), h('option', { value: '+' }, '＋ 新增活動')); s.value = last; };
  s.addEventListener('change', () => { if (s.value !== '+') { last = s.value; return; } s.value = last; askEvent(e => { last = e.id; draw(); }); });
  draw();
  return s;
}
const span = list => { if (!list.length) return '還沒有帳'; const d = list.map(t => t.date).sort(), a = d[0], b = d[d.length - 1]; return `${list.length} 筆 · ${dayLabel(a)}${a === b ? '' : ' – ' + dayLabel(b)}`; };
const eventRow = e => { const list = evTxs(e.id); return row({ label: e.name, sub: (S.evOn === e.id ? '進行中 · ' : '') + span(list), value: money(spentIn(list)), run: () => push(eventPage(e.id)) }); };

// 統計頁：這個月有花到錢的活動，金額是整個活動的總額
function eventSection(inP) {
  const list = [...S.events].reverse().filter(e => S.txs.some(t => t.ev === e.id && inP(t)));
  return list.length && [h('h3', { className: 'sec' }, '活動（整個活動的總額）'), group(list.map(eventRow))];
}
function eventsPage() {
  const add = () => askEvent(e => { refresh(); push(eventPage(e.id)); });
  return { title: '活動', actions: h('button', { className: 'round', 'aria-label': '新增活動', onclick: add }, icon('plus', 22)), body: [
    S.events.length ? group([...S.events].reverse().map(eventRow))
      : h('div', { className: 'empty' }, h('p', {}, '一場演唱會的門票、車票、周邊、吃飯，加上同一個活動，就能看到總共花多少。'), h('button', { className: 'pill', onclick: add }, '新增活動')),
    note('記帳時在後面加上「#首爾行」也可以，沒有的活動會自動新增。')] };
}
const eventPage = id => () => {
  const e = S.events.find(x => x.id === id);
  if (!e) return { title: '活動', body: h('div', { className: 'empty' }, h('p', {}, '這個活動已經刪除')) };
  const list = L.filterTxs(evTxs(id), S.cats), out = list.filter(t => t.type === 'expense'), sum = spentIn(list), back = list.reduce((n, t) => t.type === 'income' ? n + t.amount : n, 0);
  const parts = S.cats.map(c => ({ name: c.name, color: c.color, total: spentIn(out.filter(t => t.cat === c.id)), run: () => push(txPage(c.name, t => t.ev === id && t.cat === c.id)) })).filter(p => p.total);
  const menu = () => actionSheet(e.name, [
    { label: '改名', run: () => askText('活動名稱', e.name, '儲存', async v => { const name = checkEvent(v, id); await commit({ kv: { events: S.events.map(x => x.id === id ? { ...x, name } : x) } }); refresh(); }) },
    { label: '刪除活動', danger: true, run: () => alertBox(`刪除「${e.name}」？`, `${list.length} 筆帳都會留著，只是拿掉這個標籤。`, [{ label: '刪除', danger: true, run: async () => {
      await commit({ put: evTxs(id).map(({ ev, ...t }) => t), kv: { events: S.events.filter(x => x.id !== id), ...(S.evOn === id ? { evOn: '' } : {}) } }); pop(); refresh(); toast('已刪除活動');
    } }]) }]);
  return { title: e.name, actions: h('button', { className: 'round', 'aria-label': '改名或刪除', onclick: menu }, icon('edit', 20)), body: [
    parts.length ? h('div', { className: 'group pad' }, donut(parts, sum, `共 ${list.length} 筆`),
      h('p', { className: 'compare' }, parts.map(p => h('button', { className: 'key', 'data-c': p.color, onclick: p.run }, h('i'), `${p.name} ${money(p.total)}`))), back ? h('p', { className: 'compare' }, `另外收回 ${money(back)}`) : '') : '',
    group(toggle('進行中', S.evOn === id, on => saveKv({ evOn: on ? id : '' })), row({ label: '從記過的帳加入', run: () => push(eventPick(id)) })),
    note('打開「進行中」，之後新記的支出會自動加上這個活動，結束後記得關掉。'),
    list.length ? listBody(list, 1e9) : ''] };
};
// 點一下加入或移除
const eventPick = id => {
  let limit = 60;
  return page => {
    const list = L.filterTxs(S.txs, S.cats);
    const flip = t => { const { ev, ...x } = t; commit({ put: [ev === id ? x : { ...x, ev: id }] }).then(refresh, failed); };
    return { title: '加入帳目', body: [note('點一下加入，再點一下移除。'), ...L.groupByDay(list.slice(0, limit)).map(g => [h('h3', { className: 'sec' }, dayLabel(g.date, true)), group(g.items.map(t =>
      h('button', { className: 'row tx', 'aria-pressed': String(t.ev === id), onclick: () => flip(t) }, catIcon(catById(t.cat)), h('span', { className: 'name' }, t.item, t.ev && t.ev !== id && evName(t) ? h('small', {}, evName(t)) : ''), h('span', { className: 'amt' }, money(t.amount)), h('span', { className: 'tick' }, t.ev === id ? icon('check', 20) : ''))))]).flat(),
    list.length > limit ? h('button', { className: 'more', onclick: () => { limit += 120; page.refresh(); } }, '顯示更多') : ''] };
  };
};
