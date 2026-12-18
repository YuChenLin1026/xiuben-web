/* 岫本 APP：共用資料（存在這支手機的 localStorage）
   商品目錄、購物車、訂單。每一頁都讀同一份，所以商店加的東西購物車看得到，結帳後訂單也查得到。
   原型：不連任何伺服器、不會真的扣款。 */
(function () {
  var KEY = 'xiuben.store.v1';
  var BOTTLES = [
    { no: 'No.01', name: '清嵐', eff: '宣竅清息', img: 'img/bottle1.webp' },
    { no: 'No.02', name: '玉容', eff: '養榮潤色', img: 'img/bottle2.webp' },
    { no: 'No.03', name: '潤金', eff: '潤肺生津', img: 'img/bottle3.webp' },
    { no: 'No.04', name: '棲月', eff: '寧心安神', img: 'img/bottle4.webp' }
  ];
  // 商品：id → 名稱、規格、單價、圖
  var CAT = {};
  BOTTLES.forEach(function (b, i) {
    CAT['b' + i] = { name: b.name + '補充瓶', sub: b.no + '・一瓶', price: 240, img: b.img, page: 'Single.html?i=' + i };
    CAT['b' + i + 'x4'] = { name: b.name + '補充瓶', sub: b.no + '・同款四瓶', price: 880, img: b.img, page: 'Single.html?i=' + i };
  });
  CAT.box = { name: '四瓶綜合盒', sub: '單次購買', price: 880, img: 'img/box.webp', page: 'Box.html' };
  CAT.boxSub = { name: '四瓶綜合盒', sub: '定期配送・每 4 週', price: 792, img: 'img/box.webp', page: 'Box.html' };
  CAT.wick = { name: '棉芯替換包', sub: '30 支', price: 180, img: 'img/wick.webp?2', page: 'Product.html?p=wick' };
  CAT.devG = { name: '岫本主機', sub: '綠色款', price: 4980, img: 'img/device.webp', page: 'Product.html?p=device&c=0' };
  CAT.devK = { name: '岫本主機', sub: '黑色款', price: 4980, img: 'img/device_k.webp', page: 'Product.html?p=device&c=1' };

  var FIRST = { cart: [{ id: 'box', q: 1 }, { id: 'b0', q: 1 }], coupon: true, orders: [], addr: null };
  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.cart) return s; } catch (e) {} return JSON.parse(JSON.stringify(FIRST)); }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function fmt(n) { return 'NT$' + n.toLocaleString('en-US'); }

  var S = {
    BOTTLES: BOTTLES, CAT: CAT, fmt: fmt,
    get: load,
    count: function () { return load().cart.reduce(function (a, l) { return a + l.q; }, 0); },
    add: function (id, q) { var s = load(); var l = s.cart.filter(function (x) { return x.id === id; })[0]; if (l) l.q = Math.min(9, l.q + (q || 1)); else s.cart.push({ id: id, q: q || 1 }); save(s); return s; },
    setQ: function (id, q) { var s = load(); s.cart = s.cart.map(function (l) { return l.id === id ? { id: id, q: Math.max(0, Math.min(9, q)) } : l; }).filter(function (l) { return l.q > 0; }); save(s); return s; },
    setCoupon: function (on) { var s = load(); s.coupon = on; save(s); },
    // 金額：小計、9 折券只折藥瓶與綜合盒、滿 1,000 免運
    totals: function (s, shipWay) {
      s = s || load();
      var sub = 0, herb = 0;
      s.cart.forEach(function (l) { var c = CAT[l.id]; if (!c) return; sub += c.price * l.q; if (/^b\d|^box/.test(l.id)) herb += c.price * l.q; });
      var disc = s.coupon ? Math.round(herb * 0.1) : 0;
      var ship = sub === 0 || sub - disc >= 1000 ? 0 : (shipWay === 'store' ? 60 : 80);
      return { sub: sub, disc: disc, ship: ship, total: sub - disc + ship };
    },
    lines: function (s) { s = s || load(); return s.cart.map(function (l) { var c = CAT[l.id] || {}; return { id: l.id, q: l.q, name: c.name, sub: c.sub, price: c.price, img: c.img, icon: c.icon, page: c.page }; }); },
    placeOrder: function (info) {
      var s = load(), t = S.totals(s, info.ship);
      var no = 'XB' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + String(Math.floor(Math.random() * 9000) + 1000);
      var o = { no: no, at: Date.now(), lines: S.lines(s), totals: t, info: info };
      s.orders.unshift(o); s.cart = []; s.addr = { name: info.name, phone: info.phone, city: info.city, addr: info.addr, ship: info.ship, store: info.store };
      save(s); return o;
    },
    order: function (no) { return load().orders.filter(function (o) { return o.no === no; })[0]; },
    reset: function () { save(JSON.parse(JSON.stringify(FIRST))); }
  };
  // ---------- 帳號：一個帳號＝大人本人＋最多綁定一位小孩；畫面一次只顯示一個人 ----------
  var PK = 'xiuben.profile', KK = 'xiuben.kid';
  function userName() { try { return (JSON.parse(localStorage.getItem('xiuben.user') || '{}').name || '').trim(); } catch (e) { return ''; } }
  S.kidBound = function () { try { return localStorage.getItem(KK) !== '0'; } catch (e) { return true; } };
  S.setKidBound = function (on) { try { localStorage.setItem(KK, on ? '1' : '0'); if (!on) localStorage.setItem(PK, 'me'); } catch (e) {} };
  // 展示用：網址加 ?as=kid 或 ?as=me 直接切到那個人
  try { var as = new URLSearchParams(location.search).get('as'); if (as === 'kid' || as === 'me') localStorage.setItem(PK, as); } catch (e) {}
  S.profile = function () { var p = 'me'; try { p = localStorage.getItem(PK) || 'me'; } catch (e) {} return p === 'kid' && S.kidBound() ? 'kid' : 'me'; };
  S.setProfile = function (p) { try { localStorage.setItem(PK, p); } catch (e) {} };
  // 綁定的小孩：稱呼、坐著時機身高度（0 收合 250／1 拉高 50／2 拉高 100）
  var KI = 'xiuben.kidinfo', RK = 'xiuben.run', LK = 'xiuben.log';
  var HS = [['收合', 250], ['拉高 50 mm', 300], ['拉高 100 mm', 350]];
  function rd(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  S.kidInfo = function () { return Object.assign({ name: '孩子', h: 0, bg: '#E3EBDC', fg: '#3B4D33' }, rd(KI, {})); };
  S.setKidInfo = function (o) { wr(KI, o); };
  // 今天在這支手機上完成的使用（隔天自動歸零，示範資料才不會一直累積）
  function today() { return new Date().toDateString(); }
  function dayLog() { var l = rd(LK, null); return l && l.day === today() ? l : { day: today(), runs: [], spent: {}, got: {} }; }
  // 示範資料（原型）：每個人自己的雲點、這週、連續天數、紀錄；再加上今天真的做完的
  S.person = function (p) {
    p = p || S.profile();
    var me = userName(), k = S.kidInfo(), l = dayLog(), o;
    if (p === 'kid') o = { id: 'kid', name: k.name, who: k.name, ini: k.name.slice(0, 1), pts: 120, week: [1, 1, 1, 0, 0, 0, 0], streak: 5, h: k.h, bg: k.bg, fg: k.fg, top: '清嵐',
      logs: [[0, '昨天 20:28', '舒服'], [0, '前天 20:31', '舒服']] };
    else o = { id: 'me', name: me || '我', who: '我', ini: me ? me.slice(0, 1) : '我', pts: 200, week: [1, 0, 1, 1, 0, 0, 0], streak: 2, h: 1, bg: '#F1E6D6', fg: '#6B4E25', top: '棲月',
      logs: [[3, '今天 07:40', '普通'], [2, '昨天 07:52', '舒服']] };
    var mine = l.runs.filter(function (r) { return r.who === o.id; });
    if (mine.length && !o.week[3]) { o.week[3] = 1; o.streak++; }
    o.logs = mine.map(function (r) { return [r.b, '今天 ' + r.at, r.feel || '舒服']; }).reverse().concat(o.logs);
    o.pts += mine.length * 10 - (l.spent[o.id] || 0);
    o.got = l.got[o.id] || [];
    o.usedToday = !!o.week[3];
    var a = o.logs[0], b = BOTTLES[a[0]], nm = b.no + ' ' + b.name;
    o.today = o.usedToday ? a[1] + ' 用過' : '今天還沒用';
    o.todaySub = o.usedToday ? nm + '・10 分鐘' : '上次：' + nm + '・' + a[1];
    o.hName = HS[o.h][0]; o.mm = HS[o.h][1];
    o.meta = (p === 'kid' ? '綁定的小孩' : '帳號本人') + '・機身' + o.hName;
    o.left7 = Math.max(0, 7 - o.streak);
    return o;
  };
  S.redeem = function (i, cost) { var l = dayLog(), id = S.profile(); l.spent[id] = (l.spent[id] || 0) + cost; l.got[id] = (l.got[id] || []).concat(i); wr(LK, l); if (i === 0) S.setCoupon(true); };
  // ---------- 這一次使用：掃到哪一瓶、誰用、有沒有做完 ----------
  S.setBottle = function (i) { wr(RK, { b: i }); };
  S.run = function () { return rd(RK, { b: 0 }); };
  S.startRun = function () { var r = S.run(); wr(RK, { b: r.b, who: S.profile(), id: Date.now() }); };
  S.finishRun = function () {   // 同一次只記一次，重新整理完成頁也不會重複加點
    var r = S.run(); if (!r.id || r.done) return;
    r.done = true; wr(RK, r);
    var d = new Date(), l = dayLog(); l.runs.push({ id: r.id, who: r.who, b: r.b, at: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }); wr(LK, l);
  };
  S.setFeel = function (f) { var r = S.run(), l = dayLog(); l.runs.forEach(function (x) { if (x.id === r.id) x.feel = f; }); wr(LK, l); };
  S.runVals = function () {
    var r = S.run(), P = S.person(r.id ? r.who : undefined), b = BOTTLES[r.b] || BOTTLES[0];
    return { rIni: P.ini, rBg: P.bg, rFg: P.fg, rLabel: P.who + '・' + b.no + ' ' + b.name, rStory: b.name + '：' + ['山裡的一陣風', '由內而外，氣色自來', '金水相生，喉間回甘', '一枕月色，緩緩入眠'][r.b || 0] };
  };
  // 出霧頁用滿時間才會出現「完成」，按下去才算一次（網站版、機器版共用）
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href="Done.html"]'); if (a) S.finishRun(); }, true);
  window.XBS = S;
})();
