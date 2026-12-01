# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Static AI education course website in Traditional Chinese, targeting retirees and non-technical learners. The live site is a set of hand-authored HTML pages in the repo root; the Markdown files are **content source only** (manually transcribed into the HTML — there is no build step or runtime Markdown parsing).

## Running the Site

No build step. Open directly or use a local server:

```bash
python -m http.server 8000
# then visit http://localhost:8000/
```

## Architecture

The site is 8 self-contained HTML pages in the root. Each page embeds its own `<style>` block (dark theme is the default) and loads two shared files: `theme.css` (light-mode override layer) and `theme.js` (theme toggle + accessibility helpers).

```
/                          # Live site (hand-authored HTML) + Markdown source
  index.html               # Landing page (hero, marquee, unit grid, timeline)
  unit1.html               # Unit 1 — AI 基礎知識 (fundamentals & history)
  unit2.html               # Unit 2 — AI 應用介紹 (tools & prompt engineering)
  unit3.html               # Unit 3 — ChatGPT/Gemini 實作 (largest page)
  unit4.html               # Unit 4 — 其他 AI 工具、Agent、影片生成
  unit5.html               # Unit 5 — 安全與未來 (ethics, privacy, governance)
  unit6.html               # Glossary — 名詞解釋 (term cards + search/modal)
  unit7.html               # Instructor bio — 講師介紹
  cc0.html ~ cc10.html     # Advanced series「Claude Code 一人公司」: cc0 prerequisites + 10 lessons, all built
  cc-progress.html         # cc learning-progress page: each lesson's 成果驗收 as checkboxes (localStorage `cc-progress`) + expected folder + answers
  cc.css                   # Shared styles for cc*.html (base + components + their light-mode rules)
  cc.js                    # Shared cc*.html behaviour: cursor, GSAP reveals, nav shrink, .cc-file copy buttons
  theme.css                # Shared light-mode overrides + a11y rules
  theme.js                 # Shared theme toggle, inline-color fixer, keyboard a11y
  01-..md ~ 07-..md        # Content SOURCE (mirror of the HTML; keep in sync)
  cc0-..md ~ cc10-..md     # Content SOURCE for the cc series
  cc-kit/                  # Downloadable practice packs (小丘烘焙 起始包／完成版 zip); rebuild with `python cc-kit/build_kit.py` (pulls templates from cc*.html)
  icon.png game.jpg prompt.png profile.jpg file01_T2V.mp4   # Assets
/.cursor/                  # Cursor AI workspace config & UI/UX skill data
```

> Claude Code series (cc*.html): unlike unit pages, these have no embedded `<style>` — load `cc.css` then `theme.css`, and `cc.js` then `theme.js`. Accent is Claude orange `#D97757` (light mode darkens orange text to `#C2410C`). Teach on the **desktop app (Code tab)** first; terminal (CLI) steps go only in the collapsed `<details class="cc-cli">` box at the end of each lesson. Copyable templates use `.cc-file` (`.cc-file-head` + `<pre>`); `cc.js` adds the 複製 button. Every lesson has the same skeleton: goals → `<div class="cc-map" data-here="…">` (cc.js draws the series map and highlights the node) → `.cc-prep` 前置準備 → sections → `<details class="cc-faq">` 小白常見疑問 → 成果驗收 checklist → CLI box. Practice data numbers (e.g. week-4 revenue total 100,860) are shared across cc5/cc6/cc8/cc9 and cc-kit — change them together; so are the shop rules (open daily 7:00–18:00, closed the first Monday of each month; morning briefing scheduled at 6:30, tested with `/daily-briefing 2026-11-29`). Every cc page shows the material version next to the top-left logo (`<span class="cc-ver" title="…更新日期 YYYY-MM-DD">v1.x</span>`); bump the number and date on all 12 pages (cc0–cc10 + cc-progress) with one sed when publishing a revision (v1.0 first release, v1.1–v1.10 = review rounds 1–10). Each lesson's 成果驗收 ends with a `.cc-goal-link` to cc-progress.html; cc-progress.html copies those checklist items, so when a checklist item, the practice answers or a lesson is added/changed, update its card there too (and its `.md` mirror `cc-progress-學習進度.md`). The three learning routes (A 快速體驗 1/2/4/5; B 團隊 = A + 6/8/9; C 進階 = B + 7/9排程/10; lesson 3 is a reference for any stage) appear on both cc-progress.html and index.html `#cc` — keep them in sync; the progress page's route switcher counts lessons per route (`ROUTE_SETS`, localStorage `cc-progress-route`; the 完整課程 button = lessons 0–10 minus optional 7); a lesson checklist item with `data-route="C"` (cc9's schedule test) counts only when route C is selected — add new items at the end so saved checkbox keys (`ccN-i`) don't shift. cc10 ends with a `.cc-quiz` concept quiz (behaviour in cc.js; `data-answer` = index of the correct option). The morning briefing has three modes: practice `/daily-briefing 2026-11-29`, schedule test (same date in the scheduled instructions), real use `/daily-briefing`. When a new lesson is added, update the nav links on every cc page (only built lessons are linked), the roadmap in cc1, the cards in cc-progress.html, and the `#cc` cards in index.html; also fix the prev/next pager of its neighbours.

> Note: the original `html5up-prologue` template has been fully superseded and removed — no HTML references it. When editing content, change the HTML (the live site) and mirror the change back into the matching `.md`.

## Detail popups (詳解彈窗)

Cards stay short; longer plain-language explanations live in a popup handled by `theme.js` (`initDetailCards`) and styled in `theme.css` (`#detailModal`, `.dm-*`).

```html
<div class="glass" data-detail data-detail-title="彈窗標題" data-detail-color="#3B82F6">
  …visible card content…
  <template class="detail-tpl">
    <p class="dm-plain">白話說明</p>
    <div class="dm-analogy">💡 生活化比喻</div>
    <div class="dm-example">📌 實際例子</div>      <!-- add .dm-ask → 「💬 你可以這樣問」 -->
    <div class="dm-you">🙋 對你的意義</div>
    <div class="dm-caution">⚠️ 注意</div>
    <ul class="dm-facts"><li><b>適合誰</b>…</li></ul>
  </template>
</div>
```

- `theme.js` auto-adds the「📖 看詳解 →」hint, `tabindex`/`role=button`, click + Enter/Space handling, Esc/backdrop close and focus return.
- Always set `data-detail-title` when the card has no `h3`/title element.
- Use classes only inside templates (no inline colors) so light mode works.
- unit3 limit cards keep their own `#limitModal`; their extra content goes in a hidden `<div class="limit-more" hidden>` inside each card.
- Popup content exists only in the HTML; do not mirror it into the `.md` files. Factual changes to visible content must still be mirrored.

## Content rules

- Audience: complete beginners and retirees. Explain jargon in plain words.
- Never write prices; describe free vs paid differences instead. Prefer brand names over version numbers.
- Verify time-sensitive facts (product availability, laws) before writing.

## Content Structure

Course units are sequential and build on each other: Theory (Unit 1) → Applications (Unit 2) → Practical tools (Units 3–4) → Ethics & future (Unit 5). Each unit/page uses headings, tables, cards and emoji for learner engagement, with a consistent dark-mode-first design.

## Tech Stack

- **Content:** Traditional Chinese, hardcoded in HTML (Markdown files are source mirrors)
- **Frontend:** HTML5 + Tailwind CSS (CDN) + inline/embedded CSS; Iconify icons; Google Fonts (Noto Sans TC + Space Grotesk); GSAP + ScrollTrigger for animation
- **Theming:** dark default via per-page `:root` variables; light mode via `theme.css` overrides + `theme.js` runtime inline-color fixer; preference stored in `localStorage` (`ai-course-theme`)
- **No backend, no database, no build toolchain**
- Deployed as static site via GitHub Pages from the `main` branch (root `/`) — pushing to `main` publishes to https://choe5.github.io/Web_AI_01/

## Cursor AI Integration

`.cursor/` contains a `ui-ux-pro-max` skill with CSV-driven design system data (colors, typography, stack templates for React/Vue/Next.js/Astro). Python scripts in that directory support design system queries and generation.
