// Deposit: gateway pusat (otomatis) dan QRIS manual (ACC owner).
const cfg = require('../config/config');
const api = require('./api');
const db = require('./db');
const { tg, btn, send, photo, menu, saveFile, upload } = require('./tg');
const { announce } = require('./struk');
const qrPng = require('./qr');
const { esc, rupiah } = require('./format');
const { uid, owner, quote, buy } = require('./shop');

const fee = (n) => Math.ceil((n * cfg.ADMIN_DEPOSIT.persen) / 100) + (db.settings.fee ?? cfg.ADMIN_DEPOSIT.tetap);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// job diisi kalau "bayar langsung": setelah lunas order otomatis jalan
function chooseMethod(chat, amount, job, pending) {
  const id = uid();
  pending.set(id, { uid: chat, amount, job });
  const mode = db.settings.mode;
  const row = [];
  if (mode !== 'manual') row.push(btn('⚡ QRIS Otomatis', `d:pusat:${id}`, 'success'));
  if (mode !== 'pusat' && db.settings.qris) row.push(btn('🧾 QRIS Manual', `d:manual:${id}`));
  if (!row.length) return menu(chat, '⚠️ Metode deposit belum diatur owner.', [[btn('🏠 Menu', 'home')]]);
  return menu(chat, `💳 <b>KONFIRMASI DEPOSIT</b>\n\n• Bayar : ${rupiah(amount)}\n• Admin : ${rupiah(fee(amount))}\n• Saldo masuk : <b>${rupiah(amount - fee(amount))}</b>\n\nPilih metode pembayaran:`,
    [row, [btn('❌ Batal', 'home', 'danger')]]);
}

async function start(method, info) {
  const d = { id: uid(), uid: info.uid, amount: info.amount, fee: fee(info.amount), job: info.job, mode: method, status: 'menunggu', at: Date.now() };
  if (method === 'manual') {
    for (const x of Object.values(db.deposits)) if (x.uid === d.uid && x.mode === 'manual' && x.status === 'menunggu') x.status = 'batal';
    db.deposits[d.id] = d; db.save();
    return photo(d.uid, db.settings.qris, `🧾 Scan QRIS, bayar <b>pas ${rupiah(d.amount)}</b>\nLalu kirim <b>foto bukti transfer</b> ke chat ini.`,
      [[btn('❌ Batalkan', `d:cancel:${d.id}`, 'danger')]]);
  }
  const data = await api('deposit/create', { amount: d.amount });
  d.apiId = data.id ?? data.deposit_id;
  db.deposits[d.id] = d; db.save();
  if (d.apiId === undefined) return owner(`⚠️ Deposit ${rupiah(d.amount)} user <code>${d.uid}</code> tidak punya ID, cek manual.`);
  watch(d).catch(console.error);
  await showQr(d, data);
}

// cari isi QRIS (000201...) atau link gambar, di level mana pun
const strings = (o) => Object.values(o || {}).flatMap((v) => (v && typeof v === 'object' ? strings(v) : typeof v === 'string' ? [v] : []));

async function showQr(d, data) {
  const all = strings(data);
  const code = all.find((v) => v.startsWith('000201'));
  const inline = all.find((v) => v.startsWith('data:image/'));
  const link = all.find((v) => /^https?:\/\/.*(qr|\.png|\.jpe?g)/i.test(v) && !/checkout/i.test(v));
  const expired = data.expires_at ? `\nBerlaku sampai: ${new Date(data.expires_at).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB` : '';
  const caption = `🧾 <b>SCAN QRIS</b>\n\nTotal bayar: <b>${rupiah(data.total ?? d.amount)}</b>\nSaldo masuk: <b>${rupiah(d.amount - d.fee)}</b>${expired}\n\nSaldo masuk otomatis setelah bayar.`;
  const rows = [...(data.checkout_url ? [[{ text: '🌐 Buka halaman bayar', url: data.checkout_url, style: 'primary' }]] : []),
    [btn('❌ Batalkan', `d:cancel:${d.id}`, 'danger')]];
  let m;
  if (code) m = await upload(d.uid, qrPng(code), 'qris.png', caption, rows);
  else if (inline) m = await upload(d.uid, Buffer.from(inline.split(',')[1], 'base64'), 'qris.png', caption, rows);
  else if (link) m = await photo(d.uid, link, caption, rows);
  else m = await send(d.uid, caption, rows);
  d.msgId = m?.message_id; db.save();
}

const dropQr = (d) => d.msgId && tg('deleteMessage', { chat_id: d.uid, message_id: d.msgId }).catch(() => {});

async function watch(d) {
  while (d.status === 'menunggu' && Date.now() - d.at < 24 * 3600e3) {
    await sleep(10000);
    const s = await api('deposit/status', { id: d.apiId }).catch(() => null);
    const status = String(s?.status ?? '');
    if (/^(berhasil|success|sukses|paid)$/i.test(status)) return credit(d);
    if (/kedaluwarsa|dibatalkan|expired|cancel/i.test(status)) {
      d.status = 'batal'; db.save();
      return send(d.uid, '⌛ Deposit kedaluwarsa/dibatalkan.');
    }
  }
}

async function credit(d) {
  if (d.status !== 'menunggu' && d.status !== 'bukti') return; // cegah saldo masuk dobel
  d.status = 'berhasil';
  dropQr(d);
  const user = db.user(d.uid);
  user.saldo += d.amount - d.fee;
  db.save();
  await send(d.uid, `✅ Deposit masuk ${rupiah(d.amount - d.fee)}\nSaldo: <b>${rupiah(user.saldo)}</b>`, [[btn('🏠 Menu', 'home')]]);
  await announce({ uid: d.uid, no: d.id, product: 'Deposit Saldo', amount: d.amount, kind: 'deposit' });
  if (!d.job) return;
  try {
    const q = await quote(d.job);
    if (q.sell > d.job.sell || !(await buy(d.uid, q))) await send(d.uid, `Harga ${esc(q.title)} berubah, silakan order ulang. Saldo aman.`);
  } catch (e) {
    await send(d.uid, `❌ ${esc(e.message)}\nSaldo tetap ada di akunmu.`);
  }
}

async function proof(userId, fileId) {
  const d = Object.values(db.deposits).find((x) => x.uid === userId && x.mode === 'manual' && x.status === 'menunggu');
  if (!d) return send(userId, 'Tidak ada deposit manual yang menunggu bukti.');
  d.status = 'bukti'; db.save();
  await saveFile(fileId, `bukti/${d.id}.jpg`).catch(console.error);
  await photo(cfg.OWNER_ID, fileId, `🧾 <b>Bukti transfer</b>\nUser: <code>${userId}</code> ${esc(db.user(userId).name)}\nNominal: <b>${rupiah(d.amount)}</b>\nSaldo masuk: ${rupiah(d.amount - d.fee)}\n\nCek mutasi dulu sebelum ACC!`,
    [[btn('✅ ACC', `d:acc:${d.id}`, 'success'), btn('❌ Tolak', `d:rej:${d.id}`, 'danger')]]);
  return send(userId, '📨 Bukti terkirim, tunggu ACC owner.');
}

async function action(userId, type, id) {
  const d = db.deposits[id];
  if (!d) return;
  if (type === 'cancel' && d.uid === userId && d.status === 'menunggu') {
    if (d.mode === 'pusat' && d.apiId !== undefined) await api('deposit/cancel', { id: d.apiId });
    d.status = 'batal'; db.save(); await dropQr(d);
    return menu(userId, '✅ Deposit dibatalkan.', [[btn('🏠 Menu', 'home')]]);
  }
  if (userId !== cfg.OWNER_ID) return;
  if (d.status !== 'bukti') return send(userId, 'Sudah diproses.');
  if (type === 'acc') await credit(d);
  if (type === 'rej') { d.status = 'ditolak'; db.save(); await send(d.uid, '❌ Deposit ditolak owner.'); }
  return send(userId, `Deposit ${type === 'acc' ? 'di-ACC ✅' : 'ditolak ❌'}`);
}

module.exports = { chooseMethod, start, proof, action, watch, fee };
