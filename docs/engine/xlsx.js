// ملف Excel من ورقة واحدة، من غير مكتبات ومن غير نت. كل خلية نص زي ما هي: الصفر اللي في أول الرقم يفضل، ومافيش معادلات.
const enc = new TextEncoder();
// الحروف اللي XML مابيقبلهاش بتتشال
const esc = s => String(s ?? '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

// zip من غير ضغط. التاريخ ثابت (1/1/1980)، فنفس البيانات بتدي نفس الملف
function zip(files) {
  const parts = [], dir = [];
  let at = 0;
  const rec = (sig, mid, name, data, tail) => { // mid: خانات قبل الطول، وtail بعد طول الاسم
    const h = new DataView(new ArrayBuffer(4 + (mid.length + tail.length) * 2 + 18));
    let o = 0;
    const w = v => { h.setUint16(o, v, true); o += 2; }, d = v => { h.setUint32(o, v, true); o += 4; };
    d(sig); mid.forEach(w); w(0); w(0x21); d(crc(data)); d(data.length); d(data.length); w(name.length); tail.forEach(w);
    return new Uint8Array(h.buffer);
  };
  for (const [n, text] of Object.entries(files)) {
    const name = enc.encode(n), data = enc.encode(text), local = rec(0x04034b50, [20, 0x800, 0], name, data, [0]);
    dir.push(rec(0x02014b50, [20, 20, 0x800, 0], name, data, [0, 0, 0, 0, 0, 0, at & 0xffff, at >>> 16]), name);
    parts.push(local, name, data);
    at += local.length + name.length + data.length;
  }
  const size = dir.reduce((t, x) => t + x.length, 0), n = dir.length / 2, end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, n, true); end.setUint16(10, n, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22);
  let o = 0;
  for (const x of [...parts, ...dir, new Uint8Array(end.buffer)]) { out.set(x, o); o += x.length; }
  return out;
}

const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', MAIN = NS + 'spreadsheetml/2006/main', REL = NS + 'officeDocument/2006/relationships', PKG = NS + 'package/2006/';
const rels = L => `${X}<Relationships xmlns="${PKG}relationships">${L.map(([type, to], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${type}" Target="${to}"/>`).join('')}</Relationships>`;

/* name اسم الورقة، وhead عناوين الأعمدة، وrows الصفوف. من اليمين للشمال، والعناوين ثابتة وهو بينزل */
export function xlsx({ name, head, rows }) {
  const all = [head, ...rows], col = i => String.fromCharCode(65 + i), last = col(head.length - 1) + all.length;
  const width = i => Math.min(50, Math.max(...all.map(r => String(r[i] ?? '').length)) + 4);
  const row = (r, y) => `<row r="${y + 1}">${head.map((_, i) => r[i] ? `<c r="${col(i)}${y + 1}" s="${y ? 1 : 2}" t="inlineStr"><is><t xml:space="preserve">${esc(r[i])}</t></is></c>` : '').join('')}</row>`;
  return zip({
    '[Content_Types].xml': `${X}<Types xmlns="${PKG}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': rels([['officeDocument', 'xl/workbook.xml']]),
    'xl/workbook.xml': `${X}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${esc(name)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': rels([['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml']]),
    // 1 نص (@)، فلو الرقم اتعدّل في Excel الصفر مايضيعش · 2 عنوان
    'xl/styles.xml': `${X}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="12"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="49" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right"/></xf><xf numFmtId="49" fontId="1" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${X}<worksheet xmlns="${MAIN}"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${head.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${width(i)}" customWidth="1"/>`).join('')}</cols><sheetData>${all.map(row).join('')}</sheetData><ignoredErrors><ignoredError sqref="A1:${last}" numberStoredAsText="1"/></ignoredErrors></worksheet>`,
  });
}
