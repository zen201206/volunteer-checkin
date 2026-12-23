/* 義工報到系統 v2　統一樣式的下拉選單（報到台、線上報到、後台共用）
   把網頁上的 <select> 換成同色系的按鈕和清單：電腦是下拉清單，手機從畫面下方滑出。
   原本的 <select> 還在（只是看不到），程式照常讀寫它的值；這個檔案沒載入時，就用系統的選單。 */
(function () {
  'use strict';
  if (!window.MutationObserver || window.__vcSelect) return;
  window.__vcSelect = true;
  var css = '.ssw{display:block;position:relative;min-width:0}.ssw[hidden]{display:none!important}' +
    '.ssw>select{position:absolute!important;left:0;bottom:0;width:1px!important;height:1px!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;opacity:0;pointer-events:none}' +
    '.ssb{display:flex!important;align-items:center;gap:8px;text-align:left;font-weight:inherit;cursor:pointer}.ssb:disabled{cursor:default}' +
    '.ssb>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ssb>svg{flex:none}.ssb.none>span{color:#5c6a65}' +
    '.ssk{position:fixed;inset:0;z-index:100;background:rgba(22,34,30,.5)}' +
    '.ssp{position:fixed;z-index:101;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;padding:6px;background:var(--card,#fbfcfa);color:var(--ink,#16221e);border:1px solid #9fb0a8;border-radius:12px;box-shadow:0 16px 38px -12px rgba(22,34,30,.55);font-family:var(--f-body,sans-serif);font-size:17px;line-height:1.4;outline:none}' +
    '.ssp h4{margin:0;padding:8px 12px 10px;font-family:var(--f-title,serif);font-weight:400;font-size:24px}' +
    '.sso{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:42px;padding:7px 12px;border-radius:8px;cursor:pointer;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.sso.at{background:var(--soft,#dfe8e3)}.sso[aria-selected=true]{font-weight:700;color:var(--acc,#1d564f)}.sso.dis{opacity:.5;cursor:default}.sso svg{flex:none}' +
    '.ssp.sheet2{left:0;right:0;bottom:0;max-height:76vh;padding:14px 10px calc(16px + env(safe-area-inset-bottom));border:0;border-radius:20px 20px 0 0;animation:ssUp .18s ease-out}.ssp.sheet2 .sso{min-height:54px;font-size:19px}' +
    '@keyframes ssUp{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){.ssp.sheet2{animation:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var ARROW = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';
  var TICK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 7"/></svg>';
  var P = HTMLSelectElement.prototype, dv = Object.getOwnPropertyDescriptor(P, 'value'), di = Object.getOwnPropertyDescriptor(P, 'selectedIndex');
  var cur = null, seq = 0;

  function name(sel) {
    var t = sel.getAttribute('aria-label');
    if (!t && sel.id) { var l = document.querySelector('label[for="' + sel.id + '"]'); t = l && l.textContent; }
    return String(t || '請選擇').replace(/[（(]?必填[）)]?/g, '').trim();
  }
  function enhance(sel) {
    if (sel.__ss || sel.multiple || sel.hasAttribute('data-native')) return;
    var w = document.createElement('span'), b = document.createElement('button');
    w.className = 'ssw'; b.type = 'button'; b.className = 'ssb ' + sel.className;
    b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<span></span>' + ARROW;
    if (sel.id) b.setAttribute('data-for', sel.id);
    sel.parentNode.insertBefore(w, sel); w.appendChild(b); w.appendChild(sel);
    sel.tabIndex = -1;
    var sync = function () {
      var o = sel.options[di.get.call(sel)];
      b.firstChild.textContent = o ? o.textContent.trim() : '';
      b.classList.toggle('none', !o || o.value === '');
      b.disabled = sel.disabled; w.hidden = sel.hidden;
      b.setAttribute('aria-label', name(sel) + '：' + b.firstChild.textContent);
    };
    sel.__ss = { b: b, sync: sync };
    Object.defineProperty(sel, 'value', { configurable: true, get: function () { return dv.get.call(sel); }, set: function (v) { dv.set.call(sel, v); sync(); } });
    Object.defineProperty(sel, 'selectedIndex', { configurable: true, get: function () { return di.get.call(sel); }, set: function (v) { di.set.call(sel, v); sync(); } });
    sel.focus = function (o) { b.focus(o); };
    sel.addEventListener('focus', function () { b.focus(); });
    sel.addEventListener('change', sync);
    new MutationObserver(sync).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'selected', 'aria-label'] });
    b.addEventListener('click', function (e) { e.preventDefault(); if (cur && cur.sel === sel) close(true); else open(sel); });
    b.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(sel); } });
    sync();
  }
  function close(back) {
    if (!cur) return;
    var c = cur; cur = null;
    c.box.remove(); if (c.back) c.back.remove();
    c.sel.__ss.b.setAttribute('aria-expanded', 'false');
    if (back && document.contains(c.sel)) c.sel.__ss.b.focus({ preventScroll: true });
  }
  function open(sel) {
    close(false);
    if (sel.disabled || !Array.prototype.some.call(sel.options, function (o) { return o.value !== '' || !/^請選/.test(o.textContent); })) return;
    var b = sel.__ss.b, phone = window.matchMedia('(max-width: 820px)').matches, box = document.createElement('div'), id = 'ss' + (++seq);
    box.className = 'ssp' + (phone ? ' sheet2' : ''); box.tabIndex = -1; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', name(sel));
    if (phone) { var h = document.createElement('h4'); h.textContent = name(sel); box.appendChild(h); }
    var at = 0, n = 0;
    Array.prototype.forEach.call(sel.options, function (o, i) {
      if (o.value === '' && /^請選/.test(o.textContent)) return; /* 「請選擇」只是提示，不列出來 */
      if (i === sel.selectedIndex) at = n;
      n++;
      var d = document.createElement('div');
      d.className = 'sso' + (o.disabled ? ' dis' : ''); d.id = id + '_' + i; d.setAttribute('role', 'option'); d.setAttribute('aria-selected', String(i === sel.selectedIndex)); d.setAttribute('data-i', i);
      var t = document.createElement('span'); t.textContent = o.textContent; d.appendChild(t);
      if (i === sel.selectedIndex) d.insertAdjacentHTML('beforeend', TICK);
      box.appendChild(d);
    });
    cur = { sel: sel, box: box, at: at, back: null };
    if (phone) { cur.back = document.createElement('div'); cur.back.className = 'ssk'; cur.back.addEventListener('click', function () { close(true); }); document.body.appendChild(cur.back); }
    document.body.appendChild(box);
    if (!phone) {
      var r = (b.closest('.evbox') || b).getBoundingClientRect(), below = innerHeight - r.bottom - 14, above = r.top - 14, want = Math.min(380, box.scrollHeight + 2), up = below < Math.min(want, 220) && above > below;
      box.style.minWidth = r.width + 'px'; box.style.maxWidth = Math.max(r.width, Math.min(460, innerWidth - 24)) + 'px'; box.style.maxHeight = Math.max(120, Math.min(380, up ? above : below)) + 'px';
      if (up) box.style.bottom = (innerHeight - r.top + 6) + 'px'; else box.style.top = (r.bottom + 6) + 'px';
      box.style.left = Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8)) + 'px';
    }
    b.setAttribute('aria-expanded', 'true');
    mark(cur.at); box.focus({ preventScroll: true });
    box.addEventListener('click', function (e) { var d = e.target.closest('.sso'); if (d) pick(+d.getAttribute('data-i')); });
    box.addEventListener('mousemove', function (e) { var d = e.target.closest('.sso'); var j = d && cur ? Array.prototype.indexOf.call(cur.box.querySelectorAll('.sso'), d) : -1; if (j >= 0 && j !== cur.at) mark(j, true); });
    box.addEventListener('keydown', key);
  }
  function mark(i, quiet) {
    var all = cur.box.querySelectorAll('.sso');
    if (all[cur.at]) all[cur.at].classList.remove('at');
    cur.at = Math.max(0, Math.min(all.length - 1, i));
    all[cur.at].classList.add('at'); cur.box.setAttribute('aria-activedescendant', all[cur.at].id);
    if (!quiet) all[cur.at].scrollIntoView({ block: 'nearest' });
  }
  function pick(i) {
    var sel = cur.sel, o = sel.options[i], was = sel.selectedIndex;
    if (!o || o.disabled) return;
    close(true);
    if (i === was) return;
    sel.selectedIndex = i;
    sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function key(e) {
    var k = e.key;
    e.stopPropagation();
    if (k === 'ArrowDown') mark(cur.at + 1); else if (k === 'ArrowUp') mark(cur.at - 1); else if (k === 'Home') mark(0); else if (k === 'End') mark(1e6);
    else if (k === 'Enter' || k === ' ') pick(+cur.box.querySelectorAll('.sso')[cur.at].getAttribute('data-i')); else if (k === 'Escape' || k === 'Tab') close(true);
    else if (k.length === 1) { var o = cur.box.querySelectorAll('.sso'), n = o.length; for (var j = 1; j <= n; j++) { var x = (cur.at + j) % n; if (o[x].textContent.trim().toLowerCase().indexOf(k.toLowerCase()) === 0) { mark(x); break; } } return; }
    else return;
    e.preventDefault();
  }
  document.addEventListener('pointerdown', function (e) { if (cur && !cur.back && !cur.box.contains(e.target) && !cur.sel.__ss.b.contains(e.target)) close(false); }, true);
  window.addEventListener('scroll', function (e) { if (cur && !cur.back && e.target !== cur.box) close(false); }, true);
  window.addEventListener('popstate', function () { if (cur) close(false); });
  window.addEventListener('resize', function () { if (cur && !cur.back) close(false); });
  function scan(n) { if (n.nodeType !== 1) return; if (n.tagName === 'SELECT') enhance(n); else Array.prototype.forEach.call(n.querySelectorAll('select'), enhance); }
  new MutationObserver(function (l) {
    l.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (document.contains(n)) scan(n); }); });
    if (cur && !document.contains(cur.sel)) close(false);
  }).observe(document.documentElement, { childList: true, subtree: true });
  scan(document.documentElement);
})();
