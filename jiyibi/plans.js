'use strict';
// 訂閱：月曆、總覽、到期提醒、加到行事曆
const LOOKS = [[/youtube|\byt\b/i, '▶\uFE0E', 'red'], [/spotify/i, '♫', 'green'], [/claude/i, '✳\uFE0E', 'orange'], [/chatgpt|openai/i, 'GP', 'aqua'], [/netflix/i, 'N', 'red'], [/disney/i, 'D+', 'blue'],
  [/icloud/i, '☁\uFE0E', 'blue'], [/apple ?music/i, '♪', 'magenta'], [/kkbox/i, 'KK', 'aqua'], [/notion/i, 'N', 'gray'], [/canva/i, 'C', 'violet'], [/google/i, 'G', 'blue'], [/adobe/i, 'A', 'red'], [/weverse/i, 'W', 'aqua']];
const LOOK_COLORS = ['blue', 'orange', 'aqua', 'yellow', 'magenta', 'green', 'violet'];
// 認得的服務用簡單符號，其他用名稱的第一個字；顏色由名稱決定，不會變來變去
function planIcon(r, cls = '') {
  const k = LOOKS.find(x => x[0].test(r.item)), n = [...r.item].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 9973, 7);
  return catIcon(k ? { icon: k[1], color: k[2] } : { icon: [...r.item][0].toUpperCase(), color: LOOK_COLORS[n % LOOK_COLORS.length] }, 'plan ' + cls);
}
const plansOf = () => S.recurring.filter(r => r.plan);
const inDays = d => { const n = L.daysTo(today(), d); return n > 1 ? `還有 ${n} 天` : n === 1 ? '明天' : n === 0 ? '今天' : `已過 ${-n} 天`; };
const alertText = r => (r.alert === 'trial' ? '試用到 ' : '想在 ') + md(r.alertOn) + (r.alert === 'trial' ? '' : ' 取消');

const calView = { month: '', day: '' };
function plansPage(page) {
  const plans = plansOf(), live = plans.filter(r => r.on), off = plans.filter(r => !r.on), sum = L.planTotals(plans), now = today();
  const add = () => editRec(null, true), plus = h('button', { className: 'round', 'aria-label': '新增訂閱', onclick: add }, icon('plus', 22));
  if (!plans.length) return { title: '訂閱', actions: plus, body: h('div', { className: 'empty' }, h('p', {}, '把 YouTube、Spotify、Claude 這些訂閱加進來，就能在月曆上看到哪天扣款，也會自動記帳。'), h('button', { className: 'pill', onclick: add }, '新增訂閱')) };
  if (!calView.month) calView.month = now.slice(0, 7);
  const m = calView.month, hits = L.planMonth(plans, S.txs, m), total = hits.reduce((n, x) => n + x.amount, 0);
  const go = n => { calView.month = L.shiftPeriod(m, n); calView.day = ''; page.refresh(); };
  const line = (r, date, amount, done) => h('button', { className: 'row tx', onclick: () => { const t = done && S.txs.find(x => x.id === done); t ? editTx(t) : editRec(r); } }, planIcon(r),
    h('span', { className: 'name' }, r.item, h('small', {}, [done ? '已記帳' : date && dayLabel(date), !done && L.curText(r)].filter(Boolean).join(' · '))), h('span', { className: 'amt' }, money(amount)));
  const mine = r => swipe(h('button', { className: 'row tx', onclick: () => editRec(r) }, planIcon(r),
    h('span', { className: 'name' }, r.item, h('small', {}, r.on ? [every(r), r.alert ? alertText(r) : inDays(L.dueDate(r.next, r.day))].join(' · ') : '已暫停')),
    h('span', { className: 'amt val2' }, (r.cur ? '約 ' : '') + money(r.amount), r.cur && h('small', {}, L.curText(r)))), () => removeRec(r));
  const next = [...live].sort((a, b) => L.dueDate(a.next, a.day).localeCompare(L.dueDate(b.next, b.day)));
  const est = S.txs.filter(t => t.est).sort((a, b) => b.date.localeCompare(a.date));
  const day = hits.filter(x => x.date === calView.day);
  return { title: '訂閱', actions: plus, body: [
    h('div', { className: 'tiles two' }, [['平均每月', sum.month], ['每年總共', sum.year]].map(([a, b]) => h('div', {}, h('span', { className: 'dim' }, a), h('strong', {}, money(b))))),
    h('div', { className: 'group cal' },
      h('div', { className: 'period' }, h('button', { className: 'round', 'aria-label': '上個月', onclick: () => go(-1) }, icon('left', 20)),
        h('div', {}, h('strong', {}, periodLabel(m)), h('span', { className: 'dim' }, hits.length ? `${hits.length} 筆，共 ${money(total)}` : '沒有扣款')),
        h('button', { className: 'round', 'aria-label': '下個月', onclick: () => go(1) }, icon('right', 20))),
      calGrid(m, hits, page)),
    day.length ? section(dayLabel(calView.day, true), group(day.map(x => line(x.plan, x.date, x.amount, x.tx)))) : '',
    est.length ? [...section('等帳單確認', group(est.slice(0, 6).map(t => txRow(t, { showDate: true })))), note('這些先用估計金額記帳。看到帳單後點進去，改成實際金額再儲存。')] : '',
    live.length ? section('接下來', group(next.map(mine))) : '',
    off.length ? section('已暫停', group(off.map(mine))) : '',
    live.length ? [group(row({ label: '加到 iPhone 行事曆', run: () => addToCalendar(live) })), note('行事曆會在扣款前一天早上 9 點提醒你。之後改了日期或金額，要把行事曆裡舊的刪掉再加一次。')] : '',
  ] };
}
function calGrid(month, hits, page) {
  const [y, mo] = month.split('-').map(Number), lead = new Date(y, mo - 1, 1).getDay(), n = new Date(y, mo, 0).getDate(), now = today();
  return h('div', { className: 'cal-grid' }, [...WEEK].map(w => h('span', { className: 'cal-week', 'aria-hidden': 'true' }, w)),
    Array.from({ length: lead }, () => h('span')),
    Array.from({ length: n }, (_, i) => {
      const d = `${month}-${String(i + 1).padStart(2, '0')}`, list = hits.filter(x => x.date === d), cls = 'cal-day' + (d === now ? ' now' : '') + (list.length && list.every(x => x.tx) ? ' done' : '');
      if (!list.length) return h('span', { className: cls }, h('b', {}, i + 1));
      const sum = list.reduce((a, x) => a + x.amount, 0);
      return h('button', { className: cls, 'aria-pressed': String(calView.day === d), 'aria-label': `${mo} 月 ${i + 1} 號，${list.map(x => x.plan.item).join('、')}，共 ${money(sum)}`, onclick: () => { calView.day = calView.day === d ? '' : d; page.refresh(); } },
        h('b', {}, i + 1), h('span', { className: 'cal-icons' }, list.slice(0, list.length > 2 ? 1 : 2).map(x => planIcon(x.plan, 'tiny')), list.length > 2 && h('i', {}, `+${list.length - 1}`)), h('small', {}, sum < 10000 ? '$' + sum.toLocaleString('en-US') : short(sum)));
    }));
}
// 統計頁最下面的入口
function planSection() {
  const live = plansOf().filter(r => r.on);
  return live.length && [h('h3', { className: 'sec' }, '訂閱'), group(row({ label: '訂閱月曆', sub: `${live.length} 筆，每年 ${money(L.planTotals(live).year)}`, value: `每月約 ${money(L.planTotals(live).month)}`, run: () => push(plansPage) }))];
}

// ---------- 到期提醒 ----------
const setRec = (id, change) => commit({ kv: { recurring: S.recurring.map(r => r.id === id ? change(r) : r) } });
const calm = ({ alert, alertOn, ...r }) => r; // 拿掉提醒
function alertCards() {
  return L.planAlerts(S.recurring, today()).map(r => {
    const trial = r.alert === 'trial', n = L.daysTo(today(), r.alertOn);
    const stop = () => setRec(r.id, x => ({ ...calm(x), on: false })).then(() => { refresh(); toast(`已停止「${r.item}」，不會再記帳`, { label: '復原', run: () => setRec(r.id, () => r).then(refresh, failed) }); }, failed);
    const keep = () => setRec(r.id, calm).then(runRecurring).then(made => { refresh(true); toast(made ? `已記上 ${made} 筆「${r.item}」` : trial ? '好，扣款日會自動記帳' : '好，不再提醒'); }, failed);
    return h('div', { className: 'group alert-card' }, h('div', { className: 'hero' }, planIcon(r), h('div', {}, h('strong', {}, trial ? `「${r.item}」試用${n < 0 ? '已經到期' : `${inDays(r.alertOn).replace('還有', '還剩')}${n > 1 ? '' : '到期'}`}` : `記得取消「${r.item}」`),
      h('span', { className: 'dim' }, trial ? `${md(r.alertOn)} 到期，之後${r.year ? '每年' : '每月'} ${L.curText(r) || money(r.amount)}` : `你設的日期是 ${md(r.alertOn)}（${inDays(r.alertOn)}）`))),
    h('div', { className: 'ask-btns' }, h('button', { className: 'chip', onclick: stop }, '取消了'), h('button', { className: 'chip add', onclick: keep }, trial ? '繼續訂' : '不取消，繼續訂')));
  });
}

// ---------- 加到行事曆 ----------
// iPhone 只有 Safari 打開行事曆檔才會跳出「加入行事曆」，主畫面 App 要先轉到 Safari。
// 資料放在網址的 # 後面，只留在手機裡，不會傳到網站
const calLink = recs => {
  const data = JSON.stringify(recs.map(({ id, item, amount, day, next, year, cur, price, alert, alertOn }) => ({ id, item, amount, day, next, year, cur, price, alert, alertOn })));
  return new URL('calendar.html', location.href).href.split('#')[0] + '#' + encodeURIComponent(data);
};
function addToCalendar(recs) {
  const save = () => saveFile('記一筆訂閱.ics', L.toICS(recs), 'text/calendar');
  if (!isIOS) return save();
  actionSheet('加到行事曆', [
    { label: '用 Safari 加入', run: () => { const u = calLink(recs); location.href = navigator.standalone ? u.replace(/^https:/, 'x-safari-https:') : u; } },
    { label: '存成檔案', run: save }]);
}
