/* Claude Code 一人公司系列（cc0～cc10）共用互動：
   游標光暈、捲動淡入、導覽列縮小、程式碼區塊「複製」按鈕。
   亮暗主題、詳解彈窗、鍵盤無障礙由 theme.js 負責。 */
(function () {
  var dot = document.getElementById('cursorDot');
  var ring = document.getElementById('cursorRing');
  var spot = document.getElementById('spotlight');
  var mx = 0, my = 0, rx = 0, ry = 0;
  if (dot && ring) {
    document.addEventListener('mousemove', function (e) {
      mx = e.clientX; my = e.clientY;
      dot.style.left = mx + 'px'; dot.style.top = my + 'px';
      if (spot) spot.style.background = 'radial-gradient(700px at ' + mx + 'px ' + my + 'px,rgba(217,119,87,.07),transparent 70%)';
    });
    (function loop() {
      rx += (mx - rx) * 0.13; ry += (my - ry) * 0.13;
      ring.style.left = rx + 'px'; ring.style.top = ry + 'px';
      requestAnimationFrame(loop);
    })();
    document.querySelectorAll('a,button,summary,.glass').forEach(function (el) {
      el.addEventListener('mouseenter', function () { document.body.classList.add('hovering'); });
      el.addEventListener('mouseleave', function () { document.body.classList.remove('hovering'); });
    });
  }

  /* 全系列關係圖：<div class="cc-map" data-here="skill"></div>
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

  var nav = document.querySelector('.site-nav');
  window.addEventListener('scroll', function () {
    if (nav) nav.classList.toggle('shrunk', window.scrollY > 60);
  });

  if (window.gsap) {
    if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
    gsap.from('.cc-hero-inner', { opacity: 0, y: 48, duration: 1, ease: 'power3.out', delay: 0.15 });
    gsap.utils.toArray('.rev').forEach(function (el, i) {
      gsap.fromTo(el, { opacity: 0, y: 40 }, {
        opacity: 1, y: 0, duration: 0.85, ease: 'power3.out', delay: (i % 3) * 0.08,
        scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none' }
      });
    });
  }

  /* 複製按鈕：.cc-file 內的 <pre> */
  function flash(btn) {
    btn.textContent = '✓ 已複製';
    btn.classList.add('copied');
    setTimeout(function () { btn.textContent = '複製'; btn.classList.remove('copied'); }, 2000);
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
        navigator.clipboard.writeText(text).then(function () { flash(btn); }, fallback);
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        flash(btn);
      }
    });
    head.appendChild(btn);
  });
  /* 觀念小測驗：<div class="cc-quiz" data-quiz>，每題 <fieldset class="cc-quiz-q" data-answer="正確選項序號"> */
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
})();
