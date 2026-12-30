// Lectura y escritura mínima de Excel (.xlsx) sin dependencias pesadas.
// Un .xlsx es un ZIP con XML adentro; solo usamos la primera hoja.
// Se limita el tamaño descomprimido para evitar "bombas zip".
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { invalid } from '../core/errors.js';
import { t } from '../idiomas/index.js';

const MAX_UNZIPPED = 60 * 1024 * 1024;

const xmlEscape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xmlUnescape = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');

function colIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/)![0];
  return [...letters].reduce((n, c) => n * 26 + (c.charCodeAt(0) - 64), 0) - 1;
}
function colName(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Lee la primera hoja como filas de texto (la primera fila son los encabezados). */
export function readXlsx(data: Uint8Array): string[][] {
  let total = 0;
  const files = unzipSync(data, {
    filter: (f) => {
      total += f.originalSize;
      if (total > MAX_UNZIPPED) throw invalid(t('El archivo de Excel es demasiado grande al descomprimirlo.'));
      return f.name === 'xl/sharedStrings.xml' || f.name === 'xl/worksheets/sheet1.xml' || f.name === 'xl/workbook.xml';
    },
  });
  const sheet = files['xl/worksheets/sheet1.xml'];
  if (!sheet) throw invalid(t('No encontré la primera hoja del Excel.'));
  const shared: string[] = [];
  const ss = files['xl/sharedStrings.xml'];
  if (ss) {
    for (const si of strFromU8(ss).match(/<si>[\s\S]*?<\/si>/g) ?? []) {
      shared.push(xmlUnescape((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join('')));
    }
  }
  const rows: string[][] = [];
  for (const row of strFromU8(sheet).match(/<row[^>]*>[\s\S]*?<\/row>/g) ?? []) {
    const out: string[] = [];
    for (const c of row.match(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) ?? []) {
      const ref = c.match(/r="([A-Z]+)\d+"/)?.[1];
      const type = c.match(/t="(\w+)"/)?.[1];
      const v = c.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let value = '';
      if (type === 's' && v !== undefined) value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = xmlUnescape((c.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1]) ?? '');
      else if (v !== undefined) value = xmlUnescape(v);
      out[ref ? colIndex(ref) : out.length] = value;
    }
    rows.push(Array.from(out, (x) => x ?? ''));
  }
  return rows;
}

export interface Sheet { name: string; header: string[]; rows: (string | number | null)[][] }

/** Escribe una hoja simple con encabezados en negritas y texto en línea. */
export function writeXlsx(header: string[], rows: (string | number | null)[][], sheetName = t('Datos')): Uint8Array {
  return writeXlsxSheets([{ name: sheetName, header, rows }]);
}

/** Escribe un libro con varias hojas (por ejemplo, datos + instrucciones). */
export function writeXlsxSheets(sheets: Sheet[]): Uint8Array {
  const cell = (v: string | number | null, r: number, c: number, style = 0) => {
    const ref = `${colName(c)}${r}`;
    if (typeof v === 'number') return `<c r="${ref}"${style ? ` s="${style}"` : ''}><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${xmlEscape(String(v ?? ''))}</t></is></c>`;
  };
  const sheetXml = (sh: Sheet) => {
    const sheetRows = [
      `<row r="1">${sh.header.map((h, c) => cell(h, 1, c, 1)).join('')}</row>`,
      ...sh.rows.map((row, i) => `<row r="${i + 2}">${row.map((v, c) => cell(v, i + 2, c)).join('')}</row>`),
    ];
    return strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows.join('')}</sheetData></worksheet>`);
  };
  const overrides = sheets.map((_, n) => `<Override PartName="/xl/worksheets/sheet${n + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sh, n) => `<sheet name="${xmlEscape(sh.name.slice(0, 31))}" sheetId="${n + 1}" r:id="rId${n + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, n) => `<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font/><font><b/></font></fonts><fills count="1"><fill/></fills><borders count="1"><border/></borders><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>'),
  };
  sheets.forEach((sh, n) => { files[`xl/worksheets/sheet${n + 1}.xml`] = sheetXml(sh); });
  return zipSync(files);
}

/** Excel guarda fechas como número de días desde 1899-12-30. */
export function excelSerialToIso(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 1 || n > 100000) return v;
  return new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000).toISOString().slice(0, 10);
}
