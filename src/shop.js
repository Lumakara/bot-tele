// Katalog, perhitungan harga, order, refund, dan OTP.
const crypto = require('crypto');
const cfg = require('../config/config');
const api = require('./api');
const db = require('./db');
const { btn, send } = require('./tg');
const { esc, items, detail, rupiah } = require('./format');
const { announce, censor } = require('./struk');

const uid = () => crypto.randomBytes(5).toString('hex');
const newRef = () => 'TG' + Date.now().toString(36) + uid();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const owner = (text, rows) => send(cfg.OWNER_ID, text, rows).catch(console.error);
const pick = (o, ...keys) => keys.map((k) => o[k]).find((v) => v !== undefined && v !== null && v !== '');

const SOURCE = {
  apk: ['apk/products', {}], smm: ['smm/services', {}],
  tg: ['digital/products', { cat: 'tg' }], shopee: ['digital/products', { cat: 'shopee' }],
  vc: ['digital/products', { cat: 'vc' }], gmail: ['digital/products', { cat: 'gmail' }], mail: ['digital/products', { cat: 'mail' }],
};
const PRODUCT = ['panel', 'admin', 'script'];
const PAID = [...PRODUCT, 'pt']; // wajib payment=saldo, bisa cek order/status

// id yang dikirim ke API untuk tiap kategori
function idOf(cat, it) {
  if (PRODUCT.includes(cat)) return pick(it, 'parent_id', 'product_id', 'id');
  if (cat === 'smm') return pick(it, 'service_id', 'id');
  if (cat === 'country') return pick(it, 'country_code', 'code', 'kode', 'country', 'id');
  if (cat === 'service') return pick(it, 'id', 'service_id', 'service_code', 'code');
  return pick(it, 'code', 'kode', 'product_code', 'id');
}

// produk: daftar dari /products, harga digabung dari /harga (dicocokkan lewat ID atau nama)
async function load(cat, extra = {}) {
  if (!PRODUCT.includes(cat)) {
    const [path, params] = SOURCE[cat];
    return items(await api(path, { ...params, ...extra }));
  }
  const [a, b] = await Promise.allSettled([api('products', { type: cat }), api('harga', { type: cat })]);
  if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
  const products = a.status === 'fulfilled' ? items(a.value) : [];
  const prices = b.status === 'fulfilled' ? items(b.value) : [];
  if (!products.length) return prices;
  const extraRows = products.flatMap((p) => prices
    .filter((h) => (idOf(cat, h) !== undefined ? String(idOf(cat, h)) === String(idOf(cat, p)) : h._nama && h._nama === p._nama))
    .map((h) => ({ ...h, product_id: idOf(cat, p), parent_id: idOf(cat, p) })));
  return [...products, ...extraRows];
}

function duration(text) {
  const t = String(text).toLowerCase().replace(/_/g, ' ');
  if (/perma|lifetime/.test(t)) return 'perm';
  if (/daily|mingg|week|harian/.test(t)) return 'daily';
  const m = t.match(/(?:^|[^a-z0-9])b(3|6|12)(?![a-z0-9])/) || t.match(/(\d+)\s*(?:bulan|month|bln|m)(?![a-z])/);
  if (m) return m[1];
  return /bulan|month/.test(t) ? '1' : null;
}
const num = (v) => (typeof v === 'number' ? v : /^\d+(\.\d{1,2})?$/.test(v) ? Number(v) : Number(String(v).replace(/[^\d]/g, ''))) || 0;

// Harga dari pusat. Kalau durasi tidak jelas, lebih baik menolak daripada salah harga.
function apiPrice(list, variant) {
  const found = [];
  for (const it of list) {
    const own = duration(['duration', 'durasi', 'period', 'paket', 'plan', 'label', 'name', 'nama'].map((k) => it[k] ?? '').join(' '));
    const walk = (o, path) => {
      for (const [k, v] of Object.entries(o)) {
        const full = `${path} ${k}`;
        if (k === '_nama') continue;
        if (v && typeof v === 'object') walk(v, full);
        else if (/price|harga|cost|bulan|perma|monthly|daily|\bb(3|6|12)\b|\b[12]m\b/i.test(full)
          && !/coret|asli|original|durasi|duration/i.test(full) && num(v) > (variant ? 99 : 0)) found.push({ price: num(v), dur: duration(full) ?? own });
      }
    };
    walk(it, '');
  }
  if (!variant) return found[0]?.price;
  const want = duration(variant);
  const unique = [...new Set(found.filter((p) => p.dur === want).map((p) => p.price))];
  return unique.length === 1 ? unique[0] : undefined;
}

const manualPrice = (cat, id, variant) => [`${cat}:${id}:${variant}`, `${cat}:${id}`]
  .map((k) => db.settings.price[k] ?? cfg.HARGA_MANUAL[k]).find((v) => v > 0);

function sellPrice(cat, id, base) {
  const key = `${cat}:${id}`;
  const m = db.settings.profit[key] || cfg.KEUNTUNGAN_PRODUK[key] || db.settings.profit[cat] || cfg.KEUNTUNGAN[cat] || cfg.KEUNTUNGAN.default;
  return Math.ceil((base * (1 + m.persen / 100) + m.tetap) / 100) * 100;
}

// job = { cat, id, variant, qty, title, path, params }
// pilihan operator/harga (provider_id) yang wajib diambil sebelum order OTP
async function offers({ service, provider, country }) {
  const data = await api('offers', { service, provider, country });
  const list = items(data).map((o) => ({ ...o, offerId: pick(o, 'provider_id', 'offer_id', 'id') })).filter((o) => o.offerId !== undefined);
  return { data, list };
}

async function quote(job) {
  const { cat, id, variant } = job;
  const manual = manualPrice(cat, id, variant);
  let listed;
  if (cat === 'otp') {
    const list = items(await api('countries', { service: job.params.service, provider: job.params.provider }));
    listed = apiPrice(list.filter((i) => String(idOf('country', i)) === String(job.params.country)));
    if (job.params.provider_id !== undefined) {
      const chosen = (await offers(job.params)).list.find((o) => String(o.offerId) === String(job.params.provider_id));
      if (!chosen) throw new Error('Pilihan ini sudah habis. Pilih negara lagi.');
      listed = apiPrice([chosen]) ?? listed;
    }
  } else if (cat === 'pt') {
    const d = await api('harga', { type: 'pt' });
    const list = items(d);
    listed = apiPrice(list.length ? list : [d]);
  } else {
    const list = await load(cat, job.listParams);
    listed = apiPrice(list.filter((i) => String(idOf(cat, i)) === String(id)), variant);
  }
  let base = manual ?? listed;
  if (!(base > 0)) throw new Error(`Harga belum tersedia. Hubungi owner (kode: ${cat}:${id}${variant ? ':' + variant : ''}).`);
  const params = { ...job.params };
  if (['apk', 'smm'].includes(cat)) params.shown_price = listed ?? base;
  if (['tg', 'shopee', 'vc', 'gmail', 'mail'].includes(cat)) params.price = listed ?? base;
  if (cat === 'apk') base *= Number(params.qty);
  if (cat === 'smm') base = Math.ceil((base * Number(params.quantity)) / cfg.SMM_PER);
  return { ...job, params, base, sell: sellPrice(cat, id, base) };
}

function refund(order, reason) {
  if (order.refunded) return false;
  order.refunded = true;
  order.status = 'refund';
  db.user(order.uid).saldo += order.sell;
  db.save();
  send(order.uid, `↩️ ${esc(reason)}\nSaldo ${rupiah(order.sell)} dikembalikan.`).catch(console.error);
  return true;
}

function hold(order, reason) {
  order.status = 'tahan';
  db.save();
  send(order.uid, `⏳ Order <code>${order.id}</code> sedang dicek owner. Saldo aman, jangan order ulang dulu.`).catch(console.error);
  owner(`⚠️ <b>Order perlu dicek</b>\n${esc(order.title)}\nUser: <code>${order.uid}</code>\nRef: <code>${esc(order.ref)}</code>\n${rupiah(order.sell)}\nAlasan: ${esc(reason)}`,
    [[btn('✅ Tandai sukses', `o:ok:${order.id}`, 'success'), btn('↩️ Refund', `o:rf:${order.id}`, 'danger')]]);
}

// sembunyikan harga modal & saldo pusat dari pembeli
const clean = (d) => (d && typeof d === 'object' && !Array.isArray(d)
  ? Object.fromEntries(Object.entries(d).filter(([k]) => !/price|harga|saldo|balance|amount|total|modal|cost|profit/i.test(k)).map(([k, v]) => [k, clean(v)]))
  : d);

async function buy(userId, q) {
  const user = db.user(userId);
  if (user.saldo < q.sell) return false;
  user.saldo -= q.sell; // dipotong sebelum await supaya tidak bisa dobel pakai
  const order = { id: uid(), uid: userId, cat: q.cat, title: q.title, sell: q.sell, base: q.base, ref: q.params.ref || newRef(), status: 'proses', at: Date.now() };
  db.orders[order.id] = order;
  db.save();
  let data;
  try {
    data = await api(q.path, q.params);
  } catch (e) {
    if (e.definite) {
      refund(order, 'Order ditolak: ' + e.message);
      if (/saldo/i.test(e.message)) owner(`⚠️ Cek saldo pusat: ${esc(e.message)}`);
    }
    else hold(order, e.message);
    return true;
  }
  order.apiId = data?.id ?? data?.order_id;
  order.status = q.cat === 'otp' ? 'menunggu_otp' : 'sukses';
  if (q.cat === 'otp') { const phone = data?.phone ?? data?.number ?? data?.nomor; if (phone) order.phone = censor(phone); }
  db.save();
  const rows = [];
  if (q.cat === 'otp') rows.push([btn('🔁 SMS baru', `o:sms:${order.id}`), btn('✅ Selesai', `o:fin:${order.id}`, 'success')], [btn('✖️ Batalkan & refund', `o:cn:${order.id}`, 'danger')]);
  if (q.cat === 'smm') rows.push([btn('🔄 Cek status', `o:smm:${order.id}`)]);
  if (PAID.includes(q.cat) && order.apiId !== undefined) rows.push([btn('🔄 Cek status order', `o:st:${order.id}`)]);
  await send(userId, `✅ <b>${esc(q.title)}</b>\n${detail(clean(data))}\n\nSisa saldo: <b>${rupiah(user.saldo)}</b>`, rows);
  if (q.cat === 'otp') watchOtp(order).catch(console.error);
  else await receipt(order);
  return true;
}

const receipt = (o) => announce({ uid: o.uid, no: o.id, product: o.phone ? `${o.title} ${o.phone}` : o.title, amount: o.sell });

const watching = new Set();
async function watchOtp(order) {
  if (watching.has(order.id)) return;
  watching.add(order.id);
  try {
    for (let i = 0; i < 300 && ['menunggu_otp', 'sukses'].includes(order.status); i++) {
      await sleep(5000);
      const d = await api('status', { id: order.apiId }).catch(() => null);
      if (!d) continue;
      if (d.otp && d.otp !== order.otp) {
        const first = !order.otp;
        order.otp = d.otp; order.status = 'sukses'; db.save();
        await send(order.uid, `🔑 Kode OTP: <code>${esc(d.otp)}</code>`);
        if (first) await receipt(order);
      }
      if (!d.active) break;
    }
    if (order.status === 'menunggu_otp') hold(order, 'OTP tidak masuk / order berakhir. Cek dulu apakah saldo pusat sudah kembali.');
  } finally {
    watching.delete(order.id);
  }
}

async function orderAction(userId, action, id) {
  const o = db.orders[id];
  if (!o) return;
  if (['ok', 'rf'].includes(action)) {
    if (userId !== cfg.OWNER_ID || o.status !== 'tahan') return send(userId, 'Sudah diproses.');
    if (action === 'rf') refund(o, 'Order dibatalkan owner.');
    else {
      o.status = 'sukses';
      db.save();
      await send(o.uid, `✅ Order <code>${o.id}</code> dikonfirmasi sukses.`);
      await receipt(o);
    }
    return send(userId, 'Beres.');
  }
  if (o.uid !== userId) return;
  if (action === 'st') return send(userId, detail(clean(await api('order/status', { id: o.apiId }))));
  if (action === 'smm') return send(userId, detail(clean(await api('smm/status', { id: o.apiId }))));
  if (action === 'sms') { await api('request-code', { id: o.apiId }); watchOtp(o).catch(console.error); return send(userId, '🔁 SMS baru diminta.'); }
  if (action === 'fin') { if (!o.otp) return send(userId, 'OTP belum masuk.'); await api('finish', { id: o.apiId }); return send(userId, '✅ Order selesai.'); }
  if (action === 'cn') {
    if (o.status !== 'menunggu_otp') return send(userId, 'Order ini tidak bisa dibatalkan.');
    const d = await api('status', { id: o.apiId });
    if (d.otp) return send(userId, 'OTP sudah masuk, tidak bisa refund.');
    await api('cancel', { id: o.apiId });
    refund(o, 'Order dibatalkan.');
  }
}

module.exports = { offers, load, manualPrice, idOf, quote, buy, orderAction, watchOtp, sellPrice, apiPrice, newRef, uid, owner };
