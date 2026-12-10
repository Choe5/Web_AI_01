// 端對端：暫時家目錄＋假公司，透過 WebSocket 測員工管理的讀卡、存檔、權限。
// 用法：node e2e19.js <dist> <工作目錄> [ui]   （ui：只開伺服器、印網址、不結束）
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const [, , dist, work, mode] = process.argv;
const HOME = path.join(work, "home"), PROJ = path.join(work, "測試公司"), AG = path.join(PROJ, ".claude", "agents");
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(AG, { recursive: true });
fs.mkdirSync(path.join(HOME, ".pixel-agents"), { recursive: true });
fs.writeFileSync(path.join(AG, "strategy-advisor.md"),
  "---\nname: strategy-advisor\nnickname: 老周\ngender: male\ndepartment: 策略與商品部\ndescription: 經營策略顧問。評估新商品值不值得做。老闆問值不值得時交給他。\ntools: Read, Glob\nmodel: opus\nskills:\n  - fact-rule\nmemory: project\ncolor: purple\n---\n\n# 你是誰\n你是公司的經營策略顧問，名字叫周文德，大家叫你「老周」。\n\n# 說話風格\n- 穩重\n");
fs.writeFileSync(path.join(AG, "social-editor.md"),
  ("﻿---\nname: social-editor\ndescription: 社群編輯。寫 IG 和 FB 貼文。老闆提到社群時交給他。\ntools: Read, Write\nmodel: sonnet\nmemory: project\ncolor: blue\n---\n\n# 你是誰\n你是行銷團隊的社群編輯。\n").replace(/\n/g, "\r\n"));
fs.writeFileSync(path.join(AG, "market-researcher.md"),
  "---\nname: market-researcher\nnickname: 阿行\ngender: female\ndepartment: 策略與商品部\ndescription: 市場研究員。查市場和競品。\nmodel: sonnet\n---\n\n# 你是誰\n你是市場研究員，大家叫你「阿行」。\n");
fs.writeFileSync(path.join(HOME, ".pixel-agents", "config.json"), JSON.stringify({ directories: [{ name: "測試公司", path: PROJ }], hooksConsent: { claude: "declined" } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = { ...process.env, USERPROFILE: HOME, HOME, PIXEL_AGENTS_NO_BROWSER: "1" };
const srv = spawn(process.execPath, [path.join(dist, "cli.cjs"), "--no-terminal"], { env, stdio: ["ignore", "pipe", "pipe"] });
let out = ""; srv.stdout.on("data", (d) => (out += d)); srv.stderr.on("data", (d) => (out += d));
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? "  ✓ " : "  ✗ ") + m); };

function connect(url, origin) {
  const ws = new WebSocket(url, origin ? { headers: { origin } } : undefined), msgs = [];
  ws.onmessage = (ev) => { try { msgs.push(JSON.parse(ev.data)); } catch {} };
  const ready = new Promise((res) => { ws.onopen = () => res("open"); ws.onerror = () => res("error"); ws.onclose = (e) => res("close:" + e.code); });
  const ask = async (msg, type) => { const reqId = "t" + Math.random().toString(36).slice(2); ws.send(JSON.stringify({ ...msg, reqId })); for (let i = 0; i < 40; i++) { const m = msgs.find((x) => x.type === type && x.reqId === reqId); if (m) return m; await sleep(100); } return null; };
  return { ws, msgs, ready, ask };
}

async function main() {
  for (let i = 0; i < 60 && !/token=/.test(out); i++) await sleep(250);
  const url = out.match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[A-Za-z0-9_-]+/)?.[0];
  if (!url) throw new Error("伺服器沒有啟動：\n" + out);
  const port = new URL(url).port, origin = `http://127.0.0.1:${port}`;
  if (mode === "ui") { fs.writeFileSync(path.join(work, "ui.url"), url); console.log("UI " + url); return new Promise(() => {}); }
  const wsUrl = url.replace("http", "ws").replace("/?", "/ws?");
  const A = connect(wsUrl, origin);
  ok((await A.ready) === "open", "有 token 的連線打得開");
  A.ws.send(JSON.stringify({ type: "webviewReady" }));
  await sleep(800);

  console.log("讀卡");
  let r = await A.ask({ type: "zhRoleGet", path: PROJ, fileCode: "strategy-advisor" }, "zhRoleCard");
  ok(r && r.ok && r.card.code === "strategy-advisor" && r.card.fields.nickname === "老周" && r.card.fields.title === "經營策略顧問", "讀到代號、暱稱、職稱");
  ok(r.card.other.join("|") === "tools: Read, Glob|skills:|  - fact-rule|memory: project|color: purple", "其他設定（唯讀）完整列出");
  ok(r.card.body.startsWith("# 你是誰") && r.card.models.includes("opus"), "內文和模型清單");
  const card = r.card;

  console.log("試算與存檔");
  const before = fs.readFileSync(path.join(AG, "strategy-advisor.md"), "utf8");
  r = await A.ask({ type: "zhRoleSave", path: PROJ, fileCode: "strategy-advisor", baseHash: card.hash, fields: { ...card.fields, department: "經營企劃部", nickname: "周哥" }, syncBody: true, dryRun: true }, "zhRoleSaved");
  ok(r && r.ok && r.dryRun && r.changes.length === 3, "試算列出 3 處修改（部門、暱稱、提示詞）");
  ok(fs.readFileSync(path.join(AG, "strategy-advisor.md"), "utf8") === before, "試算沒有寫檔");
  let mark = A.msgs.length; const t0 = Date.now();
  r = await A.ask({ type: "zhRoleSave", path: PROJ, fileCode: "strategy-advisor", baseHash: card.hash, fields: { ...card.fields, department: "經營企劃部", nickname: "周哥" }, syncBody: true }, "zhRoleSaved");
  const after = fs.readFileSync(path.join(AG, "strategy-advisor.md"), "utf8");
  ok(r && r.ok && after.includes("department: 經營企劃部") && after.includes("大家叫你「周哥」"), "存檔成功，提示詞稱呼也換了");
  ok(fs.existsSync(path.join(PROJ, r.backup)) && fs.readFileSync(path.join(PROJ, r.backup), "utf8") === before, "備份在 " + r.backup);
  let desks = null;
  for (let i = 0; i < 30 && !desks; i++) { desks = A.msgs.slice(mark).find((m) => m.type === "zhDesks"); if (!desks) await sleep(100); }
  const sa = desks?.folders?.[0]?.desks?.find((d) => d.code === "strategy-advisor");
  ok(sa && sa.department === "經營企劃部" && sa.name === "周哥", `看板立刻推送新資料（${Date.now() - t0} ms，不用等 10 秒）`);

  console.log("課程格式（BOM + CRLF）");
  r = await A.ask({ type: "zhRoleGet", path: PROJ, fileCode: "social-editor" }, "zhRoleCard");
  const sbefore = fs.readFileSync(path.join(AG, "social-editor.md"), "utf8");
  r = await A.ask({ type: "zhRoleSave", path: PROJ, fileCode: "social-editor", baseHash: r.card.hash, fields: { ...r.card.fields, nickname: "小晴", gender: "female", department: "行銷部" } }, "zhRoleSaved");
  const safter = fs.readFileSync(path.join(AG, "social-editor.md"), "utf8");
  ok(r.ok && safter.replace("nickname: 小晴\r\ngender: female\r\ndepartment: 行銷部\r\n", "") === sbefore, "只多三行，BOM 和 CRLF 不變");

  console.log("衝突與路徑");
  r = await A.ask({ type: "zhRoleSave", path: PROJ, fileCode: "strategy-advisor", baseHash: card.hash, fields: { ...card.fields, department: "X" } }, "zhRoleSaved");
  ok(r && !r.ok && r.conflict, "用舊的 hash 存檔被拒絕（衝突）");
  r = await A.ask({ type: "zhRoleGet", path: path.join(work, "別的公司"), fileCode: "strategy-advisor" }, "zhRoleCard");
  ok(r && !r.ok, "名單外的資料夾：" + r?.error);
  r = await A.ask({ type: "zhRoleGet", path: PROJ, fileCode: "../../home/.pixel-agents/config" }, "zhRoleCard");
  ok(r && !r.ok, "路徑跳脫：" + r?.error);

  console.log("權限");
  const RO = connect(wsUrl.replace(/token=[^&]+/, "token=wrong"), origin);
  ok((await RO.ready) === "open", "錯的 token 只能用唯讀模式連線");
  const roBefore = fs.readFileSync(path.join(AG, "market-researcher.md"), "utf8");
  r = await RO.ask({ type: "zhRoleSave", path: PROJ, fileCode: "market-researcher", baseHash: "x", fields: { department: "被改了" } }, "zhRoleSaved");
  ok(r && !r.ok && /僅檢視/.test(r.error) && fs.readFileSync(path.join(AG, "market-researcher.md"), "utf8") === roBefore, "唯讀連線存檔被拒絕，檔案沒變");
  r = await RO.ask({ type: "zhRoleGet", path: PROJ, fileCode: "market-researcher" }, "zhRoleCard");
  ok(r && !r.ok, "唯讀連線也不能讀提示詞內文");
  const EV = connect(wsUrl, "http://evil.example");
  const evr = await EV.ready;
  ok(evr !== "open" || (await sleep(300), EV.ws.readyState !== 1), "其他網站（Origin 不符）連不上：" + evr);

  console.log(`\n通過 ${pass}，失敗 ${fail}`);
  A.ws.close(); RO.ws.close();
}
main().catch((e) => { console.error(e); fail++; }).finally(() => { if (mode !== "ui") { srv.kill(); setTimeout(() => process.exit(fail ? 1 : 0), 300); } });
