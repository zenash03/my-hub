// Shared helpers for the STL tools: binary STL writer, tiny store-only ZIP, browser download.
// Ported unchanged from the original single-file HTML tools (CAB and TIRE used identical copies).

/** Flat triangle soup [x,y,z, x,y,z, x,y,z, ...] -> binary STL bytes. */
export function stlBytes(tris) {
  const n = tris.length / 9, buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
  dv.setUint32(80, n, true);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50, t = tris.slice(i * 9, i * 9 + 9);
    const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    [nx / l, ny / l, nz / l, ...t].forEach((f, j) => dv.setFloat32(o + j * 4, f, true));
  }
  return new Uint8Array(buf);
}

let CRC;
function crcT() {
  if (CRC) return CRC;
  const t = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return (CRC = t);
}

/** [{name, data: Uint8Array}] -> uncompressed ZIP Blob. */
export function zip(files) {
  const T = crcT(), enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  files.forEach((f) => {
    let c = 0xFFFFFFFF; for (const b of f.data) c = T[(c ^ b) & 255] ^ (c >>> 8); c = (c ^ 0xFFFFFFFF) >>> 0;
    const nm = enc.encode(f.name), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(10, 0, true); h.setUint16(12, 33, true);
    h.setUint32(14, c, true); h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(h.buffer), nm, f.data);
    const d = new DataView(new ArrayBuffer(46));
    d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(14, 33, true);
    d.setUint32(16, c, true); d.setUint32(20, f.data.length, true); d.setUint32(24, f.data.length, true); d.setUint16(28, nm.length, true); d.setUint32(42, off, true);
    cd.push(new Uint8Array(d.buffer), nm); off += 30 + nm.length + f.data.length;
  });
  const sz = cd.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, sz, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cd, new Uint8Array(e.buffer)], { type: "application/zip" });
}

/** Normal browser download (replaces claude.use('downloads') from the originals). */
export function saveBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
