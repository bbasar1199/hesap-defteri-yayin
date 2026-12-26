'use strict';

const _crcTablo = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = _crcTablo[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipYap(dosyalar, tur) {
  const enc = new TextEncoder(), parca = [], merkez = []; let ofs = 0;
  const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  for (const [ad, veri] of dosyalar) {
    const a = enc.encode(ad), c = crc32(veri);
    const bas = [0x50, 0x4B, 0x03, 0x04, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(veri.length), ...u32(veri.length), ...u16(a.length), ...u16(0)];
    parca.push(new Uint8Array(bas), a, veri);
    merkez.push(new Uint8Array([0x50, 0x4B, 0x01, 0x02, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(veri.length), ...u32(veri.length),
      ...u16(a.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(ofs)]), a);
    ofs += bas.length + a.length + veri.length;
  }
  const mBoy = merkez.reduce((t, x) => t + x.length, 0);
  const son = new Uint8Array([0x50, 0x4B, 0x05, 0x06, ...u16(0), ...u16(0), ...u16(dosyalar.length), ...u16(dosyalar.length), ...u32(mBoy), ...u32(ofs), ...u16(0)]);
  return new Blob([...parca, ...merkez, son], { type: tur || 'application/zip' });
}
const _xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const _sutun = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
function xlsxYap(sayfaAdi, satirlar) {
  const hucre = (v, r, c) => {
    const ref = _sutun(c) + (r + 1);
    if (v == null || v === '') return '';
    if (typeof v === 'number') return isFinite(v) ? '<c r="' + ref + '" s="2"><v>' + v + '</v></c>' : '';
    if (typeof v === 'object' && v.tarih) {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v.tarih); if (!m) return '';
      return '<c r="' + ref + '" s="1"><v>' + Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5) + '</v></c>';
    }
    if (typeof v === 'object' && 'sayi' in v) return '<c r="' + ref + '" s="' + (v.bicim === 'tam' ? 3 : 2) + '"><v>' + (+v.sayi || 0) + '</v></c>';
    return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + _xml(v) + '</t></is></c>';
  };
  const sayfa = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetFormatPr baseColWidth="10" defaultColWidth="16" defaultRowHeight="15"/><sheetData>' +
    satirlar.map((s, r) => '<row r="' + (r + 1) + '">' + s.map((v, c) => hucre(v, r, c)).join('') + '</row>').join('') + '</sheetData></worksheet>';
  const ad = _xml(String(sayfaAdi || 'Sayfa1').replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31));
  const enc = new TextEncoder();
  return zipYap([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + ad + '" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>'],
    ['xl/worksheets/sheet1.xml', sayfa],
  ].map(([a, m]) => [a, enc.encode(m)]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function xlsxIndir(dosyaAdi, sayfaAdi, satirlar) {
  const a = el('a', { href: URL.createObjectURL(xlsxYap(sayfaAdi, satirlar)), download: dosyaAdi + '.xlsx' });
  document.body.append(a); a.click(); a.remove();
}
if (typeof module !== 'undefined') module.exports = { xlsxYap, zipYap, crc32 };
