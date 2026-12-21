import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, it } from 'node:test';
import { zipSync } from 'fflate';
import { hasValidCvContent } from '../storage/cvValidation.js';
import { generateApplicantResumePdf } from '../utils/pdfGenerator.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jb-cv-content-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
function valid(data, ext) {
  const file = path.join(root, 'sample.' + ext);
  fs.writeFileSync(file, data);
  return hasValidCvContent({
    path: file, originalname: path.basename(file), size: data.length, mimetype: 'application/octet-stream',
  });
}

const parts = {
  '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:body><w:p><w:r><w:t>Candidate CV</w:t></w:r></w:p></w:body></w:document>',
};

function docx(files = parts) {
  return Buffer.from(zipSync(Object.fromEntries(
    Object.entries(files).map(([key, value]) => [key, Buffer.from(value)]),
  )));
}

// Small Word 97 compound file fixture with one FAT sector, a directory and two streams.
function doc() {
  const bytes = Buffer.alloc(19 * 512);
  const sector = (id) => bytes.subarray((id + 1) * 512);
  bytes.write('d0cf11e0a1b11ae1', 'hex');
  bytes.writeUInt16LE(0x3e, 24);
  bytes.writeUInt16LE(3, 26);
  bytes.writeUInt16LE(0xfffe, 28);
  bytes.writeUInt16LE(9, 30);
  bytes.writeUInt16LE(6, 32);
  bytes.writeUInt32LE(1, 44);
  bytes.writeUInt32LE(1, 48);
  bytes.writeUInt32LE(4096, 56);
  bytes.writeInt32LE(-2, 60);
  bytes.writeInt32LE(-2, 68);
  bytes.fill(255, 80, 512);
  const fat = sector(0);
  fat.fill(255, 0, 512);
  fat.writeInt32LE(-3);
  for (let i = 1; i <= 17; i++) fat.writeInt32LE([1, 9, 17].includes(i) ? -2 : i + 1, 4 * i);
  function entry(id, name, first) {
    const record = sector(1).subarray(128 * id);
    record.write(name, 'utf16le');
    record.writeUInt16LE(name.length * 2 + 2, 64);
    record[66] = id ? 2 : 5;
    record[67] = 1;
    record.writeInt32LE(id === 1 ? 2 : -1, 68);
    record.writeInt32LE(-1, 72);
    record.writeInt32LE(id ? -1 : 1, 76);
    record.writeInt32LE(first, 116);
    record.writeUInt32LE(id ? 4096 : 0, 120);
  }
  entry(0, 'Root Entry', -2);
  entry(1, 'WordDocument', 2);
  entry(2, '1Table', 10);
  const word = sector(2);
  word.writeUInt16LE(0xa5ec);
  word.writeUInt16LE(0xc1, 2);
  word.writeUInt16LE(0x204, 10);
  word.writeUInt16LE(14, 32);
  word.writeUInt16LE(22, 62);
  word.writeUInt32LE(3, 76);
  word.writeUInt16LE(93, 152);
  word.writeUInt32LE(21, 0x1a6);
  word.write('CV\r', 1024, 'utf16le');
  const clx = sector(10);
  clx[0] = 2;
  clx.writeUInt32LE(16, 1);
  clx.writeUInt32LE(3, 9);
  clx.writeUInt32LE(1024, 15);
  return bytes;
}

it('accepts a generated PDF, a Word binary and a compressed Word XML package', async () => {
  assert.equal(await valid(generateApplicantResumePdf({}), 'pdf'), true);
  assert.equal(await valid(doc(), 'doc'), true);
  assert.equal(await valid(docx(), 'docx'), true);
});

it('rejects truncated PDFs, invalid cross-references, active content and mismatched extensions', async () => {
  const pdf = generateApplicantResumePdf({}).toString('latin1');
  for (const content of [pdf.slice(0, -8), pdf.replace(/startxref\n\d+/, 'startxref\n1'),
    pdf.replace('/Root 1', '/Root 2'), pdf.replace('0000000009 00000 n', '0000000001 00000 n'),
    pdf.replace('/Catalog', '/Launch '), pdf + 'trailing data']) {
    assert.equal(await valid(Buffer.from(content), 'pdf'), false);
  }
  assert.equal(await valid(doc(), 'docx'), false);
  assert.equal(await valid(docx(), 'pdf'), false);
});

it('accepts a PDF 1.5 cross-reference stream and rejects a broken stream length', async () => {
  const pdf = generateApplicantResumePdf({}).toString('latin1').replace('PDF-1.4', 'PDF-1.5');
  const body = pdf.slice(0, pdf.indexOf('xref'));
  const entries = Buffer.alloc(8 * 7);
  entries.writeUInt16BE(65535, 5);
  for (let id = 1; id <= 7; id++) {
    entries[id * 7] = 1;
    entries.writeUInt32BE(id === 7 ? body.length : body.indexOf(id + ' 0 obj'), id * 7 + 1);
  }
  const stream = Buffer.concat([
    Buffer.from(body + '7 0 obj << /Type /XRef /Root 1 0 R /Size 8 /W [1 4 2] /Length 56 >>\nstream\n'),
    entries,
    Buffer.from('\nendstream\nendobj\nstartxref\n' + body.length + '\n%%EOF\n'),
  ]);
  assert.equal(await valid(stream, 'pdf'), true);
  stream.write('42', stream.lastIndexOf('/Length 56') + 8);
  assert.equal(await valid(stream, 'pdf'), false);
});

it('rejects generic compound files, cyclic sector chains and encrypted DOC', async () => {
  const other = doc();
  other.write('Workbook', 2 * 512 + 128, 'utf16le');
  const cyclic = doc();
  cyclic.writeUInt32LE(2, 512 + 8);
  const encrypted = doc();
  encrypted.writeUInt16LE(0x300, 3 * 512 + 10);
  const badPiece = doc();
  badPiece.writeUInt32LE(5000, 11 * 512 + 15);
  for (const file of [other, cyclic, encrypted, badPiece, doc().subarray(0, 1024)]) {
    assert.equal(await valid(file, 'doc'), false);
  }
});

it('rejects arbitrary ZIPs, malformed XML, external main documents and macro parts', async () => {
  for (const files of [
    { 'word/document.xml': parts['word/document.xml'] },
    { ...parts, 'word/document.xml': '<document><broken></document>' },
    { ...parts, 'word/document.xml': '<!DOCTYPE test>' + parts['word/document.xml'] },
    { ...parts, '_rels/.rels': parts['_rels/.rels'].replace('Target=', 'TargetMode="External" Target=') },
    { ...parts, 'word/vbaProject.bin': 'macro' },
    { ...parts, '[Content_Types].xml': parts['[Content_Types].xml'].replace('wordprocessingml', 'spreadsheetml') },
  ]) assert.equal(await valid(docx(files), 'docx'), false);
});

it('rejects corrupt, truncated and oversized expanded DOCX entries', async () => {
  const badCrc = docx();
  const directory = badCrc.indexOf('PK\x01\x02');
  badCrc[directory + 16] ^= 1;
  const inflated = docx();
  inflated.writeUInt32LE(32 * 1024 * 1024, directory + 24);
  for (const file of [badCrc, inflated, docx().subarray(0, -8)]) {
    assert.equal(await valid(file, 'docx'), false);
  }
});
