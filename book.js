/* book.js — 「人文書房」新版頁面的共用行為（只在 <html class="u-book"> 頁面載入）
   1. 文字大小切換（標準／大／特大，記在 localStorage ai-course-fs）
   2. 三欄閱讀架構：左側課程目錄（≥1024px）、右側本課目錄（≥1280px），
      窄螢幕改成跟著頂部列停住的收合目錄；捲動時標出目前讀到的小節
   本課目錄取自 main 裡有 data-toc 屬性的元素（屬性值＝目錄文字）。 */
(function () {
  var ROOT = document.documentElement;
  var FS_KEY = 'ai-course-fs';
  var LAYOUT_KEY = 'ai-course-layout';

  var COURSE = [
    { href: 'index.html', no: '', text: '課程首頁' },
    { href: 'unit1.html', no: '01', text: 'AI 基礎知識' },
    { href: 'unit2.html', no: '02', text: 'AI 應用介紹' },
    { href: 'unit3.html', no: '03', text: 'AI 實作入門' },
    { href: 'unit4.html', no: '04', text: '進階 AI 工具' },
    { href: 'unit5.html', no: '05', text: '安全與未來' },
    { sep: '隨時查閱' },
    { href: 'unit6.html', no: '辭', text: '名詞解釋' },
    { href: 'unit7.html', no: '師', text: '講師介紹' },
    { sep: '進階課程' },
    { href: 'cc1.html', no: 'CC', text: 'Claude Code 一人公司' }
  ];

  function store(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }
  function here() { return (location.pathname.split('/').pop() || 'index.html'); }

  /* ---- 文字大小 ---- */
  function setFs(v) {
    ROOT.classList.remove('b-fs-l', 'b-fs-xl');
    if (v === 'l' || v === 'xl') ROOT.classList.add('b-fs-' + v);
    document.querySelectorAll('.b-fs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-fs') === (v || 'm')));
    });
    measureTop();
  }
  function initFs() {
    var cur = 'm';
    if (ROOT.classList.contains('b-fs-l')) cur = 'l';
    if (ROOT.classList.contains('b-fs-xl')) cur = 'xl';
    document.querySelectorAll('.b-fs button').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-fs');
        var keep = readingAnchor();
        setFs(v); store(FS_KEY, v);
        restoreAnchor(keep);
      });
    });
    setFs(cur);
  }

  /* 切換字級／版面時，讓正在讀的段落留在原位 */
  function readingAnchor() {
    var y = topH() + 8, best = null;
    var els = document.querySelectorAll('main h2, main h3, main p, main li, main tr');
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.bottom > y) { best = { el: els[i], off: r.top }; break; }
    }
    return best;
  }
  function restoreAnchor(a) {
    if (!a || window.scrollY < 50) return;
    var r = a.el.getBoundingClientRect();
    window.scrollBy(0, r.top - a.off);
  }

  /* ---- 頂部列高度 → CSS 變數 ---- */
  var topEl = null;
  function topH() { return topEl ? topEl.getBoundingClientRect().height : 0; }
  function measureTop() {
    topEl = topEl || document.querySelector('.b-top');
    if (topEl) ROOT.style.setProperty('--b-toph', Math.round(topH()) + 'px');
  }

  /* ---- 三欄閱讀架構 ---- */
  var tocLinks = [], miniLinks = [], targets = [], miniNow = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function buildSide() {
    var side = el('aside', 'b-side');
    side.setAttribute('aria-label', '課程目錄');
    var inner = el('div', 'b-side-in');
    inner.appendChild(el('div', 'b-side-h', '課程目錄'));
    var page = here();
    COURSE.forEach(function (c) {
      if (c.sep) { inner.appendChild(el('div', 'b-side-sep', c.sep)); return; }
      var a = el('a');
      a.href = c.href;
      a.appendChild(el('span', 'b-no', c.no));
      a.appendChild(el('span', '', c.text));
      if (c.href === page) a.setAttribute('aria-current', 'page');
      inner.appendChild(a);
    });
    side.appendChild(inner);
    return side;
  }

  function buildToc(main) {
    targets = Array.prototype.slice.call(main.querySelectorAll('[data-toc]'));
    if (targets.length < 2) return null;
    var toc = el('aside', 'b-toc');
    toc.setAttribute('aria-label', '本頁目錄');
    var inner = el('nav', 'b-toc-in');
    inner.setAttribute('aria-label', '本頁目錄');
    inner.appendChild(el('div', 'b-toc-h', '本頁目錄'));

    var mini = el('details', 'b-toc-mini');
    var sum = el('summary');
    sum.appendChild(el('span', '', '目錄'));
    miniNow = el('span', 'b-mini-now', '');
    sum.appendChild(miniNow);
    mini.appendChild(sum);
    var mnav = el('nav');
    mnav.setAttribute('aria-label', '本頁目錄');
    mini.appendChild(mnav);

    targets.forEach(function (t, i) {
      if (!t.id) t.id = 'sec-' + (i + 1);
      var label = t.getAttribute('data-toc') || t.textContent.trim();
      var a = el('a', '', label); a.href = '#' + t.id;
      inner.appendChild(a); tocLinks.push(a);
      var b = el('a', '', label); b.href = '#' + t.id;
      b.addEventListener('click', function () { mini.open = false; });
      mnav.appendChild(b); miniLinks.push(b);
    });
    toc.appendChild(inner);
    /* 收合目錄放在第一個章節前面 */
    var first = targets[0];
    var anchor = first.closest('section') || first;
    if (anchor.parentNode === main) main.insertBefore(mini, anchor);
    else main.insertBefore(mini, main.firstElementChild ? main.firstElementChild.nextSibling : null);
    return toc;
  }

  function markCurrent() {
    if (!targets.length) return;
    var line = topH() + (window.innerHeight * 0.22);
    var cur = -1, first = -1;
    for (var i = 0; i < targets.length; i++) {
      if (!targets[i].getClientRects().length) continue;   /* 被隱藏的章節不算 */
      if (first < 0) first = i;
      if (targets[i].getBoundingClientRect().top <= line) cur = i; else break;
    }
    if (cur < 0) cur = first;
    tocLinks.forEach(function (a, i) {
      a.classList.toggle('is-current', i === cur);
      if (i === cur) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    miniLinks.forEach(function (a, i) { a.classList.toggle('is-current', i === cur); });
    if (miniNow) miniNow.textContent = tocLinks[cur] ? tocLinks[cur].textContent : '';
  }

  function initLayoutBtn() {
    var tools = document.querySelector('.b-tools');
    if (!tools) return;
    var btn = el('button', 'b-layout-btn');
    btn.type = 'button';
    function sync() {
      var hidden = ROOT.classList.contains('b-hide-side');
      btn.textContent = hidden ? '顯示目錄' : '收合目錄';
      btn.setAttribute('aria-pressed', String(hidden));
    }
    btn.addEventListener('click', function () {
      var keep = readingAnchor();
      var hide = !ROOT.classList.contains('b-hide-side');
      ROOT.classList.toggle('b-hide-side', hide);
      store(LAYOUT_KEY, hide ? 'hide' : 'show');
      sync(); restoreAnchor(keep); markCurrent();
    });
    tools.insertBefore(btn, tools.firstChild);
    sync();
  }

  function initShell() {
    var main = document.querySelector('main.b-main');
    if (!main) return;
    var shell = el('div', 'b-shell');
    main.parentNode.insertBefore(shell, main);
    shell.appendChild(buildSide());
    main.classList.add('b-col');
    shell.appendChild(main);
    var toc = buildToc(main);
    if (toc) { shell.classList.add('has-toc'); shell.appendChild(toc); }
    document.body.classList.add('b-has-shell');
    initLayoutBtn();
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; markCurrent(); });
    }, { passive: true });
    window.addEventListener('resize', function () { measureTop(); markCurrent(); });
    markCurrent();
  }

  /* ---- 本頁目錄跟著內容顯示／隱藏（例如名詞搜尋）：給頁面呼叫 ---- */
  window.bookToc = {
    refresh: function () {
      targets.forEach(function (t, i) {
        var hide = !t.getClientRects().length;
        if (tocLinks[i]) tocLinks[i].hidden = hide;
        if (miniLinks[i]) miniLinks[i].hidden = hide;
      });
      markCurrent();
    }
  };

  /* ---- 手機：目前單元捲到看得見＋「課程目錄」下拉 ---- */
  function initCourseNav() {
    var links = document.querySelector('.b-links');
    if (!links) return;
    var cur = links.querySelector('a[aria-current="page"]');
    if (cur && links.scrollWidth > links.clientWidth) {
      links.scrollLeft = cur.offsetLeft - links.offsetLeft - (links.clientWidth - cur.offsetWidth) / 2;
    }
    if (links.getAttribute('aria-label') !== '課程導覽') return;   /* 首頁不需要 */
    var page = here(), now = null;
    COURSE.forEach(function (c) { if (c.href === page) now = c; });
    var box = el('details', 'b-course-mini');
    var sum = el('summary');
    sum.appendChild(el('span', 'b-cm-h', '課程目錄'));
    if (now) sum.appendChild(el('span', 'b-cm-now', now.text));
    box.appendChild(sum);
    var nav = el('nav');
    nav.setAttribute('aria-label', '課程目錄');
    COURSE.forEach(function (c) {
      if (c.sep) { nav.appendChild(el('div', 'b-side-sep', c.sep)); return; }
      var a = el('a'); a.href = c.href;
      a.appendChild(el('span', 'b-no', c.no));
      a.appendChild(el('span', '', c.text));
      if (c.href === page) { a.setAttribute('aria-current', 'page'); a.appendChild(el('span', 'b-cm-here', '目前位置')); }
      nav.appendChild(a);
    });
    box.appendChild(nav);
    links.parentNode.insertBefore(box, links.nextSibling);
    document.addEventListener('click', function (e) { if (box.open && !box.contains(e.target)) box.open = false; });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && box.open) { box.open = false; sum.focus(); }
    });
  }

  /* ---- 提示詞複製：確認真的複製成功才顯示「已複製」 ---- */
  function initCopy() {
    document.querySelectorAll('.prompt-block').forEach(function (block) {
      var pre = block.querySelector('pre');
      if (!pre || block.querySelector('.copy-btn')) return;
      var btn = el('button', 'copy-btn', '複製');
      btn.type = 'button';
      var label = block.querySelector('.prompt-label');
      btn.setAttribute('aria-label', '複製' + (label ? '「' + label.textContent.trim() + '」' : '這段提示詞'));
      var live = el('span', 'b-sr');
      live.setAttribute('role', 'status');
      var timer = null;
      function show(text, cls, ms) {
        btn.textContent = text;
        btn.classList.remove('copied', 'copy-fail');
        if (cls) btn.classList.add(cls);
        live.textContent = text;
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.textContent = '複製'; btn.classList.remove('copied', 'copy-fail'); live.textContent = '';
        }, ms);
      }
      function ok() { show('✓ 已複製', 'copied', 2000); }
      function fail() {
        show('請手動複製', 'copy-fail', 6000);
        live.textContent = '複製失敗，已幫你選取文字，請按住選取的文字選「複製」，或按 Ctrl＋C';
        var r = document.createRange(); r.selectNodeContents(pre);
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = pre.innerText; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
        document.body.appendChild(ta); ta.select();
        var done = false;
        try { done = document.execCommand('copy'); } catch (e) { done = false; }
        document.body.removeChild(ta);
        if (done) ok(); else fail();
      }
      btn.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
          navigator.clipboard.writeText(pre.innerText).then(ok, fallback);
        } else { fallback(); }
      });
      block.appendChild(btn);
      block.appendChild(live);
    });
  }

  /* ---- 彈窗開著時：背景暫時不能操作（Tab 只在彈窗裡），關閉後回到原處 ---- */
  var MODALS = ['detailModal', 'termModal', 'gameImgModal', 'videoModal', 'promptCardModal', 'promptImgModal'];
  var openModal = null, lastFocus = null, inerted = [];
  function visible(m) { return m && !m.hidden && getComputedStyle(m).display !== 'none'; }
  function checkModals() {
    var m = null;                                      /* 同時開兩個時，以後開（疊在上面）的為準 */
    MODALS.forEach(function (id) { var x = document.getElementById(id); if (visible(x)) m = x; });
    if (m === openModal) return;
    var prev = openModal;
    inerted.forEach(function (x) { x.inert = false; });
    inerted = [];
    openModal = m;
    if (!m) {                                          /* 全部關閉：回到打開前的位置 */
      var a = document.activeElement;
      if ((!a || a === document.body || (prev && prev.contains(a))) && lastFocus && lastFocus.isConnected) lastFocus.focus();
      lastFocus = null;
      return;
    }
    if (!prev) lastFocus = lastOutside;
    Array.prototype.forEach.call(document.body.children, function (x) {
      if (x === m || x.contains(m) || /^(SCRIPT|TEMPLATE|STYLE)$/.test(x.tagName) || x.inert) return;
      x.inert = true; inerted.push(x);
    });
    if (!m.getAttribute('role') && !m.querySelector('[role="dialog"]')) { m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); }
    m.querySelectorAll('button:not([aria-label])').forEach(function (b) {
      if (/^[✕×xX\s]*$/.test(b.textContent)) b.setAttribute('aria-label', '關閉');
    });
    if (!m.contains(document.activeElement)) {
      var f = m.querySelector('button, [href], input, video, [tabindex]:not([tabindex="-1"])');
      if (f) f.focus();
    }
  }
  var lastOutside = null;   /* 最後一個在彈窗外有焦點的元素（頁面自己的開窗程式常會先把焦點移進彈窗） */
  function inModal(n) {
    for (var i = 0; i < MODALS.length; i++) {
      var x = document.getElementById(MODALS[i]);
      if (x && x.contains(n)) return true;
    }
    return false;
  }
  function remember(n) {
    if (openModal || !n || n === document.body || n === document || inModal(n)) return;
    lastOutside = n;
  }
  function initModals() {
    document.addEventListener('focusin', function (e) { remember(e.target); });
    /* 點擊、按鍵在頁面自己的程式之前記下目前焦點 */
    ['click', 'keydown'].forEach(function (type) {
      document.addEventListener(type, function (e) {
        var a = document.activeElement;
        if (a && a !== document.body) remember(a);
        else if (e.target && e.target.closest) remember(e.target.closest('a, button, [tabindex]'));
      }, true);
    });
    new MutationObserver(checkModals).observe(document.body, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'hidden', 'class']
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    measureTop();
    initFs();
    initShell();
    initCourseNav();
    initCopy();
    initModals();
    /* 字型載入後頂部列高度可能改變 */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measureTop(); markCurrent(); });
  });
})();
