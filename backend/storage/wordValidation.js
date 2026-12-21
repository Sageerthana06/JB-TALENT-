import { crc32 } from 'node:zlib';
import sax from 'sax';
import { fromBufferPromise } from 'yauzl';

function check(condition) {
  if (!condition) throw new Error('Invalid Word document.');
}

function validatePieces(word, clx) {
  // Skip optional formatting records, then read the character boundaries and
  // file offsets in the Word piece table (PlcPcd).
  let start = 0;
  while (clx[start] === 1) start += 3 + clx.readUInt16LE(start + 1);
  check(clx[start] === 2);
  const size = clx.readUInt32LE(start + 1);
  const count = (size - 4) / 12;
  check(size === clx.length - start - 5 && Number.isInteger(count) && count > 0);
  const positions = start + 5;
  const descriptors = positions + 4 * (count + 1);
  let previous = clx.readUInt32LE(positions);
  check(previous === 0);
  for (let i = 0; i < count; i++) {
    const end = clx.readUInt32LE(positions + 4 * (i + 1));
    const location = clx.readUInt32LE(descriptors + i * 8 + 2);
    const compressed = Boolean(location & 0x40000000);
    const offset = (location & 0x3fffffff) / (compressed ? 2 : 1);
    check(end > previous && Number.isInteger(offset));
    check(offset + (end - previous) * (compressed ? 1 : 2) <= word.length);
    previous = end;
  }
  check(previous >= word.readUInt32LE(76));
}

// Word 97–2003 uses the same compound file signature as XLS and PPT. Follow the
// allocation tables to the Word file information block and its selected table stream.
export function isWordBinary(bytes) {
  if (bytes.subarray(0, 8).toString('hex') !== 'd0cf11e0a1b11ae1') return false;
  const major = bytes.readUInt16LE(26);
  const sectorSize = 2 ** bytes.readUInt16LE(30);
  check((major === 3 && sectorSize === 512) || (major === 4 && sectorSize === 4096));
  check(bytes.readUInt16LE(28) === 0xfffe && bytes.readUInt16LE(32) === 6);
  check(bytes.length % sectorSize === 0 && bytes.readUInt32LE(56) === 4096);
  const sectorCount = bytes.length / sectorSize - 1;
  function sector(id) {
    check(id < sectorCount);
    return bytes.subarray((id + 1) * sectorSize, (id + 2) * sectorSize);
  }

  // At 5 MiB the FAT fits entirely in the header's 109 directory slots.
  const count = bytes.readUInt32LE(44);
  check(count > 0 && count <= 109 && bytes.readUInt32LE(72) === 0);
  const fat = Buffer.concat(Array.from({ length: count }, (_, i) => sector(bytes.readUInt32LE(76 + i * 4))));
  function chain(id, table = fat, read = sector) {
    const used = new Set();
    const chunks = [];
    while (id !== 0xfffffffe) {
      check(!used.has(id) && id < table.length / 4);
      used.add(id);
      chunks.push(read(id));
      id = table.readUInt32LE(id * 4);
    }
    return Buffer.concat(chunks);
  }

  const directory = chain(bytes.readUInt32LE(48));
  check(directory[66] === 5);
  const entries = new Map();
  const pending = [directory.readUInt32LE(76)];
  const seen = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (id === 0xffffffff) continue;
    check(!seen.has(id) && id < directory.length / 128 && seen.size < 1024);
    seen.add(id);
    const entry = directory.subarray(id * 128, id * 128 + 128);
    const length = entry.readUInt16LE(64);
    check(length >= 4 && length <= 64 && length % 2 === 0);
    const name = entry.toString('utf16le', 0, length - 2).toLowerCase();
    check(!entries.has(name) && !['macros', 'vba', 'objectpool'].includes(name));
    entries.set(name, entry);
    pending.push(entry.readUInt32LE(68), entry.readUInt32LE(72));
  }

  function stream(name) {
    const entry = entries.get(name);
    check(entry?.[66] === 2);
    const size = Number(entry.readBigUInt64LE(120));
    const first = entry.readUInt32LE(116);
    check(size > 0 && size <= bytes.length);
    let data;
    if (size >= 4096) {
      data = chain(first);
    } else {
      const miniFat = chain(bytes.readUInt32LE(60));
      const miniStream = chain(directory.readUInt32LE(116));
      data = chain(first, miniFat, (id) => {
        check(id < miniStream.length / 64);
        return miniStream.subarray(id * 64, (id + 1) * 64);
      });
    }
    check(data.length >= size);
    return data.subarray(0, size);
  }
  const word = stream('worddocument');
  const flags = word.readUInt16LE(10);
  check(word.readUInt16LE(0) === 0xa5ec && word.readUInt16LE(2) >= 0xc1);
  check(!(flags & 0x8101) && word.readUInt16LE(32) === 14); // no encryption, obfuscation or templates
  const table = stream(flags & 0x200 ? '1table' : '0table');
  // The piece table describes where the document text is stored.
  const offset = word.readUInt32LE(0x1a2);
  const length = word.readUInt32LE(0x1a6);
  check(length > 0 && offset + length <= table.length);
  validatePieces(word, table.subarray(offset, offset + length));
  return true;
}

const contentTypes = 'http://schemas.openxmlformats.org/package/2006/content-types';
const relationships = 'http://schemas.openxmlformats.org/package/2006/relationships';
const wordNamespaces = new Set([
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  'http://purl.oclc.org/ooxml/wordprocessingml/main',
]);

function validatePart(name, data) {
  const parser = sax.parser(true, { xmlns: true, strictEntities: true });
  let depth = 0;
  let found = false;
  let root;
  parser.ondoctype = () => check(false);
  parser.onopentag = ({ local, uri, attributes }) => {
    check(++depth <= 128);
    if (depth === 1) {
      check(!root);
      root = local;
    }
    if (name === '[Content_Types].xml') {
      check(root === 'Types' && uri === contentTypes);
      const type = attributes.ContentType?.value || '';
      check(!/macroEnabled|vbaProject|activeX/i.test(type));
      if (depth === 2 && local === 'Override' && attributes.PartName?.value === '/word/document.xml') {
        check(!found && type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml');
        found = true;
      }
    } else if (name === '_rels/.rels') {
      check(root === 'Relationships' && uri === relationships);
      if (depth === 2 && local === 'Relationship' && [
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument',
        'http://purl.oclc.org/ooxml/officeDocument/relationships/officeDocument',
      ].includes(attributes.Type?.value)) {
        check(!found && attributes.TargetMode?.value !== 'External');
        found = /^\/?word\/document\.xml$/.test(attributes.Target?.value);
      }
    } else if (name === 'word/document.xml') {
      check(root === 'document');
      if (depth === 1) check(wordNamespaces.has(uri));
      if (depth === 2 && local === 'body' && wordNamespaces.has(uri)) found = true;
    }
  };
  parser.onclosetag = () => { depth--; };
  parser.write(new TextDecoder('utf-8', { fatal: true }).decode(data)).close();
  check(root && depth === 0);
  return found;
}

export async function isWordPackage(bytes) {
  if (bytes.readUInt32LE(0) !== 0x04034b50) return false;
  const zip = await fromBufferPromise(bytes, { strictFileNames: true, validateEntrySizes: true });
  const names = new Set();
  const required = new Set(['[Content_Types].xml', '_rels/.rels', 'word/document.xml']);
  let total = 0;
  try {
    check(zip.entryCount <= 512);
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName;
      check(!entry.isEncrypted() && !names.has(name.toLowerCase()));
      check(!/vbaProject|activeX\/|embeddings\/|\0/i.test(name));
      names.add(name.toLowerCase());
      total += entry.uncompressedSize;
      check(total <= 24 * 1024 * 1024);
      const local = await zip.readLocalFileHeaderPromise(entry);
      check(local.fileName.equals(entry.fileNameRaw) && local.compressionMethod === entry.compressionMethod);
      check(local.generalPurposeBitFlag === entry.generalPurposeBitFlag);
      const chunks = [];
      let checksum = 0;
      const isXml = /\.(xml|rels)$/i.test(name);
      if (isXml) check(entry.uncompressedSize <= 8 * 1024 * 1024);
      // Bound expanded data with yauzl's size checks. No archive paths are written to disk.
      const stream = await zip.openReadStreamPromise(entry);
      for await (const chunk of stream) {
        checksum = crc32(chunk, checksum);
        if (isXml) chunks.push(chunk);
      }
      check(checksum === entry.crc32);
      if (isXml && validatePart(name, Buffer.concat(chunks))) required.delete(name);
    }
    return required.size === 0;
  } finally {
    zip.close();
  }
}
