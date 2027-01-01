// ملف Excel من غير مكتبات ومن غير نت. النص نص زي ما هو: الصفر اللي في أول رقم الهاتف يفضل، ومافيش معادلات. والأرقام والتواريخ حقيقية، فـExcel يجمعها ويفرزها.
const enc = new TextEncoder();
// الحروف اللي XML مابيقبلهاش بتتشال
const esc = s => String(s ?? '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

// files: { name, data, sum, size, packed }. التاريخ ثابت (1/1/1980)، فنفس البيانات بتدي نفس الملف
function zip(files) {
  const parts = [], dir = [];
  let at = 0;
  const rec = (sig, mid, name, { sum, size, data }, tail) => { // mid: خانات قبل الطول، وtail بعد طول الاسم
    const h = new DataView(new ArrayBuffer(4 + (mid.length + tail.length) * 2 + 18));
    let o = 0;
    const w = v => { h.setUint16(o, v, true); o += 2; }, d = v => { h.setUint32(o, v, true); o += 4; };
    d(sig); mid.forEach(w); w(0); w(0x21); d(sum); d(data.length); d(size); w(name.length); tail.forEach(w);
    return new Uint8Array(h.buffer);
  };
  for (const f of files) {
    const name = enc.encode(f.name), how = f.packed ? 8 : 0, local = rec(0x04034b50, [20, 0x800, how], name, f, [0]);
    dir.push(rec(0x02014b50, [20, 20, 0x800, how], name, f, [0, 0, 0, 0, 0, 0, at & 0xffff, at >>> 16]), name);
    parts.push(local, name, f.data);
    at += local.length + name.length + f.data.length;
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

const colOf = i => (i > 25 ? colOf(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
const serial = d => Date.parse(d) / 864e5 + 25569; // رقم اليوم عند Excel
// 1 نص (@)، فلو الرقم اتعدّل في Excel الصفر مايضيعش · 2 عنوان · 3 رقم صحيح · 4 رقم بكسور · 5 تاريخ
const STYLES = `${X}<styleSheet xmlns="${MAIN}"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00#"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="12"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE4EEF0"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/>${[['49', 0], ['49', 1], ['3', 0], ['164', 0], ['165', 0]].map(([n, h]) => `<xf numFmtId="${n}" fontId="${h}" fillId="${h * 2}" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
const text = (at, v, s) => `<c r="${at}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
function cell(at, v, kind) {
  if (v === '' || v === null || v === undefined) return '';
  if (kind === 'num') return `<c r="${at}" s="${Number.isInteger(v) ? 3 : 4}"><v>${v}</v></c>`;
  return kind === 'date' ? `<c r="${at}" s="5"><v>${serial(v)}</v></c>` : text(at, v, 1);
}
function sheetXml({ cols, rows }, first) {
  const L = cols.map((_, i) => colOf(i)), end = L.at(-1) + (rows.length + 1);
  const width = ([t, k], i) => k === 'date' ? Math.max(13, t.length + 5) : Math.min(50, rows.reduce((m, r) => Math.max(m, String(r[i] ?? '').length), t.length + 1) + 4);
  return `${X}<worksheet xmlns="${MAIN}"><sheetViews><sheetView rightToLeft="1"${first ? ' tabSelected="1"' : ''} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${width(c, i)}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${cols.map(([t], i) => text(L[i] + 1, t, 2)).join('')}</row>${rows.map((r, y) => `<row r="${y + 2}">${cols.map(([, k], i) => cell(L[i] + (y + 2), r[i], k)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${end}"/><ignoredErrors><ignoredError sqref="A1:${end}" numberStoredAsText="1"/></ignoredErrors></worksheet>`;
}
const filesOf = sheets => Object.entries({
  '[Content_Types].xml': `${X}<Types xmlns="${PKG}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
  '_rels/.rels': rels([['officeDocument', 'xl/workbook.xml']]),
  'xl/workbook.xml': `${X}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${sheets.map((s, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(s.name)}'!$A$1:$${colOf(s.cols.length - 1)}$${s.rows.length + 1}</definedName>`).join('')}</definedNames></workbook>`,
  'xl/_rels/workbook.xml.rels': rels([...sheets.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]), ['styles', 'styles.xml']]),
  'xl/styles.xml': STYLES,
  ...Object.fromEntries(sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, !i)])),
}).map(([name, v]) => { const data = enc.encode(v); return { name, data, size: data.length, sum: crc(data) }; });

/* ورقة واحدة كلها نص. name اسم الورقة، وhead عناوين الأعمدة، وrows الصفوف */
export const xlsx = ({ name, head, rows }) => zip(filesOf([{ name, cols: head.map(h => [h, 'text']), rows }]));

/* كذا ورقة: sheets = [{ name, cols: [[العنوان، text | num | date]], rows }]. الفاضي خلية فاضية مش صفر.
   العناوين أول صف وثابتة وعليها فلتر. مضغوط، لأن دفتر سنة من غير ضغط بيبقى عشرات الميجا */
export async function workbook(sheets) {
  const files = filesOf(sheets);
  try {
    for (const f of files) Object.assign(f, { data: new Uint8Array(await new Response(new Blob([f.data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()), packed: true });
  } catch (e) { if (!(e instanceof TypeError) || files.some(f => f.packed)) throw e; } // متصفح قديم مايعرفش deflate-raw: من غير ضغط
  return zip(files);
}
