'use strict';
// 啟動、分頁切換、鍵盤
const TABS = [['chat', '記帳', 'chat', chatPage], ['list', '明細', 'list', listPage], ['stats', '統計', 'chart', statsPage], ['settings', '設定', 'gear', settingsPage]];

function refresh(end) { stacks.chat[0].refresh(end); if (tab !== 'chat') topPage().refresh(); }
function show(id) {
  if (tab === id) { // 再點一次同一個分頁：回到最上層或捲到頂
    if (stacks[tab].length > 1) pop(); else if (tab !== 'chat') topPage().scroller.scrollTo({ top: 0, behavior: slow ? 'smooth' : 'auto' });
    return;
  }
  finishSlide(); tab = id; drawTabs();
}
function drawTabs() {
  for (const [id] of TABS) tabEl[id].hidden = id !== tab;
  markTab();
  topPage().refresh(tab === 'chat');
}
function markTab() {
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#tabs').style.setProperty('--at', TABS.findIndex(t => t[0] === tab));
}

// ---------- 左右滑動切換 ----------
// 在每個分頁的最上層左右滑：統計先切「支出／收入」，切完再換到隔壁分頁
let finishSlide = () => {};
// 兩塊畫面跟著手指並排移動；放手後補完或彈回
function slideTabs(dir) {
  const at = TABS.findIndex(t => t[0] === tab), to = TABS[at + dir];
  if (!to) return null;
  const a = tabEl[tab], b = tabEl[to[0]], bar = $('#tabs'), w = a.offsetWidth;
  b.hidden = false; stacks[to[0]][stacks[to[0]].length - 1].refresh(to[0] === 'chat');
  const put = x => { a.style.transform = `translateX(${x}px)`; b.style.transform = `translateX(${x + dir * w}px)`; bar.style.setProperty('--at', at - x / w); };
  bar.classList.add('drag');
  return { w, put, end(ok) {
    bar.classList.remove('drag'); a.classList.add('slide'); b.classList.add('slide');
    if (ok) tab = to[0];
    put(ok ? -dir * w : 0); markTab();
    return () => { for (const x of [a, b]) { x.classList.remove('slide'); x.style.transform = ''; } for (const [id] of TABS) tabEl[id].hidden = id !== tab; };
  } };
}
function slideFor(dir) { return tab === 'stats' && stacks.stats[0].slide(dir) || slideTabs(dir); }
function runSlide(s, ok) {
  const done = s.end(ok);
  const timer = setTimeout(() => finishSlide(), T);
  finishSlide = () => { clearTimeout(timer); finishSlide = () => {}; done(); };
}
function pager(main) {
  let id = null, x0 = 0, y0 = 0, s = null, dir = 0, moved = 0, lastX = 0, lastT = 0, speed = 0, row = null;
  main.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return;
    moved = 0; id = null;
    if (s) { runSlide(s, false); s = null; } // 上一次滑動沒有正常結束
    finishSlide();
    const t = e.target, chips = t.closest('.chips');
    if (stacks[tab].length > 1 || document.body.matches('.typing, .kb') || t.closest('input, .sort') || chips && chips.scrollWidth > chips.clientWidth) return;
    id = e.pointerId; x0 = lastX = e.clientX; y0 = e.clientY; lastT = e.timeStamp; speed = 0; s = null; row = t.closest('.swipe');
  });
  main.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = Math.abs(e.clientY - y0);
    if (e.timeStamp > lastT) { speed = (e.clientX - lastX) / (e.timeStamp - lastT); lastX = e.clientX; lastT = e.timeStamp; }
    if (!s) {
      if (dy > 10 && dy > Math.abs(dx)) { id = null; return; }
      // 一列帳往左滑，前面一小段是露出「刪除」，再往左才換分頁
      const need = row && (dx < 0 || row.classList.contains('open')) ? 130 : 10;
      if (Math.abs(dx) < need || Math.abs(dx) < dy * 1.2) return;
      dir = dx < 0 ? 1 : -1;
      s = slideFor(dir);
      if (!s) { id = null; return; }
      if (row) rowDrag();
      s.near = need > 10; x0 = e.clientX; main.setPointerCapture(id);
    }
    s.put(dir > 0 ? Math.max(-s.w, Math.min(0, e.clientX - x0)) : Math.min(s.w, Math.max(0, e.clientX - x0)));
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null;
    if (!s) return;
    moved = Date.now();
    const go = (x0 - e.clientX) * dir, v = -speed * dir;
    runSlide(s, e.type === 'pointerup' && v > -.2 && (go > s.w * (s.near ? .1 : .3) || v > .35 && go > 8)); s = null;
  };
  main.addEventListener('pointerup', end); main.addEventListener('pointercancel', end);
  // 滑動後放手，不要變成點到手指下的東西
  main.addEventListener('click', e => { if (Date.now() - moved < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
}

// 打字時收起分頁列，畫面縮到鍵盤上方。
// iPhone 主畫面 App 的 innerHeight 會跟著鍵盤一起變小，所以和「沒有鍵盤時的高度」比；
// iPhone 收鍵盤一定會離開輸入框，因此那裡只看輸入框有沒有被點選就好
const isIOS = 'standalone' in navigator && navigator.maxTouchPoints > 0;
if (navigator.standalone) document.documentElement.classList.add('homeapp');
const fullHeight = {};
function fitKeyboard() {
  const v = window.visualViewport, height = v ? v.height : innerHeight, a = document.activeElement, entry = stacks.chat[0].input;
  const full = fullHeight[innerWidth] = Math.max(fullHeight[innerWidth] || 0, height, innerHeight);
  const open = isIOS || full - height > 120, typing = a === entry && open, was = document.body.classList.contains('typing') || document.body.classList.contains('kb');
  // 剛開始打字，或本來就停在最底下時才捲到底；往上翻舊紀錄時不打擾
  const box = $('.feed'), follow = typing && (!document.body.classList.contains('typing') || box.scrollHeight - box.scrollTop - box.clientHeight < 40);
  document.body.classList.toggle('typing', typing);
  document.body.classList.toggle('kb', open && !!a && a.matches('input:not([type=checkbox]):not([type=file]), textarea'));
  document.documentElement.style.setProperty('--vh', typing ? height + 'px' : '100dvh');
  if (typing || was) scrollTo(0, 0);
  if (follow) stacks.chat[0].toEnd();
}

(async () => {
  try {
    db = await openDB(); S = await readAll(); applyTheme();
    let made = 0; try { made = await runRecurring(); } catch (e) { console.error(e); }
    loadFeed();
    for (const [id, name, ic, make] of TABS) {
      const p = make(); stacks[id] = [p]; $('#main').append(tabEl[id] = h('div', { className: 'tab', hidden: true }, p.el));
      $('#tabs').append(h('button', { 'data-tab': id, onclick: () => show(id) }, icon(ic), h('span', {}, name)));
    }
    drawTabs(); pager($('#main'));
    if (made) toast(`已自動記上 ${made} 筆固定收支`);
  } catch (e) {
    console.error(e);
    $('#main').replaceChildren(h('div', { className: 'empty' }, h('p', {}, '無法開啟帳本。如果正在用無痕模式，請改用一般模式再打開。')));
    return;
  }
  fitKeyboard();
  if (window.visualViewport) { visualViewport.addEventListener('resize', fitKeyboard); visualViewport.addEventListener('scroll', fitKeyboard); }
  document.addEventListener('focusin', fitKeyboard);
  document.addEventListener('focusout', () => setTimeout(fitKeyboard, 100));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  // 隔天再切回來時，補記固定收支並更新「今天」和本月的數字
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || document.querySelector('dialog[open]')) return;
    try { const n = await runRecurring(); if (n) toast(`已自動記上 ${n} 筆固定收支`); } catch (e) { console.error(e); }
    refresh();
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
})();
