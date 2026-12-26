const { BASE_URL, API_KEY } = require('../config/config');

// definite = server pasti menolak, aman untuk refund
const fail = (msg, definite) => Object.assign(new Error(msg), { definite });

module.exports = async function api(path, params = {}) {
  let res;
  try {
    res = await fetch(`${BASE_URL}/${path}?` + new URLSearchParams({ apikey: API_KEY, ...params }),
      { signal: AbortSignal.timeout(30000) });
  } catch {
    throw fail('Server pusat tidak merespons.', false);
  }
  const json = await res.json().catch(() => null);
  if (!json) throw fail(`Respons pusat tidak valid (HTTP ${res.status})`, false);
  if (!res.ok || json.success === false) {
    const s = res.status;
    throw fail(json.detail || `Gagal (HTTP ${s})`, (res.ok || (s >= 400 && s < 500 && s !== 408 && s !== 409)) || s === 503);
  }
  return json.data ?? json;
};
