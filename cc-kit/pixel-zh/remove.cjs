// 像素辦公室：移除即時偵測，並確認真的拿掉了。
// 1. 執行原版的移除程式（dist/uninstall.cjs）：拿掉 hooks、還原狀態列（額度條）。
// 2. 重新讀 ~/.claude/settings.json，確認：
//    - 沒有任何 hook 指向 .pixel-agents/hooks/；
//    - 狀態列（statusLine）不是像素辦公室的。
// 兩項都通過才顯示「已移除」，結束代碼 0；否則列出還在的項目，結束代碼 1。
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const line = '────────────────────────────────────';
const settingsPath = path.join(os.homedir(), '.claude', 'settings.json');
const isOurs = (cmd) =>
  typeof cmd === 'string' && cmd.replace(/\\/g, '/').toLowerCase().includes('.pixel-agents/hooks/');

/** 讀設定檔，找出還留著的像素辦公室設定。檔案不存在＝沒有東西要移除。 */
function leftovers(file) {
  if (!fs.existsSync(file)) return { ok: true, items: [] };
  let settings;
  try {
    settings = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return { ok: false, items: [`設定檔讀不懂（${e.message}），沒辦法確認`] };
  }
  const items = [];
  const hooks = settings && typeof settings.hooks === 'object' && settings.hooks ? settings.hooks : {};
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) continue;
    for (const g of groups) {
      for (const h of (g && Array.isArray(g.hooks) ? g.hooks : [])) {
        if (h && isOurs(h.command)) items.push(`hook：${event}`);
      }
    }
  }
  const sl = settings && settings.statusLine;
  if (sl && typeof sl === 'object' && isOurs(sl.command)) items.push('狀態列（額度條）');
  return { ok: items.length === 0, items };
}

if (require.main === module) {
  const uninstall = path.join(__dirname, 'dist', 'uninstall.cjs');
  const run = spawnSync(process.execPath, [uninstall], { encoding: 'utf8' });
  const said = `${run.stdout || ''}${run.stderr || ''}`.trim();
  const result = leftovers(settingsPath);
  console.log(line);
  if (result.ok) {
    console.log('已移除：Claude Code 設定檔裡已經沒有像素辦公室的 hooks 和狀態列。');
    console.log('之後再開像素辦公室，它會重新問你要不要開啟即時偵測。');
    console.log(line);
    process.exit(0);
  }
  console.log('沒有移除乾淨，下面這些還在：');
  for (const i of result.items) console.log(`  - ${i}`);
  if (said) console.log(`移除程式的訊息：${said}`);
  console.log(`設定檔位置：${settingsPath}`);
  console.log('請先關掉像素辦公室的黑色視窗再試一次；還是不行，請把這個畫面拍給講師看。');
  console.log(line);
  process.exit(1);
}

module.exports = { leftovers, isOurs };
