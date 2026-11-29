/* Claude Code 一人公司系列（cc1～cc8）共用互動：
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
})();
