// paksa IPv4: banyak server panel IPv6-nya rusak sehingga muncul "fetch failed"
require('dns').setDefaultResultOrder('ipv4first');
require('net').setDefaultAutoSelectFamily?.(false);
require('./src/lindung'); // cek file asli sebelum jalan
const cfg = require('./config/config');
const { sendBackup } = require('./src/backup');
const api = require('./src/api');
const db = require('./src/db');
const { tg, btn, send, menu, clear, saveFile } = require('./src/tg');
const { announce, censor } = require('./src/struk');
const { esc, items, detail, rupiah } = require('./src/format');
const shop = require('./src/shop');
const pay = require('./src/pay');

const lists = new Map(), steps = new Map(), pending = new Map();
const COLORS = ['primary', 'success', 'danger'];
const trim = (m) => m.size > 500 && m.delete(m.keys().next().value);

const NAMES = { otp: '📱 Nomor OTP', panel: '🖥 Panel', admin: '👑 Admin Panel', pt: '🤝 PT Panel', script: '📜 Script', apk: '📦 APK Premium', smm: '🚀 Suntik Sosmed', tg: '✈️ Akun Telegram', shopee: '🧡 Akun Shopee', vc: '🎟 Voucher', gmail: '📧 Akun Gmail', mail: '📨 Sewa Email' };

const url = (text, link, style = 'primary') => ({ text, url: link, style });
const TOKO = () => `${cfg.NAMA_TOKO} • V${cfg.VERSI}`;
const FLAGS = { indonesia: 'ID', rusia: 'RU', ukraina: 'UA', kazakhstan: 'KZ', 'tiongkok/cina': 'CN', filipina: 'PH', myanmar: 'MM', malaysia: 'MY', thailand: 'TH', kenya: 'KE', tanzania: 'TZ', vietnam: 'VN', kirgizstan: 'KG', israel: 'IL', 'hong kong': 'HK', polandia: 'PL', inggris: 'GB', madagaskar: 'MG', 'kongo dr': 'CD', nigeria: 'NG', makau: 'MO', mesir: 'EG', india: 'IN', irlandia: 'IE', kamboja: 'KH', laos: 'LA', haiti: 'HT', 'pantai gading': 'CI', gambia: 'GM', serbia: 'RS', yaman: 'YE', 'afrika selatan': 'ZA', rumania: 'RO', kolombia: 'CO', estonia: 'EE', azerbaijan: 'AZ', kanada: 'CA', 'amerika serikat': 'US', singapura: 'SG', brasil: 'BR' };
const flag = (name) => { const c = FLAGS[String(name).toLowerCase()]; return c ? String.fromCodePoint(...[...c].map((x) => 127397 + x.charCodeAt(0))) + ' ' : ''; };
const short = (n) => (n >= 1000 ? (n / 1000).toLocaleString('id-ID') + 'rb' : String(n));

const HOME = [[btn('🏠 Menu Utama', 'home')]];

const QUICK = { '🛍 Produk': 'prod', '💰 Deposit': 'dep', '📱 Nomor OTP': 'c:otp', '🚀 Suntik Sosmed': 'c:smm', '🖥 Panel': 'c:panel', '🧾 Riwayat': 'hist', '📖 Tutorial': 'help', '🏠 Menu Utama': 'home' };
const COMMANDS = { '/start': 'home', '/produk': 'prod', '/deposit': 'dep', '/riwayat': 'hist', '/bantuan': 'help' };
const keyboard = {
  keyboard: [['🛍 Produk', '💰 Deposit'], ['📱 Nomor OTP', '🚀 Suntik Sosmed', '🖥 Panel'], ['🧾 Riwayat', '📖 Tutorial'], ['🏠 Menu Utama']]
    .map((row) => row.map((text) => ({ text, style: text === '🏠 Menu Utama' ? 'danger' : row.includes('🛍 Produk') ? 'success' : 'primary' }))),
  resize_keyboard: true, is_persistent: true, input_field_placeholder: 'Pilih menu atau ketik pencarian...',
};
// pesan ini sengaja tidak dihapus supaya tombol bawah tetap ada
async function quickMenu(chat, text = '⌨️ Menu cepat aktif. Tombolnya ada di bawah 👇') {
  await tg('sendMessage', { chat_id: chat, text, reply_markup: keyboard });
  db.user(chat).kb = cfg.VERSI; db.save();
}

async function home(chat) {
  steps.delete(chat);
  const rows = [
    [btn('🛍 Produk', 'prod', 'success'), btn('💰 Deposit', 'dep')],
    [cfg.OWNER_USERNAME ? url('👑 Owner', `https://t.me/${cfg.OWNER_USERNAME}`, 'danger') : btn('👑 Owner', 'contact', 'danger'),
      cfg.CHANNEL_INFO ? url('📢 Saluran Info', cfg.CHANNEL_INFO) : btn('📢 Saluran Info', 'noinfo')],
    [btn('📖 Tutorial Cara Pakai Bot', 'help')],
  ];
  if (chat === cfg.OWNER_ID) rows.push([btn('⚙️ Panel Owner', 'own:menu', 'danger')]);
  return menu(chat, `✨ <b>${esc(TOKO())}</b> ✨
<i>Solusi digital dalam satu tempat</i>
━━━━━━━━━━━━━━━━━━
<blockquote>👤 ID : <code>${chat}</code>
💰 Saldo : <b>${rupiah(db.user(chat).saldo)}</b></blockquote>
⚡ <b>Proses cepat</b> • order otomatis
🛡 <b>Aman</b> • saldo kembali kalau order ditolak
🧾 <b>Struk</b> • dikirim tiap transaksi sukses
🕐 <b>Buka 24 jam</b> via Telegram

👇 <b>Pilih menu di bawah:</b>
<i>© 2026 Nihilux Shop</i>`, rows);
}

const GROUPS = [['otp', 'smm'], ['panel', 'admin'], ['pt', 'script'], ['apk', 'vc'], ['tg', 'shopee'], ['gmail', 'mail']];
function products(chat) {
  const rows = GROUPS.map((g) => g.map((k) => btn(NAMES[k], `c:${k}`)));
  rows.push([btn('🧾 Riwayat', 'hist', 'success'), btn('📱 Nomor di Struk', 'phone', 'success')]);
  rows.push([btn('⬅️ Kembali', 'home', 'danger')]);
  return menu(chat, `🛍 <b>KATALOG ${esc(cfg.NAMA_TOKO)}</b>
━━━━━━━━━━━━━━━━━━
<blockquote>📱 <b>Nomor OTP</b> • verifikasi aplikasi
🚀 <b>Suntik Sosmed</b> • followers, likes, views
🖥 <b>Panel / Admin / PT</b> • kebutuhan hosting
📜 <b>Script</b> • siap pakai
📦 <b>APK Premium</b> & 🎟 <b>Voucher</b>
✈️ 🧡 📧 <b>Akun</b> Telegram, Shopee, Gmail
📨 <b>Sewa Email</b> • terima email verifikasi</blockquote>
💰 Saldo kamu: <b>${rupiah(db.user(chat).saldo)}</b>

👇 <b>Pilih kategori:</b>`, rows);
}

const TUTORIAL = () => `📖 <b>PANDUAN ${esc(cfg.NAMA_TOKO)}</b>
━━━━━━━━━━━━━━━━━━
<b>1️⃣ Isi saldo</b>
<blockquote>💰 Deposit → pilih nominal → scan QRIS.
⚡ Otomatis: saldo masuk sendiri.
🧾 Manual: kirim foto bukti, tunggu ACC.</blockquote>
<b>2️⃣ Order</b>
<blockquote>🛍 Produk → kategori → pilih barang → cek harga → Bayar.
Saldo kurang? Bisa bayar langsung pakai QRIS.</blockquote>
<b>3️⃣ Terima pesanan</b>
<blockquote>Data dan struk dikirim otomatis di chat ini. Nomor HP selalu disensor.</blockquote>
💡 Di daftar panjang, cukup <b>ketik nama</b> untuk mencari.
👑 Kendala? Hubungi Owner.`;

// Tanya satu per satu. field = [nama, pertanyaan, pilihan?]; pilihan = teks atau [label, nilai]
function ask(chat, fields, done, values = {}) {
  if (!fields.length) { steps.delete(chat); return done(values); }
  const [name, question, options = []] = fields[0];
  const opts = options.map((o) => (Array.isArray(o) ? o : [o, o]));
  const token = shop.uid().slice(0, 6);
  steps.set(chat, { name, fields, done, values, opts, token });
  const rows = [];
  const longest = Math.max(0, ...opts.map((x) => String(x[0]).length));
  const per = longest > 24 ? 1 : longest > 11 ? 2 : 3;
  for (let i = 0; i < opts.length; i += per) rows.push(opts.slice(i, i + per).map((o, j) => btn(String(o[0]), `v:${token}:${i + j}`)));
  rows.push([btn('❌ Batal', 'home', 'danger')]);
  return menu(chat, question, rows);
}
const answer = (chat, value) => {
  const s = steps.get(chat);
  if (!s) return;
  steps.delete(chat); // cegah jawaban dobel
  return ask(chat, s.fields.slice(1), s.done, { ...s.values, [s.name]: value });
};

// owner bisa lihat bentuk data asli kalau daftar kosong
const sample = (chat, raw) => chat === cfg.OWNER_ID && send(chat, `🔧 Data dari API (screenshot/kirim ke developer):\n<code>${esc(JSON.stringify(raw ?? null).slice(0, 2500))}</code>`);

// daftar pilihan: tombol 2 kolom, bisa geser halaman dan dicari dengan mengetik
async function showList(chat, title, entries, onPick, n = 0, key = shop.uid(), editId) {
  if (!entries.length) return menu(chat, '🔍 Tidak ada data.', HOME);
  lists.set(key, { chat, title, entries, onPick }); trim(lists);
  const cols = entries.some((e) => e.label.length > 24) ? 1 : 2;
  const size = cols === 2 ? 16 : 8;
  const total = Math.ceil(entries.length / size);
  const rows = [];
  entries.slice(n * size, (n + 1) * size).forEach((e, i) => {
    if (i % cols === 0) rows.push([]);
    rows.at(-1).push(btn(e.label, `i:${key}:${n * size + i}`));
  });
  const nav = [];
  if (n > 0) nav.push(btn('⬅️ Sebelumnya', `p:${key}:${n - 1}`, 'success'));
  if (n < total - 1) nav.push(btn('Berikutnya ➡️', `p:${key}:${n + 1}`, 'success'));
  if (nav.length) rows.push(nav);
  rows.push([btn('🏠 Menu Utama', 'home', 'danger')]);
  steps.set(chat, { list: key });
  const caption = `📋 <b>${esc(title)}</b>\n\n${entries.length} pilihan • Halaman ${n + 1}/${total}\n🔎 <i>Ketik nama untuk mencari</i>`;
  if (editId) return tg('editMessageCaption', { chat_id: chat, message_id: editId, caption, parse_mode: 'HTML', reply_markup: { inline_keyboard: rows } });
  return menu(chat, caption, rows);
}

function search(chat, key, text) {
  const l = lists.get(key);
  const found = l.entries.filter((e) => e.label.toLowerCase().includes(text.toLowerCase()));
  if (!found.length) return menu(chat, `🔍 "${esc(text)}" tidak ditemukan. Ketik nama lain.`, [[btn('📋 Lihat semua', `p:${key}:0`, 'success')], [btn('🏠 Menu Utama', 'home', 'danger')]])
    .then(() => steps.set(chat, { list: key }));
  return showList(chat, l.title, found, l.onPick);
}

async function confirmBuy(chat, job) {
  const q = await shop.quote(job);
  const id = shop.uid();
  pending.set(id, { uid: chat, q, at: Date.now() }); trim(pending);
  const saldo = db.user(chat).saldo;
  const rows = saldo >= q.sell ? [[btn('✅ Bayar pakai saldo', `y:${id}`, 'success')]] : [[btn('⚡ Bayar langsung QRIS', `q:${id}`, 'success')], [btn('💰 Deposit dulu', 'dep')]];
  rows.push([btn('❌ Batal', 'home', 'danger')]);
  rows.splice(-1, 0, [btn('📱 Nomor di Struk', 'phone')]);
  const own = chat === cfg.OWNER_ID ? `\n<i>Modal ${rupiah(q.base)} • kode ${esc(q.cat + ':' + q.id)}</i>` : '';
  return menu(chat, `🛒 <b>KONFIRMASI ORDER</b>\n\n• Produk : ${esc(q.title)}\n• Harga : <b>${rupiah(q.sell)}</b>\n• Saldo : ${rupiah(saldo)}${own}`, rows);
}

const DURATIONS = {
  panel: [['1 Bulan', 'bulanan'], ['3 Bulan', 'b3'], ['6 Bulan', 'b6'], ['12 Bulan', 'b12']],
  admin: [['1 Bulan', '1m'], ['2 Bulan', '2m'], ['Permanen', 'permanent']],
};
async function order(chat, cat, item, id, listParams = {}) {
  const title = `${NAMES[cat]} - ${item?._nama || id}`;
  const go = (path, params, extra = {}) => confirmBuy(chat, { cat, id, title, path, listParams, params: { ...params, ref: shop.newRef() }, ...extra });
  const paid = { payment: 'saldo' };
  const user = ['username', 'Ketik username:'];
  if (DURATIONS[cat]) {
    const list = (await shop.load(cat)).filter((i) => String(shop.idOf(cat, i)) === String(id));
    const options = DURATIONS[cat].flatMap(([label, v]) => {
      const base = shop.manualPrice(cat, id, v) ?? shop.apiPrice(list, v);
      return base ? [[`${label} • ${rupiah(shop.sellPrice(cat, id, base))}`, v]] : [];
    });
    if (!options.length) throw new Error(`Harga belum tersedia (kode: ${cat}:${id}).`);
    const pickDuration = ['duration', 'Pilih durasi:', options];
    const check = (d) => { if (!options.some((o) => o[1] === d)) throw new Error('Pilih durasi lewat tombol.'); };
    const fields = cat === 'panel' ? [pickDuration, ['node_type', 'Pilih tipe:', ['nodejs', 'python']], user] : [pickDuration, user];
    return ask(chat, fields, (v) => { check(v.duration); return go('order/' + cat, { product_id: id, ...v, ...paid }, { variant: v.duration }); });
  }
  if (cat === 'pt') return go('order/pt', paid);
  if (cat === 'script') return go('order/script', { product_id: id, ...paid });
  if (cat === 'apk') return ask(chat, [['qty', 'Pilih jumlah (atau ketik):', QTY], ['target', 'Ketik target, atau tekan Lewati:', SKIP], ['zone', 'Ketik zone, atau tekan Lewati:', SKIP]],
    (v) => { positive(v.qty); return go('order/apk', { code: id, qty: v.qty, target: v.target === '-' ? '' : v.target, zone: v.zone === '-' ? '' : v.zone }); });
  if (cat === 'smm') return ask(chat, [['quantity', 'Pilih jumlah (atau ketik):', ['100', '500', '1000', '5000', '10000']], ['target', 'Kirim link / username target:']],
    (v) => { positive(v.quantity); return go('order/smm', { service_id: id, ...v }); });
  return go('order/digital', { cat, code: id, ...listParams });
}
const QTY = ['1', '2', '3', '5', '10'];
const SKIP = [['⏭ Lewati', '-']];
function positive(v) { if (!/^[1-9]\d{0,6}$/.test(v)) throw new Error('Jumlah harus angka bulat lebih dari 0.'); }

// ambil provider_id dulu, baru order
async function pickOffer(chat, { service, title, params }) {
  const buy = (extra) => confirmBuy(chat, { cat: 'otp', id: service, title, path: 'order', params: { ...params, ...extra, ref: shop.newRef() } });
  const { data, list } = await shop.offers(params);
  if (!list.length) { await sample(chat, data); throw new Error('Nomor untuk negara ini sedang kosong. Coba negara atau server lain.'); }
  if (list.length === 1) return buy({ provider_id: list[0].offerId });
  const entries = list.map((o, i) => {
    const base = shop.apiPrice([o]);
    return { label: `${o._nama || `Pilihan ${i + 1}`}${base ? ' ' + short(shop.sellPrice('otp', service, base)) : ''}`, offerId: o.offerId };
  });
  return showList(chat, title, entries, (e) => buy({ provider_id: e.offerId }));
}

async function catalog(chat, cat, filter = '', listParams) {
  if (cat === 'vc' && !listParams) return ask(chat, [['target', 'Ketik nomor/ID tujuan voucher, atau Lewati:', SKIP]], ({ target }) => catalog(chat, cat, '', { target: target === '-' ? '' : target }));
  if (cat === 'mail' && !listParams) return ask(chat, [['site', 'Email untuk situs apa? (pilih atau ketik domain):', ['tiktok.com', 'instagram.com', 'facebook.com']]], ({ site }) => catalog(chat, cat, '', { site: site.toLowerCase() }));
  if (cat === 'pt') return order(chat, 'pt', null, 'pt');
  if (cat === 'otp') return ask(chat, [['q', 'Pilih layanan (atau ketik nama lain):', ['WhatsApp', 'Telegram', 'Google', 'Facebook', 'Instagram', 'TikTok', 'Shopee', 'Gojek', 'DANA']]], async ({ q }) => {
    const services = items(await api('services', { q }));
    return showList(chat, 'Pilih layanan', services.map((s) => ({ label: s._nama || String(shop.idOf('service', s)), s })), async ({ s, label }) =>
      ask(chat, [['srv', 'Pilih server:', await servers()]], async ({ srv }) => {
        const params = { service: shop.idOf('service', s), provider: 'provider_' + srv };
        const list = items(await api('countries', params));
        const entries = list.flatMap((c) => {
          const code = shop.idOf('country', c), base = shop.apiPrice([c]);
          if (code === undefined || !base) return [];
          return [{ label: `${flag(c._nama)}${c._nama || code} ${short(shop.sellPrice('otp', params.service, base))}`, code, name: c._nama || code }];
        });
        if (!entries.length) await sample(chat, await api('countries', params));
        return showList(chat, `${label} • server ${srv}`, entries, (e) => pickOffer(chat, { service: params.service, title: `OTP ${label} ${e.name} (S${srv})`, params: { ...params, country: e.code } }));
      }));
  });
  if (cat === 'smm' && !filter) return ask(chat, [['q', 'Pilih sosmed (atau ketik nama lain):', ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'Telegram', 'WhatsApp']]], ({ q }) => catalog(chat, cat, q));
  const seen = new Set();
  const entries = (await shop.load(cat, listParams)).flatMap((it) => {
    const id = shop.idOf(cat, it);
    if (id === undefined || seen.has(String(id)) || (filter && !JSON.stringify(it).toLowerCase().includes(filter.toLowerCase()))) return [];
    seen.add(String(id));
    const base = !DURATIONS[cat] && shop.apiPrice([it]);
    return [{ label: `${it._nama || id}${base ? ' • ' + rupiah(shop.sellPrice(cat, id, base)) : ''}`, it, id }];
  });
  if (!entries.length) {
    const product = DURATIONS[cat] || cat === 'script';
    await sample(chat, await api(cat === 'smm' ? 'smm/services' : cat === 'apk' ? 'apk/products' : product ? 'products' : 'digital/products', product ? { type: cat } : { cat, ...listParams }));
  }
  return showList(chat, NAMES[cat], entries, (e) => order(chat, cat, e.it, e.id, listParams));
}

// server OTP aktif diambil dari /operators
async function servers() {
  const data = await api('operators').catch(() => null);
  const found = [...new Set(JSON.stringify(data ?? '').match(/provider_\d+/g) || [])].map((p) => p.slice(9));
  return (found.length ? found : ['1', '2', '3', '4', '5', '6', '7', '8', '10']).map((n) => [`Server ${n}`, n]);
}

const askDeposit = (chat) => ask(chat, [['n', `Pilih nominal, atau ketik sendiri (min ${rupiah(cfg.MIN_DEPOSIT)}):`, [5000, 10000, 20000, 50000, 100000, 200000].filter((x) => x >= cfg.MIN_DEPOSIT).map((x) => [rupiah(x), String(x)])]], ({ n }) => {
  const amount = Number(n.replace(/\D/g, ''));
  if (amount < cfg.MIN_DEPOSIT || amount <= pay.fee(amount) || amount > 10e6) throw new Error('Nominal tidak valid.');
  return pay.chooseMethod(chat, amount, null, pending);
});

// ---------- Panel owner ----------
const MODES = ['keduanya', 'pusat', 'manual'];
async function ownerPanel(chat, act) {
  const s = db.settings;
  if (act === 'menu') return menu(chat, `⚙️ <b>PANEL OWNER</b>\n\nMode deposit: <b>${s.mode}</b>\nQRIS manual: ${s.qris ? '✅ terpasang' : '❌ belum'}\nAdmin deposit: ${rupiah(s.fee ?? cfg.ADMIN_DEPOSIT.tetap)}`, [
    [btn('➕ Add Saldo', 'own:add', 'success'), btn('➖ Kurangi Saldo', 'own:sub', 'danger')],
    [btn('📊 Statistik', 'own:stat'), btn('🏦 Saldo pusat', 'own:pusat', 'success')],
    [btn('🔀 Ganti mode deposit', 'own:mode', 'danger')],
    [btn('🖼 Set QRIS manual', 'own:qris', 'success')],
    [btn('📈 Set keuntungan', 'own:profit', 'success'), btn('🏷 Set harga modal', 'own:price')],
    [btn('💸 Set admin deposit', 'own:fee'), btn('🧪 Tes testimoni', 'own:test', 'danger')],
    [btn('⏳ Perlu diproses', 'own:pending', 'success'), btn('📣 Broadcast', 'own:bc', 'danger')],
    [btn('💾 Backup', 'own:backup', 'success')],
    [btn('🏠 Menu', 'home')],
  ]);
  if (act === 'backup') {
    db.save();
    await sendBackup();
    return menu(chat, '✅ Backup terkirim.', BACK);
  }
  if (act === 'mode') return ask(chat, [['m', 'Pilih mode deposit:', [['🔀 Keduanya', 'keduanya'], ['⚡ Pusat', 'pusat'], ['🧾 Manual', 'manual']]]], ({ m }) => {
    if (!MODES.includes(m)) throw new Error('Pilih lewat tombol.');
    s.mode = m; db.save(); return ownerPanel(chat, 'menu');
  });
  if (act === 'pusat') return menu(chat, `<b>Saldo website</b>\n${detail(await api('saldo'))}\n\n<b>Saldo OTP</b>\n${detail(await api('balance'))}`, BACK);
  if (act === 'stat') {
    const ok = Object.values(db.orders).filter((o) => o.status === 'sukses');
    const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
    return menu(chat, `📊 <b>STATISTIK</b>\n\nUser: ${Object.keys(db.users).length}\nOrder sukses: ${ok.length}\nOmzet: ${rupiah(sum(ok, (o) => o.sell))}\nPerkiraan untung: ${rupiah(sum(ok, (o) => o.sell - o.base))}\nSaldo user mengendap: ${rupiah(sum(Object.values(db.users), (u) => u.saldo))}`, BACK);
  }
  if (act === 'qris') { steps.set(chat, { photo: act }); return menu(chat, '📷 Kirim foto QRIS kamu.', BACK); }
  if (act === 'profit') return pickCategory(chat, 'Keuntungan untuk kategori apa?', Object.keys(NAMES), (cat) => {
    const save = (key) => ask(chat, [
      ['p', 'Untung persen (pilih atau ketik):', ['0', '5', '10', '15', '20', '25', '30', '50']],
      ['t', 'Tambahan tetap Rp (pilih atau ketik):', ['0', '500', '1000', '2000', '5000', '10000']],
    ], ({ p, t }) => {
      const persen = Number(p), tetap = Number(t);
      if (!(persen >= 0 && tetap >= 0)) throw new Error('Angka tidak valid.');
      s.profit[key] = { persen, tetap }; db.save();
      return menu(chat, `✅ ${esc(key)}: ${persen}% + ${rupiah(tetap)}`, BACK);
    });
    if (['pt', 'otp', 'smm'].includes(cat)) return save(cat);
    return ask(chat, [['w', 'Terapkan ke mana?', [['📚 Semua produk', 'all'], ['🎯 Satu produk', 'one']]]], ({ w }) =>
      (w === 'all' ? save(cat) : pickProduct(chat, cat, (id) => save(`${cat}:${id}`))));
  });
  if (act === 'price') return pickCategory(chat, 'Set harga modal kategori apa?', Object.keys(NAMES).filter((k) => !['otp', 'smm'].includes(k)), (cat) => {
    const save = (key) => ask(chat, [['v', 'Ketik harga modal, atau hapus harga manual:', [['🗑 Hapus', '0']]]], ({ v }) => {
      if (!/^\d+$/.test(v)) throw new Error('Angka saja.');
      if (Number(v) > 0) s.price[key] = Number(v); else delete s.price[key];
      db.save(); return menu(chat, `✅ Harga ${esc(key)} tersimpan.`, BACK);
    });
    if (cat === 'pt') return save('pt:pt');
    return pickProduct(chat, cat, (id) => {
      const variants = DURATIONS[cat];
      if (!variants) return save(`${cat}:${id}`);
      return ask(chat, [['d', 'Pilih durasi:', variants]], ({ d }) => save(`${cat}:${id}:${d}`));
    });
  });
  if (act === 'fee') return ask(chat, [['v', 'Admin deposit (pilih atau ketik):', ['0', '500', '1000', '1500', '2000', '3000']]], ({ v }) => {
    if (!/^\d+$/.test(v)) throw new Error('Angka saja.');
    s.fee = Number(v); db.save(); return menu(chat, '✅ Tersimpan.', BACK);
  });
  if (act === 'test') {
    await announce({ uid: chat, no: 'TES', product: 'Tes Testimoni', amount: 1000 });
    return menu(chat, cfg.CHANNEL_TESTI ? '🧪 Struk tes dikirim. Cek salurannya.' : '⚠️ CHANNEL_TESTI di config.js masih kosong.', BACK);
  }
  if (act === 'add' || act === 'sub') {
    const add = act === 'add';
    const change = (id) => ask(chat, [['n', `${add ? '➕ Add' : '➖ Kurangi'} saldo <code>${esc(id)}</code>\nPilih atau ketik nominal:`, ['5000', '10000', '20000', '50000', '100000', '200000']]], async ({ n }) => {
      if (!/^[1-9]\d{0,8}$/.test(n)) throw new Error('Nominal tidak valid.');
      const user = db.users[id];
      user.saldo = Math.max(0, user.saldo + (add ? 1 : -1) * Number(n)); db.save();
      if (add) await send(id, `🎁 Saldo ditambah owner: <b>${rupiah(Number(n))}</b>\nSaldo sekarang: <b>${rupiah(user.saldo)}</b>`).catch(() => {});
      return menu(chat, `✅ Saldo <code>${esc(id)}</code> sekarang <b>${rupiah(user.saldo)}</b>`, BACK);
    });
    return ask(chat, [['how', 'Pilih user dari mana?', [['📋 Daftar user', 'list'], ['⌨️ Ketik ID', 'id']]]], ({ how }) => {
      if (how === 'id') return ask(chat, [['id', 'Ketik ID Telegram user:']], ({ id }) => {
        if (!db.users[id]) throw new Error('User belum pernah membuka bot.');
        return change(id);
      });
      return showList(chat, 'Pilih user', Object.entries(db.users).map(([id, u]) => ({ label: `${u.name || id} • ${rupiah(u.saldo)}`, id })), ({ id }) => change(id));
    });
  }
  if (act === 'pending') {
    const dep = Object.values(db.deposits).filter((d) => d.status === 'bukti');
    const ord = Object.values(db.orders).filter((o) => o.status === 'tahan');
    if (!dep.length && !ord.length) return send(chat, '👍 Tidak ada antrean.');
    for (const d of dep) await send(chat, `Deposit ${rupiah(d.amount)} dari <code>${d.uid}</code>`, [[btn('✅ ACC', `d:acc:${d.id}`, 'success'), btn('❌ Tolak', `d:rej:${d.id}`, 'danger')]]);
    for (const o of ord) await send(chat, `${esc(o.title)} • ${rupiah(o.sell)}\nRef <code>${esc(o.ref)}</code>`, [[btn('✅ Sukses', `o:ok:${o.id}`, 'success'), btn('↩️ Refund', `o:rf:${o.id}`, 'danger')]]);
  }
  if (act === 'bc') return ask(chat, [['t', 'Tulis pesan broadcast:']], async ({ t }) => {
    let n = 0;
    for (const id of Object.keys(db.users)) { await send(id, esc(t)).then(() => n++).catch(() => {}); await new Promise((r) => setTimeout(r, 50)); }
    return send(chat, `📣 Terkirim ke ${n} user.`);
  });
}

const BACK = [[btn('⚙️ Panel Owner', 'own:menu'), btn('🏠 Menu', 'home', 'success')]];
const pickCategory = (chat, question, cats, then) => ask(chat, [['c', question, cats.map((k) => [NAMES[k], k])]], ({ c }) => {
  if (!cats.includes(c)) throw new Error('Pilih lewat tombol.');
  return then(c);
});
async function pickProduct(chat, cat, then) {
  const seen = new Map();
  for (const it of await shop.load(cat)) {
    const id = shop.idOf(cat, it);
    if (id !== undefined && !seen.has(String(id))) seen.set(String(id), { label: it._nama || String(id), id });
  }
  return showList(chat, 'Pilih produk', [...seen.values()], (e) => then(e.id));
}

async function process_(u) {
  let q = u.callback_query;
  const msg = q ? q.message : u.message;
  if (!msg || (msg.chat.type !== 'private' && msg.chat.type !== 'group' && msg.chat.type !== 'supergroup')) return;
  const chat = msg.chat.id;
  db.user(chat, (q || msg).from.first_name);
  const drop = () => tg('deleteMessage', { chat_id: chat, message_id: msg.message_id }).catch(() => {});
  try {
    const typed = q ? '' : (msg.text || '').trim();
    if (db.user(chat).kb !== cfg.VERSI || typed.startsWith('/start')) await quickMenu(chat);
    const shortcut = QUICK[typed] || COMMANDS[typed.split(/[ @]/)[0]];
    if (shortcut) { await drop(); q = { data: shortcut, from: msg.from }; }
    if (!q) {
      if (msg.contact) {
        await drop();
        if (msg.contact.user_id !== chat) return await home(chat);
        db.user(chat).phone = censor(msg.contact.phone_number); db.save(); // hanya versi sensor yang disimpan
        await quickMenu(chat, `✅ Nomor struk: ${db.user(chat).phone}`);
        return await products(chat);
      }
      if (msg.photo) {
        const file = msg.photo.at(-1).file_id;
        const s = steps.get(chat);
        if (chat === cfg.OWNER_ID && s?.photo) {
          await saveFile(file, 'qris.jpg');
          db.settings.qris = file; db.save(); steps.delete(chat); await drop(); return await menu(chat, '✅ Foto tersimpan.', BACK); }
        await clear(chat);
        return await pay.proof(chat, file); // bukti transfer tidak dihapus
      }
      const text = (msg.text || '').trim();
      await drop();
      if (text && !text.startsWith('/') && steps.get(chat)?.fields) return await answer(chat, text);
      const s = steps.get(chat);
      if (text && !text.startsWith('/') && lists.has(s?.list)) return await search(chat, s.list, text);
      return await home(chat);
    }
    const [type, a, b] = q.data.split(':');
    if (type === 'home') return await home(chat);
    if (type === 'v') {
      const s = steps.get(chat);
      if (s?.token !== a || !s.opts[b]) return await menu(chat, 'Tombol sudah kedaluwarsa.', HOME);
      return await answer(chat, s.opts[b][1]);
    }
    if (type === 'p' && lists.get(a)?.chat === chat) {
      const l = lists.get(a);
      return await showList(chat, l.title, l.entries, l.onPick, Number(b), a, msg.message_id);
    }
    steps.delete(chat);
    await clear(chat);
    if (type === 'prod') return await products(chat);
    if (type === 'help') return await menu(chat, TUTORIAL(), [[btn('🛍 Lihat Produk', 'prod', 'success')], [btn('⬅️ Kembali', 'home', 'danger')]]);
    if (type === 'contact') return await menu(chat, `👑 <a href="tg://user?id=${cfg.OWNER_ID}">Chat Owner</a>`, HOME);
    if (type === 'noinfo') return await menu(chat, '🔧 Saluran belum diatur owner.', HOME);
    if (type === 'phone') {
      await menu(chat, '📱 Opsional: bagikan nomor supaya tampil di struk, contoh <code>+62****8777</code>.\nYang disimpan hanya versi sensor.', [[btn('⬅️ Lewati', 'prod', 'danger')]]);
      const m = await tg('sendMessage', { chat_id: chat, text: '👇 Tekan tombol di bawah', reply_markup: { keyboard: [[{ text: '📱 Bagikan Nomor Saya', request_contact: true, style: 'success' }]], resize_keyboard: true, one_time_keyboard: true } });
      if (m?.message_id) db.user(chat).menus.push(m.message_id);
      db.user(chat).kb = null; // tombol utama dipasang lagi di aksi berikutnya
      return;
    }
    if (type === 'c' && NAMES[a]) return await catalog(chat, a);
    if (type === 'dep') return await askDeposit(chat);
    if (type === 'own' && chat === cfg.OWNER_ID) return await ownerPanel(chat, a);
    if (type === 'o') return await shop.orderAction(chat, a, b);
    if (type === 'hist') {
      const mine = Object.values(db.orders).filter((o) => o.uid === chat).slice(-6).reverse();
      return await menu(chat, '🧾 <b>RIWAYAT TERAKHIR</b>\n\n' + (mine.map((o) => `• ${esc(o.title)}\n  ${rupiah(o.sell)} • ${o.status}${o.otp ? ` • OTP <code>${esc(o.otp)}</code>` : ''}`).join('\n') || 'Belum ada riwayat.'), [[btn('⬅️ Kembali', 'prod', 'danger')]]);
    }
    if (type === 'p' || type === 'i') {
      const l = lists.get(a);
      if (!l || l.chat !== chat) return await menu(chat, 'Daftar kedaluwarsa, buka menu lagi.', HOME);
      return await (type === 'p' ? showList(chat, l.title, l.entries, l.onPick, Number(b), a) : l.onPick(l.entries[b]));
    }
    if (type === 'd') {
      if (a === 'pusat' || a === 'manual') {
        const info = pending.get(b); pending.delete(b);
        if (!info || info.uid !== chat) return;
        if (db.settings.mode !== 'keduanya' && db.settings.mode !== a) return await menu(chat, 'Metode sedang nonaktif.', HOME);
        return await pay.start(a, info);
      }
      return await pay.action(chat, a, b);
    }
    if (type === 'y' || type === 'q') {
      const p = pending.get(a); pending.delete(a); // cegah tombol dobel
      if (!p || p.uid !== chat || Date.now() - p.at > 180000) return await menu(chat, 'Konfirmasi kedaluwarsa.', HOME);
      if (type === 'q') {
        const short = p.q.sell - db.user(chat).saldo;
        let amount = Math.max(cfg.MIN_DEPOSIT, short);
        while (amount - pay.fee(amount) < short) amount += 100;
        return await pay.chooseMethod(chat, amount, p.q, pending);
      }
      await send(chat, '⏳ Memproses...');
      if (!(await shop.buy(chat, p.q))) await send(chat, 'Saldo kurang.', [[btn('💰 Deposit', 'dep', 'success')]]);
    }
  } catch (e) {
    console.error(e.message);
    await menu(chat, `❌ ${esc(e.message)}`, HOME).catch(console.error);
  }
}

// satu antrean per chat: tombol yang dipencet cepat tidak saling tabrak
const queues = new Map();
function handle(u) {
  const chat = (u.callback_query?.message || u.message)?.chat.id;
  if (u.callback_query) tg('answerCallbackQuery', { callback_query_id: u.callback_query.id }).catch(() => {});
  const next = (queues.get(chat) || Promise.resolve()).then(() => process_(u)).catch(console.error)
    .finally(() => queues.get(chat) === next && queues.delete(chat));
  queues.set(chat, next);
  return next;
}

async function main() {
  // lanjutkan yang tertunda setelah restart
  for (const d of Object.values(db.deposits)) if (d.mode === 'pusat' && d.status === 'menunggu' && d.apiId !== undefined) pay.watch(d).catch(console.error);
  for (const o of Object.values(db.orders)) {
    if (o.status === 'proses') { o.status = 'tahan'; db.save(); shop.owner(`⚠️ Order ${o.id} terputus saat restart. Cek menu Perlu diproses.`); }
    if (o.status === 'menunggu_otp') shop.watchOtp(o).catch(console.error);
  }
  await tg('setMyCommands', { commands: [['start', '🏠 Menu utama'], ['produk', '🛍 Katalog produk'], ['deposit', '💰 Isi saldo'], ['riwayat', '🧾 Riwayat order'], ['bantuan', '📖 Cara pakai']].map(([command, description]) => ({ command, description })) }).catch(console.error);
  await tg('setChatMenuButton', { menu_button: { type: 'commands' } }).catch(console.error);
  console.log(`${TOKO()} jalan...`);
  let offset = 0;
  for (;;) {
    try {
      for (const u of await tg('getUpdates', { offset, timeout: 50 })) { offset = u.update_id + 1; handle(u); }
    } catch (e) {
      console.error('Polling:', e.message, e.cause?.code || e.cause?.message || '');
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}
process.on('unhandledRejection', (e) => console.error('Error:', e.message));
if (require.main === module) main();
module.exports = { handle };
