// 三包一起測：AI商品經營公司-完成版 + 語音朗讀包 + 像素辦公室 v1.9.0（都從 zip 解開）。暫時 HOME/TEMP，不動真的設定，不出聲、不上網。
const fs=require("fs"),path=require("path"),{spawn,spawnSync}=require("child_process");
const [officeZip,voiceZip,companyZip,work]=process.argv.slice(2);
fs.rmSync(work,{recursive:true,force:true});
const HOME=path.join(work,"home"),TMP=path.join(work,"tmp"),PKG=path.join(work,"pkg");
for(const d of [HOME,TMP,PKG])fs.mkdirSync(d,{recursive:true});
const py=(args,extra={})=>spawnSync("python",["-X","utf8","-I",...args],{env:{...process.env,TEMP:TMP,TMP,PYTHONIOENCODING:"utf-8",...extra},encoding:"utf8"});
const unzip=(z,d)=>{const r=py(["-c","import zipfile,sys;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])",z,d]);if(r.status)throw r.stderr};
let pass=0,fail=0;const ok=(c,m,x="")=>{c?pass++:fail++;console.log((c?"  ✓ ":"  ✗ ")+m+(x?"："+x:""))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 console.log("一、解壓縮");
 unzip(officeZip,path.join(PKG,"office"));unzip(voiceZip,path.join(PKG,"voice"));unzip(companyZip,work);
 const CO=path.join(work,"AI商品經營公司"),AG=path.join(CO,".claude","agents"),OFFICE=path.join(PKG,"office","PixelOffice");
 const cards=fs.readdirSync(AG).filter(f=>f.endsWith(".md"));
 ok(fs.existsSync(path.join(OFFICE,"開啟像素辦公室.cmd")),"像素辦公室 zip 解得開");
 ok(cards.length===16,"公司有 16 張角色卡",String(cards.length));
 const claudeMd=fs.readFileSync(path.join(CO,"CLAUDE.md"),"utf8");
 const imports=[...claudeMd.matchAll(/(?:^|[\s：:])@([^\s@]+\.md)/gm)].map(m=>m[1]);
 ok(imports.length>0&&imports.every(p=>fs.existsSync(path.join(CO,p))),"CLAUDE.md 的 @ 匯入檔都在",imports.join("、"));
 const skills=fs.readdirSync(path.join(CO,".claude","skills"));
 ok(skills.every(s=>/^---\r?\n(?:[\s\S]*?\n)?description: \S[\s\S]*?\n---/.test(fs.readFileSync(path.join(CO,".claude","skills",s,"SKILL.md"),"utf8").replace(/^\uFEFF/,""))),"每個 skill 都有 SKILL.md",skills.length+" 個");
 const before=Object.fromEntries(cards.map(f=>[f,fs.readFileSync(path.join(AG,f),"utf8")]));

 console.log("二、裝語音朗讀包");
 const VS=path.join(CO,".claude","skills","voice-setup");
 fs.cpSync(path.join(PKG,"voice","語音朗讀包","voice-setup"),VS,{recursive:true});
 const SV=path.join(VS,"scripts","setup_voice.py");
 let r=py([SV,"--dir",CO,"install"]);ok(r.status===0,"install 成功",(r.stdout+r.stderr).trim().split("\n").pop());
 const st=JSON.parse(fs.readFileSync(path.join(CO,".claude","settings.local.json"),"utf8"));
 ok(st.hooks?.Stop&&st.hooks?.UserPromptSubmit,"settings.local.json 加了 Stop 和 UserPromptSubmit",Object.keys(st.hooks||{}).join("、"));
 const plan={assistant:{voice:"zh-TW-HsiaoChenNeural"},staff:{"strategy-advisor":{nickname:"老周",fullname:"周慎之",voice:"zh-TW-YunJheNeural"},"ad-planner":{nickname:"阿準",fullname:"何準恆",voice:"zh-CN-YunxiNeural"}}};
 fs.writeFileSync(path.join(work,"plan.json"),JSON.stringify(plan));
 r=py([SV,"--dir",CO,"apply",path.join(work,"plan.json")]);ok(r.status===0,"apply 寫上名字和聲音",(r.stdout+r.stderr).trim().split("\n")[0]);
 const adp=fs.readFileSync(path.join(AG,"ad-planner.md"),"utf8");
 ok(/^nickname: 阿準$/m.test(adp)&&adp.includes("你的名字叫何準恆，大家叫你「阿準」。"),"角色卡寫上暱稱和名字那一句");
 r=py([SV,"--dir",CO,"test","--all","--dry"]);ok(r.status===0&&/阿準/.test(r.stdout),"test --dry 列出誰唸哪段",r.stdout.split("\n").filter(l=>/阿準/.test(l))[0]?.trim());

 console.log("三、開像素辦公室並加入公司");
 fs.mkdirSync(path.join(HOME,".pixel-agents"),{recursive:true});
 fs.writeFileSync(path.join(HOME,".pixel-agents","config.json"),JSON.stringify({directories:[{name:"AI商品經營公司",path:CO}],hooksConsent:{claude:"declined"}}));
 const env={...process.env,USERPROFILE:HOME,HOME,TEMP:TMP,TMP,PIXEL_AGENTS_NO_BROWSER:"1"};
 ok(spawnSync(process.execPath,[path.join(OFFICE,"app","check.cjs")],{env}).status===0,"app/check.cjs 檢查通過");
 const srv=spawn(process.execPath,[path.join(OFFICE,"app","dist","cli.cjs"),"--no-terminal"],{env,stdio:["ignore","pipe","pipe"]});
 let out="";srv.stdout.on("data",d=>out+=d);srv.stderr.on("data",d=>out+=d);
 const kids=[srv];
 try{
  for(let i=0;i<60&&!/token=/.test(out);i++)await sleep(250);
  const url=out.match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[A-Za-z0-9_-]+/)?.[0];ok(!!url,"辦公室啟動");
  const port=new URL(url).port;
  const html=await (await fetch(`http://127.0.0.1:${port}/`)).text();ok(html.includes("?v=1.9.0-zh"),"網頁是 v1.9.0-zh");{const js=await (await fetch(`http://127.0.0.1:${port}/assets/index-DnM8GP5n.js`)).text();ok(js.includes("⏹ 停止朗讀")&&!js.includes("`⏹ 全域中斷`"),"看板按鈕叫「停止朗讀」");}
  const ws=new WebSocket(url.replace("http","ws").replace("/?","/ws?"),{headers:{origin:`http://127.0.0.1:${port}`}}),msgs=[];
  ws.onmessage=e=>{try{msgs.push(JSON.parse(e.data))}catch{}};
  await new Promise(r=>ws.onopen=r);ws.send(JSON.stringify({type:"webviewReady"}));
  const last=async(type,pred=()=>true,ms=12000)=>{for(let i=0;i<ms/100;i++){const m=[...msgs].reverse().find(x=>x.type===type&&pred(x));if(m)return m;await sleep(100)}return null};
  const ask=async(msg,type)=>{const reqId="i"+Math.random().toString(36).slice(2);ws.send(JSON.stringify({...msg,reqId}));return last(type,x=>x.reqId===reqId)};
  let dk=await last("zhDesks");const f0=dk?.folders?.[0];
  ok(f0?.desks?.length===16,"看板讀到 16 位員工",String(f0?.desks?.length));
  ok(f0?.voice==="on","看板看到語音已安裝、開著",f0?.voice);
  const ad=f0?.desks?.find(d=>d.code==="ad-planner"||d.fileCode==="ad-planner");
  ok(ad&&ad.name==="阿準","看板顯示語音包寫的暱稱",JSON.stringify(ad&&{title:ad.title,name:ad.name}));

  console.log("四、朗讀開關");
  ws.send(JSON.stringify({type:"zhSetVoice",path:CO,on:false}));
  dk=await last("zhDesks",x=>x.folders?.[0]?.voice==="off");ok(!!dk&&fs.existsSync(path.join(CO,".claude","hooks","voice-off")),"關掉朗讀：寫入 voice-off");
  r=py([SV,"--dir",CO,"check"]);ok(/暫停/.test(r.stdout),"語音包也看得到暫停",r.stdout.split("\n").find(l=>/暫停/.test(l))?.trim());
  const n0=msgs.length;ws.send(JSON.stringify({type:"zhSetVoice",path:CO,on:true}));
  dk=await last("zhDesks",x=>msgs.indexOf(x)>=n0&&x.folders?.[0]?.voice==="on");ok(!!dk&&!fs.existsSync(path.join(CO,".claude","hooks","voice-off")),"打開朗讀：voice-off 刪掉");

  console.log("五、員工管理改暱稱，語音包跟著讀到");
  const g=await ask({type:"zhRoleGet",path:CO,fileCode:"ad-planner"},"zhRoleCard");
  ok(g?.ok&&g.card.fields.nickname==="阿準","員工管理讀到角色卡",g?.error||"");
  const fields={...g.card.fields,nickname:"準哥"};
  const dry=await ask({type:"zhRoleSave",path:CO,fileCode:"ad-planner",baseHash:g.card.hash,fields,syncBody:true,dryRun:true},"zhRoleSaved");
  ok(dry?.ok&&dry.sync?.[0]?.status==="replaced","存檔前預覽找到提示詞那一句",JSON.stringify(dry?.sync||dry?.error));
  const sv=await ask({type:"zhRoleSave",path:CO,fileCode:"ad-planner",baseHash:g.card.hash,fields,syncBody:true},"zhRoleSaved");
  ok(sv?.ok&&sv.backup,"確認儲存並備份",sv?.backup||sv?.error);
  const adp2=fs.readFileSync(path.join(AG,"ad-planner.md"),"utf8");
  ok(/^nickname: 準哥$/m.test(adp2),"設定區暱稱改成準哥");
  ok(adp2.includes("大家叫你「準哥」"),"提示詞裡的稱呼也改了",adp2.split("\n").find(l=>/大家叫你/.test(l)));
  ok(adp2.replace(/nickname: 準哥/,"nickname: 阿準").replace("「準哥」","「阿準」")===adp,"其他內容一字不差");
  const others=cards.filter(f=>!["ad-planner.md","strategy-advisor.md"].includes(f));ok(others.every(f=>fs.readFileSync(path.join(AG,f),"utf8")===before[f]),"其他 14 張角色卡完全沒動");
  dk=await last("zhDesks",x=>x.folders?.[0]?.desks?.some(d=>d.name==="準哥"));ok(!!dk,"看板立刻顯示準哥");
  r=py([SV,"--dir",CO,"test","--all","--dry"]);ok(/準哥/.test(r.stdout),"語音包朗讀用新暱稱",r.stdout.split("\n").find(l=>/準哥/.test(l))?.trim());
  const voices=JSON.parse(fs.readFileSync(path.join(CO,".claude","hooks","voices.json"),"utf8"));
  ok(voices.staff?.["ad-planner"]?.voice==="zh-CN-YunxiNeural","聲音設定照舊（用代號對應）");
  ok(!fs.readdirSync(AG).some(f=>!f.endsWith(".md")||f.startsWith(".")),"agents 資料夾沒有暫存檔或備份");

  console.log("六、正在說話時桌子變藍、停止朗讀");
  const VD=path.join(TMP,"ai_company_voice");fs.mkdirSync(VD,{recursive:true});
  const talker=spawn("python",["-c","import time;time.sleep(30)"],{stdio:"ignore"});kids.push(talker);
  fs.writeFileSync(path.join(VD,"speaking.pid"),String(talker.pid));fs.writeFileSync(path.join(VD,"speaking.who"),"何準恆|準哥|ad-planner");
  let v=await last("zhVoice",x=>x.speaking);ok(v&&v.who.includes("ad-planner"),"辦公室知道誰在說話",JSON.stringify(v?.who));
  ws.send(JSON.stringify({type:"zhStopVoice"}));
  const ended=await Promise.race([new Promise(r=>talker.on("exit",()=>r(true))),sleep(8000).then(()=>false)]);
  ok(ended&&!fs.existsSync(path.join(VD,"speaking.pid")),"按「停止朗讀」會停");

  console.log("七、移除語音包不影響辦公室");
  r=py([SV,"--dir",CO,"uninstall"]);ok(r.status===0,"uninstall",r.stdout.trim().split("\n")[0]);
  const st2=JSON.parse(fs.readFileSync(path.join(CO,".claude","settings.local.json"),"utf8"));ok(!st2.hooks,"自動朗讀設定拿掉了");
  ws.close();
 }finally{for(const k of kids)try{k.kill()}catch{}}
 console.log(`通過 ${pass}，失敗 ${fail}`);setTimeout(()=>process.exit(fail?1:0),500);
})().catch(e=>{console.log("錯誤",e);process.exit(2)});
