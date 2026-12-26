const cfg = require('../config/config');
const TG = `https://api.telegram.org/bot${cfg.BOT_TOKEN}`;

async function tg(method, body) {
  const form = body instanceof FormData;
  const r = await fetch(`${TG}/${method}`, {
    method: 'POST',
    headers: form ? undefined : { 'content-type': 'application/json' },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(70000),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description);
  return j.result;
}

// Tombol berwarna (Bot API 9.4): primary=biru, success=hijau, danger=merah
const btn = (text, data, style = 'primary') => ({ text: text.slice(0, 60), callback_data: data, style });
const send = (chat_id, text, rows) => tg('sendMessage', {
  chat_id, text: text.slice(0, 4096), parse_mode: 'HTML', reply_markup: rows && { inline_keyboard: rows },
});
const photo = (chat_id, file, caption, rows) => tg('sendPhoto', {
  chat_id, photo: file, caption: caption.slice(0, 1024), parse_mode: 'HTML', reply_markup: rows && { inline_keyboard: rows },
});
module.exports = { tg, btn, send, photo };

function upload(chat_id, buffer, name, caption, rows) {
  const form = new FormData();
  form.append('chat_id', String(chat_id));
  form.append('photo', new Blob([buffer]), name);
  form.append('caption', caption);
  form.append('parse_mode', 'HTML');
  if (rows) form.append('reply_markup', JSON.stringify({ inline_keyboard: rows }));
  return tg('sendPhoto', form);
}

// Semua menu pakai foto, dan menu sebelumnya otomatis dihapus.
async function clear(chat) {
  const db = require('./db');
  const user = db.user(chat);
  const old = user.menus || [];
  user.menus = [];
  await Promise.all(old.map((message_id) => tg('deleteMessage', { chat_id: chat, message_id }).catch(() => {})));
}
const MEDIA = require('path').join(__dirname, '..', 'media');
async function menu(chat, caption, rows) {
  const db = require('./db');
  const fs = require('fs');
  await clear(chat);
  const local = `${MEDIA}/banner-default.jpg`;
  const stamp = `${local}:${fs.statSync(local).mtimeMs}`;
  let m;
  if (db.settings.bannerCache && db.settings.bannerStamp === stamp) m = await photo(chat, db.settings.bannerCache, caption, rows);
  else {
    m = await upload(chat, fs.readFileSync(local), 'banner.jpg', caption.slice(0, 1024), rows);
    Object.assign(db.settings, { bannerCache: m?.photo?.at(-1)?.file_id, bannerStamp: stamp });
  }
  if (m?.message_id) db.user(chat).menus.push(m.message_id);
  db.save();
}

// simpan foto dari Telegram ke folder media
async function saveFile(fileId, name) {
  const { file_path } = await tg('getFile', { file_id: fileId });
  const r = await fetch(`https://api.telegram.org/file/bot${cfg.BOT_TOKEN}/${file_path}`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('Gagal mengunduh foto.');
  require('fs').writeFileSync(`${MEDIA}/${name}`, Buffer.from(await r.arrayBuffer()));
}
Object.assign(module.exports, { upload, menu, clear, saveFile });
