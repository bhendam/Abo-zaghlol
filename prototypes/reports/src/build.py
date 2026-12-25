# يجمع الصفحة: ملفات النموذج زي ما هي + التقارير، والتوصيل في سطور قليلة متكتوبة هنا
import re,os
H=os.path.dirname(os.path.abspath(__file__));R=lambda p:open(os.path.join(H,p),encoding='utf8').read()
def sub(s,a,b):
    assert s.count(a)==1,(s.count(a),a);return s.replace(a,b)
c=R('base/core.js');c=re.sub(r'^const pad=n=>','const p2=n=>',c,flags=re.M).replace('pad(d.','p2(d.')
c=sub(c,'settle:r=>[[r.f,-r.comm-(r.adj||0)]]','settle:r=>[[r.f,-r.comm-(r.xd||0)-(r.adj||0)]]')
ui=R('base/ui.js')
ui=sub(ui,":dash()}</main>${ft}",":RP[P]?RP[P]():dash()}</main>${ft}${RF[P]?RF[P]():''}")
ui=sub(ui,"${S.ed?`<div class=\"ov\">${edPg()}</div>`:''}`;","${S.hs?`<div class=\"ov\">${HP[S.hs]()}</div>`:''}${S.ed?`<div class=\"ov\">${edPg()}</div>`:''}`;")
ui=sub(ui,"[['kk','الحسابات'],['log','كل الحركة']]","[['hand','التسليم'],['kk','الحسابات'],['rp','التقارير'],['log','الحركة']]")
ui=sub(ui,"if(tb=='log')tb='kk'","if(['log','kk','rp'].includes(tb))tb='hand'")
ui=sub(ui,"N('kk','acc','التقارير')","N('hand','acc','التقارير')")
st=R('base/settings.js');st=sub(st,"['lk','sun',","SGx(),['lk','sun',");st=sub(st,"const stPg=()=>{","const stPg=()=>{return stPg4();")
sj=R('base/start.js');sj=sj.replace('db=seed()','db=seed2()').replace("arm=0;if(S.ed)S.ed=null;","arm=0;if(S.hs)X2.hx();else if(S.ed)S.ed=null;").replace('samak2-','samakrep-')
assert 'seed2' in sj and 'X2.hx' in sj
fl=R('base/flow.js');fl=sub(fl,"let S={mode:'',tab:'home'","let S={mode:'',tab:'hand'").replace('samak2-','samakrep-')
ui=ui.replace('samak2-','samakrep-')
js=''.join(x+'\n' for x in[c,fl,R('base/parts.js'),R('base/form.js'),ui,R('base/act.js'),st,R('base/lists.js'),R('base/cost.js'),sub(R('base/stl.js'),'sNet=s=>sGross(s)-s.comm','sNet=s=>sGross(s)-s.comm-(s.xd||0)'),R('book.js'),R('font.js'),R('pdf.js'),R('filt.js'),R('hand.js'),R('stm.js'),R('rpt.js'),R('shape.js'),R('wire.js'),R('seed2.js'),sj,"for(const[k,w]of[['r','400 500'],['b','600 700']])document.fonts.add(new FontFace('IBM Plex Sans Arabic',b64(FNT[k].d),{weight:w}));"])
head='''<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقارير دفتر السماكة</title>
<meta name="claude:search" content="Tappable phone reports in Egyptian Arabic for a commission fish trader, on made-up data: the end-of-day handover sheet with review ticks, templates, versions and a warning when something changed after handover, account statements by week, and real PDF files made on the phone. Also: تسليم اليوم وكشوف الحساب.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
'''
css=''.join(R('base/'+x) for x in('base.css','set.css','dash.css','ops.css'))+R('rep.css')
open(os.path.join(H,'index.html'),'w',encoding='utf8').write(head+css+'</style></head><body><div id="app"><div id="body"></div><div id="toast"></div></div><script>{'+js+'}</script></body></html>')
