// 單元測試：把 patch 後 cli.cjs 裡的員工管理函式抽出來，在暫存資料夾上跑。
const fs = require("fs"), path = require("path"), os = require("os"), vm = require("vm"), crypto = require("crypto");
const cliPath = process.argv[2];
const cli = fs.readFileSync(cliPath, "utf8");
const cut = (a, b) => { const i = cli.indexOf(a), j = cli.indexOf(b, i); if (i < 0 || j < 0) throw new Error("cut " + a); return cli.slice(i, j); };
const code = [
  cut("var zhSF=require(", "\nfunction MAe("),
  cut("function FAe(", "function jAe("),
  cut("function Bg(", "function FAe("),
].join("\n");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zh-staff-"));
const co = path.join(tmp, "公司A"), agents = path.join(co, ".claude", "agents");
fs.mkdirSync(agents, { recursive: true });
const sb = { require, Buffer, console, process, Ey: 14, u8: 12,
  Pe: () => ({ directories: [{ name: "公司A", path: co }] }),
  NAe: (e, t) => path.resolve(e).toLowerCase() === path.resolve(t).toLowerCase(),
  qAe: (f) => { try { return fs.readdirSync(path.join(f, ".claude", "agents"), { withFileTypes: true }).filter(d => d.isFile() && /\.md$/i.test(d.name)).map(d => ({ fileCode: d.name.replace(/\.md$/i, "") })); } catch { return []; } } };
vm.createContext(sb);
vm.runInContext(code + "\nthis.api={zhRoleOpen,zhRoleData,zhRoleSave,zhFieldInfo,zhSplitCard,Bg};", sb);
const { zhRoleOpen, zhRoleData, zhRoleSave, zhSplitCard, zhFieldInfo, Bg } = sb.api;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✓ " + m); } else { fail++; console.log("  ✗ " + m); } };
const put = (name, text) => fs.writeFileSync(path.join(agents, name + ".md"), text);
const get = (name) => fs.readFileSync(path.join(agents, name + ".md"), "utf8");
const open = (name) => zhRoleData(zhRoleOpen(co, name));
const save = (name, fields, extra = {}) => { const c = open(name); return zhRoleSave({ path: co, fileCode: name, baseHash: c.hash, fields: { ...c.fields, ...fields }, ...extra }); };
const lines = s => s.split(/\r?\n/);

const USER = `---
name: ad-planner
nickname: 阿準
gender: male
department: 行銷部
description: 廣告企劃。寫廣告開頭句和文案、規劃受眾分層和預算比例。老闆提到廣告時交給他。
tools: Read, Write, Glob, WebSearch
model: sonnet
skills:
  - fact-rule
memory: project
color: red
---

# 你是誰
你是行銷團隊的廣告企劃，名字叫何準恆，大家叫你「阿準」。重視數據。

# 說話風格
- 常說：「這組我押它」
- 阿準 不在你是誰這節的不算

# 你負責什麼
- 廣告企劃的工作
`;
const COURSE = "﻿" + `---
name: social-editor
description: 社群編輯。寫 IG 和 FB 貼文。老闆提到社群時交給他。
tools: Read, Write, Glob
model: sonnet
memory: project
color: blue
---

# 你是誰
你是行銷團隊的社群編輯。說話親切。

# 你負責什麼
- 貼文
`.replace(/\n/g, "\r\n");

console.log("1. 你的卡：只改部門");
put("ad-planner", USER);
let before = get("ad-planner");
let r = save("ad-planner", { department: "廣告部" }, { dryRun: true });
ok(r.ok && r.dryRun && r.changes.length === 1 && r.changes[0].neu === "department: 廣告部", "試算只列出一行修改");
ok(get("ad-planner") === before, "試算不寫檔");
r = save("ad-planner", { department: "廣告部" });
let after = get("ad-planner"), d = lines(before).map((x, i) => x === lines(after)[i] ? 0 : 1).reduce((a, b) => a + b, 0);
ok(r.ok && d === 1 && lines(after).length === lines(before).length, "只有一行不同，行數一樣");
ok(r.backup && fs.existsSync(path.join(co, r.backup)) && fs.readFileSync(path.join(co, r.backup), "utf8") === before, "備份是原檔內容");
ok(!fs.readdirSync(agents).some(x => !x.endsWith(".md")), "agents 資料夾沒有留下暫存檔");

console.log("2. 課程卡（BOM + CRLF）：補三個欄位");
put("social-editor", COURSE);
before = get("social-editor");
r = save("social-editor", { nickname: "小晴", gender: "female", department: "行銷部" });
after = get("social-editor");
ok(r.ok, "存檔成功");
ok(after.startsWith("﻿---\r\nname: social-editor\r\nnickname: 小晴\r\ngender: female\r\ndepartment: 行銷部\r\ndescription:"), "插在 name 後面，順序 nickname、gender、department");
ok(!/[^\r]\n/.test(after), "全部維持 CRLF");
ok(after.replace(/nickname: 小晴\r\ngender: female\r\ndepartment: 行銷部\r\n/, "") === before, "拿掉新加的三行就和原檔完全一樣");

console.log("3. 特殊字元會加引號，讀回來一樣");
r = save("social-editor", { department: "行銷: 社群 #1", nickname: "#晴" });
let c2 = open("social-editor");
ok(r.ok && c2.fields.department === "行銷: 社群 #1" && c2.fields.nickname === "#晴", "zhRoleData 讀回原值");
ok(/department: "行銷: 社群 #1"/.test(get("social-editor")), "寫成雙引號");
const fr = zhSplitCard(get("social-editor")).a.map(x => x.t).join("\n");
ok(Bg(fr, "department") === "行銷: 社群 #1", "辦公室的 Bg 讀回原值（已補反跳脫）");

console.log("4. 職稱和工作描述");
r = save("social-editor", { title: "社群小編", work: "寫貼文和回留言" });
ok(r.ok && /description: 社群小編。寫貼文和回留言\r\n/.test(get("social-editor")), "合成「職稱。工作描述」");
put("x-period", "---\nname: x-period\ndescription: 審稿員。\nmodel: haiku\n---\nbody\n");
before = get("x-period");
r = save("x-period", { department: "品管" });
ok(r.ok && get("x-period").includes("description: 審稿員。\n"), "沒改職稱時 description 原樣保留（含結尾句號）");

console.log("5. 多行欄位不能改");
put("multi", "---\nname: multi\ndescription: >\n  多行的描述。\n  第二行\nmodel: sonnet\n---\n內文\n");
let cm = open("multi");
ok(cm.multi.description === true, "偵測到 description 是多行");
r = save("multi", { title: "新職稱" });
ok(!r.ok && /多行/.test(r.error), "改職稱被拒絕");
r = save("multi", { nickname: "多多" });
ok(r.ok && get("multi").includes("description: >\n  多行的描述。\n  第二行\n"), "改暱稱可以，多行描述原樣");

console.log("6. 內文");
before = get("ad-planner");
const bodyBefore = before.slice(before.indexOf("\n---\n") + 5);
r = save("ad-planner", { model: "opus" });
after = get("ad-planner");
ok(r.ok && after.slice(after.indexOf("\n---\n") + 5) === bodyBefore, "沒送內文時內文一字不變");
r = save("ad-planner", {}, { body: open("ad-planner").body.replace("重視數據。", "重視數據，也重視創意。") });
ok(r.ok && get("ad-planner").includes("重視數據，也重視創意。") && r.changes.some(x => x.where === "提示詞"), "進階模式改內文");

console.log("7. 同時更新提示詞裡的稱呼");
put("ad-planner", USER);
r = save("ad-planner", { nickname: "小準", title: "廣告專員" }, { syncBody: true, dryRun: true });
ok(r.ok && r.sync.length === 2 && r.sync.every(x => x.status === "replaced"), "暱稱和職稱都找到一處");
ok(r.changes.some(x => x.where === "提示詞" && x.old.includes("「阿準」") && x.neu.includes("「小準」") && x.neu.includes("廣告專員")), "預覽列出提示詞那一行");
r = save("ad-planner", { nickname: "小準", title: "廣告專員" }, { syncBody: true });
after = get("ad-planner");
ok(after.includes("你是行銷團隊的廣告專員，名字叫何準恆，大家叫你「小準」。") && after.includes("- 阿準 不在你是誰這節的不算") && after.includes("- 廣告企劃的工作"), "只換「# 你是誰」那一節");
put("social-editor", COURSE);
r = save("social-editor", { nickname: "小晴", title: "社群小編" }, { syncBody: true });
ok(r.ok && r.sync.find(x => x.kind === "nickname").status === "noOld" && r.sync.find(x => x.kind === "title").status === "replaced", "課程卡：沒有舊暱稱就不換，職稱照換");
ok(get("social-editor").includes("你是行銷團隊的社群小編。"), "課程卡職稱已換");
put("dup", "---\nname: dup\nnickname: 阿準\ndescription: 企劃。做事\n---\n# 你是誰\n大家叫你「阿準」，也叫你「阿準」。\n");
r = save("dup", { nickname: "準準" }, { syncBody: true });
ok(r.ok && r.sync[0].status === "multiple" && get("dup").includes("大家叫你「阿準」，也叫你「阿準」。"), "找到兩處就不換");

put("vp", "---\nname: vp\nnickname: 阿準\ndescription: 廣告企劃。做事\n---\n你的名字叫何準恆，大家叫你「阿準」。\n\n# 你是誰\n你是行銷團隊的廣告企劃。\n\n# 工作步驟\n- 阿準 「阿準」 在別節的不算\n");
r = save("vp", { nickname: "準哥", title: "廣告專員" }, { syncBody: true });
ok(r.ok && r.sync.every(x => x.status === "replaced") && get("vp").startsWith("---\nname: vp\nnickname: 準哥\ndescription: 廣告專員。做事\n---\n你的名字叫何準恆，大家叫你「準哥」。\n\n# 你是誰\n你是行銷團隊的廣告專員。\n") && get("vp").includes("- 阿準 「阿準」 在別節的不算"), "語音包寫在最上面的名字也會換，別節不動");
put("vp2", "---\nname: vp2\nnickname: 阿準\ndescription: 企劃。做事\n---\n你的名字叫何準恆，大家叫你「阿準」。\n# 你是誰\n大家都叫你「阿準」。\n");
r = save("vp2", { nickname: "準哥" }, { syncBody: true });
ok(r.ok && r.sync[0].status === "multiple" && r.sync[0].count === 2 && get("vp2").includes("大家都叫你「阿準」"), "開頭和你是誰各一處就算兩處，不換");
put("vp3", "---\nname: vp3\nnickname: 阿準\ndescription: 企劃。做事\n---\n\n# 工作步驟\n大家叫你「阿準」。\n");
r = save("vp3", { nickname: "準哥" }, { syncBody: true, dryRun: true });
ok(r.ok && r.sync[0].status === "noSection", "開頭沒字、也沒有你是誰：不換");

console.log("8. 衝突與檢查");
const c8 = open("ad-planner");
fs.appendFileSync(path.join(agents, "ad-planner.md"), "\n外部修改\n");
r = zhRoleSave({ path: co, fileCode: "ad-planner", baseHash: c8.hash, fields: { ...c8.fields, department: "X" } });
ok(!r.ok && r.conflict, "別的程式改過就拒絕");
ok(save("ad-planner", { gender: "robot" }).ok === false, "性別亂填被拒絕");
ok(save("ad-planner", { model: "gpt-4" }).ok === false, "模型不在清單被拒絕");
ok(save("ad-planner", { title: "有句號。的職稱" }).ok === false, "職稱有句號被拒絕");
ok(save("ad-planner", { title: "", work: "" }).ok === false, "職稱和描述都空被拒絕");
ok(save("ad-planner", { nickname: "一二三四五六七八九十一二三" }).ok === false, "暱稱超過 12 字被拒絕");
r = save("ad-planner", { nickname: "" });
ok(r.ok && !/^nickname:/m.test(get("ad-planner")), "清空暱稱就刪掉那一行");
r = save("ad-planner", {});
ok(r.ok && r.noChange, "沒有修改就不寫檔");

console.log("9. 路徑安全");
ok(!!zhRoleOpen(path.join(tmp, "別的公司"), "ad-planner").error, "名單外的資料夾被拒絕");
ok(!!zhRoleOpen(co, "../ad-planner").error, "檔名有 .. 被拒絕");
ok(!!zhRoleOpen(co, "..\\x").error, "檔名有反斜線被拒絕");
ok(!!zhRoleOpen(co, "nobody").error, "不存在的員工被拒絕");
const co2 = path.join(tmp, "公司B"), real = path.join(tmp, "真資料夾");
fs.mkdirSync(path.join(co2, ".claude"), { recursive: true }); fs.mkdirSync(real);
fs.writeFileSync(path.join(real, "x.md"), "---\nname: x\ndescription: X。\n---\n");
let junctionMade = false;
try { fs.symlinkSync(real, path.join(co2, ".claude", "agents"), "junction"); junctionMade = true; } catch (e) { console.log("  (無法建立 junction：" + e.code + ")"); }
if (junctionMade) { sb.Pe = () => ({ directories: [{ path: co }, { path: co2 }] }); const o = zhRoleOpen(co2, "x"); ok(!!o.error && /捷徑|連結/.test(o.error), "agents 是 junction 被拒絕"); }

console.log("10. 備份只留 20 份");
put("bk", "---\nname: bk\ndescription: 備份測試。\n---\n");
for (let i = 0; i < 23; i++) { const res = save("bk", { department: "部" + i }); if (!res.ok) { console.log(res); break; } }
const bks = fs.readdirSync(path.join(co, ".claude", "agents-backup")).filter(x => x.startsWith("bk-"));
ok(bks.length === 20, "bk 的備份剩 20 份（實際 " + bks.length + "）");
const newest = bks.map(x => fs.readFileSync(path.join(co, ".claude", "agents-backup", x), "utf8")).some(t => t.includes("department: 部21"));
ok(newest, "留下的是最新的幾份");
ok(fs.readdirSync(path.join(co, ".claude", "agents-backup")).some(x => x.startsWith("ad-planner-")), "別人的備份不受影響");

if(process.env.KEEP){console.log(tmp);const B=path.join(co,".claude","agents-backup");for(const x of fs.readdirSync(B).filter(x=>x.startsWith("bk-")).sort())console.log(x, (fs.readFileSync(path.join(B,x),"utf8").match(/department: \S+/)||["-"])[0]);}else fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n通過 ${pass}，失敗 ${fail}`);
process.exit(fail ? 1 : 0);
