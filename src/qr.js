// Ubah teks QRIS jadi gambar PNG (encoder MIT di src/vendor/qr).
const zlib = require('zlib');
const QRCode = require('./vendor/qr');
const level = require('./vendor/qr/QRErrorCorrectLevel');
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0); out.write(type, 4); data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, data.length + 8)), data.length + 8);
  return out;
};
module.exports = (text) => {
  const q = new QRCode(-1, level.M);
  q.addData(text); q.make();
  const n = q.getModuleCount(), px = 10, border = 4, size = (n + border * 2) * px;
  const lines = Buffer.alloc(size * (size + 1), 255);
  for (let y = 0; y < size; y++) {
    lines[y * (size + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const r = Math.floor(y / px) - border, c = Math.floor(x / px) - border;
      if (r >= 0 && r < n && c >= 0 && c < n && q.modules[r][c]) lines[y * (size + 1) + 1 + x] = 0;
    }
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(lines)), chunk('IEND', Buffer.alloc(0))]);
};
