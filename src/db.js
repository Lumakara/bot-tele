const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const FILE = process.env.DB_FILE || path.join(ROOT, 'database', 'data.json');
fs.mkdirSync(path.dirname(FILE), { recursive: true });
// pindahkan data lama (V1.3) ke folder database
for (const ext of ['', '.bak']) {
  const old = path.join(ROOT, 'data.json' + ext);
  if (!process.env.DB_FILE && fs.existsSync(old) && !fs.existsSync(FILE + ext)) fs.renameSync(old, FILE + ext);
}
// kalau data.json rusak, pakai cadangan; jangan pernah mulai dari nol diam-diam
function read() {
  if (!fs.existsSync(FILE) && !fs.existsSync(FILE + '.bak')) return { users: {}, orders: {}, deposits: {}, settings: { mode: 'keduanya', profit: {}, price: {} } };
  try { return JSON.parse(fs.readFileSync(FILE)); } catch (e) {
    console.error('data.json bermasalah, pakai data.json.bak:', e.message);
    return JSON.parse(fs.readFileSync(FILE + '.bak'));
  }
}
const db = read();

db.save = () => {
  fs.writeFileSync(FILE + '.tmp', JSON.stringify({ ...db, save: undefined, user: undefined }));
  if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE + '.bak');
  fs.renameSync(FILE + '.tmp', FILE);
};
db.user = (id, name) => {
  db.users[id] ||= { saldo: 0, name: '' };
  if (name) db.users[id].name = name;
  return db.users[id];
};
module.exports = db;
