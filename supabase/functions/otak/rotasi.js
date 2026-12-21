// Rotasi key Groq: untuk tiap model, coba key bergiliran mulai dari posisi acak.
// Key yang kena batas (429) atau ditolak (401) dilewati untuk sisa permintaan ini.
// call(model, key) -> Promise<{ status: number, content?: string }>
export async function rotasi(keys, models, call, start = Math.floor(Math.random() * keys.length)) {
  const order = keys.map((_, i) => keys[(start + i) % keys.length]);
  const dead = new Set();
  let last = "", limited = 0;
  for (const model of models) {
    for (const key of order) {
      if (dead.has(key)) continue;
      const r = await call(model, key);
      if (r.status === 401 || r.status === 429) {
        dead.add(key);
        if (r.status === 429) limited++;
        last = `key ${r.status}`;
        continue;
      }
      if (r.status !== 200) { last = `${model}: ${r.status}`; break; } // model bermasalah: coba model berikutnya
      try { return { out: JSON.parse(r.content ?? ""), last, allDead: false, limited }; }
      catch { last = `${model}: JSON rusak`; break; }
    }
  }
  return { out: null, last, allDead: dead.size === keys.length, limited };
}
