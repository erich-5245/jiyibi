// 純邏輯：輸入判斷、分類、加總。不碰畫面和資料庫，所以可以單獨測試。
(function (root) {
  'use strict';

  const sub = (id, name, kw = []) => ({ id, name, kw });
  const cat = (id, name, type, kw, subs = []) => ({ id, name, type, kw, subs });

  // 圖示和顏色。顏色存代號，實際色值在 style.css，深淺色各一組
  const COLORS = ['blue', 'orange', 'aqua', 'yellow', 'magenta', 'green', 'violet', 'red', 'gray'];
  const LOOK = {
    food: ['🍜', 'blue'], transport: ['🚕', 'orange'], fun: ['🎬', 'aqua'], shopping: ['🛍️', 'yellow'], home: ['🏠', 'magenta'],
    medical: ['💊', 'green'], study: ['📚', 'violet'], other: ['📦', 'gray'],
    salary: ['💼', 'blue'], allowance: ['👛', 'orange'], bonus: ['🎁', 'aqua'], income_other: ['💰', 'gray'],
  };
  // 第一版的分類沒有圖示和顏色，讀進來時補上
  const withLook = cats => cats.map(c => ({ ...c,
    icon: typeof c.icon === 'string' && c.icon && c.icon.length <= 16 ? c.icon : (LOOK[c.id] || ['🏷️'])[0],
    color: COLORS.includes(c.color) ? c.color : (LOOK[c.id] || [0, 'gray'])[1] }));

  const defaultCats = () => withLook(baseCats());
  function baseCats() {
    return [
      cat('food', '餐飲', 'expense',
        ['便當', '拉麵', '牛肉麵', '麵', '飯', '火鍋', '燒肉', '壽司', '披薩', '漢堡', '炸雞', '小吃', '水餃', '鍋貼', '餐廳', '聚餐', '麥當勞', '肯德基', '外送', 'uber eats', 'ubereats', 'foodpanda', '吃飯'], [
          sub('breakfast', '早餐', ['早午餐', '早飯']),
          sub('lunch', '午餐', ['中餐', '午飯', '中飯']),
          sub('tea', '下午茶', []),
          sub('dinner', '晚餐', ['晚飯']),
          sub('supper', '宵夜', ['消夜']),
          sub('drinks', '飲料零食', ['飲料', '零食', '咖啡', '奶茶', '手搖', '紅茶', '綠茶', '餅乾', '蛋糕', '甜點', '冰淇淋', '星巴克', '點心']),
        ]),
      cat('transport', '交通', 'expense', ['車票', '車費', '機票', '船票', '悠遊卡', '一卡通', '過路費', 'etag', '租車'], [
        sub('taxi', '計程車', ['小黃', 'uber', 'taxi', '叫車']),
        sub('train', '火車', ['台鐵', '臺鐵', '區間車', '自強號']),
        sub('hsr', '高鐵', []),
        sub('metro', '捷運', ['輕軌', '地鐵']),
        sub('bus', '公車', ['客運', '巴士']),
        sub('fuel', '加油', ['油錢', '汽油', '充電站']),
        sub('parking', '停車', ['停車費']),
      ]),
      cat('fun', '娛樂', 'expense', ['ktv', '唱歌', '展覽', '門票', '桌遊', '密室', '旅遊'], [
        sub('movie', '電影', ['看電影', '電影票', '影城']),
        sub('concert', '演唱會', ['音樂節', 'livehouse', '見面會']),
        sub('kpop', '韓團周邊', ['韓團', '小卡', '周邊', '手燈', '應援', '專輯', '演唱會周邊']),
        sub('modelcar', '模型車', ['模型', '火車模型', '汽車模型', 'tomica', '多美', '風火輪']),
        sub('game', '遊戲', ['steam', 'switch', '遊戲點數', '遊戲儲值', '課金', 'nba 2k', 'ps5']),
        sub('subscription', '訂閱', ['netflix', 'spotify', 'youtube', 'disney+', '會員費']),
      ]),
      cat('shopping', '購物', 'expense', ['網購', '蝦皮', 'momo', '百貨', '禮物'], [
        sub('clothes', '衣服鞋子', ['衣服', '褲子', '鞋', '外套', '裙子', '襪子', '帽子', 'uniqlo']),
        sub('tech', '3C', ['手機', '電腦', '耳機', '充電器', '充電線', '鍵盤', '滑鼠']),
        sub('daily', '生活用品', ['衛生紙', '洗衣精', '牙膏', '日用品', '全聯', '洗髮精', '沐浴乳']),
        sub('beauty', '美妝保養', ['化妝', '保養品', '面膜', '口紅', '防曬', '剪頭髮', '理髮']),
      ]),
      cat('home', '居家', 'expense', ['管理費', '修繕'], [
        sub('rent', '房租', ['租金']),
        sub('utilities', '水電瓦斯', ['水費', '電費', '瓦斯', '水電']),
        sub('telecom', '網路電話', ['網路費', '電話費', '手機費', '手機帳單', '電信']),
        sub('furniture', '家具家電', ['家具', '家電', '床墊', '冷氣', '電風扇']),
      ]),
      cat('medical', '醫療', 'expense', [], [
        sub('clinic', '看診', ['看醫生', '看病', '掛號', '診所', '牙醫', '醫院', '眼科']),
        sub('medicine', '藥品保健', ['藥局', '藥品', '買藥', '感冒藥', '維他命', '保健', '口罩']),
      ]),
      cat('study', '學習', 'expense', ['學費', '補習', '報名費'], [
        sub('books', '書籍', ['買書', '課本', '小說', '漫畫']),
        sub('course', '課程', ['上課', '線上課']),
        sub('stationery', '文具', ['原子筆', '筆記本', '影印', '列印']),
      ]),
      cat('other', '其他', 'expense', []),
      cat('salary', '薪水', 'income', ['薪資', '工資', '打工']),
      cat('allowance', '生活費', 'income', ['零用錢', '零用金']),
      cat('bonus', '獎金', 'income', ['年終', '獎學金', '中獎']),
      cat('income_other', '其他收入', 'income', ['退款', '利息', '紅包收入']),
    ];
  }

  const MEALS = ['breakfast', 'lunch', 'tea', 'dinner', 'supper'];
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const norm = s => s.normalize('NFKC').trim().replace(/\s+/g, ' ');
  const key = s => norm(s).toLowerCase();

  function validDate(y, m, d) {
    const x = new Date(y, m - 1, d);
    return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? x : null;
  }

  // ---------- 看懂一句話 ----------
  // 開頭的日期（12/20、2026-12-20、12月20日、12-20），或句子裡的昨天、前天
  function takeDate(s, now, startOnly) {
    const m = s.match(/^(?:(\d{4})[/-])?(\d{1,2})\/(\d{1,2})(?!\d)|^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)|^(\d{1,2})月(\d{1,2})(?:[日號]|(?![\d,.元塊]))|^(?!7-11\b)(\d{1,2})-(\d{1,2})(?=\s)/);
    // 「1月99 iCloud」：沒寫「日」又不是真的日期，後面那個數字就是金額
    if (m && !(m[7] && !/[日號]$/.test(m[0]) && !validDate(2024, +m[7], +m[8]))) {
      const y = +(m[1] || m[4] || 0), mo = +(m[2] || m[5] || m[7] || m[9]), d = +(m[3] || m[6] || m[8] || m[10]);
      let x = validDate(y || now.getFullYear(), mo, d);
      // 沒寫年份又在未來，就當成去年（一月補記十二月的帳）
      if (!y && (!x || ymd(x) > ymd(now))) x = validDate(now.getFullYear() - 1, mo, d) || x;
      return { s: s.slice(m[0].length).trim(), date: x ? ymd(x) : null, bad: !x };
    }
    const r = s.match(/(^|[^目])(大前天|前天|昨天|昨晚|今天)的?/);
    if (!r || startOnly && (r.index || r[1])) return { s, date: null, bad: false };
    return { s: norm(s.replace(r[0], r[1] + ' ')), date: ymd(addDays(now, -{ 大前天: 3, 前天: 2, 昨天: 1, 昨晚: 1, 今天: 0 }[r[2]])), bad: false };
  }

  // 名稱裡本來就有數字或加號的詞，先蓋起來，免得被當成金額
  // （不要用 lookbehind，舊一點的 iPhone 會整個 App 打不開）
  const NAMES = /7-11|小7(?!\d)|21世紀|50嵐|85度c|台北 ?101|\d{1,2}:\d{2}(?!\d)|買 ?\d+ ?送 ?\d+|9[258](?=無鉛|汽油)|nba ?2k\d*|(?:iphone|ipad|airpods|ps|xbox|switch|galaxy s|pixel|ios|windows|watch)(?: (?:pro|max|plus|air|mini|ultra|se))* ?\d{1,2}(?![\d,.])|\d+(?:c|d|k)(?=[\u3400-\u9fff])|\b[1-9][cd]\b|[a-z]\+(?=\s|$)/gi;
  // 數字後面接量詞就是數量，不是錢；但「180 台鐵」「60 公車」「80 點心」的第一個字不是量詞
  const COUNTERS = /^\s*(?:[月日號年度個杯張支枝瓶份次人天週樓點分歲吋碗盒包條件雙罐顆片台輛本時折%/]|小時|公[斤克里升尺分])/;
  const NOUNS = /^\s*(?:台[鐵電灣北中南東新積塑大]|點[心數滴餐]|包[子包裹車裝膜]|日[用本式記票租卡]|月[票餅卡嫂子]|月租(?!金)|月費(?!用)|年[終貨糕菜票卡夜]|年費(?!用)|碗[粿公盤]|雙[拼人胞]|杯[子麵墊]|天[婦線然]|週[邊刊末卡]|盒[餐裝子]|瓶[裝子]|罐[頭裝]|個[人展]|支[架票]|人[蔘參]|本子|條碼|度假|分期|時[裝鐘]|折疊|號碼)/;
  const NUM = '\\d+(?:,\\d{3})*(?!\\d)(?:\\.\\d+)?';
  const TERM = `${NUM}(?:萬(?:\\d千(?!層))?(?:\\d{1,4}(?!\\d)百?)?|千(?!層)(?:\\d{1,3}(?!\\d)百?)?|百(?!貨)(?:\\d{1,2}(?!\\d))?|k(?![a-z0-9]))?`;
  const SUM = `${TERM}(?:(?:\\+\\s*|\\s+\\+\\s+|\\s+\\+(?=${TERM}\\s*(?:元|塊)?\\s*$))${TERM})*`;
  const AMOUNT = new RegExp(`([+-]?)\\s*(NT\\$?|\\$)?\\s*([+-]?)(${SUM})\\s*(元|塊錢|塊|圓)?`, 'gi');
  // 「1萬2千5」「3百5」「2.5k」換成數字；最後單獨一個數字是下一位（2千5 = 2500）
  function value(term) {
    const [, num, wan, qian, unit, tail, bai] = term.match(/^([\d,.]+)(?:(萬)(?:(\d)千)?|([千百k]))?(\d*)(百?)$/i);
    const base = wan ? (qian ? 1000 : 10000) : { 千: 1000, 百: 100 }[unit] || 1;
    const n = +num.replace(/,/g, '') * (wan ? 10000 : unit ? { 千: 1000, 百: 100 }[unit] || 1000 : 1) + (qian ? qian * 1000 : 0);
    return n + (!tail ? 0 : bai ? tail * 100 : tail.length === 1 ? tail * base / 10 : +tail);
  }
  function scan(text) {
    const names = [], hide = x => { names.push(x); return String.fromCharCode(0xE000 + names.length - 1); };
    const s = text.replace(NAMES, hide)
      .replace(/(\d{1,2})月(\d{1,2})(?![\d,.元塊日號])/g, (x, m, d) => validDate(2024, +m, +d) ? hide(x) : x)
      // 711 是店名還是金額：在最前面、或接在上一筆金額後面，而且後面還有字，才是店名
      .replace(/711(?=\s*[^\s\d.,元塊+$]|\s+\d)/g, (x, at, all) => /(?:^|\d\s|[去在到])$/.test(all.slice(0, at)) ? hide(x) : x);
    const show = x => norm(x.replace(/[\uE000-\uE0FF]/g, c => names[c.charCodeAt(0) - 0xE000])).replace(/^[\s,、;:+]+|[\s,、;:]+$/g, '');
    const list = [];
    for (const m of s.matchAll(AMOUNT)) {
      let [all, s1, cur, s2, sum, unit] = m, start = m.index + all.length - all.trimStart().length;
      const end = m.index + all.trimEnd().length;
      if (/^\d+K$/.test(sum)) continue; // 大寫 K 多半是名稱
      if (s1 && /[a-z\d\uE000-\uE0FF]/i.test(s[start - 1] || '')) { if (/\d/.test(s[start - 1])) continue; s1 = ''; start++; }
      const left = s[start - 1] || '', right = s.slice(end);
      if (!s1 && !cur && /[a-z\d./-]/i.test(left)) continue; // 緊貼英文或另一個數字，例如 A4、1/2
      if (/^[a-z\d./:%-]/i.test(right)) continue;
      const n = Math.round(sum.split('+').reduce((a, x) => a + value(x.trim()), 0));
      // 「180 台○○」這種大數字又隔空白的，也當成金額
      if (!unit && !cur && COUNTERS.test(right) && !NOUNS.test(right) && !(n >= 50 && /^\s+[^\s年度天分號月日][\u3400-\u9fff]/.test(right))) continue;
      // 「生活費 -2000」是支出；「薪水-35000」「薪水 - 35000」只是分隔用的橫線
      const minus = s2 === '-' || s1 === '-' && /^$|\s/.test(left) && !/\s/.test(s[start + 1]);
      list.push({ start, end, plus: (s1 || s2) === '+', minus, amount: n > 0 && n <= 99999999 ? n : null, firm: !!(unit || cur || s1 || s2 || !right || /^[\s,;、]/.test(right)) });
    }
    return { s, show, list };
  }

  // 回傳 { item, amount|null, plus, date, dateGiven, badDate }
  function parse(text, now = new Date()) {
    const d = takeDate(norm(text), now), { s, show, list } = scan(d.s);
    const firm = list.filter(x => x.firm), m = firm[firm.length - 1] || list[list.length - 1];
    return { item: show(m ? s.slice(0, m.start) + ' ' + s.slice(m.end) : s), amount: m ? m.amount : null, plus: !!m && m.plus, minus: !!m && m.minus, date: d.date || ymd(now), dateGiven: !!d.date, badDate: d.bad };
  }

  // 一句話記多筆：「午餐 120 飲料 50」或用頓號、逗號隔開。
  // 日期會套用到它後面的每一筆；只要有一段看不懂，就整句當成一筆
  function parseMany(text, now = new Date()) {
    const one = [parse(text, now)], out = [];
    if (one[0].badDate) return one;
    let date = null;
    const add = (piece, x, show) => {
      const d = takeDate(show(piece), now);
      if (d.bad || !d.s || x.amount == null) return false;
      date = d.date || date;
      out.push({ item: d.s, amount: x.amount, plus: x.plus, minus: x.minus, date: date || ymd(now), dateGiven: !!date, badDate: false });
      return true;
    };
    for (const seg of text.normalize('NFKC').split(/[、;\n]|,(?!\d{3}(?!\d))/).map(norm).filter(Boolean)) {
      const d = takeDate(seg, now, true);
      if (d.bad) return one;
      if (d.date) date = d.date;
      if (!d.s) continue;
      // 日期寫在這一段的最後面（早餐 60 午餐 120 昨天），只套用在這一段
      const last = d.s.match(/\s*(大前天|前天|昨天|昨晚|今天)$/), before = date;
      if (last) { date = takeDate(last[1], now).date; d.s = d.s.slice(0, last.index); if (!d.s) return one; }
      const { s, show, list } = scan(d.s);
      if (!list.length) return one;
      const gaps = list.map((x, i) => s.slice(i ? list[i - 1].end : 0, x.start)), tail = s.slice(list[list.length - 1].end);
      if (gaps.every(g => show(g)) && !show(tail)) { if (!list.every((x, i) => add(gaps[i], x, show))) return one; }
      else if (!show(gaps[0]) && [...gaps.slice(1), tail].every(g => show(g))) { if (!list.every((x, i) => add(gaps[i + 1] ?? tail, x, show))) return one; }
      else return one;
      if (last) date = before;
    }
    return out.length > 1 ? out : one;
  }

  function mealByTime(now) {
    const t = now.getHours() * 60 + now.getMinutes();
    if (t < 300) return 'supper';
    if (t < 630) return 'breakfast';
    if (t < 840) return 'lunch';
    if (t < 1020) return 'tea';
    if (t < 1260) return 'dinner';
    return 'supper';
  }

  // rules: { "小卡": {type, cat, sub} }，使用者改過分類後記住的詞
  function classify(item, { plus = false, minus = false, date, now = new Date(), cats, rules = {} }) {
    const t = key(item);
    const hits = [];
    const add = (word, c, s, rank) => {
      const w = key(word);
      if (w && t.includes(w)) hits.push({ w, len: w.length, rank, c, s, exact: w === t });
    };
    // 付出去的錢，就算提到薪資、利息、生活費也不是收入
    const refund = !minus && /退款|退費|退稅|退貨|刷退|退票|退押金|退訂金|退還/.test(t) && !/手續費|運費|郵資|包材|寄|退款給(?!我)/.test(t);
    const paying = minus || !refund && /^給(?!我)|^[付繳匯](?!入)|^轉(?!入|帳)|手續費|[房學車信卡]貸|貸款|分期|信用卡|卡費|幫.{1,4}[付繳給出]|寄.*(回家|給(?!我))|給(家|媽|爸|弟|妹|哥|姊|姐|女友|男友|小孩|朋友)/.test(t);
    if (refund) plus = true;
    const allowed = c => plus ? c.type === 'income' : !(paying && c.type === 'income');

    for (const [word, r] of Object.entries(rules)) {
      const c = cats.find(x => x.id === r.cat);
      if (c && allowed(c)) add(word, c, c.subs.find(x => x.id === r.sub) || null, 3);
    }
    const learned = hits.find(h => h.exact);
    if (learned) return { type: learned.c.type, cat: learned.c.id, sub: learned.s ? learned.s.id : null };

    for (const c of cats) {
      if (!allowed(c)) continue;
      for (const s of c.subs) for (const w of [s.name, ...s.kw]) add(w, c, s, 2);
      for (const w of [c.name, ...c.kw]) add(w, c, null, c.type === 'income' ? 2 : 1);
    }
    // 小分類（和記住的詞）優先於大分類，再比誰的詞比較長
    // 但被更長的詞包住的不算，例如「uber eats」裡的「uber」
    for (let i = hits.length - 1; i >= 0; i--) {
      if (hits[i].rank < 3 && hits.some(o => o.len > hits[i].len && o.w.includes(hits[i].w))) hits.splice(i, 1);
    }
    // 「打工便當」是花錢，「餐廳打工」是收入：收入的詞在最後面才算收入
    const isIn = x => x.c.type === 'income';
    if (hits.some(isIn) && !hits.every(isIn)) {
      const income = hits.some(x => isIn(x) && t.endsWith(x.w));
      for (let i = hits.length - 1; i >= 0; i--) if (hits[i].rank < 3 && isIn(hits[i]) !== income) hits.splice(i, 1);
    }
    hits.sort((a, b) => (b.rank > 1) - (a.rank > 1) || b.len - a.len || b.rank - a.rank);
    let h = hits[0];
    if (!h) return plus ? { type: 'income', cat: 'income_other', sub: null } : { type: 'expense', cat: 'other', sub: null };
    if (h.c.id === 'food' && h.rank < 3) {
      const meal = hits.find(x => x.c.id === 'food' && x.s && MEALS.includes(x.s.id));
      if (meal) h = meal; // 「早餐 咖啡」算早餐
    }
    let subId = h.s ? h.s.id : null;
    if (!h.s && h.rank === 1 && h.c.id === 'food' && date === ymd(now)) {
      const m = mealByTime(now);
      if (h.c.subs.some(x => x.id === m)) subId = m;
    }
    return { type: h.c.type, cat: h.c.id, sub: subId };
  }

  // ---------- 期間 ----------
  // 期間用 'YYYY-MM' 表示，從該月的 startDay 號開始，到下個月的前一天為止
  const shiftPeriod = (k, n) => { const [y, m] = k.split('-').map(Number); return ymd(new Date(y, m - 1 + n, 1)).slice(0, 7); };
  const periodOf = (date, startDay = 1) => +date.slice(8) < startDay ? shiftPeriod(date.slice(0, 7), -1) : date.slice(0, 7);
  const periodRange = (k, startDay = 1) => ({ from: `${k}-${pad(startDay)}`, to: `${shiftPeriod(k, 1)}-${pad(startDay)}` }); // to 不包含
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  function periodDays(k, startDay = 1) {
    const { from, to } = periodRange(k, startDay), out = [];
    for (let d = toDate(from); ymd(d) < to; d = addDays(d, 1)) out.push(ymd(d));
    return out;
  }
  const inPeriod = (k, startDay) => { const { from, to } = periodRange(k, startDay); return t => t.date >= from && t.date < to; };
  const total = a => a.reduce((n, t) => n + t.amount, 0);
  const byDate = (a, b) => b.date.localeCompare(a.date) || b.created - a.created;

  function summarize(txs, cats, period, startDay = 1) {
    const list = txs.filter(inPeriod(period, startDay));
    const groups = type => cats.filter(c => c.type === type).map(c => {
      const mine = list.filter(t => t.cat === c.id).sort(byDate);
      const subs = [...c.subs, { id: null, name: '未細分' }].map(s => {
        const items = mine.filter(t => t.sub === s.id);
        return { id: s.id, name: s.name, items, total: total(items) };
      }).filter(s => s.items.length).sort((a, b) => b.total - a.total);
      return { id: c.id, name: c.name, flat: !c.subs.length, items: mine, total: total(mine), subs };
    }).filter(c => c.items.length).sort((a, b) => b.total - a.total);
    const expense = total(list.filter(t => t.type === 'expense'));
    const income = total(list.filter(t => t.type === 'income'));
    return { expense, income, balance: income - expense, expenseCats: groups('expense'), incomeCats: groups('income') };
  }

  function daily(txs, period, startDay, type) {
    const m = new Map(periodDays(period, startDay).map(d => [d, 0]));
    for (const t of txs) if (t.type === type && m.has(t.date)) m.set(t.date, m.get(t.date) + t.amount);
    return [...m].map(([date, sum]) => ({ date, total: sum }));
  }
  const trend = (txs, period, startDay, type, n = 6) => Array.from({ length: n }, (_, i) => {
    const k = shiftPeriod(period, i - n + 1), f = inPeriod(k, startDay);
    return { period: k, total: total(txs.filter(t => t.type === type && f(t))) };
  });
  // 和上一期比較。這一期還沒過完時，只比到上一期的同一天，才不會失真
  function compare(txs, period, startDay, type, today) {
    const days = periodDays(period, startDay), prev = shiftPeriod(period, -1), prevDays = periodDays(prev, startDay);
    const partial = today >= days[0] && today < days[days.length - 1];
    const cut = partial ? prevDays[Math.min(days.indexOf(today), prevDays.length - 1)] : prevDays[prevDays.length - 1];
    const sum = (a, b) => total(txs.filter(t => t.type === type && t.date >= a && t.date <= b));
    return { partial, now: sum(days[0], partial ? today : days[days.length - 1]), prev: sum(prevDays[0], cut) };
  }

  function filterTxs(txs, cats, { q = '', type = '', cat = '', sub } = {}, events = []) {
    const tag = new Map(events.map(e => [e.id, '#' + e.name]));
    const words = key(q).split(' ').filter(Boolean);
    const names = new Map();
    for (const c of cats) { names.set(c.id + '/', c.name); for (const s of c.subs) names.set(c.id + '/' + s.id, c.name + ' ' + s.name); }
    return txs.filter(t => {
      if (type && t.type !== type || cat && t.cat !== cat || sub !== undefined && t.sub !== sub) return false;
      if (!words.length) return true;
      const hay = key(`${t.item} ${t.note || ''} ${names.get(t.cat + '/' + (t.sub || '')) || ''} ${t.amount} ${t.date} ${tag.get(t.ev) || ''}`);
      return words.every(w => hay.includes(w.replace(/^\$/, '').replace(/^(\d+),(\d{3})$/, '$1$2')));
    }).sort(byDate);
  }
  function groupByDay(list) {
    const out = [];
    for (const t of list) {
      if (!out.length || out[out.length - 1].date !== t.date) out.push({ date: t.date, items: [], expense: 0, income: 0 });
      const g = out[out.length - 1]; g.items.push(t); g[t.type] += t.amount;
    }
    return out;
  }

  // ---------- 今天還能花多少 ----------
  // 剩下的預算先扣掉這期還沒扣款的固定支出，再平均分給剩下的每一天（含今天）
  function allowance(txs, budget, startDay, today, recs = []) {
    const days = periodDays(periodOf(today, startDay), startDay), end = days[days.length - 1];
    const mine = txs.filter(t => t.type === 'expense' && t.date >= days[0] && t.date <= end);
    const now = total(mine.filter(t => t.date === today)), other = total(mine) - now;
    let reserved = 0;
    for (const r of recs) if (r.on && r.type === 'expense') for (let m = r.next; dueDate(m, r.day) <= end; m = shiftPeriod(m, stepOf(r))) if (dueDate(m, r.day) > today) reserved += r.amount;
    const daysLeft = days.filter(d => d >= today).length, per = Math.max(0, Math.floor((budget - other - reserved) / daysLeft));
    return { per, left: per - now, daysLeft, reserved, rest: budget - other - now };
  }

  // ---------- 常記的帳 ----------
  // 最近 60 天：同樣的項目和金額記過 4 次以上建議「捷運 25」；金額不固定但記過 6 次以上建議「午餐」
  function suggestQuick(txs, quick, no, today) {
    const [y, m, d] = today.split('-').map(Number), from = ymd(new Date(y, m - 1, d - 60)), full = new Map(), name = new Map();
    const add = (map, text, t) => { const k = key(text), x = map.get(k) || { text, n: 0, days: new Set(), last: '' }; x.n++; x.days.add(t.date); if (t.date > x.last) x.last = t.date; map.set(k, x); };
    for (const t of txs) if (t.type === 'expense' && !t.rec && t.date >= from && t.date <= today && t.item.length <= 20) { add(full, `${t.item} ${t.amount}`, t); add(name, t.item, t); }
    const skip = new Set([...quick, ...no].map(key)), at = parseDay(today);
    const ok = (x, n) => x.n >= n && x.days.size >= 3 && !skip.has(key(x.text));
    const good = [...full.values()].filter(x => { const p = parse(x.text, at); return ok(x, 4) && p.amount != null && !p.dateGiven && key(`${p.item} ${p.amount}`) === key(x.text) && parseMany(x.text, at).length === 1; });
    const covered = [...quick, ...no, ...good.map(x => x.text)].map(q => key(parse(q, at).item));
    const names = [...name.values()].filter(x => { const p = parse(x.text, at); return ok(x, 6) && p.amount == null && !p.dateGiven && !covered.includes(key(x.text)); });
    return [...good, ...names].sort((a, b) => b.n - a.n || b.last.localeCompare(a.last)).map(x => ({ text: x.text, n: x.n }));
  }
  const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };

  // ---------- 活動標籤 ----------
  // 「門票 3800 #首爾行」拆成一般的句子和活動名稱
  function takeTag(text) {
    const s = text.normalize('NFKC'), m = s.match(/(?:^|\s)#([^\s#,、;]{1,20})(?=$|[\s,、;])/);
    if (!m || /^\d+$/.test(m[1])) return { text, tag: '' };
    return { text: norm(s.replace(m[0], ' ')), tag: m[1] };
  }

  // ---------- 固定收支 ----------
  // next 是下一次要記的月份；31 號遇到小月就記在月底
  const dueDate = (month, day) => { const [y, m] = month.split('-').map(Number); return `${month}-${pad(Math.min(day, new Date(y, m, 0).getDate()))}`; };
  const firstDue = (day, today) => dueDate(today.slice(0, 7), day) >= today ? today.slice(0, 7) : shiftPeriod(today.slice(0, 7), 1);
  const stepOf = r => r.year ? 12 : 1; // 年繳一次跳 12 個月
  // from 當天或之後的第一次扣款是哪個月。mon 是年繳的月份
  function nextDue({ day, year, mon }, from) {
    if (!year) return firstDue(day, from);
    const k = `${from.slice(0, 4)}-${pad(mon)}`;
    return dueDate(k, day) >= from ? k : shiftPeriod(k, 12);
  }
  const daysTo = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);

  // ---------- 訂閱 ----------
  // 外幣：代號、名稱、顯示的符號
  const CURS = [['USD', '美元', 'US$'], ['JPY', '日圓', 'JP¥'], ['KRW', '韓元', '₩'], ['EUR', '歐元', '€'], ['GBP', '英鎊', '£'], ['HKD', '港幣', 'HK$']];
  const curText = r => { const c = CURS.find(x => x[0] === r.cur); return c && r.price ? c[2] + r.price.toLocaleString('en-US') : ''; };
  const toPrice = v => { const n = Number(norm(String(v)).replace(/[,\s]/g, '')); return n > 0 && n <= 99999999 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? Math.round(n * 100) / 100 : null; };
  // 每年和平均每月要花多少（暫停的不算）
  function planTotals(plans) {
    const year = plans.reduce((n, r) => r.on ? n + r.amount * (r.year ? 1 : 12) : n, 0);
    return { year, month: Math.round(year / 12) };
  }
  // 某個月的扣款：已經記帳的用實際金額，還沒到的照設定推算
  function planMonth(plans, txs, month) {
    const by = new Map(plans.map(r => [r.id, r]));
    const out = txs.filter(t => t.rec && by.has(t.rec) && t.date.startsWith(month)).map(t => ({ date: t.date, plan: by.get(t.rec), amount: t.amount, tx: t.id }));
    for (const r of plans) if (r.on) for (let m = r.next; m <= month; m = shiftPeriod(m, stepOf(r))) if (m === month) out.push({ date: dueDate(m, r.day), plan: r, amount: r.amount });
    return out.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
  }
  // 到期前 3 天開始提醒，直到使用者回答
  const planAlerts = (recs, today) => recs.filter(r => r.on && r.alert && daysTo(today, r.alertOn) <= 3).sort((a, b) => a.alertOn.localeCompare(b.alertOn));

  // 行事曆檔（iCalendar）。每筆訂閱是一個重複的整天行程，前一天早上 9 點提醒
  function toICS(recs, stamp = new Date()) {
    const esc = s => s.replace(/[\\;,]/g, m => '\\' + m).replace(/[\r\n]+/g, ' ');
    const day = d => d.replace(/-/g, ''), after = d => { const x = parseDay(d); x.setDate(x.getDate() + 1); return day(ymd(x)); };
    // 每行最多 75 個位元組，超過要折行；不能切在一個字中間
    const fold = line => { let out = '', n = 0; for (const c of line) { const w = c.codePointAt(0) < 128 ? 1 : c.codePointAt(0) < 0x800 ? 2 : c.codePointAt(0) < 0x10000 ? 3 : 4; if (n + w > 73) { out += '\r\n '; n = 1; } out += c; n += w; } return out; };
    const rule = r => {
      // 29 到 31 號遇到小月要落在月底
      const days = r.day < 29 ? `BYMONTHDAY=${r.day}` : r.day === 31 ? 'BYMONTHDAY=-1' : `BYMONTHDAY=${Array.from({ length: r.day - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1`;
      return r.year ? `FREQ=YEARLY;BYMONTH=${+r.next.slice(5)};${days}` : `FREQ=MONTHLY;${days}`;
    };
    const at = stamp.toISOString().replace(/[-:]|\.\d+/g, '');
    const event = (uid, date, title, more) => ['BEGIN:VEVENT', `UID:${uid}@jiyibi`, `DTSTAMP:${at}`, `DTSTART;VALUE=DATE:${day(date)}`, `DTEND;VALUE=DATE:${after(date)}`, ...more, `SUMMARY:${esc(title)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT'];
    const lines = recs.filter(r => r.on).flatMap(r => [
      ...event(r.id, dueDate(r.next, r.day), `${r.item} 扣款 ${curText(r) || '$' + r.amount.toLocaleString('en-US')}`, ['RRULE:' + rule(r)]),
      ...(r.alert ? event(r.id + '-' + r.alert, r.alertOn, r.alert === 'trial' ? `${r.item} 試用到期` : `記得取消 ${r.item}`, []) : [])]);
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//jiyibi//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
  }

  // 試用中的訂閱先不記帳，等使用者回答要不要繼續
  function dueRecurring(recs, today, created = Date.now()) {
    const txs = [];
    const recurring = recs.map(r => {
      let next = r.next;
      while (r.on && r.alert !== 'trial' && dueDate(next, r.day) <= today) {
        // 代號固定，就算重複執行也不會記兩次
        txs.push({ id: `r-${r.id}-${next}`, date: dueDate(next, r.day), item: r.item, amount: r.amount, type: r.type, cat: r.cat, sub: r.sub, created: created + txs.length, raw: `${r.item} ${r.amount}`, rec: r.id, ...(r.cur ? { note: curText(r), est: true } : {}) });
        next = shiftPeriod(next, stepOf(r));
      }
      return next === r.next ? r : { ...r, next };
    });
    return { txs, recurring };
  }

  function toCSV(txs, cats, events = []) {
    const q = v => {
      let s = String(v);
      if (/^[=+\-@\t]/.test(s)) s = "'" + s; // 避免 Excel 當成公式執行
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = [...txs].sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created).map(t => {
      const c = cats.find(x => x.id === t.cat), s = c && c.subs.find(x => x.id === t.sub);
      return [t.date, t.type === 'income' ? '收入' : '支出', c ? c.name : '', s ? s.name : (c && c.subs.length ? '未細分' : ''), t.item, t.amount, t.note || '', (events.find(e => e.id === t.ev) || { name: '' }).name].map(q).join(',');
    });
    return '\uFEFF' + ['日期,收支,大分類,小分類,項目,金額,備註,活動', ...rows].join('\r\n') + '\r\n';
  }

  // 把小分類 from 併入 to（to.sub 為 null 代表未細分）。回傳新的 cats、txs、rules，不改原本的。
  function mergeSub(state, from, to) {
    const cats = structuredClone(state.cats);
    const src = cats.find(c => c.id === from.cat), dst = cats.find(c => c.id === to.cat);
    const gone = src.subs.find(s => s.id === from.sub);
    src.subs = src.subs.filter(s => s !== gone);
    const target = to.sub ? dst.subs.find(s => s.id === to.sub) : dst;
    target.kw.push(gone.name, ...gone.kw);
    return { cats, ...remap(state, from, to) };
  }

  function moveSub(state, from, catId) {
    const cats = structuredClone(state.cats);
    const src = cats.find(c => c.id === from.cat), dst = cats.find(c => c.id === catId);
    const s = src.subs.find(x => x.id === from.sub);
    src.subs = src.subs.filter(x => x !== s);
    dst.subs.push(s);
    return { cats, ...remap(state, from, { cat: catId, sub: from.sub }) };
  }

  // 帳指到的分類已經不在時，改放「其他」或「未細分」，這樣總額和分類加總才會一致
  function fixRef(t, cats) {
    const c = cats.find(x => x.id === t.cat && x.type === t.type);
    if (!c) return { cat: t.type === 'income' ? 'income_other' : 'other', sub: null };
    return { cat: t.cat, sub: c.subs.some(s => s.id === t.sub) ? t.sub : null };
  }

  // 刪掉大分類，裡面的帳改放「其他」
  function deleteCat(state, id) {
    const c = state.cats.find(x => x.id === id), to = c.type === 'income' ? 'income_other' : 'other';
    const fix = r => r.cat === id ? { ...r, cat: to, sub: null } : r;
    const { [id]: _, ...catBudgets } = state.catBudgets || {};
    return {
      cats: state.cats.filter(x => x.id !== id), txs: state.txs.map(fix), recurring: (state.recurring || []).map(fix), catBudgets,
      rules: Object.fromEntries(Object.entries(state.rules).filter(([, r]) => r.cat !== id)),
    };
  }

  function remap(state, from, to) {
    const fix = r => r.cat === from.cat && r.sub === from.sub ? { ...r, cat: to.cat, sub: to.sub } : r;
    return {
      txs: state.txs.map(fix), recurring: (state.recurring || []).map(fix),
      rules: Object.fromEntries(Object.entries(state.rules).map(([k, r]) => [k, fix(r)])),
    };
  }

  // ---------- 設定值 ----------
  const ACCENTS = ['green', 'blue', 'indigo', 'purple', 'pink', 'orange', 'graphite'];
  const QUICK = ['早餐', '午餐', '晚餐', '飲料', '捷運'];
  const isDate = s => { const d = typeof s === 'string' && s.match(/^(20\d\d)-(\d\d)-(\d\d)$/); return !!d && validDate(+d[1], +d[2], +d[3]); };
  const isMoney = n => Number.isInteger(n) && n > 0 && n <= 99999999;
  // 讀進來的設定不完整或不合理時，用預設值補上
  function cleanPrefs(p, cats) {
    const o = p && typeof p === 'object' ? p : {}, th = o.theme || {}, seen = new Set();
    const events = (Array.isArray(o.events) ? o.events : []).filter(e => e && typeof e.id === 'string' && e.id && typeof e.name === 'string' && e.name.trim() && !seen.has(e.id) && seen.add(e.id)).map(e => ({ id: e.id, name: e.name.slice(0, 20) }));
    return {
      events, evOn: events.some(e => e.id === o.evOn) ? o.evOn : '',
      noQuick: Array.isArray(o.noQuick) ? o.noQuick.filter(x => typeof x === 'string').slice(-50) : [],
      budget: isMoney(o.budget) ? o.budget : 0,
      catBudgets: Object.fromEntries(Object.entries(o.catBudgets || {}).filter(([k, v]) => isMoney(v) && cats.some(c => c.id === k && c.type === 'expense'))),
      startDay: Number.isInteger(o.startDay) && o.startDay >= 1 && o.startDay <= 28 ? o.startDay : 1,
      quick: Array.isArray(o.quick) ? o.quick.filter(x => typeof x === 'string' && x.trim()).map(x => x.slice(0, 40)).slice(0, 12) : [...QUICK],
      theme: { mode: ['auto', 'light', 'dark'].includes(th.mode) ? th.mode : 'auto', accent: ACCENTS.includes(th.accent) ? th.accent : 'green' },
      recurring: (Array.isArray(o.recurring) ? o.recurring : []).filter(r => {
        const c = r && cats.find(x => x.id === r.cat);
        return c && typeof r.id === 'string' && r.id && typeof r.item === 'string' && r.item && isMoney(r.amount) && c.type === r.type &&
          (r.sub === null || c.subs.some(s => s.id === r.sub)) && Number.isInteger(r.day) && r.day >= 1 && r.day <= 31 && /^20\d{2}-(0[1-9]|1[0-2])$/.test(r.next);
      }).map(r => ({ id: r.id, item: r.item, amount: r.amount, type: r.type, cat: r.cat, sub: r.sub, day: r.day, next: r.next, on: r.on !== false,
        // 2.2 之前沒有 plan：放在「訂閱」小分類的就當成訂閱
        plan: r.type === 'expense' && (r.plan === undefined ? r.sub === 'subscription' : r.plan === true), ...(r.year === true ? { year: true } : {}),
        ...(CURS.some(c => c[0] === r.cur) && toPrice(r.price) ? { cur: r.cur, price: toPrice(r.price) } : {}),
        ...(['trial', 'cancel'].includes(r.alert) && isDate(r.alertOn) ? { alert: r.alert, alertOn: r.alertOn } : {}) })),
    };
  }

  const makeBackup = s => JSON.stringify({ app: 'jiyibi', version: 2, txs: s.txs, cats: s.cats, rules: s.rules, budget: s.budget,
    catBudgets: s.catBudgets, startDay: s.startDay, quick: s.quick, theme: s.theme, recurring: s.recurring, events: s.events, evOn: s.evOn, noQuick: s.noQuick });

  // 檢查備份檔；格式不對就丟出錯誤，不會動到現有資料
  function readBackup(text) {
    const bad = m => { throw new Error(m); };
    let b;
    try { b = JSON.parse(text); } catch { bad('這不是「記一筆」的備份檔'); }
    if (!b || b.app !== 'jiyibi' || ![1, 2].includes(b.version) || !Array.isArray(b.txs) || !Array.isArray(b.cats)) bad('這不是「記一筆」的備份檔');
    const str = v => typeof v === 'string' && v.length > 0;
    const words = a => Array.isArray(a) && a.every(x => typeof x === 'string');
    const cats = withLook(b.cats.map(c => {
      if (!c || !str(c.id) || !str(c.name) || !['expense', 'income'].includes(c.type) || !words(c.kw) || !Array.isArray(c.subs)) bad('備份檔的分類資料有損壞');
      return { id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color, kw: c.kw, subs: c.subs.map(s => {
        if (!s || !str(s.id) || !str(s.name) || !words(s.kw)) bad('備份檔的分類資料有損壞');
        return { id: s.id, name: s.name, kw: s.kw };
      }) };
    }));
    if (new Set(cats.map(c => c.id)).size !== cats.length || !cats.some(c => c.id === 'other') || !cats.some(c => c.id === 'income_other')) bad('備份檔的分類資料有損壞');
    const ref = r => {
      const c = cats.find(x => x.id === r.cat);
      return c && (r.sub === null || c.subs.some(s => s.id === r.sub)) ? c : null;
    };
    const prefs = cleanPrefs(b, cats), ids = new Set();
    const txs = b.txs.map((t, i) => {
      const d = t && typeof t.date === 'string' && t.date.match(/^(\d{4})-(\d\d)-(\d\d)$/);
      if (!d || !validDate(+d[1], +d[2], +d[3]) || !str(t.id) || ids.has(t.id) || !str(t.item) || !Number.isInteger(t.amount) || t.amount <= 0 ||
        !Number.isFinite(t.created) || !['expense', 'income'].includes(t.type)) bad(`備份檔第 ${i + 1} 筆資料有損壞`);
      ids.add(t.id);
      return { id: t.id, date: t.date, item: t.item, amount: t.amount, type: t.type, ...fixRef(t, cats), created: t.created, raw: str(t.raw) ? t.raw : `${t.item} ${t.amount}`,
        ...(str(t.note) ? { note: t.note } : {}), ...(str(t.rec) ? { rec: t.rec } : {}), ...(t.est === true ? { est: true } : {}), ...(prefs.events.some(e => e.id === t.ev) ? { ev: t.ev } : {}) };
    });
    const rules = Object.fromEntries(Object.entries(b.rules || {}).filter(([, r]) => r && ref(r)).map(([k, r]) => [k, { cat: r.cat, sub: r.sub }]));
    return { txs, cats, rules, ...prefs };
  }

  // 把備份併進現在的帳本：只補上沒有的帳，現在的帳和設定都不改。
  // 同一天、同項目、同金額也算重複；同一天真的買兩次時，會照次數比對
  function mergeBackup(state, b) {
    const cats = structuredClone(state.cats), events = [...state.events], put = [], have = new Set(state.txs.map(t => t.id)), theirs = new Set(b.txs.map(t => t.id));
    const same = (x, y) => key(x.name) === key(y.name);
    // 對應到現在的分類：先看代號、再看名字；add 為真時才把缺的分類補上
    const ref = (r, add) => {
      const from = b.cats.find(c => c.id === r.cat), s = r.sub && from.subs.find(x => x.id === r.sub);
      const host = s && cats.find(c => c.type === from.type && c.subs.some(x => x.id === s.id));
      if (host) return { cat: host.id, sub: s.id };
      let c = cats.find(x => x.id === from.id && x.type === from.type) || cats.find(x => x.type === from.type && same(x, from));
      if (!c) { if (!add) return null; c = { ...structuredClone(from), subs: [] }; cats.splice(cats.findIndex(x => x.id === (from.type === 'income' ? 'income_other' : 'other')), 0, c); }
      if (!s) return { cat: c.id, sub: null };
      let t = c.subs.find(x => same(x, s));
      if (!t) { if (!add) return null; t = structuredClone(s); c.subs.push(t); }
      return { cat: c.id, sub: t.id };
    };
    const tag = id => {
      const e = b.events.find(x => x.id === id), mine = events.find(x => x.id === id) || events.find(x => same(x, e));
      if (!mine) events.push(e);
      return (mine || e).id;
    };
    const mark = t => [t.date, t.type, t.amount, key(t.item)].join('|'), count = new Map();
    for (const t of state.txs) if (!theirs.has(t.id)) count.set(mark(t), (count.get(mark(t)) || 0) + 1);
    let dup = 0, sample = 0;
    for (const t of b.txs) {
      if (have.has(t.id)) { dup++; continue; }
      if (/^s\d+$/.test(t.id)) { sample++; continue; } // 試用版「填入範例資料」的假帳
      const n = count.get(mark(t)) || 0;
      if (n) { count.set(mark(t), n - 1); dup++; continue; }
      put.push({ ...t, ...ref(t, true), ...(t.ev ? { ev: tag(t.ev) } : {}) });
    }
    const rules = { ...state.rules };
    for (const [k, r] of Object.entries(b.rules)) if (!rules[k]) { const x = ref(r, false); if (x) rules[k] = x; }
    return { put, dup, sample, kv: { cats, rules, events } };
  }

  const api = { COLORS, ACCENTS, defaultCats, withLook, parse, parseMany, classify, summarize, toCSV, mergeSub, moveSub, deleteCat, fixRef, readBackup, mergeBackup, allowance, suggestQuick, takeTag, makeBackup, cleanPrefs,
    shiftPeriod, periodOf, periodRange, periodDays, daily, trend, compare, filterTxs, groupByDay, dueDate, firstDue, nextDue, stepOf, daysTo, dueRecurring, CURS, curText, toPrice, planTotals, planMonth, planAlerts, toICS, ymd, key, norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(typeof self !== 'undefined' ? self : this);
