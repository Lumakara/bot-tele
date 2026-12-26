// Gambar struk (PNG) tanpa library tambahan, lalu kirim ke pembeli & saluran testimoni.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const cfg = require('../config/config');
const db = require('./db');
const { tg, send, upload } = require('./tg');
const { esc, rupiah } = require('./format');

const file = (n) => zlib.inflateSync(fs.readFileSync(path.join(__dirname, '..', 'media', n)));
const background = file('struk-bg.bin');
const fonts = { s: file('font-s.bin'), b: file('font-b.bin') };
const W = 720, H = background.length / (W * 3);

const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(raw) {
  const chunk = (type, data) => {
    const out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length, 0); out.write(type, 4); data.copy(out, 8);
    out.writeUInt32BE(crc(out.subarray(4, data.length + 8)), data.length + 8);
    return out;
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const lines = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) raw.copy(lines, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(lines)), chunk('IEND', Buffer.alloc(0))]);
}

function render({ no, rows, total, label = 'TOTAL BAYAR' }) {
  const img = Buffer.from(background);
  const clean = (s) => String(s).replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();
  const text = (s, x, y, font = 's', color = [255, 255, 255], align = 'left') => {
    const f = fonts[font], fw = f[0], fh = f[1];
    s = clean(s);
    let px = align === 'center' ? Math.round((W - s.length * fw) / 2) : align === 'right' ? x - s.length * fw : x;
    for (const ch of s) {
      const off = 2 + (ch.charCodeAt(0) - 32) * fw * fh;
      for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
        const a = f[off + j * fw + i] / 255, p = ((y + j) * W + px + i) * 3;
        if (a && px + i >= 0 && px + i < W) for (let k = 0; k < 3; k++) img[p + k] = Math.round(img[p + k] * (1 - a) + color[k] * a);
      }
      px += fw;
    }
  };
  let y = 540;
  for (const [k, v] of [['No. Struk', no], ...rows]) {
    text(k, 48, y, 's', [170, 145, 185]);
    const parts = clean(v).match(/.{1,30}(\s|$)|.{1,30}/g)?.slice(0, 2).map((p) => p.trim()) || ['-'];
    for (const p of parts) { text(p, W - 48, y, 's', [255, 255, 255], 'right'); y += 32; }
    y += 22;
  }
  text(label, 48, 902, 's', [255, 215, 235]);
  text(total, W - 48, 892, 'b', [255, 255, 255], 'right');
  text(cfg.NAMA_TOKO.toUpperCase().slice(0, 30), 0, 1048, 's', [236, 18, 128], 'center');
  return png(img);
}

// +62****8777
const censor = (phone) => {
  const d = String(phone).replace(/\D/g, '');
  return d.length < 8 ? '****' : `+${d.slice(0, 2)}****${d.slice(-4)}`;
};
const buyerLabel = (id) => db.user(id).phone || `ID ${String(id).slice(0, 2)}****${String(id).slice(-2)}`;

let botName = '';
async function announce({ uid, no, product, amount, kind = 'order' }) {
  try {
    const deposit = kind === 'deposit';
    const when = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' });
    const image = render({ no: no.toUpperCase(), total: rupiah(amount), label: deposit ? 'DEPOSIT' : 'TOTAL BAYAR', rows: [['Tanggal', when + ' WIB'], ['Produk', product], ['Pembeli', buyerLabel(uid)]] });
    const caption = `✅ <b>${deposit ? 'DEPOSIT' : 'TRANSAKSI'} SUKSES</b>\n\n📦 Produk : ${esc(product)}\n👤 Pembeli : <code>${esc(buyerLabel(uid))}</code>\n💰 Nominal : <b>${rupiah(amount)}</b>\n\n🛒 <b>${esc(cfg.NAMA_TOKO)}</b>`;
    await upload(uid, image, 'struk.png', `🧾 Struk ${no.toUpperCase()}`).catch(console.error);
    if (!cfg.CHANNEL_TESTI) return;
    botName ||= (await tg('getMe', {})).username;
    await upload(cfg.CHANNEL_TESTI, image, 'struk.png', caption, [[{ text: '🛒 Order Sekarang', url: `https://t.me/${botName}`, style: 'success' }]]);
  } catch (e) {
    console.error('Testimoni:', e.message);
    await send(cfg.OWNER_ID, `⚠️ Testimoni gagal terkirim: ${esc(e.message)}\nPastikan bot sudah jadi admin saluran.`).catch(() => {});
  }
}
module.exports = { render, announce, censor };
