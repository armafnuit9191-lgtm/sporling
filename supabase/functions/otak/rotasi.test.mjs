// Uji rotasi key & urutan provider: node supabase/functions/otak/rotasi.test.mjs
import assert from "node:assert/strict";
import { rotasi, ambilJson, urutan } from "./rotasi.js";

const ok = { status: 200, content: '{"ok":1}' };
const fake = (table) => async (model, key) => table[`${model}|${key}`] ?? table[key] ?? ok;

// 1. Key pertama kena batas -> pindah ke key kedua.
let r = await rotasi(["A", "B"], ["m"], fake({ A: { status: 429 } }), 0);
assert.deepEqual(r.out, { ok: 1 });

// 2. Mulai dari posisi acak tetap mencoba semua key.
const used = [];
r = await rotasi(["A", "B", "C"], ["m"], async (m, k) => { used.push(k); return k === "A" ? ok : { status: 429 }; }, 1);
assert.deepEqual(used, ["B", "C", "A"]);

// 3. Semua key mati -> allDead + limited.
r = await rotasi(["A", "B"], ["m1", "m2"], fake({ A: { status: 429 }, B: { status: 401 } }), 0);
assert.equal(r.out, null); assert.equal(r.allDead, true); assert.equal(r.limited, 1);

// 4. Model tidak ada (404) -> model berikutnya.
r = await rotasi(["A"], ["hilang", "ada"], fake({ "hilang|A": { status: 404 } }), 0);
assert.deepEqual(r.out, { ok: 1 });

// 5. Key yang mati tidak dicoba lagi di model berikutnya.
const calls = [];
await rotasi(["A", "B"], ["m1", "m2"], async (m, k) => { calls.push(m + k); return k === "A" ? { status: 401 } : { status: 500 }; }, 0);
assert.deepEqual(calls, ["m1A", "m1B", "m2B"]);

// 6. JSON dibungkus ```json dan teks lain tetap terbaca; teks rusak -> null.
assert.deepEqual(ambilJson('Ini dia:\n```json\n{"a":1}\n```'), { a: 1 });
assert.equal(ambilJson("bukan json"), null);

// 7. Urutan provider: groq semua kena batas -> gemini; provider tanpa key dilewati.
const P = { groq: { keys: ["g1", "g2"], models: ["x"] }, kosong: { keys: [], models: ["y"] }, gemini: { keys: ["m1"], models: ["z"] } };
const u = await urutan(["kosong", "groq", "gemini"], P, async (p, m, k) => (p === P.groq ? { status: 429 } : ok));
assert.equal(u.provider, "gemini"); assert.deepEqual(u.out, { ok: 1 });

// 8. Semua provider gagal karena batas -> limited.
const v = await urutan(["groq"], P, async () => ({ status: 429 }));
assert.equal(v.out, null); assert.equal(v.limited, true);

console.log("rotasi & urutan: semua uji OK");
