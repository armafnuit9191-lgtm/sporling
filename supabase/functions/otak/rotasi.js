// Rotasi key: untuk tiap model, coba key bergiliran mulai dari posisi acak.
// Key yang kena batas (429) atau ditolak (401/403) dilewati untuk sisa permintaan ini.
// call(model, key) -> Promise<{ status: number, content?: string }>
export async function rotasi(keys, models, call, start = Math.floor(Math.random() * keys.length)) {
  const order = keys.map((_, i) => keys[(start + i) % keys.length]);
  const dead = new Set();
  let last = "", limited = 0;
  for (const model of models) {
    for (const key of order) {
      if (dead.has(key)) continue;
      const r = await call(model, key);
      if (r.status === 401 || r.status === 403 || r.status === 429) {
        dead.add(key);
        if (r.status === 429) limited++;
        last = `key ${r.status}`;
        continue;
      }
      if (r.status !== 200) { last = `${model}: ${r.status}`; break; } // model bermasalah: coba model berikutnya
      const out = ambilJson(r.content);
      if (out) return { out, last, allDead: false, limited };
      last = `${model}: JSON rusak`; break;
    }
  }
  return { out: null, last, allDead: dead.size === keys.length, limited };
}

// Ambil objek JSON dari jawaban model (kadang dibungkus ```json ... ``` atau ada teks di sekitarnya).
export function ambilJson(t) {
  if (typeof t !== "string") return null;
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { const o = JSON.parse(t.slice(a, b + 1)); return o && typeof o === "object" ? o : null; } catch { return null; }
}

// Coba provider sesuai urutan; provider tanpa key dilewati. tanya(provider, model, key) -> {status, content}
export async function urutan(order, providers, tanya) {
  let last = "tidak ada provider yang punya key", anyLimited = false;
  for (const name of order) {
    const p = providers[name];
    if (!p || !p.keys.length || !p.models.length) continue;
    const r = await rotasi(p.keys, p.models, (m, k) => tanya(p, m, k));
    if (r.out) return { out: r.out, provider: name };
    if (r.limited) anyLimited = true;
    last = `${name}: ${r.last}`;
  }
  return { out: null, last, limited: anyLimited };
}
