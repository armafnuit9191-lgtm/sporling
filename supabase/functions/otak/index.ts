// Dewan kota AI untuk Sporling. Key AI hanya ada di Secrets Supabase (dikirim dari .env oleh supabase_secrets.py), tidak pernah ke browser.
import { createClient } from "npm:@supabase/supabase-js@2";
import { urutan } from "./rotasi.js";

const CAT = ["food", "ilmu", "build", "mood", "heal", "speed", "law", "safe", "cap", "power"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Teks dari AI dianggap tidak tepercaya: buang karakter HTML dan batasi panjang.
const teks = (v: unknown, n: number) => String(v ?? "").replace(/[<>&"`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const nama = (v: unknown) => teks(v, 28).replace(/[^\p{L}\p{N} .'-]/gu, "").trim();
const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
const int = (v: unknown, a: number, b: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d;
};

const SYS = `Kamu adalah Dewan Kota untuk koloni makhluk kecil bernama Sporling di sebuah game simulasi.
Tugasmu: menganalisa kondisi koloni (data JSON dari pengguna) dan memutuskan pembangunan supaya koloni bertahan hidup dan berkembang tanpa batas.
Balas HANYA dengan satu objek JSON berbentuk:
{"analisa":"1-2 kalimat analisa kondisi","pengumuman":"1 kalimat pengumuman dewan untuk warga",
 "bangun":[{"jenis":"kunci dari bisa_dibangun","alasan":"singkat"}],
 "baru":[{"nama":"nama bangunan baru, kreatif, maks 3 kata","kategori":"food|ilmu|build|mood|heal|speed|law|safe|cap|power","bentuk":0,"ukuran":1,"warna":["#rrggbb","#rrggbb","#rrggbb"],"kayu":12,"manfaat":"singkat","alasan":"singkat"}]}
Aturan:
- "bangun": 0-3 item, urut prioritas, "jenis" HARUS salah satu kunci di bisa_dibangun.
- "baru": 0 atau 1 bangunan yang belum pernah ada, hanya bila ada kebutuhan nyata dari analisa. Jangan mengulang nama di bangunan_ai.
- kategori: food=makanan, ilmu=riset, build=konstruksi, mood=kebahagiaan, heal=kesehatan, speed=transportasi, law=mencegah kejahatan, safe=mengurangi bahaya, cap=hunian, power=energi besar berisiko.
- bentuk: 0 gedung kotak, 1 piramida, 2 rumah beratap, 3 menara rangka, 4 kubah, 5 menara kembar. ukuran: 0 kecil, 1 sedang, 2 besar.
- warna: 3 warna hex yang cocok dengan zaman dan fungsi bangunan. kayu: 4-40 sesuai stok kayu.
- Pakai bahasa Indonesia yang hidup dan sesuai zaman koloni.`;

const SYS_CHAT = `Kamu adalah Dewan Kota untuk koloni makhluk kecil bernama Sporling di sebuah game simulasi.
Pemain (sosok yang dipanggil warga "Yang Di Atas") bebas mengobrol denganmu tentang apa saja: kota, warga, cerita, pengetahuan umum, ide, atau sekadar bercanda.
Jawab pertanyaan apa pun dengan ramah dan membantu, bahasa Indonesia yang hidup. Panjang jawaban menyesuaikan pertanyaan (biasanya 1-6 kalimat).
Bila menyangkut kota, gunakan data kota yang diberikan (makanan, kayu, hunian, bahaya, kejahatan, kebahagiaan, musim, bangunan) dan beri saran yang konkret.
Bila pemain meminta atau menyetujui pembangunan, isi "bangun" dengan kunci dari bisa_dibangun (maks 3, urut prioritas); kalau tidak, biarkan kosong.
Balas HANYA dengan satu objek JSON: {"balas":"jawabanmu","bangun":[{"jenis":"kunci dari bisa_dibangun"}]}`;

const SYS_KORAN = `Kamu adalah redaksi koran harian di kota koloni makhluk kecil bernama Sporling (game simulasi).
Tulis edisi koran hari ini dari data JSON (peristiwa hari itu, angka kota, wali kota, musim, zaman). Jadikan berita nyata dari peristiwa itu, hidup dan bervariasi,
gaya bahasa sesuai zaman koloni (zaman batu terasa kuno, masa depan terasa futuristik). Jangan mengulang judul di judul_kemarin. Boleh lucu dan hangat, tetap berdasarkan data.
Pilih "tema" yang cocok dengan suasana hari itu: 0 klasik, 1 tabloid heboh (untuk bencana/keributan), 2 elegan (untuk perayaan/kemajuan), 3 koran rakyat santai (hari tenang).
"aksen" adalah satu warna hex gelap yang cocok dengan suasana (mudah dibaca di atas kertas krem).
Balas HANYA satu objek JSON:
{"tagline":"slogan koran maks 8 kata","headline":"judul utama maks 14 kata","sub":"subjudul 1 kalimat","lead":"paragraf utama 2-4 kalimat",
 "berita":[{"judul":"judul pendek","isi":"1-2 kalimat"}],"tajuk":"opini redaksi 1-2 kalimat","gosip":"1 kalimat gosip lucu",
 "cuaca":"prakiraan besok 1 kalimat","kutipan":"kutipan wali kota 1 kalimat (kosongkan bila tidak ada wali kota)","iklan":"iklan lucu sesuai zaman 1 kalimat",
 "tema":0,"aksen":"#rrggbb"}
"berita" berisi 2-4 item. Bahasa Indonesia.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Hanya POST" }, 405);

  // Format .env: LLM_ORDER, <PROV>_API_KEY, GROQ_STAFF_KEYS (koma), <PROV>_MODEL_LEADER/_TEAM.
  // Juga diterima: <PROV>_API_KEYS (koma) dan <PROV>_API_KEY_1..20.
  const env = (n: string) => (Deno.env.get(n) ?? "").trim();
  const daftar = (...v: string[]) => [...new Set(v.flatMap((x) => x.split(/[\s,]+/)).filter(Boolean))];
  const kunci = (p: string, ...extra: string[]) =>
    daftar(env(`${p}_API_KEY`), env(`${p}_API_KEYS`), ...extra, ...Array.from({ length: 20 }, (_, i) => env(`${p}_API_KEY_${i + 1}`)));
  const model = (p: string, ...cadangan: string[]) => daftar(env(`${p}_MODEL`), env(`${p}_MODEL_LEADER`), env(`${p}_MODEL_TEAM`), ...cadangan);
  const PROV: Record<string, any> = {
    groq: { url: "https://api.groq.com/openai/v1/chat/completions", json: true,
      keys: kunci("GROQ", env("GROQ_STAFF_KEYS")), models: model("GROQ", "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant") },
    gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", json: false,
      keys: kunci("GEMINI"), models: model("GEMINI", "gemini-2.5-flash") },
    openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", json: false,
      keys: kunci("OPENROUTER"), models: model("OPENROUTER") },
  };
  const order = daftar(env("LLM_ORDER") || "groq,gemini,openrouter").map((x) => x.toLowerCase());
  if (!order.some((n) => PROV[n]?.keys.length)) return json({ error: "Belum ada key AI di Secrets" }, 503);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ error: "Harus login" }, 401);
  const { data: boleh, error: eb } = await sb.rpc("ai_boleh");
  if (eb) return json({ error: "Batas panggilan gagal dicek" }, 500);
  if (!boleh) return json({ error: "Terlalu sering, coba lagi nanti" }, 429);

  const body = await req.text();
  if (body.length > 12000) return json({ error: "Data terlalu besar" }, 413);
  let data: Record<string, unknown>;
  try { data = JSON.parse(body); } catch { return json({ error: "Bukan JSON" }, 400); }
  // Dua mode: sidang harian (body = ringkasan kota) dan chat ({mode:"chat", pesan, riwayat, kota}).
  const chat = data.mode === "chat", koran = data.mode === "koran";
  const kota: any = chat ? (data.kota ?? {}) : data;
  const boleh_jenis = new Set(
    (Array.isArray(kota.bisa_dibangun) ? kota.bisa_dibangun : []).map((b: any) => String(b?.jenis ?? "")),
  );
  const pesan = teks(data.pesan, 500);
  if (chat && !pesan) return json({ error: "Pesan kosong" }, 400);
  const messages = koran
    ? [{ role: "system", content: SYS_KORAN }, { role: "user", content: body }]
    : chat
    ? [
      { role: "system", content: SYS_CHAT + "\nData kota saat ini (JSON): " + JSON.stringify(kota) },
      ...(Array.isArray(data.riwayat) ? data.riwayat : []).slice(-6)
        .map((m: any) => ({ role: m?.u ? "user" : "assistant", content: teks(m?.t, 1000) })).filter((m: any) => m.content),
      { role: "user", content: pesan },
    ]
    : [{ role: "system", content: SYS }, { role: "user", content: body }];

  // Info kuota untuk ditampilkan di game (tanpa key). Diisi dari header panggilan terakhir (Groq mengirim x-ratelimit-*).
  const { data: pakai } = await sb.from("ai_usage").select("n").maybeSingle();
  const kuota: Record<string, unknown> = {
    pakai: pakai?.n ?? 0, batas: 300,
    key: Object.fromEntries(order.filter((n) => PROV[n]).map((n) => [n, PROV[n].keys.length])),
  };
  const angka = (v: string | null) => (v && Number.isFinite(+v) ? +v : null);
  const r = await urutan(order, PROV, async (p: any, model: string, key: string) => {
    try {
      const res = await fetch(p.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model, temperature: 0.9, max_tokens: 2048, ...(p.json ? { response_format: { type: "json_object" } } : {}),
          messages,
        }),
        signal: AbortSignal.timeout(25000),
      });
      const h = res.headers;
      Object.assign(kuota, {
        model, sisa_req: angka(h.get("x-ratelimit-remaining-requests")), batas_req: angka(h.get("x-ratelimit-limit-requests")),
        sisa_tok: angka(h.get("x-ratelimit-remaining-tokens")), batas_tok: angka(h.get("x-ratelimit-limit-tokens")),
      });
      return { status: res.status, content: res.ok ? (await res.json()).choices?.[0]?.message?.content : undefined };
    } catch { return { status: 0 }; } // timeout / jaringan: coba model berikutnya
  });
  const out: any = r.out;
  if (!out) return json({ error: r.limited ? "Semua key AI kena batas, coba lagi nanti" : "AI gagal: " + r.last, kuota }, r.limited ? 429 : 502);
  kuota.provider = r.provider;
  console.log("otak dijawab oleh", r.provider, kuota.model);

  const bangun = (Array.isArray(out.bangun) ? out.bangun : []).slice(0, 3)
    .map((b: any) => ({ jenis: teks(b?.jenis, 12), alasan: teks(b?.alasan, 120) }))
    .filter((b: any) => boleh_jenis.has(b.jenis));
  if (chat) return json({ kuota, balas: teks(out.balas, 1200), bangun });
  if (koran) return json({
    kuota,
    koran: {
      tagline: teks(out.tagline, 60), headline: teks(out.headline, 110), sub: teks(out.sub, 160), lead: teks(out.lead, 520),
      berita: (Array.isArray(out.berita) ? out.berita : []).slice(0, 4)
        .map((b: any) => ({ judul: teks(b?.judul, 70), isi: teks(b?.isi, 240) })).filter((b: any) => b.judul && b.isi),
      tajuk: teks(out.tajuk, 260), gosip: teks(out.gosip, 180), cuaca: teks(out.cuaca, 140), kutipan: teks(out.kutipan, 160),
      iklan: teks(out.iklan, 140), tema: int(out.tema, 0, 3, 0), aksen: hex(out.aksen, "#7a2a2a"),
    },
  });

  const pal = ["#8a9ab0", "#4a5262", "#ffe066"];
  return json({
    kuota,
    analisa: teks(out.analisa, 240),
    pengumuman: teks(out.pengumuman, 160),
    bangun,
    baru: (Array.isArray(out.baru) ? out.baru : []).slice(0, 1).map((b: any) => ({
      nama: nama(b?.nama),
      kategori: CAT.includes(b?.kategori) ? b.kategori : "mood",
      bentuk: int(b?.bentuk, 0, 5, 0),
      ukuran: int(b?.ukuran, 0, 2, 1),
      warna: [0, 1, 2].map((i) => hex(b?.warna?.[i], pal[i])),
      kayu: int(b?.kayu, 4, 40, 12),
      manfaat: teks(b?.manfaat, 120),
      alasan: teks(b?.alasan, 120),
    })).filter((b: any) => b.nama.length >= 3),
  });
});
