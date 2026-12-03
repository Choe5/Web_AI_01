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
    var cur = 0;
    for (var i = 0; i < targets.length; i++) {
      if (targets[i].getBoundingClientRect().top <= line) cur = i; else break;
    }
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

  document.addEventListener('DOMContentLoaded', function () {
    measureTop();
    initFs();
    initShell();
    /* 字型載入後頂部列高度可能改變 */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measureTop(); markCurrent(); });
  });
})();
