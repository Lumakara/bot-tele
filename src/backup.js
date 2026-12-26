// Backup bot jadi ZIP lalu kirim ke chat owner.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const cfg = require('../config/config');

const ROOT = path.join(__dirname, '..');
const INCLUDE = ['index.js', 'package.json', 'README.md', 'LICENSE.txt', 'config', 'src', 'media', 'database', 'tools'];
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function files(rel) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) return [];
  if (!fs.statSync(full).isDirectory()) return [rel];
  return fs.readdirSync(full).flatMap((name) => files(`${rel}/${name}`));
}

function zip() {
  const body = [], index = [];
  let offset = 0;
  for (const name of INCLUDE.flatMap(files)) {
    const data = fs.readFileSync(path.join(ROOT, name));
    const packed = zlib.deflateRawSync(data);
    const file = Buffer.from(name);
    // bagian yang sama di header lokal dan daftar isi
    const info = Buffer.alloc(26);
    info.writeUInt16LE(20, 0); info.writeUInt16LE(0x800, 2); info.writeUInt16LE(8, 4); info.writeUInt16LE(0x21, 8);
    info.writeUInt32LE(crc(data), 10); info.writeUInt32LE(packed.length, 14); info.writeUInt32LE(data.length, 18);
    info.writeUInt16LE(file.length, 22);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); info.copy(entry, 6); entry.writeUInt32LE(offset, 42);
    index.push(entry, file);
    const local = Buffer.concat([Buffer.from('504b0304', 'hex'), info, file, packed]);
    body.push(local);
    offset += local.length;
  }
  const dir = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(index.length / 2, 8); end.writeUInt16LE(index.length / 2, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...body, dir, end]);
}

async function sendBackup() {
  const data = zip();
  if (data.length > 49e6) throw new Error('Backup lebih dari 50 MB. Hapus isi media/bukti yang lama dulu.');
  const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).replace(/\D/g, '').slice(0, 12);
  const form = new FormData();
  form.append('chat_id', String(cfg.OWNER_ID)); // selalu ke owner
  form.append('caption', '💾 Backup bot. Isinya ada token, API key, dan saldo user. Jangan diteruskan ke siapa pun.');
  form.append('document', new Blob([data]), `backup-nihilux-${stamp}.zip`);
  const res = await fetch(`https://api.telegram.org/bot${cfg.BOT_TOKEN}/sendDocument`, { method: 'POST', body: form, signal: AbortSignal.timeout(120000) });
  const json = await res.json();
  if (!json.ok) throw new Error('Gagal kirim backup: ' + json.description);
}

module.exports = { zip, sendBackup };
