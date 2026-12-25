'use strict';
// 在 Safari 打開的小頁面：把網址 # 後面的訂閱做成行事曆檔。不讀寫帳本
(function () {
  const box = document.querySelector('#list'), el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  let recs = [];
  try {
    // 用讀備份的同一套檢查，不合理的資料會被丟掉
    const raw = JSON.parse(decodeURIComponent(location.hash.slice(1)));
    recs = Logic.cleanPrefs({ recurring: raw.slice(0, 60).map(r => ({ ...r, type: 'expense', cat: 'other', sub: null, plan: true, on: true })) }, Logic.defaultCats()).recurring;
  } catch (e) { /* 下面會顯示說明 */ }
  if (!recs.length) { box.append(el('p', 'note', '沒有可以加入的訂閱，請回到「記一筆」再按一次「加到行事曆」。')); return; }
  const group = el('div', 'group', '');
  for (const r of recs) {
    const row = el('div', 'row', ''), name = el('span', 'name', r.item), d = Logic.dueDate(r.next, r.day);
    name.append(el('small', '', `${r.year ? '每年' : '每月'}，下次 ${+d.slice(5, 7)}/${+d.slice(8)}`));
    row.append(name, el('span', 'amt', Logic.curText(r) || '$' + r.amount.toLocaleString('en-US'))); group.append(row);
  }
  const go = el('button', 'pill wide', '加入行事曆');
  go.addEventListener('click', () => { location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(Logic.toICS(recs)); });
  box.append(group, go, el('p', 'note cal-tip', '按下後選「加入全部」。扣款前一天早上 9 點會提醒你。加完就可以關掉這一頁。'));
})();
