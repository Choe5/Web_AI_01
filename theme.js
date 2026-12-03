(function () {
  var KEY = 'ai-course-theme';
  var ROOT = document.documentElement; /* <html> — exists before <body> */
  /* 「人文書房」新版頁面（<html class="u-book">）：顏色全由 book.css 的變數處理，
     不需要把行內顏色改成藍色系；短詳解改成在卡片裡原地展開。 */
  var BOOK = ROOT.classList.contains('u-book');
  var INLINE_MAX = 220; /* 詳解文字在這個字數以內就原地展開 */

  /* ---- Inline color fixer ---- */
  function fixInlineColors() {
    document.querySelectorAll('[style]').forEach(function (el) {
      var orig = el.getAttribute('style');
      var fixed = orig
        .replace(
          /color\s*:\s*rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([\d.]+)\s*\)/gi,
          function (_, a) {
            var alpha = parseFloat(a);
            if (alpha >= 0.75) return 'color:#0F2A4A';
            if (alpha >= 0.45) return 'color:#1E3A5F';
            return 'color:#3D5A80';
          }
        )
        .replace(/color\s*:\s*#fff\b/gi,            'color:#0F2A4A')
        .replace(/color\s*:\s*#ffffff\b/gi,         'color:#0F2A4A')
        .replace(/color\s*:\s*#(?:e2e8f0|E2E8F0)/g,'color:#0F2A4A')
        .replace(/color\s*:\s*#(?:f1f5f9|F1F5F9)/g,'color:#0F2A4A')
        .replace(/color\s*:\s*#(?:cbd5e1|CBD5E1)/g,'color:#1E3A5F')
        .replace(/color\s*:\s*#(?:94a3b8|94A3B8)/g,'color:#3D5A80');
      if (fixed !== orig) {
        el.setAttribute('data-dark-style', orig);
        el.setAttribute('style', fixed);
      }
    });
  }

  function restoreInlineColors() {
    document.querySelectorAll('[data-dark-style]').forEach(function (el) {
      el.setAttribute('style', el.getAttribute('data-dark-style'));
      el.removeAttribute('data-dark-style');
    });
  }

  /* ---- Toggle button ---- */
  function injectToggle() {
    if (document.getElementById('theme-toggle')) return;
    var btn = document.createElement('button');
    btn.id = 'theme-toggle';
    btn.setAttribute('aria-label', '切換亮暗主題');
    var nav = document.querySelector('.nav-bar, #nav, .nav-glass, nav');
    if (!nav) return;
    nav.appendChild(btn);
    btn.addEventListener('click', toggleTheme);
  }

  function updateBtn(light) {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    if (BOOK) { btn.textContent = light ? '深色' : '亮色'; btn.setAttribute('aria-label', light ? '切換成深色閱讀' : '切換成亮色閱讀'); return; }
    btn.innerHTML = light ? '🌙&nbsp;暗色' : '☀️&nbsp;亮色';
  }

  /* ---- Apply / remove theme ---- */
  function applyTheme(light, animate) {
    if (animate && document.body) {
      document.body.style.transition = 'background 0.35s, color 0.3s';
    }
    if (light) {
      ROOT.classList.add('light-mode');
      if (!BOOK) fixInlineColors();
    } else {
      restoreInlineColors();
      ROOT.classList.remove('light-mode');
    }
    if (animate && document.body) {
      setTimeout(function () { document.body.style.transition = ''; }, 400);
    }
    updateBtn(light);
  }

  function toggleTheme() {
    var isLight = !ROOT.classList.contains('light-mode');
    localStorage.setItem(KEY, isLight ? 'light' : 'dark');
    applyTheme(isLight, true);
  }

  /* ---- Keyboard accessibility for onclick elements ----
     可點擊的 span / div（圖片燈箱、卡片、影片等）原本只綁了滑鼠
     onclick；這裡讓它們可用 Tab 聚焦、並以 Enter / 空白鍵觸發。 */
  function enhanceKeyboardA11y() {
    var sel = '[onclick], .term-card, .limit-card';
    document.querySelectorAll(sel).forEach(function (el) {
      var tag = el.tagName.toLowerCase();
      if (tag === 'a' || tag === 'button') return;      /* 已原生可用 */
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
      el.addEventListener('keydown', function (e) {
        /* 只在「元素本身」有焦點時觸發；避免彈窗內按 Enter 冒泡到背景而誤關彈窗 */
        if (e.target !== el) return;
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          el.click();
        }
      });
    });
  }

  /* ---- 詳解彈窗 Detail modal ----
     用法：卡片加 data-detail（可選 data-detail-title、data-detail-color），
     卡片內放 <template class="detail-tpl">…</template>，內文用
     .dm-plain / .dm-analogy / .dm-example(.dm-ask) / .dm-you / .dm-caution / .dm-prompt */
  var dmLastFocus = null;

  function cardTitle(card) {
    var h = card.querySelector('h3, h4, .tool-name, .auto-name, .cap-title, .arch-box-title, .limit-title, .detail-title');
    if (h) return h.textContent.replace(/\s+/g, ' ').trim();
    var d = card.querySelector('div, p');
    return (d ? d.textContent : card.textContent).replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  function buildDetailModal() {
    var m = document.getElementById('detailModal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'detailModal';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-labelledby', 'dmTitle');
    m.hidden = true;
    m.innerHTML =
      '<div class="dm-box" id="dmBox">' +
        '<div class="dm-bar" id="dmBar"></div>' +
        '<button type="button" class="dm-close" id="dmClose" aria-label="關閉詳細說明">✕</button>' +
        '<h2 class="dm-title" id="dmTitle"></h2>' +
        '<div class="dm-body" id="dmBody"></div>' +
      '</div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) { if (e.target === m) closeDetail(); });
    document.getElementById('dmClose').addEventListener('click', closeDetail);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !m.hidden) closeDetail();
    });
    return m;
  }

  function openDetail(card) {
    var tpl = card.querySelector('template.detail-tpl');
    if (!tpl) return;
    var m = buildDetailModal();
    document.getElementById('dmTitle').textContent =
      card.getAttribute('data-detail-title') || cardTitle(card);
    var body = document.getElementById('dmBody');
    body.innerHTML = '';
    body.appendChild(tpl.content.cloneNode(true));
    document.getElementById('dmBar').style.background =
      card.getAttribute('data-detail-color') || '';
    dmLastFocus = card;
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    document.getElementById('dmBox').scrollTop = 0;
    document.getElementById('dmClose').focus();
  }

  function closeDetail() {
    var m = document.getElementById('detailModal');
    if (!m || m.hidden) return;
    m.hidden = true;
    document.body.style.overflow = '';
    if (dmLastFocus) dmLastFocus.focus();
  }

  /* 在卡片內加「📖 看詳解 →」提示；橫向 flex/grid 卡片則加到最後一個內容區塊裡 */
  function addHint(card) {
    if (card.querySelector('.detail-hint')) return;
    var target = card;
    var cs = window.getComputedStyle(card);
    var isRow = (cs.display.indexOf('flex') > -1 && cs.flexDirection.indexOf('column') !== 0) ||
                cs.display.indexOf('grid') > -1;
    if (isRow) {
      var kids = Array.prototype.filter.call(card.children, function (c) {
        return c.tagName !== 'TEMPLATE' && c.tagName !== 'SCRIPT';
      });
      if (kids.length) target = kids[kids.length - 1];
    }
    var s = document.createElement('span');
    s.className = 'detail-hint';
    s.textContent = BOOK ? (card.hasAttribute('data-inline') ? '展開說明 ＋' : '看詳解 →') : '📖 看詳解 →';
    target.appendChild(s);
  }

  /* 短詳解：在卡片裡展開／收起，不開彈窗（只用在 u-book 頁面） */
  function toggleInline(card) {
    var box = card.querySelector(':scope > .dm-inline');
    if (!box) {
      box = document.createElement('div');
      box.className = 'dm-inline';
      box.id = 'dmi-' + Math.random().toString(36).slice(2, 8);
      box.appendChild(card.querySelector('template.detail-tpl').content.cloneNode(true));
      box.hidden = true;
      card.appendChild(box);
      card.setAttribute('aria-controls', box.id);
    }
    box.hidden = !box.hidden;
    card.setAttribute('aria-expanded', String(!box.hidden));
    var hint = card.querySelector('.detail-hint');
    if (hint) hint.textContent = box.hidden ? '展開說明 ＋' : '收起說明 －';
  }

  function initDetailCards() {
    document.querySelectorAll('[data-detail]').forEach(function (card) {
      if (BOOK) {
        var tpl = card.querySelector('template.detail-tpl');
        if (tpl && tpl.content.textContent.replace(/\s+/g, '').length <= INLINE_MAX) {
          card.setAttribute('data-inline', '');
          card.setAttribute('aria-expanded', 'false');
        }
      }
      addHint(card);
      card.classList.add('has-detail');
      if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.addEventListener('click', function (e) {
        if (e.target.closest('a, button, input, textarea, select, .copy-btn, .dm-inline')) return;
        if (card.hasAttribute('data-inline')) toggleInline(card); else openDetail(card);
      });
      card.addEventListener('keydown', function (e) {
        if (e.target !== card) return;
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          if (card.hasAttribute('data-inline')) toggleInline(card); else openDetail(card);
        }
      });
    });
    /* unit3 限制卡沿用自己的 #limitModal，這裡只補上「可以點」的提示 */
    document.querySelectorAll('.limit-card').forEach(addHint);
  }

  /* ---- Init on DOM ready ---- */
  document.addEventListener('DOMContentLoaded', function () {
    injectToggle();
    /* 窄螢幕導覽列可左右滑：把目前所在單元捲到看得到的位置 */
    var act = document.querySelector('.site-links .active');
    if (act) {
      var bar = act.parentNode;
      if (bar.scrollWidth > bar.clientWidth) {
        bar.scrollLeft = act.offsetLeft - bar.offsetLeft - (bar.clientWidth - act.offsetWidth) / 2;
      }
    }
    /* Class already set by inline <head> script if needed;
       just run the inline color fixer if we're in light mode. */
    if (ROOT.classList.contains('light-mode') && !BOOK) {
      fixInlineColors();
    }
    updateBtn(ROOT.classList.contains('light-mode'));
    enhanceKeyboardA11y();
    initDetailCards();
  });
})();
