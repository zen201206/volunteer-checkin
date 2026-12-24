/* 義工報到台　練習版
   前半：在這個網頁裡假裝成系統（名單、報到、斷網都是假的，只在記憶體，重新整理就沒了）。
   後半：任務引導。
   安全：不載入 config.js、攔下所有連到 Apps Script 的連線、不碰手機裡正式報到台的資料。 */
'use strict';
(function () {
  var VERSION = '1.0.0';
  var FAKE = 'https:' + '/' + '/script.google.com/macros/s/PRACTICE/exec';
  window.VC_API = FAKE;

  /* ---------- 和正式的隔開 ---------- */
  var mem = {};
  var memStore = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
    setItem: function (k, v) { mem[k] = String(v); }, removeItem: function (k) { delete mem[k]; }, clear: function () { mem = {}; },
    key: function (i) { return Object.keys(mem)[i] || null; }, get length() { return Object.keys(mem).length; },
  };
  try { Object.defineProperty(window, 'localStorage', { configurable: true, get: function () { return memStore; } }); } catch (e) { /* 舊瀏覽器 */ }
  try { Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register: function () { return Promise.resolve(); } } }); } catch (e) { /* 略過 */ }

  /* ---------- 假的系統 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function day(i) { var d = new Date(Date.now() + i * 86400000); return { date: d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()), label: (d.getMonth() + 1) + '/' + d.getDate() }; }
  function stamp(ms) { var d = new Date(ms || Date.now()); return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  var DAYS = [day(0), day(1), day(2)], MEAL = ['早餐', '午餐', '晚餐'];
  var MEALS = [];
  DAYS.forEach(function (d, i) { MEAL.forEach(function (m) { MEALS.push({ k: d.label + ' ' + m, d: i, m: m }); }); });
  var RAW = [
    ['01', '王小明', '庶務大組', '報名報到', '301', '678'], ['02', '王小美', '庶務大組', '場地佈置', '205', '113'],
    ['03', '林美惠', '香積大組', '備餐', '208', '456'], ['04', '張淑芬', '香積大組', '行堂', '206', '902'],
    ['05', '李建國', '交通大組', '停車引導', '305', '321'], ['06', '黃志強', '交通大組', '遊覽車', '306', '745'],
    ['07', '吳雅婷', '庶務大組', '報名報到', '207', '558'], ['08', '劉俊宏', '影音大組', '攝影', '303', '230'],
    ['09', '蔡佳玲', '影音大組', '音控', '209', '884'], ['10', '許文雄', '庶務大組', '場地佈置', '302', '067'],
    ['11', '鄭麗華', '香積大組', '備餐', '210', '419'], ['12', '謝明哲', '交通大組', '停車引導', '307', '596'],
  ];
  var NO = { '庶務大組': 1, '香積大組': 2, '交通大組': 3, '影音大組': 4 };
  var people = RAW.map(function (r) {
    var g = NO[r[2]] + '_' + r[2] + '_' + r[3];
    return { c: 'TW900000' + r[0], n: r[1], p3: r[5], g: g, B: r[2], F: r[3], d: [0, 1, 2], w: 0, rm: r[4], t: { '姓名': r[1], '組別': g, '寢室號碼': r[4] } };
  });
  function code(n) { return people.filter(function (p) { return p.n === n; })[0].c; }
  var log = [{ uid: 'online-1', c: code('張淑芬'), tm: stamp(Date.now() - 95 * 60000), op: '線上報到' }];
  var meals = {}, tmpNo = 0, offline = false, ver = 1;
  var on = {}; /* 任務引導要聽的事件 */
  function emit(k, v) { if (on[k]) setTimeout(function () { on[k](v); }, 30); }
  function live(c) { return log.filter(function (x) { return x.c === c && !x.gone; })[0]; }
  function byC(c) { return people.filter(function (p) { return p.c === c; })[0]; }

  function serve(p) {
    var a = p.action, me = p.op || '練習';
    if (a === 'info') return { ok: true, name: '練習', visual: '' };
    if (a === 'sync') {
      return { ok: true, version: 'practice', now: stamp(), today: DAYS[0].date,
        config: { name: '報到練習', template: '{{姓名}} 報到成功，寢室 {{寢室號碼}}', listLabel: '', undoMinutes: 10, days: DAYS, status: '', mode: '完整', room: 'rm', meals: MEALS, mealNames: MEAL, cutoffs: [] },
        errors: [], warnings: [], groups: [], people: people.map(function (x) { return Object.assign({}, x, { t: Object.assign({}, x.t) }); }), merged: {},
        checkins: log.filter(function (x) { return !x.gone; }).map(function (x) { return { c: x.c, tm: x.tm, op: x.op }; }), ver: String(ver), logRev: String(ver), logN: log.length };
    }
    if (a === 'checkin') {
      return { ok: true, results: p.items.map(function (it) {
        var x = byC(it.code), old = live(it.code);
        var same = log.filter(function (l) { return l.uid === it.uid; })[0];
        if (same) return { uid: it.uid, status: 'ok', c: same.c, tm: same.tm, op: same.op };
        if (!x) return { uid: it.uid, status: 'notfound', msg: '名單查無 ' + it.code };
        if (old) return { uid: it.uid, status: 'already', c: x.c, n: x.n, tm: old.tm, op: old.op };
        var r = { uid: it.uid, c: x.c, tm: stamp(it.ts), op: me };
        log.push(r); emit('checkin', x);
        return { uid: it.uid, status: 'ok', c: x.c, n: x.n, tm: r.tm, op: me };
      }) };
    }
    if (a === 'walkin') {
      var parts = String(p.group).split('_'), c = 'TMP-' + ('00' + (++tmpNo)).slice(-3);
      var w = { c: c, n: p.name, p3: String(p.phone).replace(/\D/g, '').slice(-3), g: p.group, B: parts[1] || p.group, F: parts[2] || '', d: [], w: 1, t: { '姓名': p.name, '組別': p.group } };
      people.push(w); log.push({ uid: p.uid, c: c, tm: stamp(p.ts), op: me }); emit('walkin', w);
      return { ok: true, status: 'ok', c: c, tm: stamp(p.ts), op: me, person: w };
    }
    if (a === 'undo') {
      var r = log.filter(function (l) { return l.uid === p.uid; })[0];
      if (!r) return { ok: false, code: 'NOT_FOUND', error: '找不到這筆報到紀錄' };
      r.gone = 1; var who = byC(r.c);
      if (who && who.w) people = people.filter(function (x) { return x !== who; });
      emit('undo', who);
      return { ok: true, status: 'revoked', c: r.c };
    }
    if (a === 'meal') {
      var m = byC(p.code) || {}, my = meals[p.code] || {};
      return { ok: true, c: m.c, n: m.n, items: MEALS.map(function (x) { var reg = m.w ? 0 : 1, rep = x.k in my; return { k: x.k, r: reg, v: rep ? my[x.k] : reg, rep: rep, late: false }; }) };
    }
    if (a === 'mealset') {
      var cur = meals[p.code] = meals[p.code] || {}, n = 0, def = (byC(p.code) || {}).w ? 0 : 1;
      Object.keys(p.sel).forEach(function (k) { var v = p.sel[k] ? 1 : 0; if ((k in cur ? cur[k] : def) !== v) { cur[k] = v; n++; } });
      emit('meal', { p: byC(p.code), n: n });
      return { ok: true, c: p.code, changed: n, late: 0 };
    }
    if (a === 'room') {
      var x = byC(p.code); x.rm = p.room; x.t['寢室號碼'] = p.room; emit('room', x);
      return { ok: true, c: x.c, room: p.room };
    }
    return { ok: true };
  }

  var realFetch = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var url = String(u && u.url || u);
    if (url.indexOf('script.google') < 0) return realFetch(u, o);
    /* 任何連到系統的要求都在這裡處理，不會真的送出去 */
    var p = {};
    try { p = JSON.parse(o.body); } catch (e) { /* 略過 */ }
    return new Promise(function (ok, no) {
      setTimeout(function () {
        if (offline && p.action !== 'info' && p.action !== 'log') { emit('blocked', p); no(new TypeError('offline')); return; }
        var t = JSON.stringify(serve(p));
        ok({ ok: true, status: 200, text: function () { return Promise.resolve(t); }, json: function () { return Promise.resolve(JSON.parse(t)); } });
      }, p.action === 'checkin' || p.action === 'walkin' ? 450 : 120);
    });
  };

  /* ---------- 假的相機：畫一張通知單，按「模擬掃描」就讀到 ---------- */
  var cam = { real: false, code: '', name: '', hit: false, timer: 0 };
  var md = navigator.mediaDevices, realGUM = md && md.getUserMedia ? md.getUserMedia.bind(md) : null;
  var NativeBD = window.BarcodeDetector, realDet = null;
  function paint(cv) {
    var g = cv.getContext('2d'), t = Date.now() / 900, dx = Math.sin(t) * 5, dy = Math.cos(t * .8) * 4;
    g.fillStyle = '#6f7f86'; g.fillRect(0, 0, 720, 960);
    g.save(); g.translate(360 + dx, 480 + dy); g.rotate(-.02);
    g.fillStyle = '#fffdf6'; g.fillRect(-250, -170, 500, 340);
    g.fillStyle = '#16221e'; g.textAlign = 'center';
    g.font = '700 26px sans-serif'; g.fillText('義工錄取通知單（練習）', 0, -122);
    g.font = '40px Iansui, sans-serif'; g.fillText(cam.name, 0, -68);
    var x = -180, s = 7;
    while (x < 178) { s = (s * 73 + 41) % 97; var b = 2 + s % 4, sp = 2 + (s >> 2) % 4; g.fillRect(x, -40, b, 120); x += b + sp; }
    g.font = '24px monospace'; g.fillText(cam.code, 0, 118);
    g.restore();
  }
  function fakeStream() {
    var cv = document.createElement('canvas'); cv.width = 720; cv.height = 960;
    if (!cv.captureStream) return Promise.reject(new Error('請按「模擬掃描」'));
    paint(cv);
    clearInterval(cam.timer);
    cam.timer = setInterval(function () { paint(cv); }, 66);
    return Promise.resolve(cv.captureStream(15));
  }
  var gum = function (c) { return cam.real && realGUM ? realGUM(c) : fakeStream(); };
  try { if (md) md.getUserMedia = gum; else Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: gum } }); } catch (e) { /* 略過 */ }
  function realDetector() {
    if (realDet) return realDet;
    var F = { formats: ['qr_code', 'code_128'] };
    if (NativeBD) { realDet = Promise.resolve(new NativeBD(F)); return realDet; }
    realDet = new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = 'https:' + '/' + '/cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/iife/ponyfill.js';
      s.onload = function () { ok(new window.BarcodeDetectionAPI.BarcodeDetector(F)); };
      s.onerror = function () { realDet = null; no(new Error('掃描元件下載失敗')); };
      document.head.appendChild(s);
    });
    return realDet;
  }
  function BD() { /* 報到台會建立一個，之後都用它 */ }
  BD.getSupportedFormats = function () { return Promise.resolve(['qr_code', 'code_128']); };
  BD.prototype.detect = function (img) {
    if (cam.real) return realDetector().then(function (d) { return d.detect(img); });
    if (!cam.hit) return Promise.resolve([]);
    cam.hit = false;
    return Promise.resolve([{ rawValue: cam.code }]);
  };
  window.BarcodeDetector = BD;

  /* =========================================================
   * 任務引導
   * ========================================================= */
  function $(id) { return document.getElementById(id); }
  function seen(id) { var e = $(id); return !!e && !e.hidden; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /** 手機在卡片裡，電腦在畫面下方的「特殊需求」 */
  function moreBtn(k) { return (matchMedia('(min-width: 1000px)').matches ? '#special' : '#cardMore') + ' [data-sp="' + k + '"]'; }
  /** 從現在的畫面，判斷下一步該按哪裡：[要圈起來的東西, 說明] */
  function stepsCheckin(name) {
    var c = code(name);
    if (seen('resultOverlay')) return $('resultState').textContent.indexOf('已送出') >= 0 ? ['#btnResultDone', '按「完成」'] : ['', '看看有沒有成功…'];
    if (seen('cardOverlay')) {
      if ($('cardBody').textContent.indexOf(c) < 0) return ['#cardOverlay .close', '這位不是' + name + '，先關掉'];
      return ['#btnDoCheckin', '核對姓名和組別，再按「報到」'];
    }
    if (document.querySelector('#results [data-code="' + c + '"]')) return ['#results [data-code="' + c + '"]', '點他的名字'];
    return ['#inSearch', '在這裡輸入「' + name + '」'];
  }
  function wrong(name) { return function (p) { if (p.n === name) done(); else say('這位是' + p.n + '，任務是找' + name + '。沒關係，再找一次', 'warn'); }; }

  var T = [
    { t: '用姓名報到', q: '<b>王小明</b>來了，但沒有帶通知單。請用姓名找到他，完成報到。',
      hint: function () { return stepsCheckin('王小明'); }, on: { checkin: wrong('王小明') },
      ok: '看到綠色「到」和「已送出」才算完成。順便把寢室告訴他。' },
    { t: '掃條碼報到', q: '<b>林美惠</b>拿出通知單。請按「掃描條碼」掃她的條碼，完成報到。', scan: '林美惠',
      hint: function () {
        if (seen('scanOverlay')) return ['#pzScan', '按「模擬掃描」'];
        if (seen('cardOverlay') || seen('resultOverlay')) return stepsCheckin('林美惠');
        return ['#btnScan', '按「掃描條碼」'];
      }, on: { checkin: wrong('林美惠') },
      ok: '現場把條碼對準白框就會讀到，不用按按鈕。報到後相機會自動再打開，可以接著掃下一位。' },
    { t: '報錯了，撤銷', q: function () { return last() ? '糟糕，剛才那位其實不是<b>' + esc(last().n) + '</b>。請撤銷這筆報到。' : '先幫任何一位報到，再把這筆報到<b>撤銷</b>。'; },
      hint: function () {
        if (seen('dlgOverlay')) return ['#dlgOk', '按「撤銷」'];
        if (seen('resultOverlay')) return ['#btnResultDone', '按「完成」，回到主畫面'];
        if (last() && !seen('cardOverlay')) return ['#recent [data-undo]', '在「最近報到」按「撤銷」'];
        return last() ? ['#cardOverlay .close', '先關掉這張卡片'] : stepsCheckin('吳雅婷');
      }, on: { undo: function () { done(); } },
      ok: '只能撤銷自己這支手機、10 分鐘內的報到。超過時間請找總管理。' },
    { t: '名單上沒有的人', q: '<b>陳大方</b>說他有報名，但名單上找不到。請現場新增他。<br>手機 0912345678，庶務大組，報名報到組。',
      hint: function () {
        if (seen('resultOverlay')) return ['#btnResultDone', '按「完成」'];
        if (seen('walkinOverlay')) {
          if (!$('wName').value.trim()) return ['#wName', '填姓名'];
          if (!$('wPhone').value.trim()) return ['#wPhone', '填手機'];
          if (!$('wBig').value) return ['[data-for="wBig"]', '選大組'];
          if (!$('wGroup').value) return ['[data-for="wGroup"]', '選功能組'];
          return ['#btnWalkinSubmit', '按「新增並報到」'];
        }
        if (document.querySelector('#results [data-walkin]')) return ['#results [data-walkin]', '找不到人時，按這裡'];
        return ['#inSearch', '先輸入「陳大方」找找看'];
      }, on: { walkin: function () { done(); } },
      ok: '新增後就完成報到了，後台會再確認他的資料。新增之前，先用手機末 3 碼再查一次比較保險。' },
    { t: '已經報到過的人', q: '<b>張淑芬</b>來到櫃台，說她要報到。請查一下她的資料。',
      hint: function () { return stepsCheckin('張淑芬'); },
      poll: function () { return seen('cardOverlay') && $('cardBody').textContent.indexOf('張淑芬') >= 0 && $('cardBody').textContent.indexOf('已經報到過') >= 0; },
      ok: '她稍早已經用自己的手機線上報到了，不用再按。告訴她寢室，請她進場就好。' },
    { t: '網路斷了', q: '會場網路突然<b>斷線</b>。請幫<b>李建國</b>報到，看看會發生什麼。',
      start: function () { offline = true; }, stop: function () { offline = false; },
      hint: function () {
        var r = document.querySelector('#resultState [data-retry]');
        if (cur.back && seen('resultOverlay') && r) return ['#resultState [data-retry]', '按「重試」'];
        if (cur.back && $('btnRetry') && !$('unsentBanner').hidden) return ['#btnRetry', '按「重試」'];
        if (cur.back || seen('resultOverlay')) return ['', '送出中，請稍等…'];
        return stepsCheckin('李建國');
      },
      on: {
        blocked: function (p) {
          if (p.action !== 'checkin' || cur.back) return;
          cur.back = true; offline = false;
          setTimeout(function () { if (state !== 'doing') return; cur.q = '紅色<b>「未」</b>就是<b>還沒有成功</b>。網路恢復了，請按<b>「重試」</b>。'; draw(); }, 700);
        },
        checkin: function (p) { if (cur.back) done(); else wrong('李建國')(p); },
      },
      ok: '紅色「未」＝沒有成功。移到訊號好的地方按「重試」，成功之前不要關掉網頁。' },
    { extra: 1, t: '修改用餐', q: '<b>黃志強</b>今天不吃晚餐。請把他今天的晚餐改成不用。',
      hint: function () {
        if (seen('mealOverlay')) {
          var b = document.querySelectorAll('#mealBody .mc')[2];
          return b && b.getAttribute('aria-pressed') === 'true' ? ['#mealBody .mc:nth-of-type(1)', '點今天的「晚餐」', b] : ['#btnMealSubmit', '按「送出用餐」'];
        }
        if (seen('cardOverlay') && $('cardBody').textContent.indexOf('黃志強') >= 0) return [moreBtn('meal'), '按「修改用餐」'];
        return stepsCheckin('黃志強');
      }, on: { meal: function (x) { if (x.p.n !== '黃志強') say('這位是' + x.p.n + '，請改黃志強的', 'warn'); else if ((meals[x.p.c] || {})[MEALS[2].k] === 0) done(); else say('再看一下：要改的是今天的晚餐', 'warn'); } },
      ok: '用餐可以重複修改，以最後一次為準。還沒報到的人也能改。' },
    { extra: 1, t: '換寢室', q: '<b>許文雄</b>要從 302 換到 <b>305</b> 寢室。請幫他更換。',
      hint: function () {
        if (seen('roomOverlay')) return $('rNew').value.trim() === '305' ? ['#btnRoomSubmit', '按「更換寢室」'] : ['#rNew', '輸入 305'];
        if (seen('cardOverlay') && $('cardBody').textContent.indexOf('許文雄') >= 0) return [moreBtn('room'), '按「換寢室」'];
        return stepsCheckin('許文雄');
      }, on: { room: function (x) { if (x.n === '許文雄' && x.rm === '305') done(); else say('是許文雄要換到 305，再試一次', 'warn'); } },
      ok: '名單會直接更新，其他手機也會看到新的寢室。' },
  ];
  var MAIN = T.filter(function (x) { return !x.extra; }).length;
  var at = -1, cur = null, state = 'intro', ring = null, helping = false, passed = {};
  function last() {
    for (var i = log.length - 1; i >= 0; i--) if (!log[i].gone && log[i].uid !== 'online-1' && byC(log[i].c)) return byC(log[i].c);
    return null;
  }

  function start(i) {
    if (cur && cur.stop) cur.stop();
    at = i; state = 'doing'; helping = false; setRing(null); note = '';
    cur = Object.assign({}, T[i]);
    if (typeof cur.q === 'function') cur.q = cur.q();
    on = cur.on || {};
    var who = cur.scan || '吳雅婷'; cam.name = who; cam.code = code(who); cam.real = false;
    if (cur.start) cur.start();
    closeAll(function () { window.scrollTo(0, 0); });
    draw();
  }
  function done() {
    if (state !== 'doing') return;
    state = 'done'; passed[at] = 1; on = {}; note = ''; helping = false; setRing(null);
    if (cur.stop) cur.stop();
    draw();
  }
  function next() {
    if (at + 1 < MAIN) start(at + 1);
    else finish();
  }
  function free() { state = 'free'; cur = null; on = {}; offline = false; helping = false; setRing(null); hidePage(); closeAll(); draw(); }

  /* 把打開的面板都關掉，回到主畫面 */
  function closeAll(then, n) {
    n = n || 0;
    var b = seen('dlgOverlay') ? $('dlgCancel') : seen('scanOverlay') ? $('btnScanClose') : null;
    if (!b) ['mealOverlay', 'roomOverlay', 'walkinOverlay', 'statsOverlay', 'cardOverlay'].some(function (id) { if (seen(id)) { b = $(id).querySelector('[data-close]'); return true; } return false; });
    if (!b && seen('resultOverlay')) b = $('btnResultDone');
    if (b && n < 8) { b.click(); setTimeout(function () { closeAll(then, n + 1); }, 90); return; }
    if ($('inSearch') && $('inSearch').value) $('btnClear').click();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (then) then();
  }

  var note = '', noteType = '';
  function say(t, type) { note = t; noteType = type || ''; draw(); }

  function draw() {
    var el = $('pzBar'); if (!el) return;
    el.className = state === 'done' ? 'ok' : '';
    if (state === 'intro' || state === 'end') { el.hidden = true; fit(); return; }
    el.hidden = false;
    if (state === 'free') {
      el.innerHTML = '<div class="pz1"><b class="pztag">練習</b><span class="pzt">自己隨意試，不會影響真正的資料</span><button class="pzb" data-pz="menu">回任務</button></div>';
      fit(); return;
    }
    var dots = '';
    for (var i = 0; i < MAIN; i++) dots += '<i class="' + (passed[i] ? 'y' : '') + (i === at ? ' n' : '') + '"></i>';
    el.innerHTML = '<div class="pz1"><b class="pztag">練習</b><span class="pzt">' + (cur.extra ? '選做　' : '') + esc(cur.t) + '</span><span class="pzd" aria-label="第 ' + (at + 1) + ' 項，共 ' + MAIN + ' 項">' + (cur.extra ? '' : dots) + '</span></div>' +
      (state === 'done'
        ? '<div class="pzq"><b>✓ 做對了！</b>' + cur.ok + '</div><div class="pz2"><button class="pzb main" data-pz="next">' + (cur.extra ? '完成' : at + 1 < MAIN ? '下一個任務' : '看結果') + '</button></div>'
        : '<div class="pzq" aria-live="polite">' + (cur.q || '') + '</div>' + (note ? '<div class="pzn ' + noteType + '">' + esc(note) + '</div>' : '') +
          '<div class="pz2"><button class="pzb" data-pz="hint">' + (helping ? '提示中…' : '提示') + '</button><button class="pzlink" data-pz="skip">跳過</button></div>');
    fit();
  }
  /** 引導列的高度會變，讓下面的畫面跟著讓位 */
  function fit() { var el = $('pzBar'); document.documentElement.style.setProperty('--pz', (el && !el.hidden ? el.offsetHeight : 0) + 'px'); }

  function setRing(el) {
    if (ring === el) return;
    if (ring) ring.classList.remove('pzring');
    ring = el;
    if (ring) {
      ring.classList.add('pzring');
      var r = ring.getBoundingClientRect(), top = $('pzBar').offsetHeight;
      if (r.top < top || r.bottom > innerHeight) ring.scrollIntoView({ block: 'center' });
    }
  }
  function tick() {
    if (window.__vc) window.__vc.idle(0); /* 練習不會因為閒置被登出 */
    if (state !== 'doing') return;
    if (cur.poll && cur.poll()) { done(); return; }
    if (!helping) return;
    var h = cur.hint(), el = h[2] || (h[0] ? document.querySelector(h[0]) : null);
    setRing(el);
    if (note !== h[1]) say(h[1]);
  }

  /* ---------- 開始頁、結束頁 ---------- */
  function page(html) { var p = $('pzPage'); p.innerHTML = '<div class="pzin">' + html + '</div>'; p.hidden = false; p.scrollTop = 0; document.body.classList.add('pzlock'); }
  function hidePage() { $('pzPage').hidden = true; document.body.classList.remove('pzlock'); }
  function intro() {
    state = 'intro'; draw();
    page('<h1>報到台練習</h1><p class="pzlead">這是練習，名單都是假的。<br><b>怎麼按都不會影響真正的資料。</b></p>' +
      '<ol>' + T.slice(0, MAIN).map(function (x) { return '<li>' + esc(x.t) + '</li>'; }).join('') + '</ol>' +
      '<button class="pzgo" data-pz="go">開始練習</button><button class="pzlink big" data-pz="free">不看任務，自己隨意試</button>' +
      '<p class="pzfoot">正式報到時，要用幹部給你的連結，並輸入姓名和通行碼。　v' + VERSION + '</p>');
  }
  function finish() {
    state = 'end'; cur = null; on = {}; offline = false; helping = false; setRing(null); closeAll(); draw();
    var all = true, i;
    for (i = 0; i < MAIN; i++) if (!passed[i]) all = false;
    page('<div class="pzstamp" aria-hidden="true">' + (all ? '好' : '練') + '</div><h1>' + (all ? '你已經準備好了' : '還有任務沒做完') + '</h1>' +
      (all ? '<p class="pzlead">現場只要記得三件事：</p><ul><li>按「報到」前，先核對姓名和組別</li><li>綠色「到」才算完成，紅色「未」要按「重試」</li><li>名單上找不到的人，用「現場新增」</li></ul>'
        : '<p class="pzlead">點一下就能補做：</p>') +
      '<div class="pzlist">' + T.map(function (x, k) { return (k === MAIN ? '<p>特殊需求櫃台選做</p>' : '') + (all && !x.extra ? '' : '<button data-pz="to" data-i="' + k + '">' + (passed[k] ? '<b>✓</b>' : '') + esc(x.t) + '</button>'); }).join('') + '</div>' +
      '<button class="pzgo" data-pz="free">自己隨意試</button><button class="pzlink big" data-pz="again">從頭再練一次</button>');
  }

  var CSS = ':root { --acc: #2d6176; --bg: #e4ebee; --soft: #dbe6ea; --pz: 0px; }' +
    '.adminlink, #mLink, #mLogout, .practice-link { display: none !important; } body { padding-top: var(--pz); }' +
    'header.top { top: var(--pz) !important; } .overlay, .scanbox { top: var(--pz) !important; } .sheet { max-height: calc(100vh - var(--pz) - 8px) !important; max-height: calc(100dvh - var(--pz) - 8px) !important; }' +
    '@media (min-width: 1000px) { #viewMain { min-height: calc(100vh - var(--pz)) !important; } #cardOverlay .sheet, #resultOverlay .sheet { max-height: none !important; } }' +
    '.pzlock { overflow: hidden; }' +
    '#pzBar { position: fixed; left: 0; right: 0; top: 0; z-index: 90; background: #fff6dc; color: #2f2600; border-bottom: 3px solid #f5b452; padding: calc(8px + env(safe-area-inset-top)) 14px 9px; font-size: 17px; line-height: 1.5; box-shadow: 0 6px 18px rgba(22,34,30,.18); }' +
    '#pzBar.ok { background: #d6e9dc; border-color: #1d6440; color: #12301f; } #pzBar[hidden] { display: none; }' +
    '#pzBar > div { max-width: 760px; margin: 0 auto; } .pz1 { display: flex; align-items: center; gap: 8px; } .pztag { flex: none; background: #774f00; color: #fff; border-radius: 6px; padding: 1px 8px; font-size: 14px; } .ok .pztag { background: #1d6440; }' +
    '.pzt { flex: 1; min-width: 0; font-weight: 700; font-size: 16px; } .pzd { display: flex; gap: 5px; } .pzd i { width: 9px; height: 9px; border-radius: 50%; border: 2px solid #8a682b; } .pzd i.y { background: #1d6440; border-color: #1d6440; } .pzd i.n:not(.y) { background: #f5b452; }' +
    '.pzq { margin-top: 4px !important; } .pzn { margin-top: 4px !important; font-weight: 700; color: #1d4a5c; } .pzn.warn { color: #a02a2a; } .pzn:not(.warn)::before { content: "👉 "; }' +
    '.pz2 { display: flex; align-items: center; gap: 14px; margin-top: 7px !important; } .pzb { height: 44px; padding: 0 20px; border-radius: 12px; border: 2px solid #774f00; background: #fff; color: #774f00; font-size: 17px; font-weight: 700; } .pz1 .pzb { height: 40px; padding: 0 14px; font-size: 16px; }' +
    '.pzb.main { flex: 1; background: #1d6440; border-color: #1d6440; color: #fff; } .pzlink { min-height: 44px; padding: 0 8px; border: 0; background: none; color: inherit; text-decoration: underline; text-underline-offset: 3px; font-size: 16px; } .pzlink.big { display: block; margin: 8px auto 0; font-size: 18px; }' +
    '.pzring { outline: 4px solid #f08a00 !important; outline-offset: 3px; animation: pzp 1.1s infinite alternate; border-radius: 12px; } @keyframes pzp { to { outline-offset: 7px; outline-color: #ffc163; } }' +
    '#pzPage { position: fixed; inset: 0; z-index: 95; overflow: auto; background: #e4ebee; color: #16221e; font-size: 18px; line-height: 1.6; } #pzPage[hidden] { display: none; }' +
    '.pzin { max-width: 460px; margin: 0 auto; padding: calc(26px + env(safe-area-inset-top)) 22px 30px; } .pzin h1 { margin: 0 0 6px; font: 400 38px/1.25 var(--f-title); color: #2d6176; } .pzlead { margin: 0 0 12px; } .pzin ol, .pzin ul { margin: 0 0 18px; padding: 14px 16px 14px 40px; background: #fbfcfa; border: 1px solid #c3cfc8; border-radius: 16px; } .pzin li { padding: 3px 0; }' +
    '.pzgo { display: block; width: 100%; height: 60px; border: 0; border-radius: 16px; background: #2d6176; color: #fff; font-size: 21px; font-weight: 700; } .pzfoot { margin: 14px 0 0; font-size: 15px; color: #45534e; }' +
    '.pzstamp { width: 84px; height: 84px; display: grid; place-items: center; border-radius: 16px; background: #1d6440; color: #fff; font: 52px/1 var(--f-title); transform: rotate(-5deg); margin: 4px 0 14px; box-shadow: inset 0 0 0 4px #1d6440, inset 0 0 0 6px rgba(255,255,255,.9); }' +
    '.pzlist { margin-bottom: 18px; } .pzlist p { margin: 0 0 6px; } .pzlist button { display: block; width: 100%; min-height: 50px; margin-bottom: 8px; padding: 0 16px; text-align: left; border: 1px solid #9fb0a8; border-radius: 12px; background: #fbfcfa; color: inherit; font-size: 18px; } .pzlist b { color: #1d6440; margin-right: 8px; }' +
    '#pzScan { background: #f5b452; border-color: #f5b452; color: #16221e; } #pzReal { display: block; margin: 10px auto 0; color: #dfe8e3; } @media (prefers-reduced-motion: reduce) { .pzring { animation: none; } }';

  document.addEventListener('DOMContentLoaded', function () {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    document.title = '報到練習';
    var bar = document.createElement('div'); bar.id = 'pzBar'; bar.hidden = true; document.body.appendChild(bar);
    var pg = document.createElement('div'); pg.id = 'pzPage'; document.body.appendChild(pg);
    /* 相機畫面加「模擬掃描」 */
    var acts = document.querySelector('#scanOverlay .bar .actions'), b = document.createElement('button');
    b.id = 'pzScan'; b.className = 'btn'; b.textContent = '模擬掃描'; acts.appendChild(b);
    b.onclick = function () { cam.hit = true; };
    if (realGUM) {
      var rl = document.createElement('button'); rl.id = 'pzReal'; rl.className = 'pzlink'; rl.textContent = '改用真的相機'; acts.parentNode.appendChild(rl);
      rl.onclick = function () { var r = !cam.real; $('btnScanClose').click(); setTimeout(function () { cam.real = r; rl.textContent = r ? '改回模擬掃描' : '改用真的相機'; b.hidden = r; $('btnScan').click(); }, 200); };
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(bar);
    window.addEventListener('resize', fit);
    document.addEventListener('click', function (e) {
      var x = e.target.closest && e.target.closest('[data-pz]'); if (!x) return;
      var k = x.getAttribute('data-pz');
      if (k === 'go') { hidePage(); start(0); }
      else if (k === 'to') { hidePage(); start(Number(x.getAttribute('data-i'))); }
      else if (k === 'free') free();
      else if (k === 'again') location.reload();
      else if (k === 'menu') finish();
      else if (k === 'hint') { helping = !helping; note = ''; if (!helping) setRing(null); draw(); tick(); }
      else if (k === 'skip') { if (cur.extra) finish(); else next(); }
      else if (k === 'next') { if (cur.extra) finish(); else next(); }
    });
    /* 直接登入，不用通行碼 */
    $('inOp').value = '練習'; $('inPass').value = 'practice'; $('btnLogin').click();
    intro();
    setInterval(tick, 250);
  });
})();
