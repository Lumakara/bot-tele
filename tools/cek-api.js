// Cek semua produk & harga dari API (hanya baca, tidak order apa pun). Jalankan: node tools/cek-api.js
const fs = require('fs');
const path = require('path');
const api = require('../src/api');
const shop = require('../src/shop');
const { items } = require('../src/format');

(async () => {
  const raw = {};
  for (const type of ['panel', 'admin', 'script', 'pt', 'apk', 'smm', 'tg', 'shopee', 'vc', 'gmail', 'mail']) {
    try {
      raw[type] = { harga: await api('harga', { type }) };
      if (type === 'pt') { console.log('pt      OK (lihat file)'); continue; }
      const list = await shop.load(type, type === 'mail' ? { site: 'tiktok.com' } : type === 'vc' ? { target: '' } : {});
      raw[type].daftar = list.slice(0, 5);
      const variants = { panel: ['bulanan', 'b3', 'b6', 'b12'], admin: ['1m', '2m', 'permanent'] }[type] || [undefined];
      const ids = [...new Set(list.map((i) => String(shop.idOf(type, i))))];
      const priced = ids.filter((id) => variants.some((v) => shop.apiPrice(list.filter((i) => String(shop.idOf(type, i)) === id), v)));
      console.log(`${type.padEnd(7)} ${ids.length} produk, ${priced.length} ada harga`);
    } catch (e) {
      console.log(`${type.padEnd(7)} GAGAL: ${e.message}`);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const file = path.join(__dirname, '..', 'database', 'cek-api.json');
  fs.writeFileSync(file, JSON.stringify(raw, null, 2));
  console.log('Detail tersimpan di ' + file);
})();
