/**
 * Đọc tệp bảng tính (.csv, .txt hoặc Excel .xlsx) hoàn toàn phía trình duyệt (không cần thư viện ngoài).
 * Hỗ trợ .xlsx chuẩn OOXML thông qua Web DecompressionStream ('deflate-raw') + DOMParser.
 */

function splitDelimitedLine(line, delimiter) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

async function inflateDeflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const bufPromise = new Response(ds.readable).arrayBuffer();
  const writer = ds.writable.getWriter();
  await writer.write(bytes);
  await writer.close();
  const buf = await bufPromise;
  return new TextDecoder('utf-8').decode(buf);
}

/** Đọc các entry từ file ZIP (.xlsx) chuẩn PKZIP. */
async function readZipEntries(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Tìm End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Tệp .xlsx không đúng định dạng ZIP');

  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const files = new Map();
  let ptr = cdOffset;

  for (let n = 0; n < totalEntries; n++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const compression = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);
    const name = new TextDecoder('utf-8').decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/')) continue;
    const lhNameLen = view.getUint16(localOffset + 26, true);
    const lhExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lhNameLen + lhExtraLen;
    const slice = bytes.subarray(dataStart, dataStart + compSize);

    if (compression === 0) {
      files.set(name, new TextDecoder('utf-8').decode(slice));
    } else if (compression === 8) {
      files.set(name, await inflateDeflateRaw(slice));
    }
  }
  return files;
}

function colRefToIndex(ref = '') {
  const letters = ref.replace(/\d+/g, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function parseXlsxRows(files) {
  const sheetXml = files.get('xl/worksheets/sheet1.xml')
    || [...files.entries()].find(([k]) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))?.[1];
  if (!sheetXml) throw new Error('Không tìm thấy trang tính trong tệp Excel');

  const parser = new DOMParser();
  const sharedStrings = [];
  const ssXml = files.get('xl/sharedStrings.xml');
  if (ssXml) {
    const ssDoc = parser.parseFromString(ssXml, 'application/xml');
    ssDoc.querySelectorAll('si').forEach((si) => {
      sharedStrings.push(si.textContent || '');
    });
  }

  const sheetDoc = parser.parseFromString(sheetXml, 'application/xml');
  const rows = [];
  sheetDoc.querySelectorAll('sheetData > row').forEach((rowEl) => {
    const cells = [];
    rowEl.querySelectorAll('c').forEach((cEl) => {
      const ref = cEl.getAttribute('r') || '';
      const colIdx = ref ? colRefToIndex(ref) : cells.length;
      const type = cEl.getAttribute('t');
      let val = '';
      if (type === 'inlineStr') {
        val = cEl.querySelector('is')?.textContent || '';
      } else {
        const raw = cEl.querySelector('v')?.textContent || '';
        val = type === 's' ? (sharedStrings[Number(raw)] ?? '') : raw;
      }
      while (cells.length <= colIdx) cells.push('');
      cells[colIdx] = String(val).trim();
    });
    if (cells.some(Boolean)) rows.push(cells);
  });
  return rows;
}

export async function parseSpreadsheetFile(file) {
  const lower = (file?.name || '').toLowerCase();
  if (lower.endsWith('.xlsx')) {
    const buf = await file.arrayBuffer();
    const files = await readZipEntries(buf);
    const rows = parseXlsxRows(files);
    return rows.map((r) => r.join(', ')).join('\n');
  }
  const text = await file.text();
  return text.replace(/^\uFEFF/, '');
}

export function parseCsvLineSafe(line) {
  const sep = line.includes('\t') ? '\t' : line.includes(';') && !line.includes(',') ? ';' : ',';
  return splitDelimitedLine(line, sep);
}
