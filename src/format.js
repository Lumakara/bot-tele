// Pembaca respons yang fleksibel: nama field API boleh beda-beda.
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const PRICE = /price|harga|cost|tarif/i;
const STOCK = /stock|stok|available|tersedia/i;
const ID = /^(id|code|kode|product_id|service_id|role_id|tier_id|country|country_code|service_code|product_code)$/i;
const NAME = /^(name|nama|title|label|product_name|service_name|country_name)$/i;

const rupiah = (v) =>
  v !== '' && v !== null && !isNaN(Number(v)) ? 'Rp' + Number(v).toLocaleString('id-ID') : String(v);

// Ambil semua item dari respons, termasuk varian di dalam produk.
function items(data) {
  const out = [];
  const walk = (node, parent, inList, pid) => {
    if (Array.isArray(node)) return node.forEach((n) => walk(n, parent, true, pid));
    if (!isObj(node)) return;
    const keys = Object.keys(node);
    const nameKey = keys.find((k) => NAME.test(k));
    const name = [parent, nameKey && node[nameKey]].filter(Boolean).join(' - ');
    const lists = keys.filter((k) => Array.isArray(node[k]) && node[k].some(isObj));
    const own = node.product_id ?? node.role_id ?? node.id;
    if (lists.length) return lists.forEach((k) => walk(node[k], name, true, inList ? own ?? pid : pid));
    const vals = Object.values(node);
    if (!inList && vals.length > 1 && vals.every((v) => isObj(v) && Object.keys(v).some((k) => /price|harga|name|nama/i.test(k))))
      return Object.entries(node).forEach(([k, v]) => walk({ id: k, ...v }, parent, true, pid));
    if (inList) return out.push({ ...node, ...(pid !== undefined && { parent_id: pid }), _nama: name });
    keys.forEach((k) => walk(node[k], name, false, pid));
  };
  walk(data, '', false);
  return out;
}

// Gabungkan field bertingkat: {harga:{bulanan:1}} jadi "harga bulanan".
function flat(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => {
    if (k === '_nama') return [];
    const key = prefix ? `${prefix} ${k}` : k;
    return isObj(v) || (Array.isArray(v) && v.some(isObj)) ? flat(v, key) : [[key, v]];
  });
}

const findId = (item) => Object.entries(item).filter(([k]) => ID.test(k)).map(([, v]) => String(v));
const findPrice = (item) => flat(item).find(([k]) => PRICE.test(k))?.[1];

function line(item) {
  const f = flat(item);
  const ids = f.filter(([k]) => ID.test(k)).map(([k, v]) => `${esc(k)}: <code>${esc(v)}</code>`);
  const prices = f.filter(([k]) => PRICE.test(k)).map(([k, v]) => `💰 ${esc(k)}: <b>${esc(rupiah(v))}</b>`);
  const stock = f.filter(([k]) => STOCK.test(k)).map(([k, v]) => `📦 ${esc(k)}: ${esc(v)}`);
  // Kalau tidak ada field harga, tampilkan semua supaya tidak ada info yang hilang.
  const rest = prices.length ? [] : f.filter(([k]) => !ID.test(k) && !NAME.test(k) && !STOCK.test(k))
    .slice(0, 6).map(([k, v]) => `${esc(k)}: ${esc(String(v).slice(0, 80))}`);
  return [`▫️ <b>${esc(item._nama || 'Item')}</b>`, ids.join(' | '), ...prices, ...stock, ...rest]
    .filter(Boolean).join('\n');
}

function detail(data) {
  if (!isObj(data)) return esc(JSON.stringify(data ?? '-'));
  return flat(data).map(([k, v]) => {
    const val = PRICE.test(k) || /saldo|balance|amount|total/i.test(k) ? rupiah(v)
      : Array.isArray(v) ? JSON.stringify(v) : v;
    return `• ${esc(k)}: <code>${esc(val)}</code>`;
  }).join('\n') || '✅ Berhasil';
}

module.exports = { esc, items, line, detail, findId, findPrice, rupiah };
