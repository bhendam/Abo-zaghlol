// سجل مقبول مابيرجعش من نسخته: إلغاء بيعة أو مصروف متصفّي. بيانات متخيّلة
const E=process.argv[2]||'/home/user/Abo-zaghlol';
const {book,EGP}=await import(E+'/test/helpers.js');const {chain}=await import(E+'/src/chain.js');const {exportBook,planImport}=await import(E+'/src/backup.js');
const f={farmId:'f1',date:'2026-12-20'};
for(const what of ['بيعة','مصروف','من غير إلغاء']){const b=book('2026-12-20');
 const a=b.do('sale',{...f,merchantId:'m1',boxes:10,amount:EGP(9600)});b.do('sale',{...f,merchantId:'m2',boxes:10,amount:EGP(20000)});
 const x=b.do('expense',{...f,category:E.includes('old')?undefined:'عمال',note:'عمال',amount:EGP(500)});b.do('settle',{farmId:'f1'});
 const id={'بيعة':a.id,'مصروف':x.id}[what];
 if(id)try{b.do('cancel',{id})}catch(e){b.do('cancel',{id},{acceptNetDelta:e.netDelta??e.delta??e.extra?.netDelta})}
 try{const n=await planImport([],exportBook(await chain('',b.ledger)));console.log(what,'رجع',n.length,'من',b.ledger.length)}catch(e){console.log(what,'مارجعش:',e.code,e.message)}}
