// 像素辦公室：啟動前檢查 Node.js 版本。
const os = require('os');

const [major, minor] = process.versions.node.split('.').map(Number);
const line = '────────────────────────────────────';

if (major < 20) {
  console.log(line);
  console.log(`你的 Node.js 是 ${process.versions.node} 版，太舊了，像素辦公室需要 20 版以上。`);
  console.log('請到 https://nodejs.org 下載「LTS」版安裝，裝好後再雙擊一次啟動檔。');
  console.log(line);
  process.exit(1);
}

// Node 22.3～22.13 和 23 版在 Windows 有個錯誤：路徑有中文字時可能當掉。
const buggy = process.platform === 'win32' && ((major === 22 && minor >= 3 && minor < 14) || major === 23);
if (buggy) {
  console.log(line);
  console.log(`提醒：你的 Node.js 是 ${process.versions.node} 版。這幾個版本在 Windows 上，`);
  console.log('資料夾路徑有中文字時可能會當掉。建議到 https://nodejs.org 更新成最新的 LTS 版。');
  const nonAscii = /[^\x00-\x7F]/;
  if (nonAscii.test(__dirname) || nonAscii.test(os.homedir())) {
    console.log('這台電腦一定要先更新：');
    if (nonAscii.test(__dirname)) console.log(`  PixelOffice 資料夾放在有中文字的位置：${__dirname}`);
    if (nonAscii.test(os.homedir())) console.log(`  使用者資料夾有中文字：${os.homedir()}`);
    console.log('更新 Node.js 之後就沒問題。如果不想更新，也可以把 PixelOffice 資料夾');
    console.log('搬到路徑全是英文的位置（例如 C:\\PixelOffice），但使用者資料夾有中文字時一定要更新。');
    console.log(line);
    process.exit(1);
  }
  console.log(line);
}
