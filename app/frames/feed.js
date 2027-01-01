// ---- توصيل العلف بالبرنامج ----
const H=parent.HOST;
const host={engine:H.engine,ledger:()=>H.book.ledger,state:()=>H.book.state,run:steps=>H.run(steps,'feed'),
 backup:()=>H.backupNow(),
 toFish:()=>H.show('screens'),toExcel:()=>H.show('screens',a=>a.open('xlx','feed','feed')),
  // العملاء والسائقون في إعدادات السمك: يفتحها على مجموعة الأسماء
  toFishNames:()=>H.show('screens',a=>{a.open('tab','set');a.view().S.sg='nm';a.refresh()}),key:H.key+'feed-',get co(){return H.book.state.company},
 // المشاركة غير متاحة: الملف ينزل على الهاتف
 async sharePdf(b,n){const f=new File([b],n.replace(/[\\/:*?"<>|]/g,'-'),{type:'application/pdf'});if(await H.shareFile(f)=='no')H.download(f)}};
H.theme();
Feed.mount(document.getElementById('feed'),Feed.engineBook(host),host);
document.addEventListener('click',()=>H.guard(),true);
H.ready('feed',{refresh:()=>Feed.redraw(),go:v=>Feed.go(v),back:()=>Feed.back(),mode:m=>{document.documentElement.dataset.m=m}});
