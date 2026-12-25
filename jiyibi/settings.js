'use strict';
// 設定分頁和裡面的每一頁
const saveKv = (kv, msg) => commit({ kv }).then(() => { if (kv.theme) applyTheme(); refresh(); if (msg) toast(msg); }, failed);

function settingsPage() {
  const page = makePage(() => {
    const n = Object.keys(S.catBudgets).length, on = S.recurring.filter(r => r.on && !r.plan).length, plans = S.recurring.filter(r => r.on && r.plan);
    const lead = (emoji, c) => h('span', { className: 'cat', 'data-c': c, 'aria-hidden': 'true' }, emoji);
    return { title: '設定', body: [
      PREVIEW && h('div', { className: 'banner' }, h('span', {}, '這是試用版，帳本和正式版分開。')),
      section('記帳', group(
        row({ lead: lead('🎯', 'red'), label: '預算', value: S.budget ? money(S.budget) : n ? `${n} 個分類` : '未設定', run: () => push(budgetPage) }),
        row({ lead: lead('🔁', 'blue'), label: '固定收支', value: on ? `${on} 筆` : '', run: () => push(recurringPage) }),
        row({ lead: lead('🗓️', 'aqua'), label: '訂閱', value: plans.length ? `每月約 ${money(L.planTotals(plans).month)}` : '', run: () => push(plansPage) }),
        row({ lead: lead('⚡️', 'yellow'), label: '快捷按鈕', value: `${S.quick.length} 個`, run: () => push(quickPage) }),
        row({ lead: lead('🎫', 'violet'), label: '活動', value: S.events.length ? `${S.events.length} 個` : '', run: () => push(eventsPage) }),
        row({ lead: lead('📅', 'magenta'), label: '每月起算日', value: `${S.startDay} 號`, run: () => push(startDayPage) }))),
      section('個人化', group(
        row({ lead: lead('🎨', 'violet'), label: '外觀', value: { auto: '跟著手機', light: '淺色', dark: '深色' }[S.theme.mode], run: () => push(themePage) }),
        row({ lead: lead('🗂️', 'orange'), label: '分類', value: `${S.cats.length} 個`, run: () => push(catsPage) }))),
      section('資料', group(
        row({ lead: lead('💾', 'green'), label: '備份', value: S.lastBackup ? '上次 ' + dayLabel(L.ymd(new Date(S.lastBackup))) : '還沒備份過', run: backup }),
        row({ lead: lead('📥', 'aqua'), label: '從備份還原', run: restore }),
        row({ lead: lead('📊', 'gray'), label: '匯出 CSV', value: '可用 Excel 開', run: exportCSV })),
      note('帳目只存在這支手機。刪除 App 或清除瀏覽器資料後，只能靠備份檔救回來。')),
      PREVIEW && section('試用', group(row({ label: '填入範例資料', cls: 'link', arrow: false, run: fillSample })), note('放入三個月的假帳，方便看統計的樣子。會取代試用版裡現有的帳。')),
      group(row({ label: '清除所有資料', cls: 'center danger', arrow: false, run: wipe })),
      h('p', { className: 'note mid' }, `記一筆 2.2${PREVIEW ? ' 試用版' : ''}　共 ${S.txs.length} 筆帳`),
    ] };
  });
  page.name = '設定';
  return page;
}

// ---------- 預算 ----------
const askMoney = (title, value, run) => askText(title, value || '', '儲存', text => {
  if (!text.trim()) return run(0);
  const n = toNumber(text);
  if (!n) throw oops('請填整數金額');
  return run(n);
}, { inputMode: 'numeric', maxLength: 11, placeholder: '例如 15000', hint: '留空代表不設預算' });
function budgetPage() {
  const f = inRange(nowPeriod()), used = id => sumOf(t => t.type === 'expense' && f(t) && (!id || t.cat === id));
  const line = (c, B, run) => h('button', { className: 'row catline', onclick: run }, c && catIcon(c), h('span', { className: 'name' },
    h('span', { className: 'line' }, h('span', {}, c ? c.name : '每月總預算'), h('span', { className: 'val' }, B ? money(B) : '未設定')),
    B ? [bar(used(c && c.id) / B, c && c.color, used(c && c.id) > B), h('small', {}, `已用 ${money(used(c && c.id))}（${pct(used(c && c.id), B)}）`)] : ''), h('span', { className: 'arrow' }, icon('right', 16)));
  const sum = Object.values(S.catBudgets).reduce((a, b) => a + b, 0);
  return { title: '預算', body: [group(line(null, S.budget, () => askMoney('每月總預算', S.budget, async n => { await commit({ kv: { budget: n } }); refresh(); }))),
    note('用到 80% 和超過時，記帳頁會提醒你。「今天還能花」是剩下的預算，先扣掉這個月還沒扣款的固定支出，再平均分給剩下的每一天。'),
    section('各分類預算', group(S.cats.filter(c => c.type === 'expense').map(c => line(c, S.catBudgets[c.id], () => askMoney(`${c.name}預算`, S.catBudgets[c.id], async n => {
      const { [c.id]: _, ...rest } = S.catBudgets; await commit({ kv: { catBudgets: n ? { ...rest, [c.id]: n } : rest } }); refresh();
    }))))),
    S.budget && sum > S.budget ? note(`各分類加起來是 ${money(sum)}，比總預算多 ${money(sum - S.budget)}。`) : ''] };
}

// ---------- 固定收支 ----------
const every = r => r.year ? `每年 ${+r.next.slice(5)} 月 ${r.day} 號` : `每月 ${r.day} 號`;
function recurringPage() {
  const list = S.recurring.filter(r => !r.plan), plans = S.recurring.length - list.length;
  return { title: '固定收支', actions: h('button', { className: 'round', 'aria-label': '新增固定收支', onclick: () => editRec() }, icon('plus', 22)), body: [
    plans ? group(row({ label: '訂閱', sub: '另外放在訂閱月曆', value: `${plans} 筆`, run: () => push(plansPage) })) : '',
    list.length ? group(list.map(r => swipe(h('button', { className: 'row tx', onclick: () => editRec(r) }, catIcon(catById(r.cat)),
      h('span', { className: 'name' }, r.item, h('small', {}, r.on ? `${every(r)} · 下次 ${dayLabel(L.dueDate(r.next, r.day))}` : '已暫停')),
      h('span', { className: 'amt' + (r.type === 'income' ? ' plus' : '') }, (r.type === 'income' ? '+' : '') + money(r.amount))), () => removeRec(r))))
      : h('div', { className: 'empty' }, h('p', {}, '房租、保險、生活費這類固定的收支，設定一次就會自動記。'), h('button', { className: 'pill', onclick: () => editRec() }, '新增固定收支')),
    note('日期到了之後，下次打開 App 時會自動記上。超過一個月沒開也會補齊。')] };
}
const removeRec = r => commit({ kv: { recurring: S.recurring.filter(x => x.id !== r.id) } }).then(() => {
  refresh(); toast(`已刪除「${r.item}」，記過的帳還在`, { label: '復原', run: () => saveKv({ recurring: [...S.recurring, r] }) });
}, failed);
const options = (list, value) => { const s = h('select', {}, list.map(([v, n]) => h('option', { value: v }, n))); s.value = value; return s; };
// r 是要修改的那筆；asPlan 表示從訂閱月曆新增
function editRec(r, asPlan = false) {
  const home = S.cats.find(c => c.subs.some(s => s.id === 'subscription'));
  const v = r ? { type: r.type, cat: r.cat, sub: r.sub } : { type: 'expense', cat: asPlan ? home ? home.id : 'other' : 'home', sub: asPlan && home ? 'subscription' : null };
  if (!S.cats.some(c => c.id === v.cat)) v.cat = 'other';
  let touched = !!r || asPlan, on = r ? r.on : true, plan = r ? r.plan : asPlan, year = !!(r && r.year), typed = !!r;
  const amount = amountInput(r && r.amount), item = h('input', { value: r ? r.item : '', maxLength: 80, placeholder: asPlan ? '例如 YouTube Premium' : '例如 房租', autocomplete: 'off' });
  const now = today(), day = options(Array.from({ length: 31 }, (_, i) => [i + 1, `${i + 1} 號`]), r ? r.day : +now.slice(8));
  const mon = options(Array.from({ length: 12 }, (_, i) => [i + 1, `${i + 1} 月`]), +(r ? r.next : now).slice(5, 7));
  const cur = options([['', '台幣'], ...L.CURS.map(c => [c[0], c[1]])], r && r.cur || ''), price = h('input', { inputMode: 'decimal', value: r && r.price || '', maxLength: 12, placeholder: '例如 20', autocomplete: 'off' });
  const alert = options([['', '不用'], ['trial', '試用到期'], ['cancel', '想取消的日子']], r && r.alert || ''), alertOn = h('input', { type: 'date', value: r && r.alertOn || '' });
  const pick = catPicker(v, () => { touched = true; }), seg = h('div'), cycle = h('div'), when = h('div'), planBox = h('div'), more = h('div'), curNote = h('p', { className: 'note mid', hidden: true });
  const drawSeg = () => {
    seg.replaceChildren(segmented([['expense', '支出'], ['income', '收入']], v.type, x => { if (x !== v.type) { v.type = x; v.cat = x === 'income' ? firstCat('income') : 'other'; v.sub = null; touched = true; draw(); pick.draw(); } }, '支出或收入'));
  };
  const draw = () => {
    seg.hidden = plan; drawSeg();
    cycle.replaceChildren(segmented([['', '每月'], ['1', '每年']], year ? '1' : '', x => { year = !!x; draw(); }, '多久一次'));
    when.replaceChildren(group(field('項目', item), year && field('月份', mon), field(year ? '日期' : '每月幾號', day), toggle('啟用', on, x => { on = x; })));
    planBox.replaceChildren(v.type === 'expense' ? group(toggle('放進訂閱月曆', plan, x => { plan = x; draw(); })) : '');
    const isPlan = plan && v.type === 'expense';
    more.replaceChildren(...(isPlan ? [group(field('扣款幣別', cur), cur.value ? field('原價', price) : false), group(field('提醒我', alert), alert.value ? field(alert.value === 'trial' ? '試用到哪天' : '哪天取消', alertOn) : false),
      note(alert.value === 'trial' ? '試用期間不會記帳。到期前 3 天打開 App 時會提醒你，選「繼續訂」才開始記。' : alert.value ? '前 3 天打開 App 時會提醒你。' : '試用到期或想取消時，可以設一個日期提醒自己。')] : []));
    curNote.hidden = !(isPlan && cur.value); curNote.textContent = '上面填台幣的估計金額。每次扣款先用它記帳，看到帳單再改成實際的。';
    curNote.style.setProperty('margin', '-6px 16px 14px');
  };
  // 同一種外幣訂過別的，就照那筆的比例先估台幣
  const guess = () => {
    if (typed || !cur.value) return;
    const p = L.toPrice(price.value), x = [...S.recurring].reverse().find(y => y.cur === cur.value && y !== r);
    if (p && x) { amount.value = Math.max(1, Math.round(p * x.amount / x.price)); amount.dispatchEvent(new Event('input')); }
  };
  cur.addEventListener('change', () => { draw(); guess(); }); price.addEventListener('input', guess); alert.addEventListener('change', draw);
  alertOn.addEventListener('change', () => { // 試用到期那天通常就是第一次扣款
    if (alert.value === 'trial' && alertOn.value) { day.value = +alertOn.value.slice(8); mon.value = +alertOn.value.slice(5, 7); }
  });
  amount.addEventListener('beforeinput', () => { typed = true; });
  draw();
  item.addEventListener('input', () => {
    if (touched || !item.value.trim()) return;
    Object.assign(v, L.classify(L.norm(item.value), { cats: S.cats, rules: S.rules })); plan = v.type === 'expense' && v.sub === 'subscription'; draw(); pick.draw();
  });
  const names = !r && asPlan && h('div', { className: 'chips wrap names' }, ['YouTube Premium', 'Spotify Premium', 'Claude Pro', 'ChatGPT Plus', 'Netflix', 'iCloud+'].filter(n => !S.recurring.some(x => x.item === n)).map(n => h('button', { type: 'button', className: 'chip', onclick: () => { item.value = n; } }, n)));
  const word = r ? r.plan : asPlan, s = sheet((r ? '修改' : '新增') + (word ? '訂閱' : '固定收支'), [amount.row, curNote, names, seg, cycle, when, note('遇到沒有 31 號的月份，會記在月底。'), more, pick.el, planBox,
    r && group(r.on && r.type === 'expense' && row({ label: '加到行事曆', cls: 'center link', arrow: false, run: () => addToCalendar([r]) }), row({ label: '刪除', cls: 'center danger', arrow: false, run: () => { s.close(); removeRec(r); } }))], { focus: r ? null : amount, done: { label: '儲存', run: async () => {
    const n = toNumber(amount.value), name = L.norm(item.value), d = +day.value, isPlan = plan && v.type === 'expense';
    if (!n) throw oops(isPlan && cur.value ? '請在最上面填台幣的估計金額' : '金額要是大於 0 的整數');
    if (!name) throw oops('請填項目');
    const extra = {};
    if (year) extra.year = true;
    if (isPlan && cur.value) { extra.cur = cur.value; extra.price = L.toPrice(price.value); if (!extra.price) throw oops('請填外幣的原價，例如 20 或 9.99'); }
    if (isPlan && alert.value) { if (!alertOn.value) throw oops('請選提醒的日期'); extra.alert = alert.value; extra.alertOn = alertOn.value; }
    // 改日期或重新啟用時，從今天之後的下一次開始，不補記過去的；試用的從到期那天開始算
    const trial = extra.alert === 'trial', sameTrial = r && (r.alert === 'trial') === trial && (!trial || r.alertOn === extra.alertOn);
    const same = r && r.on && r.day === d && !!r.year === year && (!year || +r.next.slice(5) === +mon.value) && sameTrial;
    let next = same ? r.next : L.nextDue({ day: d, year, mon: mon.value }, trial && extra.alertOn > today() ? extra.alertOn : today());
    while (r && S.txs.some(t => t.id === `r-${r.id}-${next}`)) next = L.shiftPeriod(next, L.stepOf({ year }));
    const x = { id: r ? r.id : newId(), item: name, amount: n, type: v.type, cat: v.cat, sub: v.sub, day: d, next, on, plan: isPlan, ...extra };
    await commit({ kv: { recurring: r ? S.recurring.map(y => y.id === r.id ? x : y) : [...S.recurring, x] } });
    const made = await runRecurring(); refresh(); toast(made ? '已儲存，今天的已經記上' : '已儲存');
  } } });
}
async function runRecurring() {
  const r = L.dueRecurring(S.recurring, today());
  if (!r.txs.length) return 0;
  // 分類可能已經被刪掉，放到「其他」
  const txs = r.txs.map(t => { const c = S.cats.find(x => x.id === t.cat); return c ? t : { ...t, cat: t.type === 'income' ? 'income_other' : 'other', sub: null }; });
  await commit({ put: txs, kv: { recurring: r.recurring, ...(S.since ? {} : { since: Date.now() }) } });
  for (const t of txs) feed.push({ id: t.id, me: t.raw });
  return txs.length;
}

// ---------- 快捷按鈕 ----------
function quickPage() {
  const edit = i => askText(i == null ? '新增快捷按鈕' : '修改快捷按鈕', i == null ? '' : S.quick[i], '儲存', async text => {
    const v = L.norm(text); if (!v) throw oops('請填文字');
    if (S.quick.some((q, j) => q === v && j !== i)) throw oops('已經有這個按鈕了');
    await commit({ kv: { quick: i == null ? [...S.quick, v] : S.quick.map((q, j) => j === i ? v : q) } }); refresh();
  }, { placeholder: '例如 捷運 25', maxLength: 40 });
  const often = S.quick.length < 12 ? L.suggestQuick(S.txs, S.quick, S.noQuick, today()).slice(0, 5) : [];
  return { title: '快捷按鈕', actions: S.quick.length < 12 && h('button', { className: 'round', 'aria-label': '新增快捷按鈕', onclick: () => edit() }, icon('plus', 22)), body: [
    note('顯示在記帳輸入框上方。寫上金額（捷運 25）點一下就直接記；沒寫金額（午餐）會先填好，等你打金額。'),
    S.quick.length ? sortable(S.quick.map((q, i) => ({ id: q, el: swipe(h('button', { className: 'row', onclick: () => edit(i) }, h('span', { className: 'name' }, q), h('span', { className: 'val' }, isDirect(q) ? '直接記' : '先填好')), () => saveKv({ quick: S.quick.filter(x => x !== q) })) })), o => saveKv({ quick: o }))
      : h('div', { className: 'empty' }, h('p', {}, '還沒有快捷按鈕')),
    S.quick.length ? note('左滑刪除，按住右邊的橫線拖曳可以換順序。') : '',
    often.length && section('你常記的', group(often.map(x => row({ label: x.text, sub: `最近記了 ${x.n} 次`, value: h('span', { className: 'link' }, '加入'), arrow: false, run: () => saveKv({ quick: [...S.quick, x.text] }, `已加入「${x.text}」`) }))))] };
}

function startDayPage() {
  return { title: '每月起算日', body: [note('例如生活費 5 號入帳，就選 5 號：12 月會從 12/5 算到 1/4。統計和預算都跟著變。'),
    h('div', { className: 'group days' }, Array.from({ length: 28 }, (_, i) => h('button', { 'aria-pressed': String(S.startDay === i + 1), onclick: () => saveKv({ startDay: i + 1 }).then(resetStats) }, i + 1)))] };
}

// ---------- 外觀 ----------
const ACCENT_NAMES = { green: '綠', blue: '藍', indigo: '靛', purple: '紫', pink: '粉', orange: '橘', graphite: '灰' };
function themePage() {
  return { title: '外觀', body: [
    segmented([['auto', '跟著手機'], ['light', '淺色'], ['dark', '深色']], S.theme.mode, mode => saveKv({ theme: { ...S.theme, mode } }), '深淺色'),
    section('主題色', h('div', { className: 'group swatches' }, L.ACCENTS.map(a => h('button', { 'data-accent': a, 'aria-pressed': String(S.theme.accent === a), onclick: () => saveKv({ theme: { ...S.theme, accent: a } }) }, h('i', {}, S.theme.accent === a ? icon('check', 22) : ''), ACCENT_NAMES[a])))),
    section('預覽', h('div', { className: 'group pad demo' }, h('div', { className: 'me' }, '午餐 120'), h('div', { className: 'bot card' }, catIcon(S.cats[0]), h('span', { className: 'name' }, '餐飲／午餐'), h('span', { className: 'amt' }, '$120'))))] };
}
function applyTheme() {
  const dark = S.theme.mode === 'dark' || S.theme.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches, e = document.documentElement;
  e.dataset.scheme = dark ? 'dark' : 'light'; e.dataset.accent = S.theme.accent;
  $('meta[name=theme-color]').content = dark ? '#000000' : '#f2f2f7';
  try { localStorage.setItem('jiyibi-theme', JSON.stringify(S.theme)); } catch {}
}

// ---------- 分類 ----------
const EMOJI = '🍜 🍱 🍔 🍰 🧋 ☕️ 🍺 🍎 🚕 🚗 🚇 🚄 🚌 🛵 ⛽️ ✈️ 🎬 🎤 🎮 🎧 🎵 💿 📸 🏎️ 🎨 ⚽️ 🏕️ 🛍️ 👕 👟 💄 💍 🎁 📱 💻 ⌚️ 🏠 🛋️ 💡 🧺 🐶 🐱 👶 💊 🏥 💪 📚 ✏️ 🎓 💼 👛 💰 💳 🏦 📈 🧾 ❤️ ⭐️ 📦 🏷️'.split(' ');
function lookEditor(v) {
  const box = h('div'), draw = () => {
    const own = h('input', { value: EMOJI.includes(v.icon) ? '' : v.icon, maxLength: 16, placeholder: '或自己打一個表情符號', 'aria-label': '自訂圖示', oninput: () => { const s = own.value.trim(); if (s) { v.icon = [...new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(s)].pop().segment; top.replaceChildren(catIcon(v, 'huge')); } } });
    const top = h('div', { className: 'look' }, catIcon(v, 'huge'));
    box.replaceChildren(top, h('div', { className: 'group colors', role: 'group', 'aria-label': '顏色' }, L.COLORS.map(c => h('button', { type: 'button', 'data-c': c, 'aria-label': c, 'aria-pressed': String(v.color === c), onclick: () => { v.color = c; draw(); } }, h('i')))),
      h('div', { className: 'group emojis', role: 'group', 'aria-label': '圖示' }, EMOJI.map(e => h('button', { type: 'button', 'aria-pressed': String(v.icon === e), onclick: () => { v.icon = e; draw(); } }, e))), group(h('div', { className: 'row' }, own)));
  };
  draw(); return box;
}
const FIXED = ['other', 'income_other']; // 認不出來的帳要有地方放，不能刪
function catName(raw, except) {
  const name = L.norm(raw); if (!name) throw oops('請填名稱');
  if (S.cats.some(c => c.id !== except && L.key(c.name) === L.key(name))) throw oops(`已經有「${name}」了`);
  return name;
}
function catsPage() {
  const list = type => sortable(S.cats.filter(c => c.type === type).map(c => ({ id: c.id, el: row({ lead: catIcon(c), label: c.name, value: c.subs.length ? c.subs.length + ' 個' : '', run: () => push(catPage(c.id)), arrow: false }) })),
    o => { const mine = o.map(id => S.cats.find(c => c.id === id)); let i = 0; saveKv({ cats: S.cats.map(c => c.type === type ? mine[i++] : c) }); });
  return { title: '分類', actions: h('button', { className: 'round', 'aria-label': '新增大分類', onclick: () => actionSheet('新增大分類', [{ label: '支出分類', run: () => newCat('expense') }, { label: '收入分類', run: () => newCat('income') }]) }, icon('plus', 22)),
    body: [note('點進去可以改名稱、圖示、顏色和小分類。按住右邊的橫線拖曳可以換順序。'), section('支出', list('expense')), section('收入', list('income')),
      group(row({ label: '記住的詞', value: `${Object.keys(S.rules).length} 個`, run: () => push(rulesPage) })), note('你改過分類的項目，下次會照你改的歸類。')] };
}
function rulesPage() {
  const list = Object.entries(S.rules).filter(([, r]) => S.cats.some(c => c.id === r.cat));
  return { title: '記住的詞', body: list.length ? [note('左滑可以讓 App 忘記這個詞。'), group(list.map(([k, r]) => swipe(row({ lead: catIcon(catById(r.cat)), label: k, value: pathOf(r), cls: 'tx' }), () => {
    const { [k]: _, ...rules } = S.rules; saveKv({ rules }, `已忘記「${k}」`);
  })))] : h('div', { className: 'empty' }, h('p', {}, '還沒有。記帳後點那筆帳改分類，App 就會記住。')) };
}
function newCat(type) {
  const used = S.cats.filter(c => c.type === type).map(c => c.color), v = { icon: '🏷️', color: L.COLORS.find(c => !used.includes(c)) || 'gray' };
  const name = h('input', { maxLength: 12, placeholder: '例如 寵物', autocomplete: 'off' });
  sheet(type === 'income' ? '新增收入分類' : '新增支出分類', [group(field('名稱', name)), lookEditor(v)], { focus: name, done: { label: '新增', run: async () => {
    const c = { id: newId(), name: catName(name.value), type, kw: [], subs: [], ...v }, cats = [...S.cats];
    cats.splice(cats.findIndex(x => x.id === (type === 'income' ? 'income_other' : 'other')), 0, c); // 放在「其他」前面
    await commit({ kv: { cats } }); refresh(); toast(`已新增「${c.name}」`);
  } } });
}
const updateCat = async (id, f) => { const cats = structuredClone(S.cats); f(cats.find(c => c.id === id)); await commit({ kv: { cats } }); refresh(); };
const catPage = id => page => {
  const c = S.cats.find(x => x.id === id);
  if (!c) return { title: '分類', body: note('這個分類已經刪除了。') };

  const n = S.txs.filter(t => t.cat === id).length;
  return { title: c.name, body: [
    group(row({ label: '名稱', value: c.name, run: () => askText('分類名稱', c.name, '儲存', v => { const name = catName(v, id); return updateCat(id, x => { if (name !== x.name) { x.kw.push(x.name); x.name = name; } }); }) }),
      row({ label: '圖示和顏色', value: catIcon(c), run: () => { const v = { icon: c.icon, color: c.color }; sheet('圖示和顏色', lookEditor(v), { done: { label: '儲存', run: () => updateCat(id, x => Object.assign(x, v)) } }); } })),
    c.type === 'expense' && id !== 'other' && section('小分類', sortable(c.subs.map(s => ({ id: s.id, el: row({ label: s.name, value: S.txs.filter(t => t.cat === id && t.sub === s.id).length + ' 筆', run: () => manageSub(c, s), arrow: false }) })), o => updateCat(id, x => { x.subs = o.map(k => x.subs.find(s => s.id === k)); }).catch(failed)),
      group(row({ label: '新增小分類', cls: 'link', arrow: false, run: () => askText('新增小分類', '', '新增', async v => { await createSub(id, v); refresh(); }) }))),
    section('自動判斷的詞', group(row({ label: c.kw.length ? c.kw.join('、') : '還沒有', cls: 'words', run: () => editWords(c) })), note(`記帳時出現這些詞，就會歸到「${c.name}」。`)),
    !FIXED.includes(id) && group(row({ label: '刪除這個分類', cls: 'center danger', arrow: false, run: () => alertBox(`刪除「${c.name}」？`, n ? `裡面的 ${n} 筆帳會移到「${c.type === 'income' ? '其他收入' : '其他'}」，小分類也會消失，不能還原。` : '小分類也會一起刪除，不能還原。', [{ label: '刪除', danger: true, run: async () => {
      await applyState(L.deleteCat(S, id)); pop(); refresh(); toast('已刪除');
    } }]) }))] };
};
function editWords(x, save = kw => updateCat(x.id, c => { c.kw = kw; })) {
  const area = h('textarea', { value: x.kw.join('、'), rows: 6, maxLength: 1000, 'aria-label': '自動判斷的詞' });
  sheet('自動判斷的詞', [note('用頓號或逗號分開，例如：便當、拉麵、火鍋'), group(h('div', { className: 'row' }, area))], { done: { label: '儲存', run: () => save([...new Set(area.value.split(/[、,，\n]/).map(L.norm).filter(Boolean))]) } });
}
function manageSub(c, s) {
  const from = { cat: c.id, sub: s.id }, others = S.cats.filter(x => x.type === 'expense'), n = S.txs.filter(t => t.cat === c.id && t.sub === s.id).length;
  const rename = () => askText('改名', s.name, '儲存', v => { const name = checkName(S.cats, c.id, v, s.id); return updateCat(c.id, x => { const y = x.subs.find(z => z.id === s.id); if (y.name !== name) { y.kw.push(y.name); y.name = name; } }); });
  const words = () => editWords(s, kw => updateCat(c.id, x => { x.subs.find(z => z.id === s.id).kw = kw; }));
  const choose = (title, text, options, run) => { let v = options[0][0]; const sel = h('select', { onchange: () => { v = sel.value; } }, options.map(([k, name]) => h('option', { value: k }, name))); alertBox(title, text, [{ label: '確定', run: () => run(v) }], sel); };
  const merge = () => choose(`合併「${s.name}」`, `${n} 筆帳會移過去，「${s.name}」會消失，不能還原。`, [[c.id + '|', `${c.name}／未細分`], ...others.sort((a, b) => (b.id === c.id) - (a.id === c.id)).flatMap(x => [...(x.id === c.id ? [] : [[x.id + '|', x.name + (x.subs.length ? '／未細分' : '')]]), ...x.subs.filter(y => y.id !== s.id).map(y => [x.id + '|' + y.id, `${x.name}／${y.name}`])])], async v => {
    const [cat, sub] = v.split('|'); await applyState(L.mergeSub(S, from, { cat, sub: sub || null })); refresh(); toast('已合併');
  });
  const targets = others.filter(x => x.id !== c.id && x.id !== 'other');
  const move = () => choose(`移動「${s.name}」`, `${n} 筆帳會跟著移到新的大分類。`, targets.map(x => [x.id, x.name]), async v => { checkName(S.cats, v, s.name); await applyState(L.moveSub(S, from, v)); refresh(); toast('已移動'); });
  actionSheet(`${c.name}／${s.name}，${n} 筆`, [{ label: '改名', run: rename }, { label: '自動判斷的詞', run: words }, { label: '合併到另一個小分類', run: merge }, ...(targets.length ? [{ label: '移到別的大分類', run: move }] : []),
    { label: '刪除', danger: true, run: () => alertBox(`刪除「${s.name}」？`, `${n} 筆帳會留在「${c.name}／未細分」，不能還原。`, [{ label: '刪除', danger: true, run: async () => { await applyState(L.mergeSub(S, from, { cat: c.id, sub: null })); refresh(); toast('已刪除'); } }]) }]);
}

// ---------- 備份 ----------
// 手機用分享選單存檔，電腦直接下載。使用者取消就回傳 false
let sharing = false;
async function saveFile(name, text, type) {
  if (sharing) return false;
  const file = new File([text], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    sharing = true;
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name !== 'AbortError') failed(oops('無法開啟分享選單，請再試一次')); return false; }
    finally { sharing = false; }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
async function backup() {
  // 用 .txt 結尾，因為手機分享選單通常不接受 .json
  if (await saveFile(`記一筆備份-${today()}.txt`, L.makeBackup(S), 'text/plain')) saveKv({ lastBackup: Date.now() }, '備份檔已匯出，請確認有存好');
}
const exportCSV = () => saveFile(`記一筆-${today()}.csv`, L.toCSV(S.txs, S.cats, S.events), 'text/csv');
const replaceAll = async (b, extra) => {
  const { txs, ...kv } = b;
  await commit({ all: txs, kv: { ...kv, ...extra } });
  resetStats(); applyTheme(); await runRecurring(); loadFeed(); refresh(true);
};
async function mergeIn(b) {
  const m = L.mergeBackup(S, b), old = { cats: S.cats, rules: S.rules, events: S.events };
  if (!m.put.length) { toast('沒有需要補上的帳'); return; }
  await commit({ put: m.put, kv: m.kv }); loadFeed(); refresh(true);
  toast(`已補上 ${m.put.length} 筆`, { label: '復原', run: () => commit({ del: m.put.map(t => t.id), kv: old }).then(() => { loadFeed(); refresh(true); }, failed) });
}
function restore() {
  const input = h('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', hidden: true, onchange: async () => {
    const f = input.files[0]; input.remove(); if (!f) return;
    let b; try { b = L.readBackup(await f.text()); } catch (e) { toast(e.message); return; }
    const all = async () => { await replaceAll(b, { since: Date.now() }); toast(`已還原 ${b.txs.length} 筆`); };
    if (!S.txs.length) { alertBox('從備份還原？', `備份裡有 ${b.txs.length} 筆帳，設定也會一起還原。`, [{ label: '還原', run: all }]); return; }
    const m = L.mergeBackup(S, b), skip = [m.dup && `${m.dup} 筆重複`, m.sample && `${m.sample} 筆範例`].filter(Boolean).join('、');
    alertBox('要怎麼還原？', `合併：補上 ${m.put.length} 筆${skip ? `，跳過 ${skip}` : ''}。現在的帳和設定都不變。\n\n取代：刪掉現在的 ${S.txs.length} 筆，換成備份的 ${b.txs.length} 筆和設定。`, [
      { label: '取代', danger: true, run: () => { alertBox('確定要取代？', `現在的 ${S.txs.length} 筆帳會被刪掉，不能復原。`, [{ label: '取代', danger: true, run: all }]); } },
      { label: '合併', run: () => mergeIn(b) }]);
  } });
  document.body.append(input); input.click();
}
const wipe = () => alertBox('清除所有資料？', `會永久刪除 ${S.txs.length} 筆帳、分類調整和所有設定。沒有備份就救不回來。`, [{ label: '全部刪除', danger: true, run: async () => {
  const cats = L.defaultCats(); await replaceAll({ txs: [], cats, rules: {}, ...L.cleanPrefs({}, cats) }, { since: 0, lastBackup: 0 }); toast('已清除');
} }]);

// 只有試用版看得到：三個月的假帳
function fillSample() {
  const run = async () => {
    const cats = L.defaultCats(), txs = []; let seed = 7; const rnd = (a, b) => { seed = seed * 16807 % 2147483647; return a + seed % (b - a + 1); };
    const kinds = [['午餐', 90, 180, .9], ['晚餐', 110, 320, .8], ['早餐', 45, 90, .6], ['飲料', 40, 75, .45], ['捷運', 20, 45, .55], ['計程車', 160, 420, .1], ['宵夜', 60, 160, .12], ['看電影', 280, 360, .05], ['買韓團周邊', 350, 1400, .05], ['買模型車', 180, 1300, .04], ['衣服', 490, 1680, .05], ['衛生紙', 99, 199, .06], ['買書', 280, 560, .04], ['火車', 180, 740, .04], ['看醫生', 150, 250, .03]];
    for (let i = 92; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); const date = L.ymd(d);
      const add = (item, amount, plus) => txs.push({ id: 's' + txs.length, date, item, amount, ...L.classify(item, { plus, date, cats }), created: d.getTime() - 1e6 + txs.length, raw: `${item} ${plus ? '+' : ''}${amount}` });
      if (d.getDate() === 5) { add('生活費', 18000, true); add('房租', 6500); }
      for (const [n, a, b, p] of kinds) if (rnd(0, 999) < p * 1000) add(n, rnd(a, b));
    }
    await replaceAll({ txs, cats, rules: {}, ...L.cleanPrefs({ budget: 18000, catBudgets: { food: 9000, fun: 2500 }, quick: S.quick, theme: S.theme }, cats) }, { since: Date.now(), lastBackup: 0 });
    toast('範例資料已填好');
  };
  alertBox('填入範例資料？', `會取代試用版裡的 ${S.txs.length} 筆帳。正式版不受影響。`, [{ label: '填入', run }]);
}
