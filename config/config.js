// Semua setting bot ada di file ini.
module.exports = {
  BOT_TOKEN: process.env.BOT_TOKEN || 'ISI_TOKEN_DARI_BOTFATHER',
  API_KEY: process.env.API_KEY || 'ISI_API_KEY_WELPER',
  OWNER_ID: 6879771598, // ID kamu tampil di menu bot
  BASE_URL: 'https://welper.web.id/api/v3',
  NAMA_TOKO: 'NIHILUX SHOP',   // dipakai di menu, struk, dan testimoni
  VERSI: '1.6',

  OWNER_USERNAME: 'Lum4kar4',          // tanpa @, untuk tombol Owner
  CHANNEL_INFO: '',            // link saluran info, contoh: https://t.me/nihiluxinfo
  CHANNEL_TESTI: '',           // '@usernamesaluran' atau -1001234567890 (bot harus admin)
  CHANNEL_TESTI_LINK: '',      // isi kalau CHANNEL_TESTI pakai ID, contoh: https://t.me/+abcd

  // Harga jual = harga pusat + persen + tetap (dibulatkan ke atas per Rp100)
  KEUNTUNGAN: {
    default: { persen: 10, tetap: 0 },
    otp: { persen: 20, tetap: 500 },
    panel: { persen: 0, tetap: 2000 },
    admin: { persen: 0, tetap: 5000 },
    pt: { persen: 0, tetap: 5000 },
    script: { persen: 10, tetap: 0 },
    mail: { persen: 15, tetap: 0 },
    apk: { persen: 10, tetap: 500 },
    smm: { persen: 25, tetap: 0 },
    tg: { persen: 15, tetap: 0 },
    shopee: { persen: 5, tetap: 0 },
    vc: { persen: 5, tetap: 0 },
    gmail: { persen: 15, tetap: 0 },
  },
  KEUNTUNGAN_PRODUK: {}, // contoh: { 'panel:1': { persen: 0, tetap: 3000 } }
  HARGA_MANUAL: {},      // harga modal manual, contoh: { 'pt:pt': 50000, 'panel:1:bulanan': 5000 }

  ADMIN_DEPOSIT: { persen: 0, tetap: 500 },
  MIN_DEPOSIT: 5000,
  SMM_PER: 1000, // harga layanan sosmed dianggap per 1000. CEK di website kamu!
};
