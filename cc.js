/* Claude Code 一人公司系列（cc0～cc10、cc-progress）共用互動　UI 2.3
   - 三欄版面：左「課程目錄」（含完成 ✓）、中正文、右「本課目錄」（跟著閱讀位置）
   - 成果驗收直接打勾，和學習進度頁共用 localStorage「cc-progress」
   - 關係圖、導覽列縮小、範本「複製」按鈕、觀念小測驗、列印時展開收合框
   課程清單來自 cc-data.js（window.CC_LESSONS，由產生器輸出）。
   亮暗主題、詳解彈窗、鍵盤無障礙由 theme.js 負責。 */
(function () {
  var ROOT = document.documentElement;
  var LESSONS = window.CC_LESSONS || [];
  var KEY = 'cc-progress', RKEY = 'cc-progress-route';
  var page = (location.pathname.split('/').pop() || '').toLowerCase();
  var lessonNo = /^cc(\d+)\.html$/.test(page) ? +RegExp.$1 : null;
  var isProgress = page === 'cc-progress.html';

  /* 存不進瀏覽器時，改用這次開著的頁面裡的勾選（memState），左欄 ✓ 和勾選數才會一致 */
  var memState = null, memRoute = null;
  function loadState() {
    if (memState) return JSON.parse(JSON.stringify(memState));
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function route() {
    if (memRoute) return memRoute;
    var r = 'all';
    try { r = localStorage.getItem(RKEY) || 'all'; } catch (e) {}
    return r;
  }
  /* 一課的驗收項目，在目前路線下要算哪些：標 data-route 的只在該路線計入 */
  function keysFor(L, r) {
    var out = [];
    L.items.forEach(function (rt, i) { if (!rt || rt === r) out.push('cc' + L.n + '-' + i); });
    return out;
  }
  function lessonDone(L, st, r) {
    var ks = keysFor(L, r);
    return ks.length > 0 && ks.every(function (k) { return st[k]; });
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* ---------- 全系列關係圖：<div class="cc-map" data-here="skill"></div> ----------
     data-here 可放多個（空白分隔）：boss assistant staff claude-md skill mcp folder */
  document.querySelectorAll('.cc-map').forEach(function (map) {
    var here = (map.getAttribute('data-here') || '').split(/\s+/);
    function node(key, title, sub) {
      return '<div class="cc-map-node' + (here.indexOf(key) > -1 ? ' here' : '') + '">' + title + '<small>' + sub + '</small></div>';
    }
    var line = '<div class="cc-map-line" aria-hidden="true"></div>';
    map.classList.add('glass');
    map.setAttribute('role', 'figure');
    map.setAttribute('aria-label', '一人公司關係圖，標出本課在學的部分');
    map.innerHTML =
      '<div class="cc-map-title">🗺️ 一人公司全貌：你在這裡</div>' +
      '<div class="cc-map-col">' +
        node('boss', '老闆（你）', '交代工作、審核成果') + line +
        node('assistant', '特助 Claude Code', '理解、分派、彙整') + line +
        '<div class="cc-map-row">' +
          node('staff', '會計助理', 'Sub agent 員工') + node('staff', '行銷企劃', 'Sub agent 員工') + node('staff', '客服專員', 'Sub agent 員工') +
        '</div>' + line +
        '<div class="cc-map-env"><div class="cc-map-env-title">大家共用的工作環境</div><div class="cc-map-row">' +
          node('claude-md', 'CLAUDE.md', '員工手冊：共同規則') + node('skill', 'Skill', '技能：做事的 SOP') +
          node('mcp', 'MCP 連接器', '使用外部工具') + node('folder', '公司資料夾', '資料和工作成果') +
        '</div></div>' +
      '</div>' +
      (map.getAttribute('data-note') ? '<div class="cc-map-note">' + map.getAttribute('data-note') + '</div>' : '');
  });

  /* ---------- 成果驗收：把清單換成真正的勾選框（key：ccN-i，和學習進度頁相同） ---------- */
  var checklist = lessonNo !== null ? document.querySelector('.cc-main > .cc-checklist') : null;
  var countEl = null;
  if (checklist) {
    var st0 = loadState();
    checklist.id = checklist.id || 'checklist';
    checklist.querySelectorAll('.cc-goal').forEach(function (g, i) {
      var lab = el('label', 'cc-goal');
      if (g.dataset.route) lab.dataset.route = g.dataset.route;
      var box = document.createElement('input');
      box.type = 'checkbox';
      box.dataset.key = 'cc' + lessonNo + '-' + i;
      box.checked = !!st0[box.dataset.key];
      lab.appendChild(box);
      lab.appendChild(g.querySelector('span'));
      g.parentNode.replaceChild(lab, g);
    });
    var head = checklist.querySelector('.cc-box-head');
    if (head) {
      countEl = el('span', 'cc-check-count');
      countEl.setAttribute('aria-live', 'polite');
      head.appendChild(countEl);
    }
    checklist.addEventListener('change', function (e) {
      var b = e.target;
      if (!b.dataset || !b.dataset.key) return;
      var st = loadState();
      if (b.checked) st[b.dataset.key] = 1; else delete st[b.dataset.key];
      try { localStorage.setItem(KEY, JSON.stringify(st)); storeOk({ state: true }); } catch (err) { memState = st; storeFail(); }
      refresh();
    });
  }

  /* ---------- 三欄版面 ---------- */
  var hero = document.querySelector('.cc-hero');
  var main = document.querySelector('.cc-main');
  var pager = document.querySelector('.cc-pager');
  var side = null, toc = null, tocLinks = [], tocTargets = [], tocItems = [], miniCur = null;
  if (main && LESSONS.length) {
    var shell = el('div', 'cc-shell');
    var col = el('div', 'cc-col');
    var first = hero || main;
    first.parentNode.insertBefore(shell, first);
    [hero, main, pager].forEach(function (x) { if (x) col.appendChild(x); });

    /* 左欄：課程目錄 */
    side = el('aside', 'cc-side');
    side.setAttribute('aria-label', '課程目錄');
    var list = '<div class="cc-side-title">課程目錄</div><ol>';
    LESSONS.forEach(function (L) {
      list += '<li><a class="cc-side-item" href="cc' + L.n + '.html" data-n="' + L.n + '"' +
        (L.n === lessonNo ? ' aria-current="page"' : '') + '><span class="cc-side-no">' + L.n + '</span><span>' + L.short + '</span>' +
        (L.optional ? '<span class="cc-side-opt">選修</span>' : '') + '<span class="cc-sr cc-side-st"></span></a></li>';
    });
    list += '</ol><div class="cc-side-foot">' +
      '<a href="cc-progress.html"' + (isProgress ? ' aria-current="page"' : '') + '><iconify-icon icon="mdi:clipboard-check-outline" width="18"></iconify-icon>學習進度 →</a>' +
      '<a class="muted" href="index.html#units"><iconify-icon icon="mdi:arrow-left" width="16"></iconify-icon>AI 入門課</a></div>';
    side.innerHTML = list;
    shell.appendChild(side);
    shell.appendChild(col);
    ROOT.classList.add('has-side');

    /* 右欄：本課目錄（各小節＋成果驗收＋附錄） */
    var items = [];
    main.querySelectorAll('.cc-section').forEach(function (sec, i) {
      var h = sec.querySelector('.cc-h2');
      if (!h) return;
      var lab = sec.querySelector('.section-label span');
      var no = lab ? lab.textContent.trim() : '';
      if (!sec.id) sec.id = /^[\d.]+$/.test(no) ? 'sec-' + no.replace(/\./g, '-') : (no === 'Q&A' ? 'faq' : 'sec-' + (i + 1));
      items.push({ id: sec.id, no: no === 'Q&A' ? 'Q&A' : no, text: h.textContent.trim(), el: sec });
    });
    if (checklist) items.push({ id: checklist.id, no: '✓', text: '成果驗收', el: checklist });
    var cli = main.querySelector('.cc-cli');
    if (cli) { cli.id = cli.id || 'cli'; items.push({ id: cli.id, no: '附', text: '終端機版（選修）', el: cli }); }
    if (items.length > 1) {
      var lis = items.map(function (it) {
        return '<li><a href="#' + it.id + '"><span class="cc-toc-no">' + it.no + '</span><span>' + it.text + '</span></a></li>';
      }).join('');
      toc = el('nav', 'cc-toc', '<div class="cc-toc-title">本課目錄</div><ol>' + lis + '</ol>');
      toc.setAttribute('aria-label', '本課目錄');
      shell.appendChild(toc);
      tocLinks = [].slice.call(toc.querySelectorAll('a'));
      tocTargets = items.map(function (it) { return it.el; });
      /* 窄螢幕：放在第一節前面的收合框 */
      var mini = el('details', 'cc-toc-mini',
        '<summary><iconify-icon icon="mdi:format-list-bulleted" width="20"></iconify-icon><span class="cc-toc-mini-label">本課目錄</span><span class="cc-toc-mini-cur"></span></summary><ol>' + lis + '</ol>');
      var firstSec = main.querySelector('.cc-section');
      if (firstSec) main.insertBefore(mini, firstSec);
      mini.addEventListener('click', function (e) { if (e.target.closest('a')) mini.open = false; });
      miniCur = mini.querySelector('.cc-toc-mini-cur');
      tocLinks = tocLinks.concat([].slice.call(mini.querySelectorAll('a')));
      tocItems = items;
      ROOT.classList.add('has-toc');
    }

    /* 頂部列的版面切換鈕：課程目錄／本課目錄／專注閱讀（記在 localStorage「cc-layout」） */
    var LKEY = 'cc-layout', lay = { side: 1, toc: 1 };
    try { var sv = JSON.parse(localStorage.getItem(LKEY)); if (sv) lay = { side: sv.side ? 1 : 0, toc: sv.toc ? 1 : 0, prev: sv.prev }; } catch (e) {}
    var navBar = document.querySelector('.site-nav'), home = navBar && navBar.querySelector('.site-home');
    var btns = el('div', 'cc-layout-btns');
    btns.setAttribute('role', 'group');
    btns.setAttribute('aria-label', '閱讀版面');
    btns.innerHTML =
      '<button type="button" class="cc-layout-btn" data-layout="side"><iconify-icon icon="mdi:dock-left" width="16"></iconify-icon><span class="cc-lb">課程目錄</span></button>' +
      (toc ? '<button type="button" class="cc-layout-btn" data-layout="toc"><iconify-icon icon="mdi:dock-right" width="16"></iconify-icon><span class="cc-lb">本課目錄</span></button>' : '') +
      '<button type="button" class="cc-layout-btn" data-layout="focus"><iconify-icon icon="mdi:book-open-page-variant-outline" width="16"></iconify-icon><span class="cc-lb">專注閱讀</span></button>';
    if (home) navBar.insertBefore(btns, home);
    /* 專注閱讀時，頂部列只留品牌、目前課名、退出專注、亮暗切換 */
    var cur0 = LESSONS.filter(function (L) { return L.n === lessonNo; })[0];
    var focusTitle = el('div', 'cc-focus-title', cur0 ? '第 ' + cur0.n + ' 課：' + cur0.short : '學習進度');
    if (navBar) navBar.insertBefore(focusTitle, btns);
    function applyLayout(save) {
      var focus = !lay.side && (!lay.toc || !toc);
      ROOT.classList.toggle('cc-hide-side', !lay.side);
      ROOT.classList.toggle('cc-hide-toc', !lay.toc);
      ROOT.classList.toggle('cc-focus', focus);
      btns.querySelectorAll('button').forEach(function (b) {
        var k = b.dataset.layout, lb = b.querySelector('.cc-lb');
        b.setAttribute('aria-pressed', String(k === 'focus' ? focus : !!lay[k]));
        if (k === 'focus') {
          lb.textContent = focus ? '退出專注' : '專注閱讀';
          b.title = focus ? '恢復課程目錄和本課目錄' : '收起兩側，只看正文';
        } else b.title = (lay[k] ? '收起' : '顯示') + lb.textContent;
      });
      if (save) try { localStorage.setItem(LKEY, JSON.stringify(lay)); } catch (e) {}
      measure();
    }
    btns.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var k = b.dataset.layout;
      if (k === 'focus') {
        var focus = !lay.side && (!lay.toc || !toc);
        if (focus) { var pv = lay.prev || { side: 1, toc: 1 }; lay = { side: pv.side, toc: pv.toc }; if (!lay.side && !lay.toc) lay = { side: 1, toc: 1 }; }
        else lay = { side: 0, toc: 0, prev: { side: lay.side, toc: lay.toc } };
      } else {
        lay[k] = lay[k] ? 0 : 1;
        delete lay.prev;
      }
      keepReading(function () { applyLayout(true); });
    });
    applyLayout(false);
  }

  /* 從別課連到某一節（例如 cc8.html#external-skills）：版面重排後瀏覽器原本的跳轉會失效，載入完再捲到那一節 */
  if (location.hash.length > 1) window.addEventListener('load', function () {
    var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t && t.tagName === 'DETAILS') t.open = true; /* 連到收合的範例（例如 #pixel-observe）就直接展開 */
    if (t) t.scrollIntoView({ behavior: 'instant', block: 'start' });
  });

  /* 依勾選狀態更新：左欄 ✓、本課勾選數 */
  function refresh() {
    var st = loadState(), r = route();
    if (side) {
      LESSONS.forEach(function (L) {
        var a = side.querySelector('.cc-side-item[data-n="' + L.n + '"]');
        if (!a) return;
        var done = lessonDone(L, st, r);
        a.classList.toggle('done', done);
        a.querySelector('.cc-side-st').textContent = done ? '（已完成）' : '';
        a.title = done ? '已完成' : '';
      });
    }
    if (checklist && countEl) {
      var boxes = [].filter.call(checklist.querySelectorAll('input[data-key]'), function (b) {
        var rt = b.parentNode.dataset.route;
        return !rt || rt === r;
      });
      var n = boxes.filter(function (b) { return b.checked; }).length;
      countEl.textContent = n === boxes.length ? '✓ 本課完成' : '已勾 ' + n + ' / ' + boxes.length;
    }
  }
  refresh();
  /* 學習進度頁勾選、切換路線、清除全部後會發出「cc-progress-change」，左欄跟著更新 */
  document.addEventListener('cc-progress-change', refresh);
  /* 另一個分頁改了勾選或路線：重新讀取，兩邊即時一致 */
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY && e.key !== RKEY && e.key !== null) return;
    /* 別的分頁存檔成功：那份才是最新資料，這頁的舊暫存不再使用 */
    storeOk({ state: e.key !== RKEY, route: e.key !== KEY });
    if (checklist) {
      var st = loadState();
      checklist.querySelectorAll('input[data-key]').forEach(function (b) { b.checked = !!st[b.dataset.key]; });
    }
    refresh();
  });

  /* 學習進度存不進瀏覽器（無痕視窗、封鎖網站資料、空間滿了）：只在失敗時提醒一次 */
  var storeAlert = null;
  function storeFail(e) {
    if (e && e.detail) {  /* 學習進度頁送來它手上的勾選和路線 */
      if (e.detail.state) memState = JSON.parse(JSON.stringify(e.detail.state));
      if (e.detail.route) memRoute = e.detail.route;
    }
    if (storeAlert) { storeAlert.hidden = false; return; }
    storeAlert = el('div', 'cc-store-alert',
      '<div><strong>學習進度尚未保存</strong><p>這個瀏覽器目前無法儲存學習紀錄，剛剛的勾選在關閉頁面後可能會消失。請確認不是無痕視窗，也沒有封鎖這個網站的資料。</p></div>' +
      '<button type="button" class="cc-store-close">知道了</button>');
    storeAlert.setAttribute('role', 'alert');
    document.body.appendChild(storeAlert);
    storeAlert.querySelector('button').addEventListener('click', function () { storeAlert.hidden = true; });
  }
  document.addEventListener('cc-store-fail', storeFail);
  /* 又存得進去了（或清除全部成功）：丟掉暫存，改回讀瀏覽器裡的資料；暫存都清空就收起提醒 */
  function storeOk(d) {
    if (d.state) memState = null;
    if (d.route) memRoute = null;
    if (!memState && !memRoute && storeAlert) storeAlert.hidden = true;
  }
  document.addEventListener('cc-store-ok', function (e) { storeOk(e.detail || { state: true, route: true }); });

  /* 頁尾補上完整版本（手機上頂部只放得下教材版號）：取自左上角版號的 title，升版時不用另外改 */
  var verEl = document.querySelector('.cc-ver'), footNote = document.querySelector('.cc-footer-note');
  if (verEl && footNote && verEl.title) footNote.appendChild(el('span', 'cc-footer-ver', ' · ' + verEl.title));

  /* 收合側欄、專注閱讀會改變正文寬度：先記住正在讀的段落，換版面後捲回同一個位置，再更新目前章節
     （Chrome 會自己做，Safari 不會，所以這裡自己處理） */
  function keepReading(change) {
    var col = document.querySelector('.cc-col'), anchor = null, top0 = 0;
    if (col) {
      /* 導覽列下方正在讀的那個元素（一段文字、一個範本框）當記號；剛好落在段落間的空白就往下多找幾點 */
      var r = col.getBoundingClientRect(), y = (nav ? nav.offsetHeight : 64) + 80;
      for (var k = 0; k < 8 && !anchor; k++) {
        var e = document.elementFromPoint(r.left + r.width / 2, y + k * 24);
        if (e && e !== col && col.contains(e)) anchor = e;
      }
      if (anchor) top0 = anchor.getBoundingClientRect().top;
    }
    change();
    if (anchor) {
      var d = anchor.getBoundingClientRect().top - top0;
      if (Math.abs(d) > 1) window.scrollTo({ top: window.scrollY + d, behavior: 'instant' });
    }
    onScroll();
  }

  /* ---------- 導覽列高度、縮小；本課目錄跟著閱讀位置 ---------- */
  var nav = document.querySelector('.site-nav');
  function measure() {
    if (!nav) return;
    var shrunk = nav.classList.contains('shrunk');
    nav.classList.remove('shrunk');
    ROOT.style.setProperty('--c-nav-h', nav.offsetHeight + 'px');
    if (shrunk) nav.classList.add('shrunk');
  }
  measure();
  document.addEventListener('DOMContentLoaded', measure);
  window.addEventListener('load', measure);
  window.addEventListener('resize', function () { measure(); if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } });

  /* 上次閱讀位置（給學習進度頁的「上次閱讀」卡）：localStorage「cc-last-read」 */
  /* 只有學員正在看的分頁才寫入：背景分頁（例如同時開著的另一課）不會蓋掉真正在讀的那一課 */
  function saveLastRead(it) {
    if (lessonNo === null) return;
    var v = { n: lessonNo, id: it ? it.id : '', no: it ? it.no : '', text: it ? it.text : '' };
    try {
      var old = JSON.parse(localStorage.getItem('cc-last-read') || 'null');
      if (old && old.n === v.n && old.id === v.id) return;
      v.t = Date.now();
      localStorage.setItem('cc-last-read', JSON.stringify(v));
    } catch (e) {}
  }
  var ticking = false, readTimer = null, lastCur = -1;
  function onScroll() {
    ticking = false;
    if (nav) nav.classList.toggle('shrunk', window.scrollY > 60);
    if (!tocTargets.length) { saveLastRead(null); return; }
    /* 「目前讀到哪一節」的判斷線：在導覽列下方；有固定在上方的「本課目錄」列時，改在那一列下方
       （只看收合時的標題列，展開清單不會讓判斷線往下跑） */
    var line = (nav ? nav.offsetHeight : 64) + 90, cur = -1;
    if (miniCur) line = Math.max(line, miniCur.parentNode.getBoundingClientRect().bottom + 60);
    for (var i = 0; i < tocTargets.length; i++) {
      if (tocTargets[i].getBoundingClientRect().top <= line) cur = i; else break;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = tocTargets.length - 1;
    var n = tocTargets.length;
    tocLinks.forEach(function (a, i) {
      var on = i % n === cur;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    if (miniCur) miniCur.textContent = cur > -1 ? (tocItems[cur].no + ' ' + tocItems[cur].text) : '';
    lastCur = cur;
    clearTimeout(readTimer);
    readTimer = setTimeout(function () {
      if (document.visibilityState === 'visible') saveLastRead(cur > -1 ? tocItems[cur] : null);
    }, 800);
  }
  /* 快速捲動後馬上關頁、換課或切到別的程式：不等 800ms，立刻存下目前這一節 */
  function flushLastRead() {
    if (!tocTargets.length) return;
    clearTimeout(readTimer);
    saveLastRead(lastCur > -1 ? tocItems[lastCur] : null);
  }
  /* 關掉或離開「正在看的」分頁時才存；在背景被關掉的分頁不存 */
  var seen = document.visibilityState === 'visible';
  window.addEventListener('pagehide', function () { if (seen && document.visibilityState === 'visible') flushLastRead(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { if (seen) flushLastRead(); seen = false; }
    else { seen = true; onScroll(); }  /* 回到這個分頁：它又是正在讀的那一課 */
  });
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ---------- 範本卡「複製」按鈕：.cc-file 內的 <pre> ---------- */
  /* 只有真的複製成功才顯示「已複製」；失敗時選取內容，請學員自己按 Ctrl+C／⌘+C */
  function flash(btn, ok, pre) {
    btn.textContent = ok ? '✓ 已複製' : '複製失敗';
    btn.classList.add(ok ? 'copied' : 'failed');
    if (btn._live) btn._live.textContent = ok ? '已複製到剪貼簿' : '複製失敗，內容已選取，請按 Ctrl+C（Mac 按 ⌘+C）自己複製';
    if (!ok && pre) {
      var r = document.createRange(); r.selectNodeContents(pre);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }
    clearTimeout(btn._t);
    btn._t = setTimeout(function () {
      btn.textContent = '複製'; btn.classList.remove('copied', 'failed');
      if (btn._live) btn._live.textContent = '';
    }, ok ? 2000 : 4000);
  }
  document.querySelectorAll('.cc-file').forEach(function (block) {
    var pre = block.querySelector('pre');
    var head = block.querySelector('.cc-file-head');
    if (!pre || !head) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cc-copy';
    btn.textContent = '複製';
    var name = block.querySelector('.cc-file-name');
    btn.setAttribute('aria-label', '複製' + (name ? '「' + name.textContent.trim() + '」' : '') + '的內容');
    btn.addEventListener('click', function () {
      var text = pre.innerText;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { flash(btn, true); }, fallback);
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea'), ok = false;
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
        document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        flash(btn, ok, pre);
      }
    });
    head.appendChild(btn);
    btn._live = el('span', 'cc-sr');
    btn._live.setAttribute('aria-live', 'polite');
    head.appendChild(btn._live);
  });

  /* ---------- 觀念小測驗：<div class="cc-quiz" data-quiz>，每題 <fieldset class="cc-quiz-q" data-answer="正確選項序號"> ---------- */
  document.querySelectorAll('[data-quiz]').forEach(function (quiz) {
    var qs = quiz.querySelectorAll('.cc-quiz-q');
    var score = quiz.querySelector('.cc-quiz-score');
    function update() {
      var answered = 0, right = 0;
      qs.forEach(function (q) {
        var picked = q.querySelector('input:checked');
        var fb = q.querySelector('.cc-quiz-fb'), why = q.querySelector('.cc-quiz-why');
        q.classList.remove('right', 'wrong');
        if (!picked) { fb.hidden = true; why.hidden = true; return; }
        answered++;
        var ok = picked.value === q.dataset.answer;
        if (ok) right++;
        q.classList.add(ok ? 'right' : 'wrong');
        var correct = q.querySelectorAll('.cc-quiz-opt span')[+q.dataset.answer].textContent;
        fb.textContent = ok ? '✓ 答對了' : '✗ 再想想：答案是「' + correct + '」';
        fb.hidden = false; why.hidden = false;
      });
      score.textContent = answered === qs.length ? '答對 ' + right + ' / ' + qs.length + (right === qs.length ? '，全對！' : '') : '已作答 ' + answered + ' / ' + qs.length;
    }
    quiz.addEventListener('change', update);
    quiz.querySelector('.cc-quiz-reset').addEventListener('click', function () {
      quiz.querySelectorAll('input').forEach(function (i) { i.checked = false; });
      update();
    });
  });

  /* ---------- 列印講義：收合框全部展開，印完還原 ---------- */
  var opened = [];
  window.addEventListener('beforeprint', function () {
    opened = [].filter.call(document.querySelectorAll('details:not([open])'), function (d) { return !d.classList.contains('cc-toc-mini'); });
    opened.forEach(function (d) { d.open = true; });
  });
  window.addEventListener('afterprint', function () {
    opened.forEach(function (d) { d.open = false; });
    opened = [];
  });
})();
