const encoder = new TextEncoder();

let crcTable = null;

function getCrcTable() {
  if (crcTable) return crcTable;
  crcTable = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xEDB88320 ^ (value >>> 1) : value >>> 1;
    }
    crcTable[index] = value >>> 0;
  }
  return crcTable;
}

function crc32(bytes) {
  const table = getCrcTable();
  let crc = 0xFFFFFFFF;
  for (const byte of bytes) crc = table[(crc ^ byte) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function toBytes(value) {
  return typeof value === 'string' ? encoder.encode(value) : value;
}

function push16(target, value) {
  target.push(value & 255, (value >>> 8) & 255);
}

function push32(target, value) {
  target.push(value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255);
}

function concat(parts) {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

export function createZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = toBytes(file.data);
    const checksum = crc32(data);

    const local = [];
    push32(local, 0x04034B50);
    push16(local, 20);
    push16(local, 0);
    push16(local, 0);
    push16(local, 0);
    push16(local, 0);
    push32(local, checksum);
    push32(local, data.length);
    push32(local, data.length);
    push16(local, name.length);
    push16(local, 0);
    local.push(...name);
    localParts.push(Uint8Array.from(local), data);

    const central = [];
    push32(central, 0x02014B50);
    push16(central, 20);
    push16(central, 20);
    push16(central, 0);
    push16(central, 0);
    push16(central, 0);
    push16(central, 0);
    push32(central, checksum);
    push32(central, data.length);
    push32(central, data.length);
    push16(central, name.length);
    push16(central, 0);
    push16(central, 0);
    push16(central, 0);
    push16(central, 0);
    push32(central, 0);
    push32(central, offset);
    central.push(...name);
    centralParts.push(Uint8Array.from(central));

    offset += 30 + name.length + data.length;
  }

  const central = concat(centralParts);
  const end = [];
  push32(end, 0x06054B50);
  push16(end, 0);
  push16(end, 0);
  push16(end, files.length);
  push16(end, files.length);
  push32(end, central.length);
  push32(end, offset);
  push16(end, 0);

  return new Blob([
    concat([...localParts, central, Uint8Array.from(end)]),
  ], { type: 'application/vnd.oasis.opendocument.spreadsheet' });
}
