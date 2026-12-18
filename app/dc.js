// Minimal runtime for the 岫本 APP screens: {{ holes }}, <sc-for>, <sc-if>, DCLogic components.
(function () {
  class DCLogic {
    constructor(p) { this.props = p || {}; this.state = {}; }
    setState(o) {
      Object.assign(this.state, typeof o === 'function' ? o(this.state, this.props) : o);
      if (!this.__q) { this.__q = true; queueMicrotask(() => { this.__q = false; this.__render && this.__render(); }); }
    }
  }
  window.DCLogic = DCLogic;
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g, ONE = /^\{\{\s*([^}]+?)\s*\}\}$/;
  function get(scope, path) {
    if (path === 'true') return true; if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    let v = scope; for (const k of path.split('.')) { if (v == null) return undefined; v = v[k]; } return v;
  }
  const str = v => v == null || v === false ? '' : String(v);
  const EV = { onclick: 'click', oninput: 'input', onchange: 'change', onpointerdown: 'pointerdown', onpointerup: 'pointerup', onkeydown: 'keydown' };
  function build(node, scope, out) {
    if (node.nodeType === 3) { out.push({ t: 3, v: node.nodeValue.replace(HOLE, (_, p) => str(get(scope, p))) }); return; }
    if (node.nodeType !== 1) return;
    const tag = node.localName;
    if (tag === 'sc-for') {
      const list = get(scope, node.getAttribute('list').match(ONE)[1]) || [], as = node.getAttribute('as');
      list.forEach((it, i) => { const s = Object.create(scope); s[as] = it; s.index = i; node.childNodes.forEach(c => build(c, s, out)); });
      return;
    }
    if (tag === 'sc-if') { if (get(scope, node.getAttribute('value').match(ONE)[1])) node.childNodes.forEach(c => build(c, scope, out)); return; }
    const v = { t: 1, tag, ns: node.namespaceURI, a: {}, h: {}, c: [] };
    for (const at of node.attributes) {
      const n = at.name; if (n.startsWith('hint-')) continue;
      const m = at.value.match(ONE);
      if (EV[n.toLowerCase()]) { if (m) v.h[EV[n.toLowerCase()]] = get(scope, m[1]); continue; }
      if (m) { const x = get(scope, m[1]); if (x === false || x == null) continue; v.a[n] = x === true ? '' : String(x); }
      else v.a[n] = at.value.replace(HOLE, (_, p) => str(get(scope, p)));
    }
    (node.content || node).childNodes.forEach(c => build(c, scope, v.c));
    out.push(v);
  }
  function create(v) {
    if (v.t === 3) return document.createTextNode(v.v);
    const el = document.createElementNS(v.ns, v.tag);
    patch(el, v); return el;
  }
  function patch(el, v) {
    for (const n of Array.from(el.attributes)) if (!(n.name in v.a)) el.removeAttribute(n.name);
    for (const n in v.a) if (el.getAttribute(n) !== v.a[n]) el.setAttribute(n, v.a[n]);
    if (v.tag === 'input') {
      if ('value' in v.a && el.value !== v.a.value) el.value = v.a.value;
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = 'checked' in v.a;
    }
    el.__h = el.__h || {};
    for (const t in v.h) if (!(t in el.__h)) el.addEventListener(t, e => { const f = el.__h[t]; if (typeof f === 'function') f(e); });
    for (const t in el.__h) if (!(t in v.h)) el.__h[t] = null;
    Object.assign(el.__h, v.h);
    morph(el, v.c);
  }
  function morph(parent, vs) {
    const kids = Array.from(parent.childNodes);
    const same = (k, v) => k && (v.t === 3 ? k.nodeType === 3 : k.nodeType === 1 && k.localName === v.tag && k.namespaceURI === v.ns && (k.id || '') === (v.a.id || ''));
    vs.forEach((v, i) => {
      if (v.t === 1 && v.a.id && !same(kids[i], v)) { // elements with an id keep their node (e.g. live <video>)
        const j = kids.findIndex((k, n) => n > i && same(k, v));
        if (j > 0) { parent.insertBefore(kids[j], kids[i] || null); kids.splice(i, 0, kids.splice(j, 1)[0]); }
      }
      const k = kids[i];
      if (k && v.t === 3 && k.nodeType === 3) { if (k.nodeValue !== v.v) k.nodeValue = v.v; }
      else if (k && v.t === 1 && k.nodeType === 1 && k.localName === v.tag && k.namespaceURI === v.ns) patch(k, v);
      else { const n = create(v); k ? parent.replaceChild(n, k) : parent.appendChild(n); }
    });
    for (let i = vs.length; i < kids.length; i++) parent.removeChild(kids[i]);
  }
  window.dcMount = function (Comp, props) {
    const tpl = document.getElementById('tpl').content, host = document.getElementById('screen');
    const q = new URLSearchParams(location.search); for (const [k, val] of q) props[k] = val;
    const c = new Comp(props);
    c.__render = () => { const out = []; const vals = c.renderVals ? c.renderVals() : {}; tpl.childNodes.forEach(n => build(n, vals, out)); morph(host, out); };
    c.__render(); c.componentDidMount && c.componentDidMount();
    addEventListener('pagehide', () => c.componentWillUnmount && c.componentWillUnmount());
  };

  // when shown inside the product website: tell it which screen is open, pass scrolling through
  if (window.parent !== window) {
    addEventListener('DOMContentLoaded', () => { try { parent.postMessage({ xiuben: 'page', page: location.pathname.split('/').pop() || 'index.html' }, '*'); } catch (e) {} });
    addEventListener('wheel', e => {
      for (let n = e.target; n && n !== document.body; n = n.parentElement) { const cs = n.nodeType === 1 && getComputedStyle(n); if (cs && /auto|scroll/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 2) { const atEnd = e.deltaY > 0 ? n.scrollTop + n.clientHeight >= n.scrollHeight - 1 : n.scrollTop <= 0; if (!atEnd) return; } }
      try { parent.postMessage({ xiuben: 'wheel', deltaY: e.deltaY, deltaX: e.deltaX, deltaMode: e.deltaMode }, '*'); } catch (err) {}
    }, { passive: true });
  }
  // 電腦或產品網站裡：390×844 等比縮放。手機直接開：填滿整個螢幕，版面會跟著變寬或變高，不留黑邊；
  // 在瀏覽器裡再收掉上面 40px（假狀態列的位置）和下面 10px（假 Home 橫條）。
  let lastW = 0;
  function fit() {
    const el = document.getElementById('screen'), root = document.documentElement, iw = innerWidth;
    let ih = innerHeight;
    const app0 = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    // iPhone 加到主畫面開啟時，innerHeight 和網頁本身的高度（html 100%）都會少算狀態列那一段，底下多一條黑邊：
    // 直立時改用整個螢幕高度，並把 html／body 也撐到這個高度（不然超出的部分會被裁掉）
    if (app0 && iw < screen.height && Math.abs(screen.width - iw) < 2) ih = Math.max(ih, screen.height, window.visualViewport ? visualViewport.height : 0);
    if (app0 && document.body) { root.style.height = document.body.style.height = ih + "px"; }
    const typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (typing && iw === lastW) return;   // 鍵盤彈出來時不要重排
    lastW = iw;
    const phone = window.parent === window && iw <= 560 && iw < ih * .8;
    const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    const top = phone && !app ? 40 : 0, bot = phone && !app ? 10 : 0;
    const s = Math.min(iw / 390, ih / (844 - top - bot));
    const W = phone ? iw / s : 390, H = phone ? ih / s + top + bot : 844;
    root.classList.toggle('xb-phone', phone);
    root.style.setProperty('--xb-w', W + 'px'); root.style.setProperty('--xb-h', H + 'px');
    el.style.width = W + 'px'; el.style.height = H + 'px';
    el.style.transform = 'scale(' + s + ')';
    el.style.left = (iw - W * s) / 2 + 'px'; el.style.top = (phone ? -top * s : (ih - 844 * s) / 2) + 'px';
  }
  addEventListener('resize', fit); addEventListener('DOMContentLoaded', fit);
  // iPhone 主畫面 APP 剛打開時尺寸常常晚一點才正確、而且不會通知：開啟後和回到前景時多算幾次
  const refit = () => { lastW = 0; fit(); };
  addEventListener('load', refit); addEventListener('pageshow', refit); addEventListener('orientationchange', () => setTimeout(refit, 300));
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (!/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) refit(); });
  setTimeout(refit, 400); setTimeout(refit, 1200);
})();
