"""Kirim key Groq dari .env ke Secrets Supabase (dipakai Edge Function 'otak').

Isi .env (di folder project atau supabase/functions/otak/), salah satu bentuk:
    GROQ_API_KEY_1=gsk_...
    GROQ_API_KEY_2=gsk_...
atau cukup satu key per baris:
    gsk_...
    gsk_...
Opsional: GROQ_MODEL=nama-model

Jalankan:  python supabase_secrets.py
Tempel access token Supabase (sbp_...) saat diminta. Token tidak disimpan. Isi .env tidak pernah dicetak.
Secret GROQ_API_KEY_n lama yang tidak ada lagi di .env akan dihapus dari Supabase (rolling).
"""
import getpass, json, os, re, urllib.request, urllib.error

REF = "sdywnyrwppevdmfeemcu"
API = f"https://api.supabase.com/v1/projects/{REF}/secrets"
HERE = os.path.dirname(os.path.abspath(__file__))
FILES = [os.path.join(HERE, ".env"), os.path.join(HERE, "supabase", "functions", "otak", ".env")]
NAME = re.compile(r"^GROQ_(API_KEY(_\d{1,2})?|API_KEYS|MODEL)$")


def baca_env():
    sec, raw = {}, []
    for f in FILES:
        if not os.path.exists(f):
            continue
        for line in open(f, encoding="utf-8-sig"):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "=" in line:
                k, v = (x.strip().strip('"').strip("'") for x in line.split("=", 1))
                if NAME.match(k) and v:
                    sec[k] = v
            elif line.startswith("gsk_"):
                raw.append(line)
    n = 1
    for v in raw:  # key polos tanpa nama -> GROQ_API_KEY_n berikutnya yang kosong
        while f"GROQ_API_KEY_{n}" in sec:
            n += 1
        sec[f"GROQ_API_KEY_{n}"] = v
    return sec


def req(url, method="GET", token=None, body=None):
    r = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                               headers={"Authorization": "Bearer " + token, "Content-Type": "application/json",
                                        "User-Agent": "sporling-setup"})
    with urllib.request.urlopen(r, timeout=20) as res:
        t = res.read().decode()
        return json.loads(t) if t else None


def cek_groq(key):
    try:
        req("https://api.groq.com/openai/v1/models", token=key)
        return "OK"
    except urllib.error.HTTPError as e:
        return {401: "DITOLAK", 429: "kena batas (tetap dipakai)"}.get(e.code, f"error {e.code}")
    except Exception as e:
        return f"tidak bisa dicek ({type(e).__name__})"


sec = baca_env()
keys = {k: v for k, v in sec.items() if k.startswith("GROQ_API_KEY")}
if not keys:
    raise SystemExit("Tidak ada key Groq di .env. Lihat contoh isi di bagian atas skrip ini.")

print(f"Ditemukan {len(keys)} key di .env:")
for k, v in sorted(keys.items()):
    print(f"  {k} (...{v[-4:]}): {cek_groq(v)}")

tok = getpass.getpass("Supabase access token (sbp_...): ").strip()
try:
    lama = {s["name"] for s in req(API, token=tok) or []}
    req(API, "POST", tok, [{"name": k, "value": v} for k, v in sec.items()])
    hapus = sorted(n for n in lama if NAME.match(n) and n not in sec and n != "GROQ_MODEL")
    if hapus:
        req(API, "DELETE", tok, hapus)
    baru = {s["name"] for s in req(API, token=tok) or []}
    assert all(k in baru for k in sec), "Secret belum muncul di Supabase"
    print(f"OK: {len(sec)} secret terkirim ke Supabase." + (f" Dihapus: {', '.join(hapus)}." if hapus else ""))
except urllib.error.HTTPError as e:
    raise SystemExit(f"Gagal ({e.code}): {e.read().decode()[:200]}")
