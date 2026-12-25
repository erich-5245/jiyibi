'use strict';
// 記帳、明細、統計三個分頁

// ---------- 記帳 ----------
let feed = [], pending = null;
function loadFeed() {
  pending = null;
  feed = [...S.txs].sort((a, b) => a.created - b.created).slice(-40).map(t => ({ id: t.id, me: t.raw }));
}
const say = text => feed.push({ bot: text });
const isDirect = q => { const p = L.parse(q); return !!p.item && p.amount != null || L.parseMany(q).length > 1; }; // 快捷按鈕點一下就能記

// 把「多少錢？」「花在什麼？」的回答和上一句合起來
function mergePending(p, text) {
  const q = pending;
  if (!q) return { p, raw: text };
  if (q.amount == null && p.amount != null && !p.item) return { p: { ...p, item: q.item, date: q.dateGiven ? q.date : p.date, plus: p.plus || q.plus }, raw: q.raw + ' ' + text };
  if (!q.item && p.item && p.amount == null) return { p: { ...q, item: p.item, date: p.dateGiven ? p.date : q.date }, raw: q.raw + ' ' + text };
  return { p, raw: text };
}
async function submitEntry(text) {
  const now = new Date(), { text: words, tag } = L.takeTag(text), first = L.parse(words, now);
  if (first.badDate) { feed.push({ me: text }); say('這個日期不存在，請再輸入一次，例如「12/20 午餐 120」。'); return; }
  const many = L.parseMany(words, now);
  if (many.length > 1) return record(many.map(p => ({ p, raw: `${p.item} ${p.plus ? '+' : ''}${p.amount}` })), text, now, tag);
  const { p, raw } = mergePending(first, words), name = tag || pending && pending.tag || '';
  if (p.amount == null || !p.item) {
    feed.push({ me: text });
    if (p.amount == null && !p.item) { say('可以這樣記：「午餐 120」。'); pending = null; return; }
    say(p.amount == null ? `「${p.item}」多少錢？` : `${money(p.amount)} 是花在什麼？`);
    pending = { ...p, raw: words, tag: name };
    return;
  }
  return record([{ p, raw }], text, now, name);
}
async function record(list, text, now, tag = '') {
  const at = Date.now(), first = !S.txs.length, kv = S.since ? {} : { since: at };
  // 有寫 #活動 就用它（沒有就新建），沒寫就用「進行中」的活動
  let ev = tag ? S.events.find(e => L.key(e.name) === L.key(tag)) : null;
  if (tag && !ev) kv.events = [...S.events, ev = { id: newId(), name: tag }];
  const tagOf = type => ev ? { ev: ev.id } : S.evOn && type === 'expense' ? { ev: S.evOn } : {};
  const txs = list.map(({ p, raw }, i) => ({ id: newId(), date: p.date, item: p.item, amount: p.amount, ...L.classify(p.item, { plus: p.plus, minus: p.minus, date: p.date, now, cats: S.cats, rules: S.rules }), created: at + i, raw })).map(t => ({ ...t, ...tagOf(t.type) }));
  const cur = inRange(nowPeriod()), spent = id => sumOf(x => x.type === 'expense' && cur(x) && (!id || x.cat === id));
  const ids = ['', ...new Set(txs.filter(t => t.type === 'expense').map(t => t.cat))], before = ids.map(spent);
  await commit({ put: txs, kv });
  if (first && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  pending = null;
  txs.forEach((t, i) => feed.push({ me: i ? '' : text, id: t.id, fresh: true }));
  ids.forEach((id, i) => budgetAlert(id ? `「${catById(id).name}」` : '本月', id ? S.catBudgets[id] : S.budget, before[i], spent(id)));
  suggest(txs);
  return txs;
}
// 剛記的這筆如果是常記的，問要不要放到快捷按鈕（同一個只問一次）
const asked = new Set();
function suggest(txs) {
  if (S.quick.length >= 12) return;
  const mine = txs.flatMap(t => [`${t.item} ${t.amount}`, t.item]).map(L.key);
  const x = L.suggestQuick(S.txs, S.quick, S.noQuick, today()).find(q => mine.includes(L.key(q.text)) && !asked.has(q.text));
  if (x) { asked.add(x.text); feed.push({ ask: x.text, n: x.n }); }
}
function askCard(m) {
  const done = (kv, msg) => commit({ kv }).then(() => { delete m.ask; m.bot = msg; refresh(); }, failed), q = m.ask;
  return h('div', { className: 'bot' }, h('p', {}, `最近記了 ${m.n} 次「${q}」，要放到快捷按鈕嗎？${isDirect(q) ? '之後點一下就記好。' : ''}`), h('div', { className: 'ask-btns' },
    h('button', { className: 'chip add', onclick: () => done(S.quick.includes(q) || S.quick.length >= 12 ? {} : { quick: [...S.quick, q] }, `「${q}」已放到快捷按鈕。`) }, '加入'),
    h('button', { className: 'chip', onclick: () => done({ noQuick: [...S.noQuick, q].slice(-50) }, `好，不再建議「${q}」。`) }, '不用')));
}
function budgetAlert(who, B, before, after) {
  if (!B) return;
  if (before <= B && after > B) say(`${who}已超過預算 ${money(after - B)}。`);
  else if (before < B * .8 && after >= B * .8 && after <= B) say(`${who}已用掉預算的 ${Math.floor(after / B * 100)}%，還剩 ${money(B - after)}。`);
}

function replyCard(m) {
  const t = S.txs.find(x => x.id === m.id);
  if (!t) return m.undo && h('div', { className: 'bot gone' }, '這筆已刪除', h('button', { className: 'txt', onclick: () => undoDelete(m) }, '復原'));
  const c = catById(t.cat), s = subName(c, t.sub), more = [];
  if (t.date !== L.ymd(new Date(t.created))) more.push(dayLabel(t.date));
  if (evName(t)) more.push(evName(t));
  if (t.est) more.push('估計金額，看到帳單再點這裡改');
  if (m.fresh) {
    const k = L.periodOf(t.date, S.startDay), f = inRange(k), who = k === nowPeriod() ? '本月' : periodLabel(k), mine = x => f(x) && x.cat === t.cat;
    if (t.sub) more.push(`${who}${s} ${money(sumOf(x => mine(x) && x.sub === t.sub))}`);
    more.push(`${t.sub ? '' : who}${c.name}共 ${money(sumOf(mine))}`);
  }
  return h('button', { className: 'bot card', onclick: () => editTx(t), 'aria-label': `${pathOf(t)} ${money(t.amount)}，點一下修改` }, catIcon(c),
    h('span', { className: 'name' }, pathOf(t), more.length ? h('small', {}, more.join(' · ')) : ''),
    h('span', { className: 'amt' + (t.type === 'income' ? ' plus' : '') }, (t.type === 'income' ? '+' : '') + money(t.amount)));
}

function chatPage() {
  const head = h('header', { className: 'chat-head' }), box = h('div', { className: 'feed', 'aria-live': 'polite' });
  const hint = h('div', { className: 'hint', 'aria-hidden': 'true' }), quick = h('div', { className: 'chips quick' });
  const input = h('input', { id: 'entry-text', type: 'text', placeholder: '午餐 120', 'aria-label': '輸入一筆帳，例如：午餐 120', enterkeyhint: 'send', maxLength: 100, autocomplete: 'off', oninput: () => drawHint() });
  const send = h('button', { className: 'send', 'aria-label': '送出', onmousedown: e => e.preventDefault() }, icon('up', 22));
  let busy = false;
  const go = async text => {
    if (!text || busy) return false;
    busy = true;
    try { const made = await submitEntry(text); refresh(true); return made || []; } catch (x) { failed(x); return false; } finally { busy = false; }
  };
  const form = h('form', { className: 'entry', onsubmit: async e => { e.preventDefault(); if (document.body.classList.contains('typing')) input.focus(); const had = input.value; if (await go(had.trim())) { if (input.value === had) input.value = ''; drawHint(); } } },
    h('button', { type: 'button', className: 'round', 'aria-label': '用表單新增', onclick: () => editTx() }, icon('plus', 22)), h('div', { className: 'entry-box' }, input, send));
  // 還沒送出就先顯示會怎麼分類。提示列會佔高度，原本在最底下就跟著捲到底
  function drawHint() {
    const end = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    fillHint();
    if (end) box.scrollTop = box.scrollHeight;
  }
  function fillHint() {
    const text = input.value.trim(); send.classList.toggle('ready', !!text);
    if (!text) { hint.classList.remove('on'); return; }
    const { text: words, tag } = L.takeTag(text), many = L.parseMany(words);
    if (many.length > 1) { hint.classList.add('on'); hint.replaceChildren(h('span', {}, `${many.length} 筆：` + many.map(p => `${p.item} ${money(p.amount)}`).join('、') + (tag ? ` · #${tag}` : ''))); return; }
    const { p } = mergePending(L.parse(words), words), ok = p.item && !p.badDate;
    hint.classList.toggle('on', !!ok);
    if (!ok) return;
    const c = L.classify(p.item, { plus: p.plus, minus: p.minus, date: p.date, cats: S.cats, rules: S.rules });
    hint.replaceChildren(catIcon(catById(c.cat), 'tiny'), h('span', {}, [pathOf(c), p.amount != null && money(p.amount), p.dateGiven && dayLabel(p.date), tag && '#' + tag].filter(Boolean).join(' · ')));
  }
  const page = { name: '記帳', input, el: h('section', { className: 'page chat' }, head, box, h('div', { className: 'dock' }, hint, quick, form)) };
  page.toEnd = () => { box.scrollTop = box.scrollHeight; };
  page.refresh = end => {
    const k = nowPeriod(), f = inRange(k), spent = sumOf(t => t.type === 'expense' && f(t)), B = S.budget;
    const A = B ? L.allowance(S.txs, B, S.startDay, today(), S.recurring) : null, over = B && spent > B, bad = over || A && A.left < 0;
    head.replaceChildren(h('div', { className: 'head-row' }, h('div', {}, h('span', { className: 'dim' }, '本月支出 ' + periodNote(k)), h('strong', { className: 'big' }, money(spent))),
      h('div', { className: 'head-side' }, h('span', { className: 'dim' }, !B ? '今天' : over ? '超過預算' : bad ? '今天多花了' : '今天還能花'),
        h('strong', { className: bad ? 'danger' : '' }, money(!B ? sumOf(t => t.type === 'expense' && t.date === today()) : over ? spent - B : Math.abs(A.left))))),
      ...(B ? [bar(spent / B, null, over), h('div', { className: 'dim split under-bar' }, h('span', {}, over ? `預算 ${money(B)}` : `預算剩 ${money(B - spent)}，還有 ${A.daysLeft} 天`), A.reserved ? h('span', {}, `待扣固定支出 ${money(A.reserved)}`) : '')] : []));
    const top = box.scrollTop, kids = [], basis = S.lastBackup || S.since;
    if (S.txs.length && basis && Date.now() - basis > 30 * 864e5) kids.push(h('div', { className: 'banner' }, h('span', {}, '超過 30 天沒備份了'), h('button', { className: 'txt bold', onclick: backup }, '立即備份')));
    if (navigator.standalone === false && !S.txs.length) kids.push(h('div', { className: 'banner' }, h('span', {}, '先按 Safari 的「分享 → 加入主畫面」，再從主畫面打開來記，帳才不會被 Safari 清掉。')));
    kids.push(...alertCards());
    if (!feed.length) kids.push(h('div', { className: 'bot hello' }, h('strong', {}, '打一句話就能記帳'), h('p', {}, '寫上項目和金額就好，分類會自動判斷，也可以一次寫好幾筆。點一下試試：'),
      h('div', { className: 'chips wrap' }, ['午餐 120', '昨天 計程車 250', '早餐 60 飲料 50', '生活費 +10000'].map(x => h('button', { className: 'chip', onclick: () => { input.value = x; drawHint(); input.focus(); } }, x)))));
    let day = '';
    for (const m of feed) {
      if (m.hidden && !S.txs.some(x => x.id === m.id)) continue;
      const t = m.id && (S.txs.find(x => x.id === m.id) || m.undo), d = t ? dayLabel(L.ymd(new Date(t.created)), true) : day;
      if (d !== day) kids.push(h('div', { className: 'day' }, day = d));
      if (m.me) kids.push(h('div', { className: 'me' }, m.me));
      kids.push(m.ask ? askCard(m) : m.id ? replyCard(m) : m.bot ? h('div', { className: 'bot' }, m.bot) : null);
    }
    box.replaceChildren(...kids.filter(Boolean));
    if (end === true) page.toEnd(); else box.scrollTop = top;
    // 快捷：有金額就直接記，沒有就填進輸入框
    quick.hidden = !S.quick.length;
    quick.replaceChildren(...S.quick.map(q => h('button', { className: 'chip', onmousedown: e => e.preventDefault(), onclick: async () => {
      if (isDirect(q)) { if (document.body.classList.contains('typing')) input.focus(); pending = null; const made = await go(q); if (made && made.length) toast(`已記 ${q}`, { label: '復原', run: () => commit({ del: made.map(t => t.id) }).then(() => { feed = feed.filter(m => !made.some(t => t.id === m.id)); refresh(); }, failed) }); }
      else { input.value = q.trim() + ' '; drawHint(); input.focus(); }
    } }, q)), h('button', { className: 'chip add', 'aria-label': '編輯快捷按鈕', onclick: () => { input.blur(); push(quickPage); } }, icon('edit', 18)));
  };
  return page;
}

// ---------- 明細 ----------
const find = { q: '', type: '', cat: '' };
function listBody(txs, limit, more) {
  if (!txs.length) return h('div', { className: 'empty' }, icon('list', 40), h('p', {}, S.txs.length ? '找不到符合的帳' : '還沒有記帳'));
  const out = L.groupByDay(txs.slice(0, limit)).map(g => [h('h3', { className: 'sec split' }, h('span', {}, dayLabel(g.date, true)),
    h('span', {}, [g.income && '+' + money(g.income), g.expense && money(g.expense)].filter(Boolean).join('　'))), group(g.items.map(t => txRow(t)))]);
  if (txs.length > limit) out.push(h('button', { className: 'more', onclick: more }, `顯示更多（還有 ${txs.length - limit} 筆）`));
  return out;
}
function listPage() {
  let limit = 60;
  const results = h('div'), search = h('input', { type: 'search', placeholder: '搜尋項目、分類、備註或金額', 'aria-label': '搜尋', enterkeyhint: 'search', value: find.q });
  const chips = h('div', { className: 'chips' });
  const draw = () => {
    const c = find.cat && S.cats.find(x => x.id === find.cat); if (!c) find.cat = '';
    chips.replaceChildren(...[['', '全部'], ['expense', '支出'], ['income', '收入']].map(([v, n]) => h('button', { className: 'chip', 'aria-pressed': String(find.type === v && !find.cat), onclick: () => { find.type = v; find.cat = ''; limit = 60; draw(); } }, n)),
      ...S.cats.filter(x => !find.type || x.type === find.type).map(x => h('button', { className: 'chip', 'aria-pressed': String(find.cat === x.id), onclick: () => { find.cat = find.cat === x.id ? '' : x.id; limit = 60; draw(); } }, x.icon + ' ' + x.name)));
    const txs = L.filterTxs(S.txs, S.cats, find, S.events), on = find.q || find.type || find.cat;
    const sum = type => txs.reduce((n, t) => t.type === type ? n + t.amount : n, 0);
    results.replaceChildren(...[on && txs.length ? note(`共 ${txs.length} 筆　支出 ${money(sum('expense'))}　收入 ${money(sum('income'))}`) : '', listBody(txs, limit, () => { limit += 120; draw(); })].flat(3));
  };
  search.addEventListener('input', () => { find.q = search.value; limit = 60; draw(); });
  const page = makePage(() => {
    draw();
    return { title: '明細', actions: h('button', { className: 'round', 'aria-label': '新增一筆', onclick: () => editTx() }, icon('plus', 22)), body: [h('label', { className: 'search' }, icon('search', 18), search), chips, results] };
  });
  page.name = '明細';
  return page;
}

// ---------- 統計 ----------
const view = { period: '', type: 'expense', day: '' };
const pct = (a, b) => { const p = b ? a / b * 100 : 0; return p > 0 && p < 1 ? '<1%' : Math.round(p) + '%'; };
const short = n => n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '萬' : n.toLocaleString('en-US');

// 圓環圖。parts 是 { name, color, total, run }，固定照分類的順序和顏色排，金額多寡改變時顏色不會跳來跳去
function donut(parts, total, label) {
  const R = 74, C = 2 * Math.PI * R, gap = parts.length > 1 ? 3 : 0;
  let at = 0;
  const arcs = parts.map(x => {
    const len = x.total / total * C;
    const a = svg('circle', { cx: 100, cy: 100, r: R, class: 'arc', 'data-c': x.color, 'stroke-dasharray': `${Math.max(1.5, len - gap)} ${C}`, 'stroke-dashoffset': -at, onclick: x.run }, svg('title', {}, `${x.name} ${money(x.total)}（${pct(x.total, total)}）`));
    at += len;
    return a;
  });
  return h('div', { className: 'donut' }, svg('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': `${label} ${money(total)}，各分類金額列在下方` }, svg('g', { transform: 'rotate(-90 100 100)' }, arcs)),
    h('div', { className: 'donut-mid' }, h('span', { className: 'dim' }, label), h('strong', {}, money(total))));
}
// 直條圖。點一條會在上方顯示日期和金額
function bars(data, { on, pick, tick, label }) {
  const max = Math.max(...data.map(d => d.total), 1), W = 320, H = 110, w = W / data.length, bw = Math.min(26, Math.max(3, w - 2));
  return svg('svg', { viewBox: `0 0 ${W} ${H + 18}`, class: 'bars', role: 'group', 'aria-label': label }, svg('line', { x1: 0, x2: W, y1: H + .5, y2: H + .5, class: 'axis' }), data.map((d, i) => {
    const hh = d.total ? Math.max(3, d.total / max * (H - 6)) : 0, x = i * w + (w - bw) / 2, r = Math.min(4, bw / 2, hh);
    return svg('g', { class: 'b' + (d.key === on ? ' on' : ''), onclick: () => pick(d.key) }, svg('title', {}, `${d.name} ${money(d.total)}`),
      svg('rect', { x: i * w, y: 0, width: w, height: H + 18, class: 'hit' }),
      hh ? svg('path', { d: `M${x} ${H}V${H - hh + r}Q${x} ${H - hh} ${x + r} ${H - hh}H${x + bw - r}Q${x + bw} ${H - hh} ${x + bw} ${H - hh + r}V${H}z` }) : null,
      tick(d, i) ? svg('text', { x: Math.min(W - 8, Math.max(8, i * w + w / 2)), y: H + 14, 'text-anchor': 'middle' }, tick(d, i)) : null);
  }));
}
// 分類、起算日或整本帳換掉時，統計頁回到最上層，免得停在已經不存在的分類
function resetStats() {
  view.period = nowPeriod(); view.day = '';
  for (const p of (stacks.stats || []).splice(1)) p.el.remove();
  if (stacks.stats) { stacks.stats[0].el.inert = false; stacks.stats[0].el.classList.remove('under'); stacks.stats[0].el.style.transform = ''; }
}
function statsPage() {
  // 支出或收入那一半的內容；左右滑時兩邊會同時出現在畫面上
  const half = type => {
    const k = view.period, r = L.summarize(S.txs, S.cats, k, S.startDay), exp = type === 'expense', word = exp ? '支出' : '收入';
    const cats = exp ? r.expenseCats : r.incomeCats, total = exp ? r.expense : r.income;
    const cmp = L.compare(S.txs, k, S.startDay, type, today()), diff = cmp.now - cmp.prev;
    const days = L.daily(S.txs, k, S.startDay, type).map(d => ({ key: d.date, name: dayLabel(d.date), total: d.total }));
    const picked = days.find(d => d.key === view.day), past = days.filter(d => d.key <= today()).length;
    const months = L.trend(S.txs, k, S.startDay, type).map(m => ({ key: m.period, name: periodLabel(m.period), total: m.total }));
    return [
      cats.length ? h('div', { className: 'group pad' }, donut(S.cats.filter(c => cats.some(x => x.id === c.id)).map(c => ({ name: c.name, color: c.color, total: cats.find(x => x.id === c.id).total, run: () => push(catDetail(c.id)) })), total, word),
        h('p', { className: 'compare' }, cmp.prev ? [`比${cmp.partial ? '上個月同期' : '前一個月'}`, h('strong', {}, diff === 0 ? '一樣' : `${diff > 0 ? '多' : '少'} ${money(Math.abs(diff))}`)] : '前一個月沒有資料可以比較'))
        : h('div', { className: 'empty' }, icon('chart', 40), h('p', {}, `這個月還沒有${word}`)),
      cats.length && [h('h3', { className: 'sec' }, '分類'), group(cats.map(c => {
        const o = catById(c.id), B = exp && S.catBudgets[c.id];
        return h('button', { className: 'row catline', onclick: () => push(catDetail(c.id)) }, catIcon(o), h('span', { className: 'name' }, h('span', { className: 'line' }, h('span', {}, c.name), h('span', { className: 'amt' }, money(c.total))),
          bar(c.total / total, o.color), h('small', {}, pct(c.total, total) + (B ? `　預算 ${money(B)}，${c.total > B ? '超過 ' + money(c.total - B) : '剩 ' + money(B - c.total)}` : ''))), h('span', { className: 'arrow' }, icon('right', 16)));
      }))],
      cats.length && [h('h3', { className: 'sec' }, '每天'), h('div', { className: 'group pad' },
        h('p', { className: 'chart-top' }, picked ? [picked.name, h('strong', {}, money(picked.total))] : ['每天平均', h('strong', {}, money(Math.round(total / Math.max(1, past))))]),
        bars(days, { on: view.day, label: `每天${word}`, pick: d => { view.day = view.day === d ? '' : d; page.refresh(); }, tick: (d, i) => i === 0 || (i + 1) % 5 === 0 && i < days.length - 2 || i === days.length - 1 ? +d.key.slice(8) : '' }),
        picked && picked.total ? h('button', { className: 'txt', onclick: () => push(txPage(picked.name, t => t.date === picked.key && t.type === type)) }, '看這天的明細') : '')],
      months.some(m => m.total) && [h('h3', { className: 'sec' }, '最近 6 個月'), h('div', { className: 'group pad' },
        bars(months, { on: k, label: `最近 6 個月${word}`, pick: p => { view.period = p; view.day = ''; page.refresh(); page.scroller.scrollTop = 0; }, tick: d => +d.key.slice(5) + '月' }),
        h('div', { className: 'under-bars' }, months.map(m => h('span', {}, m.total ? short(m.total) : '–'))))],
      exp && planSection(),
      exp && eventSection(inRange(k)),
    ].flat(3).filter(Boolean);
  };
  let panes, seg;
  const page = makePage(() => {
    if (!view.period) view.period = nowPeriod();
    const k = view.period, r = L.summarize(S.txs, S.cats, k, S.startDay);
    const go = n => { view.period = L.shiftPeriod(k, n); view.day = ''; page.refresh(); };
    const last = [nowPeriod(), ...S.txs.map(t => L.periodOf(t.date, S.startDay))].reduce((a, b) => a > b ? a : b);
    // 點按鈕和用滑的是同一個動畫
    const pick = x => { finishSlide(); const s = page.slide(x === 'income' ? 1 : -1); if (!s) return; s.put(0); void panes.offsetWidth; runSlide(s, true); };
    seg = segmented([['expense', '支出'], ['income', '收入']], view.type, pick, '看支出或收入');
    panes = h('div', { className: 'panes' }, h('div', { className: 'pane' }, half(view.type)));
    return { title: '統計', body: [
      h('div', { className: 'period' }, h('button', { className: 'round', 'aria-label': '上個月', onclick: () => go(-1) }, icon('left', 20)),
        h('div', {}, h('strong', {}, periodLabel(k)), S.startDay > 1 && h('span', { className: 'dim' }, periodNote(k))),
        h('button', { className: 'round', 'aria-label': '下個月', disabled: k >= last, onclick: () => go(1) }, icon('right', 20))),
      seg,
      h('div', { className: 'tiles' }, [['支出', r.expense], ['收入', r.income], ['結餘', r.balance]].map(([a, b]) => h('div', {}, h('span', { className: 'dim' }, a), h('strong', {}, money(b))))),
      panes,
    ] };
  });
  // dir 1 往收入，-1 往支出；已經在那一邊就回傳 null，改由外層換分頁
  page.slide = dir => {
    const to = dir > 0 ? 'income' : 'expense';
    if (view.type === to) return null;
    const box = panes, s = seg, w = box.offsetWidth + 32, from = dir > 0 ? 0 : 1; // 32 是左右留白
    box.append(h('div', { className: 'pane next', style: { left: dir * w + 'px' } }, half(to)));
    const put = x => { box.style.transform = `translateX(${x}px)`; s.style.setProperty('--at', from - x / w); };
    return { w, put, end(ok) {
      box.classList.add('slide'); s.classList.add('slide'); put(ok ? -dir * w : 0);
      if (ok) { view.type = to; view.day = ''; }
      return () => page.refresh();
    } };
  };
  page.name = '統計';
  return page;
}
// 點進大分類：小分類列表，再點進去看每一筆
const catDetail = id => page => {
  if (!view.period) view.period = nowPeriod();
  const c = catById(id), all = [...L.summarize(S.txs, S.cats, view.period, S.startDay)[c.type === 'income' ? 'incomeCats' : 'expenseCats']].find(x => x.id === id);

  if (!all) return { title: c.name, body: h('div', { className: 'empty' }, h('p', {}, '這個月沒有這類的帳')) };
  const B = S.catBudgets[id], inP = inRange(view.period);
  // 小分類照建立的順序配色；超過 8 個和「未細分」用灰色，不重複使用顏色
  const color = s => { const i = c.subs.findIndex(x => x.id === s.id); return i >= 0 && i < 8 ? L.COLORS[i] : 'gray'; };
  const open = s => () => push(txPage(s.name, t => inP(t) && t.cat === id && t.sub === s.id));
  const parts = [...c.subs, { id: null }].map(x => all.subs.find(s => s.id === x.id)).filter(Boolean).map(s => ({ name: s.name, color: color(s), total: s.total, run: open(s) }));
  return { title: c.name, body: [
    parts.length > 1 ? h('div', { className: 'group pad' }, donut(parts, all.total, `${periodLabel(view.period)}，共 ${all.items.length} 筆`))
      : h('div', { className: 'group pad hero' }, catIcon(c, 'big'), h('div', {}, h('span', { className: 'dim' }, `${periodLabel(view.period)}，共 ${all.items.length} 筆`), h('strong', { className: 'big' }, money(all.total)))),
    B ? h('div', { className: 'group pad' }, h('p', { className: 'chart-top' }, `預算 ${money(B)}`, h('strong', { className: all.total > B ? 'danger' : '' }, all.total > B ? `超過 ${money(all.total - B)}` : `剩 ${money(B - all.total)}`)), bar(all.total / B, c.color, all.total > B)) : '',
    all.flat ? listBody(all.items, 1e9) : [h('h3', { className: 'sec' }, '小分類'), group(all.subs.map(s => h('button', { className: 'row catline', onclick: open(s) },
      h('span', { className: 'name' }, h('span', { className: 'line' }, h('span', {}, s.name), h('span', { className: 'amt' }, money(s.total))), bar(s.total / all.total, color(s)), h('small', {}, `${pct(s.total, all.total)}　${s.items.length} 筆`)), h('span', { className: 'arrow' }, icon('right', 16)))))],
  ] };
};
const txPage = (title, f) => page => {

  const txs = L.filterTxs(S.txs.filter(f), S.cats);
  return { title, body: [txs.length ? note(`共 ${txs.length} 筆，${money(txs.reduce((n, t) => n + t.amount, 0))}`) : '', listBody(txs, 1e9)] };
};
