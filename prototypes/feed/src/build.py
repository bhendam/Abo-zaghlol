# يجمع: feed.js و feed.css للتركيب، و index.html نموذج يتجرّب لوحده. نفس المدخل يطلّع نفس الملف
import os,re,sys
H=os.path.dirname(os.path.abspath(__file__));P=os.environ.get('PF','/mnt/project-files')
R=lambda p:open(os.path.join(H,p),encoding='utf8').read();Q=lambda p:open(os.path.join(P,p),encoding='utf8').read()
js='const Feed=(()=>{\n'+''.join(R(f)+'\n' for f in('util.js','book.js','engine-book.js','seed.js','ui.js','far.js','forms.js','pages.js','papers.js'))+'})();\n'
out=os.environ.get('OUT',H)
open(os.path.join(out,'feed.js'),'w',encoding='utf8').write(js)
paper=Q('reports/src/font.js')+'\nconst sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);\n'+Q('reports/src/pdf.js')+"\nPC.feed=['#8f431b','#fbeadf'];\n"
open(os.path.join(out,'paper.js'),'w',encoding='utf8').write(paper)
page='''<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>دفتر السماكة: العلف</title>
<meta name="claude:search" content="Tappable phone screens in Egyptian Arabic for feed trading, on made-up data: purchase invoices, manufacturing batches, virtual store, distribution to clients, returns, orders, supplier accounts, net and PDF statements. Also: شاشات العلف.">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>
'''+Q('dashboard/font.css')+''':root{color-scheme:light dark}:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}html,body{height:100%}body{margin:0;background:light-dark(#d9d9d9,#000)}
'''+R('feed.css')+'''</style></head><body><div id="feed"></div><script>
'''+paper+js+'''
const KEY='feed-proto-3',mem={get(){try{return JSON.parse(localStorage.getItem(KEY))}catch{return null}},set(v){try{localStorage.setItem(KEY,JSON.stringify(v))}catch{}}};
const first=new URLSearchParams(location.search).has('first'),day=new Date().toDateString();let data=mem.get();if(!data||data.day!=day||first){data=Feed.seedFeed();data.day=day;if(first){data.L=[];data.E=data.E.filter(e=>['client','driver','item'].includes(e.k))}}
const book=Feed.makeBook(data,()=>first||mem.set(data));
Feed.mount(document.getElementById('feed'),book,{co:{name:'شط النوّة لتجارة الأسماك',phone:'010 0000 0000'},key:'feed-proto-',toFish(){const a=document.createElement('a');a.href='https://claude.ai/artifact/LfhQEqeVnvaq5yt9JsJ6Y9';a.target='_blank';document.body.append(a);a.click();a.remove()},...(self.claude?{async sharePdf(b,n){const d=await self.claude.use?.('downloads');if(!d)throw new Error('التنزيل غير متاح هنا');await d.save({filename:n,data:b})}}:{})});
</script></body></html>'''
open(os.path.join(out,'index.html'),'w',encoding='utf8').write(page)
# صفحة الاختبار على الحسابات الحقيقية: ENG = مجلد src/ بتاع المحرك. محتاجة سيرفر صغير
if os.environ.get('ENG'):
  import shutil
  shutil.rmtree(os.path.join(out,'eng'),ignore_errors=True);shutil.copytree(os.environ['ENG'],os.path.join(out,'eng'));shutil.copy(os.path.join(H,'../tests/eng-host.mjs'),out)
  a,b=page.index("\nconst KEY='feed-proto-3'"),page.index('</script></body>')
  open(os.path.join(out,'engine.html'),'w',encoding='utf8').write(page[:a].replace("'use strict'",'')+'''
</script><script type="module">
import{makeHost}from'./eng-host.mjs';const first=new URLSearchParams(location.search).has('first'),seed=Feed.seedFeed();if(first){seed.L=[];seed.E=seed.E.filter(e=>['client','driver','item'].includes(e.k))}
const old=!first&&localStorage.getItem('eng-ledger'),h=await makeHost(f=>import('./eng/'+f),old?null:seed);if(old)h.load(JSON.parse(old));h.saved=l=>first||localStorage.setItem('eng-ledger',JSON.stringify(l));window.H=h;
const host={...h,co:{name:'شط النوّة لتجارة الأسماك',phone:'010 0000 0000'},key:'feed-proto-',toFish(){}};Feed.mount(document.getElementById('feed'),Feed.engineBook(host),host);
'''+page[b:])
print(len(js),len(page))
