import re
base=''.join(open('base/'+f).read() for f in['core.js','flow.js','parts.js','form.js','ui.js','act.js','settings.js','lists.js','cost.js','stl.js','start.js'])
names=set(re.findall(r'(?:const|let|function)\s+([\w$]+)',base))|set(re.findall(r'[,;]\s*([\w$]+)=(?:\([\w,{}=]*\)|[\w]+)=>',base))|set(re.findall(r'\n ?([\w$]+)=(?:\([\w,{}=]*\)|[\w]+)=>',base))
for f in['pdf.js','hand.js','stm.js','seed2.js']:
  s=open(f).read()
  for l in s.split('\n'):
    if re.match('(const|let|function|async function) ',l):
      n=re.findall(r'(?:^(?:const|let|function|async function)\s+|(?<=[,}\])`\'"0-9])\s*,?)([A-Za-z_$][\w$]*)(?==(?!=)|\()',l)
      d=[x for x in set(n) if x in names]
      if d:print(f,l[:30],d)
