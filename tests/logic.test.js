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
  assert.throws(() => L.readBackup('{}')); assert.throws(() => L.readBackup('x'));
  assert.throws(() => L.readBackup(JSON.stringify({ ...b, txs: [{ ...state.txs[0], amount: -1 }] })));
});
test('CSV', () => assert.match(L.toCSV([{ ...state.txs[0], item: '=A,1' }], cats), /交通,計程車,"'=A,1",400/));
