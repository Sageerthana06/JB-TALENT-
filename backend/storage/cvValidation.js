import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { isWordBinary, isWordPackage } from './wordValidation.js';

export const MAX_CV_BYTES = 5 * 1024 * 1024;
const formats = new Map([
  ['.pdf', 'application/pdf'],
  ['.doc', 'application/msword'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
]);

export function acceptsCvMetadata(file) {
  const expected = formats.get(path.extname(file.originalname || '').toLowerCase());
  const mime = (file.mimetype || '').toLowerCase();
  // Some browsers cannot identify Office files. The content check is mandatory in all cases.
  return Boolean(expected && (!mime || mime === expected || mime === 'application/octet-stream'));
}

function validXrefTable(index, pdf) {
  const section = /\s+(\d{1,10})\s+(\d{1,10})/y;
  const row = /\s+(\d{10})\s(\d{5})\s([fn])\b/y;
  let position = 4; // after "xref"
  let records = 0;
  while (position < index.length) {
    section.lastIndex = position;
    const header = section.exec(index);
    if (!header) break;
    const first = Number(header[1]);
    const count = Number(header[2]);
    if (!count || count > index.length / 18) return false;
    row.lastIndex = section.lastIndex;
    for (let i = 0; i < count; i++) {
      const entry = row.exec(index);
      if (!entry || ++records > 100_000) return false;
      if (entry[3] === 'f') continue;
      const offset = Number(entry[1]);
      const object = /^(\d+)\s+(\d+)\s+obj\b/.exec(pdf.slice(offset, offset + 64));
      if (!object || Number(object[1]) !== first + i || Number(object[2]) !== Number(entry[2])) {
        return false;
      }
    }
    position = row.lastIndex;
  }
  return records > 0 && !index.slice(position).trim();
}

function isPdf(bytes) {
  const pdf = bytes.toString('latin1');
  if (!/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(pdf)) return false;
  const end = /startxref\s+(\d{1,10})\s+%%EOF\s*$/.exec(pdf.slice(-1024));
  if (!end) return false;
  const offset = Number(end[1]);
  const endOffset = pdf.length - end[0].length;
  if (offset < 9 || offset >= endOffset) return false;
  const index = pdf.slice(offset, endOffset);

  // Traditional cross-reference table or a PDF 1.5+ cross-reference stream.
  let trailer;
  if (index.startsWith('xref')) {
    const start = index.lastIndexOf('trailer');
    if (start < 0 || !validXrefTable(index.slice(0, start), pdf)) return false;
    trailer = index.slice(start + 7).trim();
    if (!trailer.startsWith('<<') || !trailer.endsWith('>>')) return false;
  } else {
    const stream = index.indexOf('stream');
    if (stream < 0 || !/endstream\s+endobj\s*$/.test(index)) return false;
    trailer = index.slice(0, stream);
    const length = Number(/\/Length\s+(\d+)/.exec(trailer)?.[1]);
    const payload = /^stream\r?\n/.exec(index.slice(stream));
    if (!/^\d+\s+\d+\s+obj\s*<</.test(trailer) || !/\/Type\s*\/XRef\b/.test(trailer) ||
        !/\/W\s*\[\s*\d+\s+\d+\s+\d+\s*\]/.test(trailer) || !length || !payload ||
        !/^\s*endstream\s+endobj\s*$/.test(index.slice(stream + payload[0].length + length))) return false;
  }
  const root = /\/Root\s+(\d{1,10})\s+(\d{1,5})\s+R\b/.exec(trailer);
  const size = Number(/\/Size\s+(\d+)/.exec(trailer)?.[1]);
  if (!root || !size || Number(root[1]) >= size ||
      /\/Encrypt\b/.test(trailer) || /\/(?:JavaScript|JS|Launch|EmbeddedFile)\b/.test(pdf)) return false;
  // A catalog or page dictionary may be compressed in an object stream.
  const compressed = /\/Type\s*\/ObjStm\b/.test(pdf) && /\/Type\s*\/XRef\b/.test(pdf);
  const ref = new RegExp('(?:^|\\s)' + root[1] + '\\s+' + root[2] + '\\s+obj\\b').exec(pdf);
  if (!ref) return compressed;
  const objectEnd = pdf.indexOf('endobj', ref.index);
  if (objectEnd < 0) return false;
  const catalog = pdf.slice(ref.index, objectEnd);
  return /\/Type\s*\/Catalog\b/.test(catalog) && /\/Pages\s+\d+\s+\d+\s+R\b/.test(catalog) &&
    (compressed || (/\/Type\s*\/Pages\b/.test(pdf) && /\/Type\s*\/Page\b/.test(pdf)));
}

export async function hasValidCvContent(file) {
  if (!acceptsCvMetadata(file) || !file.size || file.size > MAX_CV_BYTES) return false;
  const bytes = await readFile(file.path);
  if (bytes.length !== file.size) return false;
  try {
    switch (path.extname(file.originalname).toLowerCase()) {
      case '.pdf': return isPdf(bytes);
      case '.doc': return isWordBinary(bytes);
      case '.docx': return await isWordPackage(bytes);
      default: return false;
    }
  } catch {
    // Corrupt offsets, invalid ZIPs and XML parser errors are all invalid submissions.
    return false;
  }
}
