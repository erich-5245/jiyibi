'use strict';
// 啟動、分頁切換、鍵盤
const TABS = [['chat', '記帳', 'chat', chatPage], ['list', '明細', 'list', listPage], ['stats', '統計', 'chart', statsPage], ['settings', '設定', 'gear', settingsPage]];

function refresh(end) { stacks.chat[0].refresh(end); if (tab !== 'chat') topPage().refresh(); }
function show(id) {
  if (tab === id) { // 再點一次同一個分頁：回到最上層或捲到頂
    if (stacks[tab].length > 1) pop(); else if (tab !== 'chat') topPage().scroller.scrollTo({ top: 0, behavior: slow ? 'smooth' : 'auto' });
    return;
  }
  tab = id; drawTabs();
}
function drawTabs() {
  for (const [id] of TABS) for (const p of stacks[id]) p.el.hidden = id !== tab;
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#tabs').style.setProperty('--at', TABS.findIndex(t => t[0] === tab));
  topPage().refresh(tab === 'chat');
}

// 打字時收起分頁列，畫面縮到鍵盤上方。
// iPhone 主畫面 App 的 innerHeight 會跟著鍵盤一起變小，所以和「沒有鍵盤時的高度」比；
// iPhone 收鍵盤一定會離開輸入框，因此那裡只看輸入框有沒有被點選就好
const isIOS = 'standalone' in navigator && navigator.maxTouchPoints > 0;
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
      const p = make(); stacks[id] = [p]; $('#main').append(p.el);
      $('#tabs').append(h('button', { 'data-tab': id, onclick: () => show(id) }, icon(ic), h('span', {}, name)));
    }
    drawTabs();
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
