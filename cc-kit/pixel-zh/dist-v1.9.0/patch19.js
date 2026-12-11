// v1.8.10-zh -> v1.9.0-zh：員工管理。每條規則必須剛好出現指定次數，否則整個中止、不寫檔。
const fs = require("fs");
const path = require("path");
const dist = process.argv[2];
if (!dist) throw new Error("usage: node patch19.js <PixelOffice/app/dist>");
const CLI = path.join(dist, "cli.cjs");
const WEB = path.join(dist, "webview/assets/index-DnM8GP5n.js");
const HTML = path.join(dist, "webview/index.html");
const SERVER_INJECT = fs.readFileSync(path.join(__dirname, "server-inject.js"), "utf8").trim();
const WEB_INJECT = fs.readFileSync(path.join(__dirname, "web-inject.js"), "utf8").trim();

function apply(file, rules) {
  let s = fs.readFileSync(file, "utf8");
  for (const [name, from, to, count = 1] of rules) {
    const n = s.split(from).length - 1;
    if (n !== count) throw new Error(`${path.basename(file)} 規則「${name}」應出現 ${count} 次，實際 ${n} 次`);
    s = s.split(from).join(to);
  }
  return s;
}

const cli = apply(CLI, [
  ["S1-讀欄位時解開引號", 'return r?r.replace(new RegExp(`^${t}\\\\s*:\\\\s*`),"").trim().replace(/^([\'"])(.*)\\1$/,"$2").trim():""}',
    'return r?zhUnq(r.replace(new RegExp(`^${t}\\\\s*:\\\\s*`),"").trim()):""}'],
  ["S2-職稱也解開引號", 'if(s=s.replace(/^([\'"])(.*)\\1$/,"$2").trim(),!s||s===">"||s==="|")return null;let i=s.indexOf("\\u3002")',
    'if(s=zhUnq(s),!s||s===">"||s==="|")return null;let i=s.indexOf("\\u3002")'],
  ["S3-員工管理伺服器函式", "var $Ae=40,u8=12;", "var $Ae=40,u8=12;" + SERVER_INJECT + "\n"],
  ["S4-讀卡與存檔訊息", 'case"zhStopVoice":',
    'case"zhRoleGet":{let o;try{o=zhRoleOpen(e.path,e.fileCode)}catch(x){o={error:"讀不到角色卡："+(x?.message||x)}}t(o.error?{type:"zhRoleCard",reqId:e.reqId,ok:!1,error:o.error}:{type:"zhRoleCard",reqId:e.reqId,ok:!0,card:zhRoleData(o)});break}case"zhRoleSave":{let o;try{o=zhRoleSave(e)}catch(x){o={ok:!1,error:"存檔失敗："+(x?.message||x)}}t({type:"zhRoleSaved",reqId:e.reqId,dryRun:!!e.dryRun,...o});o.ok&&!e.dryRun&&!o.noChange&&Vg(b=>s.broadcast(b));break}case"zhStopVoice":'],
  ["S5-唯讀連線不能改", 'e.type){case"setHooksEnabled":{let i=Gs(e.providerId)',
    'e.type){case"zhRoleGet":case"zhRoleSave":t({type:e.type==="zhRoleGet"?"zhRoleCard":"zhRoleSaved",reqId:e.reqId,ok:!1,error:"僅檢視模式，無法修改員工資料"});return;case"setHooksEnabled":{let i=Gs(e.providerId)'],
  ["S7-不沿用別的版本", "let a=o.find(y=>y.servesSpa===s&&Uk(y.standalone,n));if(a)return",
    "let a=o.find(y=>y.servesSpa===s&&Uk(y.standalone,n));if(a&&s&&a.zhVersion!==\"1.9.0-zh\"){console.error(\"\\n已經有另一個像素辦公室在執行（\"+(a.zhVersion?\"版本 v\"+a.zhVersion:\"舊版本\")+\"，程式編號 \"+a.pid+\"），這次打開的是 v1.9.0-zh。\\n兩個版本不能同時開。請先關掉舊的那個黑色視窗（或在工作管理員結束程式編號 \"+a.pid+\" 的 Node.js），再雙擊一次「開啟像素辦公室」。\\n\");process.exit(1)}if(a)return"],
  ["S8-記錄版本", "servesSpa:s,protocol:Tf,", "servesSpa:s,protocol:Tf,zhVersion:\"1.9.0-zh\","],
  ["S6-版號", 'extensionVersion:"1.8.10-zh"', 'extensionVersion:"1.9.0-zh"'],
]);

const web = apply(WEB, [
  ["W1-工位帶檔名與資料夾", "const obj={key,name:definition.name,",
    "const obj={key,fileCode:temporary||group.other?void 0:definition.fileCode,folderPath:temporary||group.other?void 0:group.key,name:definition.name,"],
  ["W2-卡片可否編輯", "const prefs=zhUsePrefs(),gender=prefs.avatars?.[e.key]||e.gender||\"\";",
    "const zhRO=ob().readOnly,canEdit=!zhRO&&!clone&&!n&&!e.temp&&!!e.fileCode&&!!e.folderPath,prefs=zhUsePrefs(),gender=prefs.avatars?.[e.key]||e.gender||\"\";"],
  ["W3-雙擊開編輯", 'return(0,L.jsxs)("div",{role:"listitem",className:`zdb-desk',
    'const zhEdit=()=>zhOpenStaffEditor({path:e.folderPath,fileCode:e.fileCode,label:fullTitle,working:zy(e.state)});return(0,L.jsxs)("div",{role:"listitem",onDoubleClick:canEdit?ev=>{ev.preventDefault();zhEdit()}:void 0,title:canEdit?"按兩下編輯員工資料":void 0,className:`zdb-desk'],
  ["W4-職稱按 Enter 也能開", 'className:"zdb-title",tabIndex:clone?-1:0,title:fullTitle,',
    'className:"zdb-title",tabIndex:clone?-1:0,title:canEdit?fullTitle+"（按 Enter 編輯員工資料）":fullTitle,"data-zh-edit":canEdit?e.folderPath+"|"+e.fileCode:void 0,onKeyDown:canEdit?ev=>{ev.key==="Enter"&&(ev.preventDefault(),zhEdit())}:void 0,'],
  ["W5-設定裡的員工管理", "(0,L.jsx)(ZhAvatarSettings,{folders,prefs})]})}",
    "(0,L.jsx)(ZhStaffManager,{folders,readOnly:voice.readOnly}),(0,L.jsx)(ZhAvatarSettings,{folders,prefs})]})}"],
  ["W6-員工管理元件", "function ZhAvatarSettings({folders,prefs}){", WEB_INJECT + "\nfunction ZhAvatarSettings({folders,prefs}){"],
  ["W7-掛上編輯視窗", ".render((0,L.jsx)(l.StrictMode,{children:(0,L.jsx)(Mb,{})}))",
    '.render((0,L.jsx)(l.StrictMode,{children:(0,L.jsxs)(L.Fragment,{children:[(0,L.jsx)(Mb,{},"main"),(0,L.jsx)(ZhStaffEditorHost,{},"zh-staff-editor")]})}))'],
  ["W8-版號標籤", "1.8.10-zh", "1.9.0-zh"],
  ["W10-停止朗讀", 'title:r?`中斷目前正在朗讀的語音（全域）`:`現在沒有在朗讀`,onClick:()=>{n(!0),B.send({type:`zhStopVoice`})},children:t?`中斷中…`:`⏹ 全域中斷`',
    'title:r?`停止正在朗讀的語音（只停聲音，不會停止員工的工作）`:`現在沒有在朗讀`,onClick:()=>{n(!0),B.send({type:`zhStopVoice`})},children:t?`停止中…`:`⏹ 停止朗讀`'],
  ["W9-更新內容", "m=[{version:`1.8`,sections:[{title:`溫馨像素辦公室`", "m=[{version:`1.9`,sections:[{title:`員工管理`,items:[`按兩下員工卡片，或到「設定 → 員工管理」，就能修改暱稱、職稱、性別、模型、部門和工作描述；完整提示詞放在進階編輯模式。`,`存檔前列出要改的每一行；寫入前自動備份到 .claude/agents-backup/，存好後看板馬上更新。`,`改暱稱時可以一起更新提示詞裡的稱呼（包括語音朗讀包寫的名字）；已經有別的版本的辦公室在執行時，黑色視窗會提醒先關掉。`,`「⏹ 全域中斷」改名為「⏹ 停止朗讀」：它只停止語音朗讀，不會停止員工的工作。`]}],contributors:[]},{version:`1.8`,sections:[{title:`溫馨像素辦公室`"],
]);

const html = apply(HTML, [["H1-快取版號", "1.8.10-zh", "1.9.0-zh", 2]]);

fs.writeFileSync(CLI, cli);
fs.writeFileSync(WEB, web);
fs.writeFileSync(HTML, html);
console.log("patched OK");
