/* 岫本 APP：共用動態（放在 <head>，每一頁都載入）
   1. 換頁方向：返回鍵 → 往回滑；底部分頁 → 只淡入；其他 → 往前推入
   2. 底部分頁列的綠色小膠囊（換頁時會滑到新的那一格）
   3. 步驟進度條：剛走到的那一段長出來
   4. 數字（.xb-roll）改變時往上／往下滾
   5. 按住才會結束（.xb-hold）
   6. 加入購物車：商品小圖沿弧線飛進購物車（XB_fly）
*/
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(.16,1,.3,1)';

  // ---------- 1. 換頁方向 ----------
  function dirOf(a) {
    if (a.closest('nav[aria-label="主要分頁"]')) return 'tab';
    // 左上角「‹ 上一頁」：第一個子元素是圖示、在畫面最上面
    var r = a.getBoundingClientRect(), s = document.getElementById('screen');
    var top = s ? (r.top - s.getBoundingClientRect().top) / (s.getBoundingClientRect().height / 844) : r.top;
    if (top < 130 && a.firstElementChild && a.firstElementChild.localName === 'svg') return 'back';
    return 'fwd';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target || /^(https?:|mailto:|tel:|#)/.test(a.getAttribute('href'))) return;
    try { sessionStorage.setItem('xbdir', dirOf(a)); } catch (_) {}
  }, true);
  addEventListener('pagereveal', function (e) {
    var d = 'fwd'; try { d = sessionStorage.getItem('xbdir') || 'fwd'; sessionStorage.removeItem('xbdir'); } catch (_) {}
    if (!e.viewTransition) return;
    document.documentElement.dataset.vt = d;
    e.viewTransition.ready.catch(function () {});
    e.viewTransition.finished.then(function () { delete document.documentElement.dataset.vt; }, function () { delete document.documentElement.dataset.vt; });
  });
  window.XB_dir = function (d) { try { sessionStorage.setItem('xbdir', d); } catch (_) {} };

  // ---------- 2. 底部分頁列：預先載入其他分頁 ----------
  var TABS = ['Home.html', 'Records.html', 'Achieve.html', 'Shop.html', 'Scan.html'];
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('nav.xb-nav a'); if (!a || e.defaultPrevented) return;
    var nav = a.parentNode, href = a.getAttribute('href'), k = [].indexOf.call(nav.querySelectorAll('a'), a);
    if (a.getAttribute('aria-current') === 'page') { e.preventDefault(); return; }
    if (reduce) return;
    e.preventDefault();
    nav.style.setProperty('--k', k);
    nav.querySelectorAll('a').forEach(function (x) { x.classList.toggle('xb-go', x === a); });
    try { sessionStorage.setItem('xbdir', 'tab'); } catch (_) {}
    setTimeout(function () { (window.XB_go || function (h) { location.href = h; })(href); }, 400);
  }, true);
  addEventListener('pageshow', function (e) {   // 「返回」回來時把暫時的位置清掉
    if (!e.persisted) return;
    var nav = document.querySelector('nav.xb-nav'); if (!nav) return;
    nav.style.removeProperty('--k'); nav.querySelectorAll('a.xb-go').forEach(function (x) { x.classList.remove('xb-go'); });
  });
  // 四個分頁先在背景載好；Chrome 會直接預先算好整頁，切換幾乎是瞬間
  function warmTabs() {
    if (!document.querySelector('nav.xb-nav')) return;
    var here = location.pathname.split('/').pop();
    var others = TABS.filter(function (u) { return u !== here; });
    try {
      if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
        var s = document.createElement('script'); s.type = 'speculationrules';
        s.textContent = JSON.stringify({ prerender: [{ source: 'list', urls: others }] }); document.head.appendChild(s);
      } else others.forEach(function (u) { var l = document.createElement('link'); l.rel = 'prefetch'; l.href = u; document.head.appendChild(l); });
    } catch (_) {}
  }

  // ---------- 3. 步驟進度條 ----------
  function steps() {
    var g = document.querySelector('[aria-label^="步驟"]'); if (!g || g.__xb) return; g.__xb = 1;
    var segs = [].slice.call(g.children), last = -1;
    segs.forEach(function (s, i) { if (/79, 102, 68|#4F6644/i.test(s.style.background || s.getAttribute('style'))) last = i; });
    var came = document.documentElement.dataset.vt || 'fwd';
    if (last >= 0 && came !== 'back' && !reduce) segs[last].classList.add('xb-grow');
  }

  // ---------- 4. 數字滾動 ----------
  var nums = new WeakMap();
  function rollAll(root) {
    (root || document).querySelectorAll('.xb-roll').forEach(function (el) {
      var t = el.textContent, old = nums.get(el); nums.set(el, t);
      if (old === undefined || old === t || reduce) return;
      var up = parseFloat(t.replace(/[^\d.-]/g, '')) >= parseFloat(old.replace(/[^\d.-]/g, ''));
      el.animate([{ transform: 'translateY(' + (up ? 10 : -10) + 'px)', opacity: 0, filter: 'blur(2px)' }, { transform: 'none', opacity: 1, filter: 'none' }],
        { duration: 320, easing: EASE });
    });
  }

  // ---------- 5. 按住才會結束（填色是 CSS 的 ::before；這裡只管計時、提示） ----------
  function holds() {
    document.querySelectorAll('.xb-hold').forEach(function (b) {
      if (b.__xb) return; b.__xb = 1;
      var ms = 1200, t = null, t0 = 0;
      function done() {
        t = null; try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(18); } catch (_) {}
        var a = document.createElement('a'); a.href = b.dataset.href; a.style.display = 'none';
        document.body.appendChild(a); a.click();   // 用真的連結點下去：機器版會順便叫機器停
      }
      function tip(msg) {
        var old = document.querySelector('.xb-tip'); if (old) old.remove();
        var r = b.getBoundingClientRect(), s = document.createElement('span'); s.className = 'xb-tip'; s.textContent = msg;
        s.style.left = (r.left + r.width / 2) + 'px'; s.style.bottom = (innerHeight - r.top + 10) + 'px';
        document.body.appendChild(s); setTimeout(function () { s.remove(); }, 1850);
        if (!reduce) b.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 380, easing: EASE });
      }
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); t0 = Date.now(); clearTimeout(t); t = setTimeout(done, ms); });
      function cancel() { if (!t) return; clearTimeout(t); t = null; if (Date.now() - t0 < 350) tip(b.dataset.tip || '按住 1 秒才會結束'); }
      b.addEventListener('pointerup', cancel); b.addEventListener('pointerleave', cancel); b.addEventListener('pointercancel', cancel);
      b.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); b.classList.add('holding'); t0 = Date.now(); t = setTimeout(done, ms); } });
      b.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') { b.classList.remove('holding'); cancel(); } });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
  }

  // ---------- 6. 加入購物車飛過去 ----------
  window.XB_fly = function (fromImg, toEl, done) {
    if (!fromImg || !toEl || reduce) { done && done(); return; }
    var a = fromImg.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    var c = fromImg.cloneNode(); c.className = 'xb-fly'; c.removeAttribute('alt');
    c.style.left = a.left + 'px'; c.style.top = a.top + 'px'; c.style.width = a.width + 'px'; c.style.height = a.height + 'px';
    document.body.appendChild(c);
    var dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), s = Math.min(1, 26 / a.width);
    var lift = Math.min(-80, dy * 0.35 - 90);
    var anim = c.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: 'translate(' + dx * 0.45 + 'px,' + (dy * 0.2 + lift) + 'px) scale(' + (0.6 + s * 0.2) + ') rotate(-8deg)', opacity: 1, offset: 0.45 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ') rotate(4deg)', opacity: 0.2 }
    ], { duration: 640, easing: 'cubic-bezier(.45,0,.2,1)' });
    anim.onfinish = function () { c.remove(); done && done(); };
  };

  // ---------- 每次畫面重畫後補上 ----------
  function tick() { steps(); holds(); rollAll(); }
  setTimeout(warmTabs, 600);
  function boot() {
    var s = document.getElementById('screen'); if (!s) return;
    tick();
    new MutationObserver(function () { tick(); }).observe(s, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
})();
