const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await(await b.newContext({viewport:{width:390,height:844},acceptDownloads:true})).newPage();p.setDefaultTimeout(4000);p.on('pageerror',e=>console.log('ERR',e.message,e.stack?.split('\n')[1]));
await p.route(/googleapis|gstatic/,r=>r.abort());await p.goto('file:///tmp/w/rep/index.html');await p.waitForTimeout(500);
const full=async n=>{const h=await p.evaluate(()=>{const m=document.querySelector('.ov .bd')||document.querySelector('main');return m.scrollHeight+innerHeight-m.clientHeight});await p.setViewportSize({width:390,height:Math.min(6000,h)});await p.waitForTimeout(250);await p.screenshot({path:`/tmp/w/s_${n}.png`});await p.setViewportSize({width:390,height:844})};
const tap=async(a,v)=>{await p.locator(`[data-a="${a}"]${v!=null?`[data-v="${v}"]`:''}`).first().click();await p.waitForTimeout(500)};
await p.screenshot({path:'/tmp/w/s_first.png'});await full('fold');
await tap('hall');await full('open');
await tap('hpdf');await p.waitForTimeout(900);await full('pv');
const dl=async n=>{const[d]=await Promise.all([p.waitForEvent('download'),tap('psv')]);console.log(d.suggestedFilename());await d.saveAs('/tmp/w/'+n)};await dl('hand.pdf');await tap('hx');
await b.close()})().catch(e=>{console.log(e.message);process.exit(1)})
