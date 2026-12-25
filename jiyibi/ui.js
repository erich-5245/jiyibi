'use strict';
// 共用介面元件：圖示、列表、滑出視窗、提示、左滑、拖曳排序、換頁
const $ = s => document.querySelector(s);

// 建立元素。文字一律當純文字，使用者輸入不會變成 HTML
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat(3).filter(k => k != null && k !== false));
  return e;
}
function svg(tag, attrs = {}, ...kids) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v);
  e.append(...kids.flat().filter(Boolean));
  return e;
}
const PATHS = {
  chat: 'M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5zM8 8.5h8M8 11.8h5',
  list: 'M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.4 6.5h.1M4.4 12h.1M4.4 17.5h.1',
  chart: 'M5 20v-7M12 20V4M19 20v-11',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6zM9 14.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z',
  right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', up: 'M12 19V5.5M6 11l6-6 6 6',
  edit: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5',
  search: 'M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5', check: 'M5 12.5l4.5 4.5L19 7.5', grip: 'M5 8.5h14M5 12h14M5 15.5h14',
};
const icon = (n, size = 24) => svg('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'ico', 'aria-hidden': 'true' }, svg('path', { d: PATHS[n] }));
const catIcon = (c, cls = '') => h('span', { className: 'cat ' + cls, 'data-c': c.color, 'aria-hidden': 'true' }, c.icon);

const slow = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = slow ? 340 : 0;
const oops = m => Object.assign(new Error(m), { userMessage: m });

// ---------- 提示 ----------
let toastTimer;
function toast(msg, action) {
  const t = $('#toast');
  t.replaceChildren(h('span', {}, msg), action ? h('button', { onclick: () => { t.classList.remove('on'); action.run(); } }, action.label) : '');
  t.classList.add('on'); t.classList.toggle('act', !!action);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on', 'act'), action ? 5000 : 2400);
}
const failed = e => { console.error(e); toast(e && e.userMessage || '沒有存成功，請再試一次'); };

// ---------- 滑出視窗 ----------
// 打開時系統會去選中某個按鈕，並把畫面捲到它的位置。視窗如果還在畫面外，就會整個衝過頭再跳回來，
// 所以先放在定位上打開、選好焦點，再移到起點開始動畫（中間不會畫出來）
function openDialog(d, dismissable = true, focus) {
  let closing = false;
  const close = () => {
    if (closing) return; closing = true;
    d.classList.remove('in'); d.inert = true;
    // 視窗立刻放開操作，動畫跑完再移除
    setTimeout(() => { d.close(); d.remove(); }, T);
  };
  d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  d.addEventListener('click', e => { if (dismissable && e.target === d) close(); });
  d.tabIndex = -1; d.classList.add('in', 'still'); d.classList.toggle('typed', !!focus);
  document.body.append(d); d.showModal();
  (focus || d).focus({ preventScroll: true });
  d.classList.remove('in'); void d.offsetHeight;
  d.classList.remove('still'); void d.offsetHeight; d.classList.add('in');
  return close;
}
// 由下往上滑出。done.run 丟出 oops() 時會顯示原因並留在原畫面
function sheet(title, body, { done, tall, focus } = {}) {
  const err = h('p', { className: 'err', role: 'alert', hidden: true });
  const panel = h('form', { className: 'panel', noValidate: true });
  const d = h('dialog', { className: 'sheet' + (tall ? ' tall' : ''), 'aria-label': title }, panel);
  let busy = false;
  const head = h('div', { className: 'sheet-head' }, h('i', { className: 'grab' }),
    h('button', { type: 'button', className: 'txt', onclick: () => close() }, done ? '取消' : '關閉'), h('h2', {}, title),
    done ? h('button', { className: 'txt bold' }, done.label || '完成') : h('span'));
  panel.append(head, h('div', { className: 'sheet-body' }, err, body));
  panel.addEventListener('submit', async e => {
    e.preventDefault();
    if (!done || busy) return;
    busy = true; err.hidden = true;
    try { await done.run(); close(); }
    catch (x) { err.textContent = x.userMessage || '沒有存成功，請再試一次'; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); if (!x.userMessage) console.error(x); }
    busy = false;
  });
  const close = openDialog(d, true, focus);
  // 往下拖標題列可以關閉
  let y0 = null, dy = 0;
  head.addEventListener('pointerdown', e => { if (!e.target.closest('button')) { y0 = e.clientY; dy = 0; head.setPointerCapture(e.pointerId); panel.style.transition = 'none'; } });
  head.addEventListener('pointermove', e => { if (y0 !== null) { dy = Math.max(0, e.clientY - y0); panel.style.transform = `translateY(${dy}px)`; } });
  const drop = e => { if (y0 === null) return; y0 = null; panel.style.transition = ''; panel.style.transform = ''; if (e.type === 'pointerup' && dy > 110) close(); };
  head.addEventListener('pointerup', drop); head.addEventListener('pointercancel', drop);
  return { close, el: d };
}
// 置中的確認視窗
function alertBox(title, text, buttons, input) {
  const d = h('dialog', { className: 'alert', 'aria-label': title });
  const err = h('p', { className: 'err', role: 'alert', hidden: true });
  let busy = false;
  const act = async b => {
    if (busy) return; busy = true;
    try { if (b.run) await b.run(); close(); }
    catch (x) { err.textContent = x.userMessage || '沒有存成功，請再試一次'; err.hidden = false; busy = false; if (!x.userMessage) console.error(x); }
  };
  const main = buttons[buttons.length - 1];
  d.append(h('form', { className: 'box', onsubmit: e => { e.preventDefault(); act(main); } },
    h('div', { className: 'msg' }, h('h2', {}, title), text && h('p', {}, text), input, err),
    h('div', { className: 'alert-btns' }, h('button', { type: 'button', onclick: () => close() }, '取消'),
      buttons.map(b => h('button', { type: b === main ? 'submit' : 'button', className: 'bold ' + (b.danger ? 'danger' : ''), onclick: b === main ? null : () => act(b) }, b.label)))));
  if (input) d.classList.add('ask');
  const close = openDialog(d, false, input);
  if (input && input.select) input.select();
  return close;
}
function askText(title, value, label, run, props = {}) {
  const i = h('input', { value: value || '', maxLength: 20, 'aria-label': title, ...props });
  return alertBox(title, props.hint || '', [{ label, run: () => run(i.value) }], i);
}
// 從下方跳出的選單
function actionSheet(title, items) {
  const d = h('dialog', { className: 'sheet actions', 'aria-label': title });
  d.append(h('div', { className: 'panel' }, h('div', { className: 'group' }, h('p', { className: 'act-title' }, title),
    items.map(x => h('button', { className: 'row center ' + (x.danger ? 'danger' : 'link'), onclick: () => { close(); x.run(); /* 要在點擊當下執行，iPhone 才會跳出鍵盤 */ } }, x.label))),
  h('div', { className: 'group' }, h('button', { className: 'row center link bold', onclick: () => close() }, '取消'))));
  const close = openDialog(d);
}

// ---------- 列表 ----------
const group = (...rows) => h('div', { className: 'group' }, rows);
const section = (title, ...rest) => [title && h('h3', { className: 'sec' }, title), rest];
const note = text => h('p', { className: 'note' }, text);
// 一列設定。run 有給就能點，arrow 顯示右箭頭
const row = ({ label, value, lead, run, cls = '', arrow = !!run, sub }) => h(run ? 'button' : 'div', { className: 'row ' + cls, type: run ? 'button' : null, onclick: run },
  lead, h('span', { className: 'name' }, label, sub && h('small', {}, sub)), value != null && h('span', { className: 'val' }, value), arrow && h('span', { className: 'arrow' }, icon('right', 16)));
function toggle(label, on, change) {
  const i = h('input', { type: 'checkbox', checked: on, onchange: () => change(i.checked) });
  i.setAttribute('switch', ''); // iPhone 會用系統內建的開關
  return h('label', { className: 'row' }, h('span', { className: 'name' }, label), i);
}
function segmented(options, value, change, label) {
  const at = options.findIndex(o => o[0] === value);
  return h('div', { className: 'seg', role: 'group', 'aria-label': label, style: { '--n': options.length, '--at': Math.max(0, at) } }, h('i'),
    options.map(([v, name]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => change(v) }, name)));
}
const field = (label, input) => h('label', { className: 'row field' }, h('span', {}, label), input);
const bar = (x, color, over) => h('div', { className: 'bar' + (over ? ' over' : ''), 'data-c': color || null, 'aria-hidden': 'true' }, h('i', { style: { width: Math.min(100, Math.max(0, x * 100)) + '%' } }));

// 左滑露出刪除。一定要點「刪除」才會刪
let openSwipe = null;
function swipe(front, onDelete) {
  const del = h('button', { className: 'swipe-del', tabIndex: -1, 'aria-hidden': 'true', onclick: () => onDelete() }, '刪除');
  const box = h('div', { className: 'swipe' }, del, front);
  let x0, y0, base = 0, dx = 0, drag = false, id = null;
  const set = (v, anim) => { front.style.transition = anim ? '' : 'none'; front.style.transform = v ? `translateX(${v}px)` : ''; del.style.width = Math.max(80, -v) + 'px'; box.classList.toggle('open', !!v); };
  const shut = () => { base = 0; set(0, true); if (openSwipe === shut) openSwipe = null; };
  front.addEventListener('pointerdown', e => { if (e.button) return; if (openSwipe && openSwipe !== shut) openSwipe(); id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; });
  front.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const x = e.clientX - x0, y = e.clientY - y0;
    if (!drag) { if (Math.abs(x) < 9 || Math.abs(x) < Math.abs(y) * 1.2) return; drag = true; front.setPointerCapture(id); }
    dx = Math.min(0, base + x); if (dx < -80) dx = -80 + (dx + 80) * .3; set(dx, false);
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null;
    if (!drag) return;
    if (dx < -40) { base = -80; set(-80, true); openSwipe = shut; } else shut();
  };
  front.addEventListener('pointerup', end); front.addEventListener('pointercancel', end);
  // 拖曳後放開不算點擊；已經滑開時，點一下只是收回
  box.addEventListener('click', e => { if (del.contains(e.target)) return; if (drag || base) { e.preventDefault(); e.stopPropagation(); if (!drag) shut(); drag = false; } }, true);
  return box;
}

// 按住右邊的把手拖曳排序，也可以用鍵盤上下鍵
function sortable(rows, onOrder) {
  const box = h('div', { className: 'group sort' });
  const order = () => [...box.children].map(e => e.dataset.id);
  for (const { id, el } of rows) {
    const grip = h('button', { type: 'button', className: 'grip', 'aria-label': '拖曳排序，或按上下鍵' }, icon('grip', 22));
    const line = h('div', { className: 'sort-row', 'data-id': id }, el, grip);
    let y0 = null, was = [];
    const step = dir => {
      const o = dir < 0 ? line.previousElementSibling : line.nextElementSibling;
      if (!o) return 0;
      dir < 0 ? o.before(line) : o.after(line);
      return dir * o.offsetHeight;
    };
    grip.addEventListener('pointerdown', e => { e.preventDefault(); if (y0 !== null) return; y0 = e.clientY; was = [...box.children]; grip.setPointerCapture(e.pointerId); line.classList.add('lift'); });
    grip.addEventListener('pointermove', e => {
      if (y0 === null) return;
      let dy = e.clientY - y0;
      for (let o; (o = dy < 0 ? line.previousElementSibling : line.nextElementSibling) && Math.abs(dy) > o.offsetHeight / 2;) { y0 += step(Math.sign(dy)); dy = e.clientY - y0; }
      line.style.transform = `translateY(${dy}px)`;
    });
    const end = e => {
      if (y0 === null) return; y0 = null; line.classList.remove('lift'); line.style.transform = '';
      if (e.type !== 'pointerup') box.append(...was); // 被系統中斷就放回原位
      else if (was.some((x, i) => x !== box.children[i])) onOrder(order());
    };
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    grip.addEventListener('keydown', e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d) { e.preventDefault(); if (step(d)) { onOrder(order()); } } });
    box.append(line);
  }
  return box;
}

// ---------- 頁面 ----------
// build() 回傳 { title, body, actions, back }；資料改變時 refresh() 會重畫並保留捲動位置
function makePage(build, back) {
  const scroller = h('div', { className: 'scroller' }), el = h('section', { className: 'page' }, scroller);
  scroller.addEventListener('scroll', () => el.classList.toggle('stuck', scroller.scrollTop > 36), { passive: true });
  const page = { el, scroller, refresh() {
    const top = scroller.scrollTop, p = build(page);
    page.name = p.title;
    scroller.replaceChildren(h('header', { className: 'nav' },
      back ? h('button', { className: 'back', onclick: pop }, icon('left', 24), back) : h('span'), h('strong', { 'aria-hidden': 'true' }, p.title), h('div', { className: 'nav-act' }, p.actions)),
    h('h1', {}, p.title), ...[p.body].flat(3).filter(Boolean));
    scroller.scrollTop = top;
  } };
  return page;
}
const stacks = {}, tabEl = {}; // 每個分頁各自記住走到哪一層
let tab = 'chat';
const topPage = () => stacks[tab][stacks[tab].length - 1];
function push(build) {
  const under = topPage(), title = under.name || '返回';
  const p = makePage(build, title);
  p.refresh();
  p.el.classList.add('pushed');
  tabEl[tab].append(p.el); stacks[tab].push(p);
  under.el.inert = true;
  void p.el.offsetHeight; p.el.classList.add('in'); under.el.classList.add('under');
  edgeBack(p.el, under.el);
}
function pop() {
  const st = stacks[tab]; if (st.length < 2) return;
  const p = st.pop(), under = topPage();
  under.el.inert = false; under.refresh();
  p.el.style.transform = under.el.style.transform = '';
  p.el.classList.remove('in'); under.el.classList.remove('under'); p.el.inert = true;
  setTimeout(() => p.el.remove(), T);
}
// 從螢幕左緣往右滑返回上一頁。先看方向，直的留給捲動
function edgeBack(el, under) {
  let id = null, x0 = 0, y0 = 0, dx = 0, drag = false, moved = 0;
  const reset = () => { el.classList.remove('drag'); under.classList.remove('drag'); el.style.transform = under.style.transform = ''; };
  el.addEventListener('pointerdown', e => { moved = 0; if (id === null && e.clientX - el.getBoundingClientRect().left < 24 && !e.target.closest('.grip')) { id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; } });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    dx = Math.max(0, e.clientX - x0);
    if (!drag) {
      const dy = Math.abs(e.clientY - y0);
      if (dy > 10 && dy > dx) { id = null; return; }
      if (dx < 10) return;
      drag = true; el.setPointerCapture(id); el.classList.add('drag'); under.classList.add('drag');
    }
    el.style.transform = `translateX(${dx}px)`; under.style.transform = `translateX(${-28 + 28 * dx / el.offsetWidth}%)`;
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null;
    if (!drag) return;
    moved = Date.now();
    const back = e.type === 'pointerup' && dx > el.offsetWidth * .3 && el === topPage().el;
    el.classList.remove('drag'); under.classList.remove('drag');
    if (back) pop(); else reset();
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  // 滑到一半放手，不要變成點到手指下的按鈕
  el.addEventListener('click', e => { if (Date.now() - moved < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
}
