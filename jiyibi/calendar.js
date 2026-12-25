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
  const ics = Logic.toICS(recs), type = 'text/calendar; charset=utf-8';
  // iPhone 的 Safari 不讓網頁直接打開 data: 網址，所以由 cal-sw.js 用正常網址送出檔案。檔案只存在手機裡
  const ready = (async () => {
    const reg = await navigator.serviceWorker.register('cal-sw.js', { scope: 'ics/' }), w = reg.active || reg.waiting || reg.installing;
    if (w.state !== 'activated') await new Promise((ok, no) => w.addEventListener('statechange', () => w.state === 'activated' ? ok() : w.state === 'redundant' && no(Error('redundant'))));
    const url = new URL(`ics/${Date.now()}.ics`, location.href.split('#')[0]).href, c = await caches.open('cal-file');
    for (const k of await c.keys()) if (k.url.startsWith(reg.scope)) await c.delete(k);
    await c.put(url, new Response(ics, { headers: { 'Content-Type': type } }));
    return url;
  })().catch(() => '');
  const download = () => {
    const a = el('a', '', ''); a.href = URL.createObjectURL(new Blob([ics], { type })); a.download = 'jiyibi.ics';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  const go = el('button', 'pill wide', '加入行事曆'), alt = el('button', 'pill wide cal-alt', '沒反應？改用下載');
  go.addEventListener('click', async () => {
    const url = await Promise.race([ready, new Promise(ok => setTimeout(ok, 4000, ''))]);
    if (url) location.href = url; else download();
  });
  alt.addEventListener('click', download);
  box.append(group, go, el('p', 'note cal-tip', '按下後，在跳出的畫面再按一次加入。扣款前一天早上 9 點會提醒你。加完就可以關掉這一頁。'),
    alt, el('p', 'note cal-tip', '下載後，點網址列左邊的圖示，選「下載項目」，再點 jiyibi.ics 打開。'));
})();
