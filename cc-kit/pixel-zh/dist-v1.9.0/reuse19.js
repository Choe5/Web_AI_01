// 測試：舊版辦公室在跑時，新版要說清楚並結束；同版本照常沿用。全部在暫時 HOME 裡跑。
const fs=require("fs"),path=require("path"),{spawn}=require("child_process");
const [oldDist,newDist,tmp]=process.argv.slice(2);
fs.rmSync(tmp,{recursive:true,force:true});fs.mkdirSync(tmp,{recursive:true});
const env={...process.env,USERPROFILE:tmp,HOME:tmp,PIXEL_AGENTS_NO_BROWSER:"1"};
const kids=[];
function run(dist){const p=spawn(process.execPath,[path.join(dist,"cli.cjs"),"--no-terminal"],{env,stdio:["ignore","pipe","pipe"]});kids.push(p);p.out="";p.stdout.on("data",d=>p.out+=d);p.stderr.on("data",d=>p.out+=d);p.done=new Promise(r=>p.on("exit",c=>r(c)));return p}
const wait=(p,re,ms=15000)=>new Promise(r=>{const t0=Date.now();const i=setInterval(()=>{if(re.test(p.out)||Date.now()-t0>ms){clearInterval(i);r(re.test(p.out))}},100)});
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log((c?"✓ ":"✗ ")+m)};
(async()=>{
 const a=run(oldDist);ok(await wait(a,/listening on/),"舊版先啟動");
 const b=run(newDist);const code=await Promise.race([b.done,new Promise(r=>setTimeout(()=>r("timeout"),15000))]);
 ok(code===1,"新版遇到舊版會結束（exit "+code+"）");
 ok(/已經有另一個像素辦公室在執行（舊版本，程式編號 \d+）/.test(b.out),"新版印出中文說明");
 ok(!/listening on/.test(b.out),"新版沒有另開伺服器");
 a.kill();await a.done;await new Promise(r=>setTimeout(r,800));
 const c=run(newDist);ok(await wait(c,/listening on/),"關掉舊版後新版正常啟動");
 const reg=fs.readdirSync(path.join(tmp,".pixel-agents","servers")).map(f=>JSON.parse(fs.readFileSync(path.join(tmp,".pixel-agents","servers",f),"utf8")));
 ok(reg.some(r=>r.zhVersion==="1.9.0-zh"&&r.pid===c.pid),"登記資料記下版本");
 const d=run(newDist);ok(await wait(d,/Reusing existing standalone server/),"同版本再開一次照常沿用");
 ok(!/已經有另一個/.test(d.out),"同版本不會出現警告");
 for(const k of kids)try{k.kill()}catch{}
 console.log(`通過 ${pass}，失敗 ${fail}`);setTimeout(()=>process.exit(fail?1:0),500);
})();
