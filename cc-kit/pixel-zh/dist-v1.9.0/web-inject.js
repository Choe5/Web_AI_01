var zhRoleWait=new Map;B.onMessage(e=>{if(e&&(e.type==="zhRoleCard"||e.type==="zhRoleSaved")){let f=zhRoleWait.get(e.reqId);f&&(zhRoleWait.delete(e.reqId),f(e))}});
function zhRoleAsk(msg){return new Promise(res=>{let id="r"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);zhRoleWait.set(id,res);B.send({...msg,reqId:id});setTimeout(()=>{zhRoleWait.has(id)&&(zhRoleWait.delete(id),res({ok:!1,error:"辦公室沒有回應，請確認像素辦公室還開著"}))},8e3)})}
var zhEditState=null,zhEditSubs=new Set;function zhOpenStaffEditor(t){if(!t||!t.path||!t.fileCode)return;zhEditState={path:t.path,fileCode:t.fileCode,label:t.label||t.fileCode,working:!!t.working,back:typeof document<"u"?document.activeElement:null};zhEditSubs.forEach(f=>f())}
function zhCloseStaffEditor(){let s=zhEditState,b=s?.back;zhEditState=null;zhEditSubs.forEach(f=>f());setTimeout(()=>{if(!(b&&b.focus&&document.contains(b)))b=s?[...document.querySelectorAll("[data-zh-edit]")].find(x=>x.getAttribute("data-zh-edit")===s.path+"|"+s.fileCode&&x.offsetParent!==null&&x.tabIndex>=0):null;b&&b.focus&&b.focus()},0)}
function zhUseEdit(){return(0,l.useSyncExternalStore)(f=>(zhEditSubs.add(f),()=>zhEditSubs.delete(f)),()=>zhEditState)}
function zhJ(t,p,...c){c=c.flat().filter(x=>x!==null&&x!==void 0&&x!==!1&&x!=="");return c.length>1?(0,L.jsxs)(t,{...(p||{}),children:c}):(0,L.jsx)(t,{...(p||{}),children:c[0]})}
var ZH_SE_CSS=`.zh-se-ov{position:fixed;inset:0;z-index:2147483000;background:#3a26184d;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:28px 14px}
.zh-se-box{--c-bg:#fff7ec;--c-line:#d6b99c;--c-ink:#533829;--c-muted:#78604f;--c-accent:#66814b;--c-btn:#f8e9d8;--c-danger:#b3261e;background:var(--c-bg);color:var(--c-ink);border:1px solid var(--c-line);border-radius:14px;box-shadow:0 12px 40px #603b252e;width:min(640px,100%);padding:18px 22px 20px;font-family:var(--zh-ui-font,inherit);font-size:var(--zh-ui-size,16px);line-height:1.6;outline:none}
.zh-se-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px}
.zh-se-head h2{font-size:1.15em;font-weight:700;margin:0}
.zh-se-x{min-width:44px;min-height:44px;border:1px solid var(--c-line);border-radius:8px;background:var(--c-btn);color:var(--c-ink);font-size:1.1em;cursor:pointer}
.zh-se-note{background:#f3e4d2;border-radius:8px;padding:8px 12px;margin:8px 0;font-size:.92em}
.zh-se-warn{background:#fde7d3;border-left:4px solid #c7772e;border-radius:8px;padding:8px 12px;margin:8px 0;font-size:.92em}
.zh-se-err{background:#fbe1de;border-left:4px solid var(--c-danger);border-radius:8px;padding:8px 12px;margin:8px 0;color:#7a1a14}
.zh-se-ok{background:#e2ecd1;border-left:4px solid var(--c-accent);border-radius:8px;padding:8px 12px;margin:8px 0}
.zh-se-row{display:grid;grid-template-columns:8.5em 1fr;gap:6px 12px;align-items:start;margin:10px 0}
.zh-se-row>label,.zh-se-row>.zh-se-k{padding-top:9px;font-weight:700}
.zh-se-help{grid-column:2;font-size:.85em;color:var(--c-muted);margin-top:-2px}
.zh-se-box input,.zh-se-box select,.zh-se-box textarea{width:100%;min-height:44px;box-sizing:border-box;border:1px solid var(--c-line);border-radius:8px;background:#fff;color:var(--c-ink);padding:8px 10px;font:inherit}
.zh-se-box textarea{min-height:6em;resize:vertical}
.zh-se-box input:disabled,.zh-se-box textarea:disabled,.zh-se-box select:disabled{background:#f3e4d2;color:var(--c-muted)}
.zh-se-box :focus-visible{outline:3px solid var(--c-accent);outline-offset:2px}
.zh-se-code{padding-top:9px;font-family:ui-monospace,Consolas,monospace}
.zh-se-box details{border:1px solid var(--c-line);border-radius:10px;padding:4px 12px;margin:12px 0}
.zh-se-box summary{cursor:pointer;min-height:40px;display:flex;align-items:center;font-weight:700}
.zh-se-pre{white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,Consolas,monospace;font-size:.85em;background:#f3e4d2;border-radius:8px;padding:8px 10px;margin:6px 0 10px}
.zh-se-body{min-height:18em!important;font-family:ui-monospace,Consolas,monospace!important;font-size:.88em!important}
.zh-se-check{display:flex;gap:10px;align-items:center;min-height:44px;margin:6px 0}
.zh-se-check input{width:22px;min-height:22px;height:22px;flex:none}
.zh-se-btns{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;margin-top:14px}
.zh-se-btn{min-height:44px;padding:0 18px;border:1px solid var(--c-line,#d6b99c);border-radius:8px;background:var(--c-btn,#f8e9d8);color:var(--c-ink,#533829);font:inherit;cursor:pointer}
.zh-se-btn.zh-se-primary{background:var(--c-accent,#66814b);border-color:var(--c-accent,#66814b);color:#fff;font-weight:700}
.zh-se-btn:disabled{opacity:.55;cursor:default}
.zh-se-chg{margin:6px 0;padding:0;list-style:none}
.zh-se-chg li{border-bottom:1px dashed var(--c-line);padding:6px 0;font-size:.92em}
.zh-se-chg code{font-family:ui-monospace,Consolas,monospace;word-break:break-word}
.zh-se-del{color:#7a1a14;text-decoration:line-through}
.zh-se-list{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 0}
.zh-se-list .zh-se-btn{min-height:40px;padding:0 14px}
@media (max-width:520px){.zh-se-row{grid-template-columns:1fr}.zh-se-help{grid-column:1}.zh-se-row>label,.zh-se-row>.zh-se-k{padding-top:0}}`;
function zhSeCss(){if(typeof document>"u"||document.getElementById("zh-se-css"))return;let s=document.createElement("style");s.id="zh-se-css";s.textContent=ZH_SE_CSS;document.head.appendChild(s)}
var ZH_SE_MODEL_HELP={opus:"opus（能力最強，比較慢）",sonnet:"sonnet（能力和速度平衡）",haiku:"haiku（最快，適合簡單工作）",fable:"fable",inherit:"inherit（跟主對話用同一個模型）"};
var ZH_SE_SYNC_MSG={noSection:"提示詞開頭和「# 你是誰」都沒有寫稱呼，沒有修改",noOld:"原本沒有暱稱，提示詞沒有修改",notFound:"提示詞開頭和「# 你是誰」裡找不到「{old}」，沒有修改",multiple:"提示詞開頭和「# 你是誰」裡有 {count} 處「{old}」，為了安全沒有修改",replaced:"已同時更新提示詞裡的「{old}」"};
function zhSeSyncText(r){let k=r.kind==="nickname"?"暱稱":"職稱";return k+"："+(ZH_SE_SYNC_MSG[r.status]||r.status).replace("{old}",r.old||"").replace("{count}",r.count||"")+(r.status!=="replaced"&&r.status!=="noOld"?"；需要的話請打開「進階編輯模式」自己改":"")}
function ZhStaffEditorHost(){let st=zhUseEdit();return st?(0,L.jsx)(ZhStaffEditor,{target:st},st.path+"|"+st.fileCode):null}
function ZhStaffEditor({target}){
let[card,setCard]=(0,l.useState)(null),[err,setErr]=(0,l.useState)(""),[conflict,setConflict]=(0,l.useState)(!1),[form,setForm]=(0,l.useState)(null),[body,setBody]=(0,l.useState)(""),[sync,setSync]=(0,l.useState)(!0),[preview,setPreview]=(0,l.useState)(null),[busy,setBusy]=(0,l.useState)(!1),[done,setDone]=(0,l.useState)(null),box=(0,l.useRef)(null);
(0,l.useEffect)(()=>{zhSeCss()},[]);
let load=(keepDone)=>{setErr("");setConflict(!1);setPreview(null);keepDone||setDone(null);zhRoleAsk({type:"zhRoleGet",path:target.path,fileCode:target.fileCode}).then(r=>{if(!r.ok){setErr(r.error||"讀不到角色卡");return}setCard(r.card);setForm({...r.card.fields});setBody(r.card.body)})};
(0,l.useEffect)(()=>{load(!1)},[]);
(0,l.useEffect)(()=>{let el=box.current;if(!el)return;let f=el.querySelector("[data-zh-first]");(f||el).focus()},[!!card,!!preview,!card&&!!err]);
let F=card&&form,bodyChanged=!!card&&body.replace(/\r\n/g,"\n")!==card.body.replace(/\r\n/g,"\n"),dirty=!!F&&(Object.keys(card.fields).some(k=>form[k]!==card.fields[k])||bodyChanged),nameChanged=!!F&&(form.nickname!==card.fields.nickname||form.title!==card.fields.title);
let close=()=>{if(dirty&&!window.confirm("還有沒儲存的修改，確定要關閉嗎？"))return;zhCloseStaffEditor()};
let payload=dry=>({type:"zhRoleSave",path:target.path,fileCode:target.fileCode,baseHash:card.hash,fields:form,body:bodyChanged?body:void 0,syncBody:!bodyChanged&&sync,dryRun:dry});
let check=()=>{if(busy||!F)return;setBusy(!0);setErr("");zhRoleAsk(payload(!0)).then(r=>{setBusy(!1);if(!r.ok){setErr(r.error||"檢查失敗");setConflict(!!r.conflict);return}if(r.noChange){setErr("沒有任何修改");return}setPreview(r)})};
let save=()=>{if(busy)return;setBusy(!0);setErr("");zhRoleAsk(payload(!1)).then(r=>{setBusy(!1);if(!r.ok){setErr(r.error||"存檔失敗");setConflict(!!r.conflict);setPreview(null);return}let info={backup:r.backup,sync:r.sync||[],dept:form.department!==card.fields.department||form.title!==card.fields.title};setDone(info);setPreview(null);load(!0)})};
let set=(k,v)=>{setForm(x=>({...x,[k]:v}));setDone(null)};
Ut(!0,()=>{preview?setPreview(null):close()});let keys=ev=>{if(ev.key!=="Tab")return;let el=box.current;if(!el)return;let all=[...el.querySelectorAll("button,select,input,textarea,summary,[tabindex]:not([tabindex='-1'])")].filter(x=>!x.disabled&&x.offsetParent!==null);if(!all.length)return;let first=all[0],last=all[all.length-1];if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last.focus()}else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus()}};
let row=(id,label,ctrl,help)=>zhJ("div",{className:"zh-se-row",key:id},zhJ("label",{htmlFor:"zh-se-"+id},label),ctrl,help?zhJ("div",{className:"zh-se-help",id:"zh-se-"+id+"-h"},help):null);
let multiNote=k=>card.multi[k]?"這個欄位在角色卡裡是多行格式，這裡不能改；請用文字編輯器修改":null;
let input=(id,k,max,extra)=>zhJ("input",{id:"zh-se-"+id,type:"text",value:form[k]??"",maxLength:max,disabled:busy||!!preview||card.multi[k==="title"||k==="work"?"description":k],onChange:e=>set(k,e.target.value),"aria-describedby":"zh-se-"+id+"-h",...(extra||{})});
let content;
if(!card)content=err?[zhJ("div",{className:"zh-se-err",role:"alert",key:"e"},err),zhJ("div",{className:"zh-se-btns",key:"b"},zhJ("button",{type:"button",className:"zh-se-btn","data-zh-first":!0,onClick:()=>load(!1)},"重試"),zhJ("button",{type:"button",className:"zh-se-btn",onClick:zhCloseStaffEditor},"關閉"))]:zhJ("p",{role:"status"},"讀取角色卡中…");
else if(preview)content=[zhJ("h3",{key:"t",style:{fontWeight:700,margin:"8px 0 4px"}},"確認要儲存的修改"),zhJ("ul",{className:"zh-se-chg",key:"l"},preview.changes.map((c,i)=>zhJ("li",{key:i},zhJ("div",{style:{fontSize:".85em",color:"var(--c-muted)"}},c.where),c.summary?zhJ("div",null,c.summary):[c.old!==null&&c.old!==void 0?zhJ("div",{key:"o"},"原本：",zhJ("code",{className:c.neu===null?"zh-se-del":void 0},c.old)):zhJ("div",{key:"o"},"新增一行"),c.neu!==null&&c.neu!==void 0?zhJ("div",{key:"n"},"改成：",zhJ("code",null,c.neu)):zhJ("div",{key:"n"},"刪除這一行")]))),preview.sync.filter(r=>r.status!=="replaced").map((r,i)=>zhJ("div",{className:"zh-se-warn",key:"s"+i},zhSeSyncText(r))),zhJ("p",{className:"zh-se-help",key:"b",style:{marginTop:"8px"}},"儲存前會先把原本的角色卡備份到 .claude/agents-backup/。"),zhJ("div",{className:"zh-se-btns",key:"k"},zhJ("button",{type:"button",className:"zh-se-btn","data-zh-first":!0,disabled:busy,onClick:()=>setPreview(null)},"返回修改"),zhJ("button",{type:"button",className:"zh-se-btn zh-se-primary",disabled:busy,onClick:save},busy?"儲存中…":"確認儲存"))];
else{let models=card.models.map(m=>zhJ("option",{value:m,key:m},ZH_SE_MODEL_HELP[m]||m)),g=form.gender,gopts=[["","未指定"],["male","男"],["female","女"]];g&&g!=="male"&&g!=="female"&&gopts.push([g,g]);
content=[
target.working?zhJ("div",{className:"zh-se-warn",key:"w"},"這位員工正在工作。這次任務照舊，存檔後下一次派工才會用新設定。"):null,
err?zhJ("div",{className:"zh-se-err",role:"alert",key:"e"},err,conflict?zhJ("div",{style:{marginTop:"6px"}},zhJ("button",{type:"button",className:"zh-se-btn",onClick:()=>{(!dirty||window.confirm("重新載入會放棄這次還沒儲存的修改，確定嗎？"))&&load(!1)}},"重新載入角色卡")):null):null,
done?zhJ("div",{className:"zh-se-ok",role:"status",key:"d"},zhJ("div",null,"已儲存。原本的角色卡備份在 "+done.backup+"。"),zhJ("div",null,"Claude Code 幾秒內就會讀到新設定，下一次派這位員工時生效。"),done.sync.map((r,i)=>zhJ("div",{key:i},zhSeSyncText(r))),done.dept?zhJ("div",null,"如果「組織圖.md」「員工庫.md」也寫了職稱或部門，要另外更新。"):null):null,
zhJ("div",{className:"zh-se-row",key:"code"},zhJ("div",{className:"zh-se-k"},"員工代號"),zhJ("div",{className:"zh-se-code"},card.code),zhJ("div",{className:"zh-se-help"},"Claude 派工用的名字，不能在這裡改（改了會找不到這位員工）。")),
row("nick","暱稱",input("nick","nickname",card.nickMax,{"data-zh-first":!0,placeholder:card.bodyNick?"提示詞裡寫的是「"+card.bodyNick+"」":"例如：阿準"}),multiNote("nickname")||"最多 "+card.nickMax+" 個字，顯示在工位卡和朗讀。"),
row("title","職稱",input("title","title",card.titleMax),multiNote("description")||"description 的第一句，最多 "+card.titleMax+" 個字，不能有「。」。"),
row("gender","性別",zhJ("select",{id:"zh-se-gender",value:g,disabled:busy||card.multi.gender,onChange:e=>set("gender",e.target.value),"aria-describedby":"zh-se-gender-h"},gopts.map(([v,t])=>zhJ("option",{value:v,key:v||"none"},t))),multiNote("gender")||"決定工位卡的人物外型和朗讀的男聲、女聲。"),
row("model","模型",zhJ("select",{id:"zh-se-model",value:form.model,disabled:busy||card.multi.model,onChange:e=>set("model",e.target.value),"aria-describedby":"zh-se-model-h"},form.model?null:zhJ("option",{value:"",key:"none"},"（沒有設定，跟主對話一樣）"),models),multiNote("model")||"這位員工下次工作用的 Claude 模型。"),
row("dept","部門",input("dept","department",20,{placeholder:"例如：行銷部"}),multiNote("department")||"最多 20 個字。"),
row("work","工作描述",zhJ("textarea",{id:"zh-se-work",value:form.work,maxLength:1e3,rows:4,disabled:busy||card.multi.description,onChange:e=>set("work",e.target.value.replace(/\r?\n/g," ")),"aria-describedby":"zh-se-work-h"}),multiNote("description")||"存檔時和職稱合成一行：「職稱。工作描述」。Claude 用這段判斷什麼時候派這位員工，寫清楚「做什麼、什麼時候交給他」。"),
nameChanged?zhJ("label",{className:"zh-se-check",key:"sync"},zhJ("input",{type:"checkbox",checked:sync&&!bodyChanged,disabled:bodyChanged,onChange:e=>setSync(e.target.checked)}),zhJ("span",null,bodyChanged?"已在進階模式修改提示詞，稱呼請在提示詞裡自己改":"同時更新提示詞開頭和「# 你是誰」裡的稱呼（儲存前會列出要改的那一行）")):null,
zhJ("details",{key:"other"},zhJ("summary",null,"其他設定（唯讀）"),zhJ("p",{className:"zh-se-help",style:{margin:"4px 0"}},"工具、技能、記憶、顏色等設定會影響員工怎麼工作，這裡只能看，存檔時不會改。"),zhJ("pre",{className:"zh-se-pre"},card.other.length?card.other.join("\n"):"（沒有其他設定）")),
zhJ("details",{key:"adv"},zhJ("summary",null,"進階編輯模式：員工完整提示詞"),zhJ("div",{className:"zh-se-warn"},"提示詞決定這位員工怎麼做事。改錯會影響工作品質；存檔前會自動備份，改壞了可以從 .claude/agents-backup/ 復原。"),zhJ("label",{htmlFor:"zh-se-body",className:"zh-se-help",style:{display:"block",margin:"4px 0"}},"設定區（--- 之間）下面的全部內文"),zhJ("textarea",{id:"zh-se-body",className:"zh-se-body",value:body,disabled:busy,spellCheck:!1,onChange:e=>{setBody(e.target.value);setDone(null)}})),
zhJ("div",{className:"zh-se-btns",key:"btn"},zhJ("button",{type:"button",className:"zh-se-btn",onClick:close},"關閉"),zhJ("button",{type:"button",className:"zh-se-btn zh-se-primary",disabled:busy||!dirty,onClick:check},busy?"檢查中…":"儲存"))]}
return zhJ("div",{className:"zh-se-ov",onMouseDown:e=>{e.target===e.currentTarget&&(preview?setPreview(null):close())},onKeyDown:keys},zhJ("div",{className:"zh-se-box",role:"dialog","aria-modal":"true","aria-labelledby":"zh-se-heading",tabIndex:-1,ref:box},zhJ("div",{className:"zh-se-head"},zhJ("h2",{id:"zh-se-heading"},"編輯員工｜"+(card?card.fields.title+(card.fields.nickname&&card.fields.nickname!==card.fields.title?"（"+card.fields.nickname+"）":"")||card.code:target.label)),zhJ("button",{type:"button",className:"zh-se-x","aria-label":"關閉",title:"關閉（Esc）",onClick:()=>preview?setPreview(null):close()},"✕")),content))}
function ZhStaffManager({folders,readOnly}){let list=folders.filter(f=>f.desks&&f.desks.length);(0,l.useEffect)(()=>{zhSeCss()},[]);return zhJ("details",{className:"px-10 py-6"},zhJ("summary",{className:"cursor-pointer text-sm"},"員工管理"),zhJ("p",{className:"text-xs text-text-muted py-4"},readOnly?"僅檢視模式，無法修改員工資料":"修改員工的暱稱、職稱、性別、模型、部門和工作描述，存檔前會自動備份。也可以在工位看板上按兩下員工卡片。"),readOnly?null:list.length?list.map(f=>zhJ("div",{key:f.path,className:"py-4"},zhJ("div",{className:"text-xs text-text-muted py-2"},f.name),f.desks.map(d=>{let label=d.title+(d.name&&d.name!==d.title&&d.name!==d.code?"（"+d.name+"）":"");return zhJ("div",{className:"zh-se-list",key:d.fileCode},zhJ("span",{className:"text-sm"},label,zhJ("span",{className:"text-xs text-text-muted"},"　"+d.code)),zhJ("button",{type:"button",className:"zh-se-btn","aria-label":"編輯 "+label,onClick:()=>zhOpenStaffEditor({path:f.path,fileCode:d.fileCode,label})},"編輯"))}))):zhJ("p",{className:"text-xs text-text-muted py-4"},"還沒有加入有角色卡的公司"))}
