// © 2026 Nihilux Shop. Bot tidak jalan kalau file asli diubah. Hanya config yang boleh diganti.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ASLI = {
  'index.js': '71657690764e038953f0b07d98067e45',
  'LICENSE.txt': 'f3715cb4e2379b17d3eb923e687ee70d',
  'media/banner-default.jpg': '11490a71072702f823faa149e9f99dc7',
  'media/struk-bg.bin': 'f3f73dc45df8c5b2059f1c68fd80acf3',
  'media/font-s.bin': '67228f9e9fe031410aa01418b2e7a086',
  'media/font-b.bin': 'f1e4c9e12a79ef750e3a7513683b9c62',
  'src/api.js': '64a83c5b7908ac7e106a7c4803b89f35',
  'src/backup.js': '38bf2ebe861d59e216195f2438ee419d',
  'src/db.js': 'd6ff34120f4ccd339b465929683247fb',
  'src/format.js': 'dc6bb5cfdaf4bb9d98007a88c845de7f',
  'src/pay.js': 'e478b6fd749b9495510b092a7d321d1b',
  'src/qr.js': '1ae6f43a292e747b2349e95bd6bc64b8',
  'src/shop.js': '262dfffd725eb1126234e58af61fb9cd',
  'src/struk.js': 'baa6d083b8f14b5fa1f6445bef6f63ed',
  'src/tg.js': 'fdd980879a2ec97282101ffd40e4e5d4',
  'src/vendor/qr/QR8bitByte.js': 'a67f0b2239db81b1fc1dfd8e169a879d',
  'src/vendor/qr/QRBitBuffer.js': '0b5de11b341f5dd92caf3e3a26469f86',
  'src/vendor/qr/QRErrorCorrectLevel.js': 'd11a145632cea07057084190e86243b3',
  'src/vendor/qr/QRMaskPattern.js': 'b1f5a99876a31fccbfba89b973e11a4e',
  'src/vendor/qr/QRMath.js': '481fe65cd1a049a3cdd659ff20c45eb4',
  'src/vendor/qr/QRMode.js': '6b8ec04257a2d23b01e8189815292dca',
  'src/vendor/qr/QRPolynomial.js': '76eb786a451ceee003cb4279b7bc559e',
  'src/vendor/qr/QRRSBlock.js': '78281d6a39b575a1078f1f70e7311e4a',
  'src/vendor/qr/QRUtil.js': '4191ce852ba66124c4f1fc3bb1a507f6',
  'src/vendor/qr/index.js': '7377be90fc61a40268acf7f30d5bd89c',
};

const rusak = Object.entries(ASLI).filter(([file, hash]) => {
  try {
    return crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '..', file))).digest('hex').slice(0, 32) !== hash;
  } catch {
    return true;
  }
}).map(([file]) => file);

if (rusak.length) {
  console.error('© 2026 Nihilux Shop. File berikut diubah atau hilang: ' + rusak.join(', ') + '. Upload ulang file asli.');
  process.exit(1);
}
