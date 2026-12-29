// ZIP sans compression : format ouvert, lisible par n'importe quel outil.
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function header(length: number, fields: [number, 2 | 4, number][]) {
  const v = new DataView(new ArrayBuffer(length));
  for (const [at, size, value] of fields) if (size === 2) v.setUint16(at, value, true); else v.setUint32(at, value, true);
  return v.buffer;
}

export async function zip(files: [string, Blob][]) {
  const parts: BlobPart[] = [], dir: BlobPart[] = [];
  let offset = 0, dirSize = 0;
  for (const [name, blob] of files) {
    const n = new TextEncoder().encode(name);
    const crc = crc32(new Uint8Array(await blob.arrayBuffer())), s = blob.size;
    parts.push(header(30, [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x800], [14, 4, crc], [18, 4, s], [22, 4, s], [26, 2, n.length]]), n, blob);
    dir.push(header(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x800], [16, 4, crc], [20, 4, s], [24, 4, s], [28, 2, n.length], [42, 4, offset]]), n);
    offset += 30 + n.length + s;
    dirSize += 46 + n.length;
  }
  const end = header(22, [[0, 4, 0x06054b50], [8, 2, files.length], [10, 2, files.length], [12, 4, dirSize], [16, 4, offset]]);
  return new Blob([...parts, ...dir, end], { type: "application/zip" });
}

export async function unzip(file: Blob) {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 65557)).arrayBuffer());
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("Archive ZIP invalide.");
  const count = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true);
  const d = new DataView(await file.slice(start, start + size).arrayBuffer());
  const out = new Map<string, Blob>();
  for (let i = 0, p = 0; i < count; i++) {
    const method = d.getUint16(p + 10, true), length = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), at = d.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(d.buffer, p + 46, nl));
    const local = new DataView(await file.slice(at, at + 30).arrayBuffer());
    const from = at + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    let body = file.slice(from, from + length);
    if (method === 8) body = await new Response(body.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
    out.set(name, body);
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return out;
}
