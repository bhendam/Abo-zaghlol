"""الريبو عام: يدوّر على إيميل أو تليفون أو مفتاح أو رقم حساب. الأسامي لازم حد يقراها بنفسه. التشغيل: python3 scan.py [فولدر]"""
import os, pathlib, re, sys
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
BAD = re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[a-z]{2,}|(?<!\d)(?:\+?20[ -]?|0)1[0125](?:[ -]?\d){8}(?!\d)|gh[pousr]_\w{20,}|AIza[\w-]{20,}|\bsk-[a-z]+-\w{8,}'
                 r'|\b(?:cmsg|chan|user|session|cse)_\w{12,}|BEGIN [A-Z ]*PRIVATE KEY|data:image/(?:png|jpeg|webp);base64,\w{40,}')
UUID = re.compile(r'\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b')  # أكواد عشوائية، جواها أرقام ممكن تشبه تليفون
SKIP = {'three.min.js', 'font.js', 'index.html'}  # مكتبة، وخط، وصفحات بتتبني من ملفات اتفتّشت
OK = {'010 0000 0000'}
# الصور بتتشاف بالعين: المسموح هو اللي متطابق مع نسخة اتراجعت واتحفظت قبل كده. صورة جديدة: بص عليها، وبعدها SEEN=1
HERE = pathlib.Path(__file__).resolve().parent
root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else __file__ and pathlib.Path(__file__).parent)
found = seen = 0
for f in sorted(root.rglob('*')):
    if not f.is_file() or (f.name in SKIP and 'crew-page' not in str(f) or f.name == 'three.min.js'): continue
    if f.suffix not in {'.js', '.mjs', '.py', '.sh', '.css', '.md', '.json', '.html', '.svg', '.xml', '.tpl', ''}:
        old = HERE / f.relative_to(root)
        if f.suffix == '.png' and (os.environ.get('SEEN') or old.is_file() and old.read_bytes() == f.read_bytes()): continue
        print('ملف مش نص، لازم حد يبص عليه:', f); found += 1; continue
    seen += 1
    for n, line in enumerate(f.read_text(encoding='utf8').translate(AR).splitlines(), 1):
        line = UUID.sub('', line)
        for m in BAD.finditer(line):
            if m[0] not in OK: print(f'{f}:{n}: {m[0]}'); found += 1
print(f'اتفتّش {seen} ملف، وطلع {found}')
sys.exit(1 if found or not seen else 0)
