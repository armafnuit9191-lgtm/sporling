// Uji rotasi key: node supabase/functions/otak/rotasi.test.mjs
import assert from "node:assert/strict";
import { rotasi } from "./rotasi.js";

const fake = (table) => async (model, key) => table[`${model}|${key}`] ?? table[key] ?? { status: 200, content: '{"ok":1}' };

// 1. Key pertama kena batas -> pindah ke key kedua.
let r = await rotasi(["A", "B"], ["m"], fake({ A: { status: 429 } }), 0);
assert.deepEqual(r.out, { ok: 1 });

// 2. Mulai dari posisi acak tetap mencoba semua key.
const used = [];
r = await rotasi(["A", "B", "C"], ["m"], async (m, k) => { used.push(k); return k === "A" ? { status: 200, content: "{}" } : { status: 429 }; }, 1);
assert.deepEqual(used, ["B", "C", "A"]);

// 3. Semua key kena batas -> allDead + limited.
r = await rotasi(["A", "B"], ["m1", "m2"], fake({ A: { status: 429 }, B: { status: 401 } }), 0);
assert.equal(r.out, null); assert.equal(r.allDead, true); assert.equal(r.limited, 1);

// 4. Model tidak ada (404) -> coba model berikutnya dengan key yang sama.
r = await rotasi(["A"], ["hilang", "ada"], fake({ "hilang|A": { status: 404 } }), 0);
assert.deepEqual(r.out, { ok: 1 });

// 5. Key yang mati tidak dicoba lagi di model berikutnya.
const calls = [];
await rotasi(["A", "B"], ["m1", "m2"], async (m, k) => { calls.push(m + k); return k === "A" ? { status: 401 } : { status: 500 }; }, 0);
assert.deepEqual(calls, ["m1A", "m1B", "m2B"]);

console.log("rotasi: semua uji OK");
