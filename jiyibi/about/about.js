'use strict';
// 介紹頁的示範收據：用 App 本身的辨識程式（logic.js），但不讀也不寫任何帳本
{
  // 萬一主畫面圖示開到這一頁，直接進 App
  if (navigator.standalone) location.replace('../');
  const $ = id => document.getElementById(id), cats = Logic.defaultCats(), MAX = 7;
  const money = n => '$' + n.toLocaleString('en-US');
  const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const HINT = $('msg').textContent;
  let rows = [], steps = [];

  // 看得懂就回傳要印的帳，看不懂就回傳一句說明
  function read(text) {
    const now = new Date(), list = Logic.parseMany(text, now);
    if (list.some(p => p.badDate)) return '這個日期好像不對，再看一下。';
    if (list.some(p => p.amount == null)) return '再加上金額就能記，例如「午餐 120」。';
    if (list.some(p => !p.item)) return '再加上買了什麼，例如「午餐 120」。';
    return list.map(p => {
      const k = Logic.classify(p.item, { plus: p.plus, minus: p.minus, date: p.date, now, cats });
      const c = cats.find(x => x.id === k.cat), s = c.subs.find(x => x.id === k.sub);
      const day = p.date === Logic.ymd(now) ? '' : `${+p.date.slice(5, 7)}/${+p.date.slice(8)} `;
      return { item: p.item, amount: p.amount, income: k.type === 'income', note: day + c.name + (s ? '／' + s.name : '') };
    });
  }
  function draw(fresh = 0) {
    $('lines').replaceChildren(...rows.map((r, i) => {
      const li = el('li', i >= rows.length - fresh ? 'new' : '', '');
      li.append(el('b', '', r.item), el('span', 'n', (r.income ? '+' : '') + money(r.amount)), el('small', '', r.note));
      return li;
    }));
    const sum = income => rows.filter(r => r.income === income).reduce((n, r) => n + r.amount, 0);
    $('total').replaceChildren(...(sum(true) ? [el('dt', '', '收入'), el('dd', '', '+' + money(sum(true)))] : []), el('dt', 'sum', '支出'), el('dd', 'sum', money(sum(false))));
    $('undo').disabled = !steps.length;
  }
  function add(text) {
    const got = read(text);
    if (typeof got === 'string') { $('msg').textContent = got; return false; }
    steps.push(rows);
    rows = [...rows, ...got].slice(-MAX);
    draw(got.length);
    // 手機上收據在輸入框下面：收起鍵盤，把剛印出來的那筆和總數捲進畫面
    if (matchMedia('(max-width: 820px)').matches) {
      $('say').blur();
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => $('total').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' }), 500);
    }
    $('msg').textContent = got.length > 1 ? `記好 ${got.length} 筆：${got.map(r => `${r.item} ${money(r.amount)}`).join('、')}。` : `記好了：${got[0].item} ${money(got[0].amount)}，${got[0].note}。`;
    return true;
  }

  const now = new Date();
  $('when').textContent = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()} 週${'日一二三四五六'[now.getDay()]}`;
  rows = ['早餐 50', '捷運 25', '全聯 486'].flatMap(read);
  draw();

  $('try').addEventListener('submit', e => {
    e.preventDefault();
    if (add($('say').value.trim() || $('say').placeholder)) $('say').value = '';
  });
  $('chips').addEventListener('click', e => { if (e.target.matches('button')) add(e.target.textContent); });
  $('undo').addEventListener('click', () => { rows = steps.pop(); draw(); $('msg').textContent = HINT; });
}
