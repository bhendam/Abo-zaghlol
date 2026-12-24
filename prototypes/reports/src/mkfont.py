# يبني font.js: نفس خط البرنامج، حروفه المستعملة بس، ومعاه جدول أشكال الحروف. التشغيل: python3 mkfont.py <regular.ttf> <bold.ttf>
import sys,io,json,base64
from fontTools.ttLib import TTFont
from fontTools import subset
import uharfbuzz as hb
AR='ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيـپچژڤگکی'
OT=''.join(map(chr,range(32,127)))+'×−–·…«»،؛؟٪•٠١٢٣٤٥٦٧٨٩'
Z='\u200d';out={}
for k,p in(('r',sys.argv[1]),('b',sys.argv[2])):
    f=TTFont(p);o=subset.Options();o.layout_features=['init','medi','fina','rlig','ccmp','isol'];o.hinting=False;o.name_IDs=[1,2,6];o.notdef_outline=True
    s=subset.Subsetter(o);s.populate(text=AR+OT+Z);s.subset(f);b=io.BytesIO();f.save(b);b=b.getvalue()
    F=hb.Font(hb.Face(hb.Blob(b)));T=TTFont(io.BytesIO(b));zg=T.getBestCmap().get(0x200d)
    def sh(t,rtl=True):
        u=hb.Buffer();u.add_str(t);u.direction='rtl' if rtl else 'ltr';u.script='arab' if rtl else 'latn';hb.shape(F,u,{'liga':False,'kern':False})
        g=[i.codepoint for i,q in zip(u.glyph_infos,u.glyph_positions) if q.x_advance]
        assert len(g)==1,(t,g);return g[0]
    m={c:[sh(c),sh(Z+c),sh(c+Z),sh(Z+c+Z)] if c not in 'ء' else [sh(c)]*4 for c in AR}
    gs=T['GSUB'].table;gi=T.getReverseGlyphMap();lg={};idx={i for r in gs.FeatureList.FeatureRecord if r.FeatureTag=='rlig' for i in r.Feature.LookupListIndex}
    for i in sorted(idx):
        for t in gs.LookupList.Lookup[i].SubTable:
            t=getattr(t,'ExtSubTable',t);assert t.LookupType==4,t.LookupType
            for a,L in t.ligatures.items():
                for l in L: lg.setdefault(','.join(str(gi[x]) for x in [a]+l.Component),gi[l.LigGlyph])
    assert all(len(k.split(','))==2 for k in lg),[k for k in lg if len(k.split(','))!=2]
    ot={c:sh(c,False) for c in OT}
    hm=T['hmtx'];W=[hm[g][0] for g in T.getGlyphOrder()]
    out[k]=dict(d=base64.b64encode(b).decode(),W=W,m=m,lg=lg,ot=ot,asc=T['hhea'].ascent,dsc=T['hhea'].descent)
    print(k,len(b),len(W))
open('font.js','w').write('// متولّد من mkfont.py. خط IBM Plex Sans Arabic، رخصة OFL\nconst FNT='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
