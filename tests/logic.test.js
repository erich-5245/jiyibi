const test = require('node:test'), assert = require('node:assert');
const L = require('../jiyibi/logic.js');
const cats = L.defaultCats();
const now = new Date(2026, 11, 25, 19, 0);
const run = (s, o = {}) => {
  const p = L.parse(s, o.now || now);
  const c = L.classify(p.item, { plus: p.plus, date: p.date, now: o.now || now, cats, rules: o.rules });
  return [p.item, p.amount, p.date.slice(5), c.type === 'income' ? '+' : '-', c.cat, c.sub].join('|');
};
const cases = {
  '午餐 120': '午餐|120|12-25|-|food|lunch', '午餐120': '午餐|120|12-25|-|food|lunch',
  '昨天 計程車 250': '計程車|250|12-24|-|transport|taxi', '12/20 買衣服 990': '買衣服|990|12-20|-|shopping|clothes',
  '薪水 +35000': '薪水|35000|12-25|+|salary|', '薪水 35000': '薪水|35000|12-25|+|salary|',
  '生活費 +10000': '生活費|10000|12-25|+|allowance|', '生活費 1萬': '生活費|10000|12-25|+|allowance|',
  '給媽媽生活費 5000': '給媽媽生活費|5000|12-25|-|other|',
  '計程車 400': '計程車|400|12-25|-|transport|taxi', '火車300': '火車|300|12-25|-|transport|train',
  '買模型車 1,200': '買模型車|1200|12-25|-|fun|modelcar', '看電影 330': '看電影|330|12-25|-|fun|movie',
  '買韓團周邊 1350': '買韓團周邊|1350|12-25|-|fun|kpop', '聽演唱會 3800': '聽演唱會|3800|12-25|-|fun|concert',
  '拉麵 180': '拉麵|180|12-25|-|food|dinner', '昨天 拉麵 180': '拉麵|180|12-24|-|food|',
  '午餐 牛肉麵 150': '午餐 牛肉麵|150|12-25|-|food|lunch', '早餐 咖啡 90': '早餐 咖啡|90|12-25|-|food|breakfast',
  '下午茶 200': '下午茶|200|12-25|-|food|tea', '宵夜 鹽酥雞 100元': '宵夜 鹽酥雞|100|12-25|-|food|supper',
  '7-11 65': '7-11|65|12-25|-|other|', '午餐 120 7-11': '午餐 7-11|120|12-25|-|food|lunch',
  '120 午餐': '午餐|120|12-25|-|food|lunch', '１２０ 午餐': '午餐|120|12-25|-|food|lunch',
  'uber eats 300': 'uber eats|300|12-25|-|food|dinner', 'Uber 300': 'Uber|300|12-25|-|transport|taxi',
  '年終 3萬5': '年終|35000|12-25|+|bonus|', '退款 +300': '退款|300|12-25|+|income_other|',
  '手機費 499': '手機費|499|12-25|-|home|telecom', '房租 $8000': '房租|8000|12-25|-|home|rent',
  '午餐': '午餐||12-25|-|food|lunch', '午餐 0': '午餐||12-25|-|food|lunch',
};
for (const [i, o] of Object.entries(cases)) test(i, () => assert.equal(run(i), o));
test('跨年與錯誤日期', () => {
  assert.equal(L.parse('12/20 午餐 100', new Date(2027, 0, 3)).date, '2026-12-20');
  assert.equal(L.parse('13/40 午餐 100', now).badDate, true);
  assert.equal(L.parse('2/29 午餐 100', new Date(2029, 2, 5)).date, '2028-02-29');
});
test('記住改過的分類', () => assert.equal(run('買生寫 300', { rules: { 生寫: { cat: 'fun', sub: 'kpop' } } }), '買生寫|300|12-25|-|fun|kpop'));
const T = (id, amount, cat, sub, type = 'expense') => ({ id, amount, cat, sub, type, date: '2026-12-20', item: id, created: 1, raw: id });
const state = { cats, rules: { 小黃: { cat: 'transport', sub: 'taxi' } }, txs: [T('a', 400, 'transport', 'taxi'), T('b', 300, 'transport', 'train'), T('c', 50, 'transport', null), T('d', 9000, 'allowance', null, 'income')] };
const check = s => { for (const c of s.expenseCats) assert.equal(c.subs.reduce((n, x) => n + x.total, 0), c.total); assert.equal(s.expenseCats.reduce((n, c) => n + c.total, 0), s.expense); };
test('各層加總一致，合併與移動不丟帳', () => {
  let s = L.summarize(state.txs, cats, '2026-12'); check(s);
  assert.equal(s.expense, 750); assert.equal(s.balance, 8250);
  const m = L.mergeSub(state, { cat: 'transport', sub: 'taxi' }, { cat: 'transport', sub: 'train' });
  s = L.summarize(m.txs, m.cats, '2026-12'); check(s); assert.equal(s.expense, 750); assert.equal(s.expenseCats[0].subs[0].total, 700);
  assert.equal(L.classify('計程車', { cats: m.cats, rules: m.rules }).sub, 'train'); assert.equal(m.rules['小黃'].sub, 'train');
  const v = L.moveSub(state, { cat: 'transport', sub: 'taxi' }, 'fun');
  s = L.summarize(v.txs, v.cats, '2026-12'); check(s); assert.equal(s.expense, 750);
  assert.equal(state.cats[1].subs.length, 7);
});
test('備份還原與壞檔', () => {
  const b = { app: 'jiyibi', version: 1, ...state, budget: 5000 };
  assert.deepEqual(L.readBackup(JSON.stringify(b)).txs, state.txs);
  const old = cats.map(({ icon, color, ...c }) => c), up = L.readBackup(JSON.stringify({ ...b, cats: old }));
  assert.deepEqual(up.cats, cats); assert.equal(up.budget, 5000); assert.equal(up.startDay, 1);
  assert.throws(() => L.readBackup('{}')); assert.throws(() => L.readBackup('x'));
  assert.throws(() => L.readBackup(JSON.stringify({ ...b, txs: [{ ...state.txs[0], amount: -1 }] })));
});
test('CSV', () => assert.match(L.toCSV([{ ...state.txs[0], item: '=A,1' }], cats), /交通,計程車,"'=A,1",400/));

const N = (date, amount, o = {}) => ({ id: date + amount, date, amount, type: 'expense', cat: 'food', sub: 'lunch', item: '午餐', created: 1, raw: 'x', ...o });
test('自訂每月起算日', () => {
  assert.equal(L.periodOf('2026-12-04', 5), '2026-11'); assert.equal(L.periodOf('2026-12-05', 5), '2026-12'); assert.equal(L.periodOf('2026-01-03', 5), '2025-12');
  const txs = [N('2026-12-04', 1), N('2026-12-05', 10), N('2027-01-04', 100), N('2027-01-05', 1000)];
  assert.equal(L.summarize(txs, cats, '2026-12', 5).expense, 110);
  assert.equal(L.daily(txs, '2026-12', 5, 'expense').reduce((n, d) => n + d.total, 0), 110);
  assert.equal(L.periodDays('2028-02', 1).length, 29); assert.equal(L.periodDays('2026-12', 5).at(-1), '2027-01-04');
  assert.deepEqual(L.trend(txs, '2026-12', 5, 'expense', 2).map(x => x.total), [1, 110]);
});
test('和上期比較：本期未完只比到同一天', () => {
  const txs = [N('2026-11-10', 50), N('2026-11-28', 500), N('2026-12-10', 80)];
  assert.deepEqual(L.compare(txs, '2026-12', 1, 'expense', '2026-12-25'), { partial: true, now: 80, prev: 50 });
  assert.deepEqual(L.compare(txs, '2026-12', 1, 'expense', '2027-01-09'), { partial: false, now: 80, prev: 550 });
  assert.equal(L.compare([N('2027-02-28', 7)], '2027-03', 1, 'expense', '2027-03-30').prev, 7);
});
test('固定支出：補記、月底、不重複', () => {
  const r = { id: 'rent', item: '房租', amount: 8000, type: 'expense', cat: 'home', sub: 'rent', day: 31, next: '2026-11', on: true };
  const a = L.dueRecurring([r], '2027-02-28');
  assert.deepEqual(a.txs.map(t => t.date), ['2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28']);
  assert.equal(a.recurring[0].next, '2027-03'); assert.equal(L.dueRecurring(a.recurring, '2027-02-28').txs.length, 0);
  assert.equal(L.dueRecurring([{ ...r, on: false }], '2027-02-28').txs.length, 0);
  assert.equal(L.firstDue(25, '2026-12-25'), '2026-12'); assert.equal(L.firstDue(5, '2026-12-25'), '2027-01');
});
test('搜尋與每日分組', () => {
  const txs = [N('2026-12-20', 120), N('2026-12-21', 1200, { item: '小卡', cat: 'fun', sub: 'kpop', note: '抽到本命' }), N('2026-12-21', 9, { type: 'income', cat: 'allowance', sub: null, item: '生活費' })];
  const q = x => L.filterTxs(txs, cats, { q: x }).length;
  assert.equal(q('韓團'), 1); assert.equal(q('本命'), 1); assert.equal(q('1,200'), 1); assert.equal(q('餐飲 午餐'), 1); assert.equal(q('沒有'), 0);
  assert.equal(L.filterTxs(txs, cats, { type: 'income' }).length, 1);
  const g = L.groupByDay(L.filterTxs(txs, cats, {})); assert.equal(g.length, 2); assert.equal(g[0].expense, 1200); assert.equal(g[0].income, 9);
});
test('刪除大分類，帳移到其他；合併時固定支出跟著走', () => {
  const st = { ...state, recurring: [{ id: 'x', cat: 'transport', sub: 'taxi' }], catBudgets: { transport: 5, fun: 6 } };
  const d = L.deleteCat(st, 'transport'); assert.equal(L.summarize(d.txs, d.cats, '2026-12').expense, 750);
  assert.deepEqual(d.recurring[0], { id: 'x', cat: 'other', sub: null }); assert.deepEqual(d.catBudgets, { fun: 6 }); assert.deepEqual(d.rules, {});
  assert.equal(L.mergeSub(st, { cat: 'transport', sub: 'taxi' }, { cat: 'transport', sub: 'train' }).recurring[0].sub, 'train');
});
test('新版備份完整來回；壞設定用預設值', () => {
  const full = { txs: state.txs, cats, rules: {}, ...L.cleanPrefs({ budget: 9, startDay: 5, quick: ['午餐 120'], theme: { mode: 'dark', accent: 'blue' }, catBudgets: { food: 3000 },
    recurring: [{ id: 'a', item: '房租', amount: 1, type: 'expense', cat: 'home', sub: 'rent', day: 5, next: '2027-01', on: true }] }, cats) };
  const { txs, ...rest } = L.readBackup(L.makeBackup(full)), { txs: t0, ...rest0 } = full;
  assert.deepEqual(rest, rest0); assert.deepEqual(txs, t0);
  const p = L.cleanPrefs({ startDay: 40, theme: { mode: 'x' }, recurring: [{ id: 'a' }], catBudgets: { nope: 1 }, quick: [''] }, cats);
  assert.deepEqual([p.startDay, p.theme.mode, p.recurring, p.catBudgets, p.quick], [1, 'auto', [], {}, []]);
});

test('一次記多筆', () => {
  const m = x => L.parseMany(x, now).map(p => `${p.item}|${p.amount}|${p.date.slice(5)}${p.plus ? '+' : ''}`).join(' / ');
  const cases = {
    '午餐 120 飲料 50': '午餐|120|12-25 / 飲料|50|12-25', '午餐120飲料50': '午餐|120|12-25 / 飲料|50|12-25', '午餐120元飲料50元': '午餐|120|12-25 / 飲料|50|12-25',
    '昨天 計程車 400、火車 300': '計程車|400|12-24 / 火車|300|12-24', '12/20 早餐 60，午餐 1,200': '早餐|60|12-20 / 午餐|1200|12-20',
    '薪水 +35000 生活費 +5000': '薪水|35000|12-25+ / 生活費|5000|12-25+', '7-11 早餐 65 飲料 30': '7-11 早餐|65|12-25 / 飲料|30|12-25',
    'iPhone 15 30000': 'iPhone 15|30000|12-25', '買 2 杯咖啡 120': '買 2 杯咖啡|120|12-25', '午餐 1,200': '午餐|1200|12-25', '7-11 早餐 65': '7-11 早餐|65|12-25',
    '午餐、飲料 170': '午餐、飲料|170|12-25', '午餐': '午餐|null|12-25', '3C 5000': '3C|5000|12-25', '年終 3萬5': '年終|35000|12-25', '12/20 買衣服 990': '買衣服|990|12-20',
  };
  for (const [i, o] of Object.entries(cases)) assert.equal(m(i), o, i);
});

test('名稱裡的數字、加號、K 不是金額', () => {
  const p = x => { const r = L.parse(x, now); return `${r.item}|${r.amount}${r.plus ? '+' : ''}`; };
  const cases = { 'Disney+ 270': 'Disney+|270', 'Apple TV+ 250': 'Apple TV+|250', '4K螢幕 8000': '4K螢幕|8000', 'NBA 2K': 'NBA 2K|null', '10K路跑': '10K路跑|null', '10K路跑 900': '10K路跑|900',
    '50嵐': '50嵐|null', '85度C': '85度C|null', '85度C 120': '85度C|120', 'PS5': 'PS5|null', 'PS5 15000': 'PS5|15000', '買 iPhone 16': '買 iPhone 16|null', '買 iPhone 16 30000': '買 iPhone 16|30000', '12月 8000 房租': '12月 房租|8000',
    '午餐 100+20': '午餐|120', '12月12500 房租': '12月 房租|12500', '3月1250': '3月|1250', '手機 1萬2千': '手機|12000', '球鞋 2.5k': '球鞋|2500', '薪水+35000': '薪水|35000+', '薪水 +35,000': '薪水|35000+',
    'Uber 85': 'Uber|85', 'NT$120 午餐': '午餐|120', '120元 午餐': '午餐|120', '120午餐': '午餐|120', '電影票 2 張 640': '電影票 2 張|640', '午餐 99.5': '午餐|100', 'A4紙 50': 'A4紙|50', '午餐 100-20': '午餐 100-20|null', '房租 $8,000': '房租|8000', '3C 5000': '3C|5000', '停車 1小時 40': '停車 1小時|40' };
  for (const [i, o] of Object.entries(cases)) assert.equal(p(i), o, i);
  assert.equal(L.parse('12-20 早餐 60', now).date, '2026-12-20'); assert.equal(L.parse('7-11 早餐 60', now).date, '2026-12-25');
});
test('一次記多筆：審查找到的例子', () => {
  const m = x => L.parseMany(x, now).map(p => `${p.item}|${p.amount}|${p.date.slice(8)}`).join(' / ');
  const cases = { '房租 1萬5 水電 800': '房租|15000|25 / 水電|800|25', '球鞋 2.5k 襪子 200': '球鞋|2500|25 / 襪子|200|25', '買 3C 500 飲料 50': '買 3C|500|25 / 飲料|50|25', '50嵐 60 午餐 120': '50嵐|60|25 / 午餐|120|25',
    '塑膠袋 2 便當 100': '塑膠袋|2|25 / 便當|100|25', '12-20 早餐 60 飲料 50': '早餐|60|20 / 飲料|50|20', '午餐 120, 昨天 晚餐 180': '午餐|120|25 / 晚餐|180|24', '午餐 120 昨天 晚餐 180': '午餐|120|25 / 晚餐|180|24',
    '120 午餐 50 飲料': '午餐|120|25 / 飲料|50|25', '午餐 120、飲料': '午餐 、飲料|120|25', 'Disney+ 270 Netflix 390': 'Disney+|270|25 / Netflix|390|25', '昨天 午餐 100+20 飲料 50': '午餐|120|24 / 飲料|50|24' };
  for (const [i, o] of Object.entries(cases)) assert.equal(m(i), o, i);
});
test('分類：審查找到的例子', () => {
  const c = x => { const r = L.classify(x, { cats, now, date: '2026-12-25' }); return `${r.type === 'income' ? '+' : '-'}${r.cat}/${r.sub || ''}`; };
  const cases = { '悠遊卡儲值': '-transport/', '全聯儲值': '-shopping/daily', '高鐵退款': '+income_other/', '衣服退款': '+income_other/', '信用卡利息': '-other/', '房貸利息': '-other/', '轉給媽媽生活費': '-other/', '匯生活費給家裡': '-other/',
    '薪資轉帳手續費': '-other/', '媽媽給我生活費': '+allowance/', '薪資轉帳': '+salary/', 'Disney+': '-fun/subscription' };
  for (const [i, o] of Object.entries(cases)) assert.equal(c(i), o, i);
});
test('分類已不存在的帳，還原時不會讓整份備份失效', () => {
  const b = { app: 'jiyibi', version: 2, cats, rules: {}, txs: [{ ...state.txs[0], cat: 'gone', sub: 'x' }, { ...state.txs[1], sub: 'gone' }] };
  assert.deepEqual(L.readBackup(JSON.stringify(b)).txs.map(t => [t.cat, t.sub]), [['other', null], ['transport', null]]);
});

test('第二輪審查：金額、筆數、日期', () => {
  const m = x => L.parseMany(x, now).map(p => `${p.item}|${p.amount}${p.plus ? '+' : ''}|${p.date.slice(5)}`).join(' / ');
  const D = '12-25', Y = '12-24', cases = {
    '15 公車': `公車|15|${D}`, '180 台鐵': `台鐵|180|${D}`, '80 點心': `點心|80|${D}`, '45 包子': `包子|45|${D}`, '150 日用品': `日用品|150|${D}`, '1200 月票': `月票|1200|${D}`,
    '早餐 60 公車 15': `早餐|60|${D} / 公車|15|${D}`, '早餐 60 捷運 25 公車 15': `早餐|60|${D} / 捷運|25|${D} / 公車|15|${D}`, '午餐 120 台鐵 180': `午餐|120|${D} / 台鐵|180|${D}`, '早餐 60 點心 80': `早餐|60|${D} / 點心|80|${D}`,
    '午餐 120 日用品 200': `午餐|120|${D} / 日用品|200|${D}`, '衣服 500 包包 1200': `衣服|500|${D} / 包包|1200|${D}`, '薪水 35000 年終 50000': `薪水|35000|${D} / 年終|50000|${D}`, '2杯咖啡 120': `2杯咖啡|120|${D}`, '買 2 杯咖啡 120': `買 2 杯咖啡|120|${D}`, '6月租金 8000': `6月租金|8000|${D}`,
    '外套 2千5': `外套|2500|${D}`, '球鞋 3千2': `球鞋|3200|${D}`, '外套 2千5百': `外套|2500|${D}`, '房租 1萬2千5': `房租|12500|${D}`, '聚餐 5百': `聚餐|500|${D}`, '剪頭髮 3百5': `剪頭髮|350|${D}`, '房租 1萬2': `房租|12000|${D}`, '外套 2千50': `外套|2050|${D}`, '120 千層蛋糕': `千層蛋糕|120|${D}`,
    '午餐 100 + 20': `午餐|120|${D}`, '午餐 100 +20': `午餐|120|${D}`, '房租 1萬5+500': `房租|15500|${D}`, '薪水 3萬5+5千': `薪水|40000|${D}`, '早餐 60 + 飲料 50': `早餐|60|${D} / 飲料|50|${D}`, '午餐 120 +35000 薪水': `午餐 120 薪水|35000+|${D}`,
    '中午 12:30 午餐 120': `中午 12:30 午餐|120|${D}`, '12:30 午餐 120': `12:30 午餐|120|${D}`, '台北101 吃飯 500': `台北101 吃飯|500|${D}`, '機車 95無鉛 120': `機車 95無鉛|120|${D}`, '買2送1 飲料 100': `買2送1 飲料|100|${D}`, '第二件6折 飲料 80': `第二件6折 飲料|80|${D}`,
    '711 65 午餐 120': `711|65|${D} / 午餐|120|${D}`, '小7 65 午餐 120': `小7|65|${D} / 午餐|120|${D}`, '21世紀 250 飲料 50': `21世紀|250|${D} / 飲料|50|${D}`, '711 咖啡': `711 咖啡|null|${D}`, '小7 飲料': `小7 飲料|null|${D}`, 'AirPods Pro 2': `AirPods Pro 2|null|${D}`, '午餐 711': `午餐|711|${D}`, '午餐 120 711 65': `午餐|120|${D} / 711|65|${D}`,
    '早餐 60 12月20 晚餐 180': `早餐|60|${D} / 晚餐|180|12-20`, '晚餐180昨天': `晚餐|180|${Y}`, '晚餐昨天 180': `晚餐|180|${Y}`, '1月99 iCloud': `1月 iCloud|99|${D}`, '3月50 飲料': `3月 飲料|50|${D}`, '12月80 飲料': `12月 飲料|80|${D}`,
    '早餐 60 午餐 120 昨天': `早餐|60|${Y} / 午餐|120|${Y}`, '早餐 60 昨天, 午餐 120': `早餐|60|${Y} / 午餐|120|${D}`, '昨天的便當 60': `便當|60|${Y}`, '12月20日 晚餐 180': '晚餐|180|12-20', '早餐60午餐120晚餐180': `早餐|60|${D} / 午餐|120|${D} / 晚餐|180|${D}` };
  for (const [i, o] of Object.entries(cases)) assert.equal(m(i), o, i);
  assert.equal(L.parse('2/30 晚餐 180', now).badDate, true);
});
test('第二輪審查：收入還是支出', () => {
  const c = x => { const p = L.parse(x, now); return L.classify(p.item, { plus: p.plus, minus: p.minus, cats, now, date: p.date }).type; };
  const inc = ['信用卡退款 500', '高鐵退票 1490', '台鐵退票 320', '刷退 500', '退押金 5000', '轉入薪水 42000', '匯入薪水 42000', '薪水-35000', '薪水 - 35000', '生活費 5000', '餐廳打工 3000', '咖啡店打工 3000', '媽媽給我生活費 5000', '給我生活費 5000', '年終獎金 20000', '午餐 +100', '獎學金 5000'];
  const exp = ['退貨運費 60', '退貨寄回 60', '退票手續費 50', '打工便當 100', '打工車費 50', '發薪水聚餐 1200', '學貸利息 500', '車貸利息 800', '分期利息 300', '幫媽媽付生活費 5000', '寄生活費回家 5000', '生活費 -2000', '生活費 -$2000', '午餐-120', '生活用品 200'];
  for (const x of inc) assert.equal(c(x), 'income', x);
  for (const x of exp) assert.equal(c(x), 'expense', x);
});

// ---------- 2.1 ----------
const mk = (id, date, item, amount, o = {}) => ({ id, date, item, amount, type: 'expense', cat: 'food', sub: null, created: 1, raw: item, ...o });
test('今天還能花多少', () => {
  const day = '2026-12-22', tx = [mk('a', '2026-12-01', 'x', 7000), mk('b', day, 'y', 100), mk('c', '2026-11-30', 'z', 999), mk('d', day, 'w', 5000, { type: 'income' })];
  assert.deepEqual(L.allowance(tx, 10000, 1, day), { per: 300, left: 200, daysLeft: 10, reserved: 0, rest: 2900 });
  const rec = { on: true, type: 'expense', amount: 1000, day: 31, next: '2026-12' };
  assert.equal(L.allowance(tx, 10000, 1, day, [rec, { ...rec, on: false }, { ...rec, type: 'income' }, { ...rec, next: '2027-01' }]).per, 200);
  assert.equal(L.allowance(tx, 5000, 1, day).left, -100);
  assert.equal(L.allowance([mk('a', '2026-12-04', 'x', 100), mk('b', '2026-12-05', 'x', 100)], 3100, 5, '2027-01-04').daysLeft, 1);
  assert.equal(L.allowance([mk('a', '2026-12-04', 'x', 100), mk('b', '2026-12-05', 'x', 100)], 3100, 5, '2027-01-04').left, 3000);
});
test('建議常記的帳', () => {
  const tx = []; for (let i = 1; i <= 6; i++) { tx.push(mk('m' + i, `2026-12-0${i}`, '捷運', 25), mk('l' + i, `2026-12-0${i}`, '午餐', 100 + i), mk('o' + i, '2026-09-01', '舊的', 10), mk('r' + i, `2026-12-0${i}`, '房租', 9, { rec: 'q' }), mk('s' + i, '2026-12-01', '同天', 5), mk('p' + i, `2026-12-0${i}`, 'iPhone 16', 5)); }
  const f = (q = [], n = []) => L.suggestQuick(tx, q, n, '2026-12-25').map(x => x.text).sort();
  assert.deepEqual(f(), ['iPhone 16 5', '午餐', '捷運 25'].sort());
  assert.deepEqual(f(['捷運', '午餐']), ['iPhone 16 5', '捷運 25'].sort());
  assert.deepEqual(f(['捷運 25'], ['午餐', 'iPhone 16 5']), []);
});
test('活動標籤', () => {
  assert.deepEqual(L.takeTag('門票 3800 #首爾行'), { text: '門票 3800', tag: '首爾行' });
  assert.deepEqual(L.takeTag('＃首爾行 門票 3800'), { text: '門票 3800', tag: '首爾行' });
  assert.equal(L.takeTag('座位 #12 300').tag, ''); assert.equal(L.takeTag('C#課 300').tag, '');
  assert.match(L.toCSV([mk('a', '2026-12-01', '門票', 5, { ev: 'e' })], cats, [{ id: 'e', name: '首爾行' }]), /,首爾行\r\n$/);
  assert.equal(L.filterTxs([mk('a', '2026-12-01', '門票', 5, { ev: 'e' })], cats, { q: '首爾' }, [{ id: 'e', name: '首爾行' }]).length, 1);
});
test('備份帶著活動；合併只補缺的帳', () => {
  const base = (txs, o = {}) => ({ txs, cats: L.defaultCats(), rules: {}, ...L.cleanPrefs({}, cats), ...o });
  const mine = base([mk('1', '2026-12-01', '午餐', 100), mk('9', '2026-12-02', '捷運', 25)], { budget: 5, events: [{ id: 'k', name: '首爾行' }] });
  const theirs = base([mk('1', '2026-12-01', '午餐改', 999), mk('2', '2026-12-02', '捷運', 25), mk('3', '2026-12-02', '捷運', 25, { ev: 'e' }), mk('s5', '2026-12-03', '假的', 1), mk('4', '2026-12-04', '飼料', 300, { cat: 'pet', sub: 'dry', ev: 'e2' }), mk('5', '2026-12-04', '手搖', 60, { sub: 'mine' })],
    { budget: 777, events: [{ id: 'e', name: '首爾行' }, { id: 'e2', name: '貓' }], rules: { 飼料: { cat: 'pet', sub: 'dry' } } });
  theirs.cats.unshift({ id: 'pet', name: '寵物', type: 'expense', kw: [], icon: '🐶', color: 'red', subs: [{ id: 'dry', name: '飼料', kw: [] }] }, { id: 'unused', name: '沒用到', type: 'expense', kw: [], icon: '🐶', color: 'red', subs: [] });
  theirs.cats.find(c => c.id === 'food').subs.push({ id: 'mine', name: '飲料零食', kw: [] });
  const b = L.readBackup(L.makeBackup(theirs)); assert.equal(b.txs[2].ev, 'e');
  const m = L.mergeBackup(mine, b);
  assert.deepEqual(m.put.map(t => [t.id, t.cat, t.sub, t.ev]), [['3', 'food', null, 'k'], ['4', 'pet', 'dry', 'e2'], ['5', 'food', 'drinks', undefined]]);
  assert.deepEqual([m.dup, m.sample], [2, 1]); assert.equal(m.kv.cats.some(c => c.id === 'unused'), false); assert.equal(m.kv.cats.at(-6).id !== undefined, true);
  assert.deepEqual(m.kv.rules, { 飼料: { cat: 'pet', sub: 'dry' } }); assert.equal(mine.cats.some(c => c.id === 'pet'), false);
  const again = L.mergeBackup({ ...mine, ...m.kv, txs: [...mine.txs, ...m.put] }, b); assert.equal(again.put.length, 0);
  assert.equal(L.readBackup(L.makeBackup({ ...mine, ...m.kv, txs: [...mine.txs, ...m.put] })).txs.length, 5);
});

// ---------- 2.2 訂閱 ----------
const P = (id, o = {}) => ({ id, item: id, amount: 100, type: 'expense', cat: 'fun', sub: 'subscription', day: 5, next: '2027-01', on: true, plan: true, ...o });
test('年繳：一年記一次、2/29 落在月底', () => {
  const a = L.dueRecurring([P('y', { year: true, day: 29, next: '2026-02' })], '2028-03-01');
  assert.deepEqual(a.txs.map(t => t.date), ['2026-02-28', '2027-02-28', '2028-02-29']); assert.equal(a.recurring[0].next, '2029-02');
  assert.equal(L.nextDue({ day: 20, year: true, mon: 12 }, '2026-12-25'), '2027-12'); assert.equal(L.nextDue({ day: 25, year: true, mon: '12' }, '2026-12-25'), '2026-12');
  assert.equal(L.nextDue({ day: 5, year: true, mon: 3 }, '2026-12-25'), '2027-03'); assert.equal(L.nextDue({ day: 5 }, '2026-12-25'), '2027-01');
  assert.equal(L.allowance([], 3100, 1, '2026-12-01', [P('y', { year: true, next: '2026-12' }), P('z', { year: true, next: '2027-12' })]).reserved, 100);
});
test('外幣先記估計金額；試用中不記帳', () => {
  const a = L.dueRecurring([P('c', { cur: 'USD', price: 20, amount: 650, next: '2026-12' }), P('t', { next: '2026-12', alert: 'trial', alertOn: '2026-12-05' })], '2026-12-25');
  assert.equal(a.txs.length, 1); assert.deepEqual([a.txs[0].amount, a.txs[0].note, a.txs[0].est], [650, 'US$20', true]);
  assert.deepEqual(['20', '9.99', '1,200', '0', '-1', '9.999', 'x', ''].map(L.toPrice), [20, 9.99, 1200, null, null, null, null, null]);
});
test('訂閱總額、月曆、提醒', () => {
  const ps = [P('a'), P('b', { year: true, amount: 1200, next: '2027-03' }), P('c', { on: false }), P('d', { day: 31, next: '2026-12' })];
  assert.deepEqual(L.planTotals(ps), { year: 3600, month: 300 });
  const txs = [{ id: 'r-a-2026-12', rec: 'a', date: '2026-12-05', amount: 99 }, { id: 'r-c-2026-12', rec: 'c', date: '2026-12-06', amount: 7 }, { id: 'q', rec: 'gone', date: '2026-12-06', amount: 7 }];
  const f = m => L.planMonth(ps, txs, m).map(x => [x.date, x.plan.id, x.amount, !!x.tx]);
  assert.deepEqual(f('2026-12'), [['2026-12-05', 'a', 99, true], ['2026-12-06', 'c', 7, true], ['2026-12-31', 'd', 100, false]]);
  assert.deepEqual(f('2027-02'), [['2027-02-05', 'a', 100, false], ['2027-02-28', 'd', 100, false]]);
  assert.deepEqual(f('2028-03').map(x => x[1]), ['b', 'a', 'd']); assert.deepEqual(f('2026-11'), []);
  const al = [P('x', { alert: 'trial', alertOn: '2026-12-28' }), P('y', { alert: 'cancel', alertOn: '2026-12-29' }), P('z', { alert: 'cancel', alertOn: '2026-12-01' }), P('w', { alert: 'trial', alertOn: '2026-12-25', on: false })];
  assert.deepEqual(L.planAlerts(al, '2026-12-25').map(r => r.id), ['z', 'x']);
});
test('行事曆檔', () => {
  const ics = L.toICS([P('a', { item: 'A, B; C\\', cur: 'USD', price: 9.99 }), P('b', { day: 30 }), P('c', { day: 31, year: true, next: '2027-02' }), P('d', { on: false }), P('e', { item: '很長'.repeat(30), alert: 'trial', alertOn: '2026-12-31' })], new Date(Date.UTC(2026, 11, 25, 1, 2, 3)));
  assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75)); assert.ok(!/[^\r]\n/.test(ics));
  const u = ics.replace(/\r\n /g, '');
  assert.equal(u.match(/BEGIN:VEVENT/g).length, 5); assert.equal(u.match(/TRIGGER:-PT15H/g).length, 5); assert.match(u, /DTSTAMP:20261225T010203Z/);
  assert.match(u, /SUMMARY:A\\, B\\; C\\\\ 扣款 US\$9\.99/); assert.match(u, /DTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270106\r\nRRULE:FREQ=MONTHLY;BYMONTHDAY=5\r\n/);
  assert.match(u, /FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1/); assert.match(u, /DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301\r\nRRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1/);
  assert.match(u, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
});
test('舊的固定收支升級、訂閱備份還原', () => {
  const old = P('n'); delete old.plan; const rent = { ...old, id: 'r', cat: 'home', sub: 'rent' };
  assert.deepEqual(L.cleanPrefs({ recurring: [old, rent] }, cats).recurring.map(r => r.plan), [true, false]);
  const full = P('f', { year: true, cur: 'USD', price: 9.99, alert: 'cancel', alertOn: '2026-12-31' }), st = { txs: [mk('1', '2026-12-01', 'x', 5, { rec: 'f', est: true })], cats, rules: {}, ...L.cleanPrefs({ recurring: [full] }, cats) };
  const b = L.readBackup(L.makeBackup(st)); assert.deepEqual(b.recurring, [full]); assert.equal(b.txs[0].est, true);
  const bad = L.cleanPrefs({ recurring: [P('g', { cur: 'XXX', price: 5, alert: 'trial', alertOn: '2026-02-30', year: 'x' })] }, cats).recurring[0];
  assert.deepEqual([bad.cur, bad.alert, bad.year], [undefined, undefined, undefined]);
});
