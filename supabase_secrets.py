"""Kirim key AI dari .env ke Secrets Supabase (dipakai Edge Function 'otak').

Dibaca dari .env di folder project (dan supabase/functions/otak/.env bila ada). Yang dikirim hanya:
    LLM_ORDER=groq,gemini,openrouter
    GROQ_API_KEY, GROQ_STAFF_KEYS (dipisah koma), GROQ_MODEL_LEADER, GROQ_MODEL_TEAM
    GEMINI_API_KEY, GEMINI_MODEL_LEADER, GEMINI_MODEL_TEAM
    OPENROUTER_API_KEY, OPENROUTER_MODEL_LEADER, OPENROUTER_MODEL_TEAM
    (juga <PROV>_API_KEYS dan <PROV>_API_KEY_1..20)
Baris lain (PORT, ACCESS_CODE, DEEPSEEK, MISTRAL, komentar/key cadangan) diabaikan.

Jalankan:  python supabase_secrets.py
Tempel access token Supabase (sbp_...) saat diminta. Token tidak disimpan. Isi key tidak pernah dicetak utuh.
Secret AI lama di Supabase yang tidak ada lagi di .env akan dihapus (rolling).
"""
import getpass, json, os, re, urllib.request, urllib.error, webbrowser

REF = "sdywnyrwppevdmfeemcu"
API = f"https://api.supabase.com/v1/projects/{REF}/secrets"
HERE = os.path.dirname(os.path.abspath(__file__))
FILES = [os.path.join(HERE, ".env"), os.path.join(HERE, "supabase", "functions", "otak", ".env")]
NAME = re.compile(r"^(LLM_ORDER|(GROQ|GEMINI|OPENROUTER)_(API_KEYS?(_\d{1,2})?|STAFF_KEYS|MODEL(_LEADER|_TEAM)?))$")
CEK = {  # endpoint ringan untuk mengecek key: (url, header)
    "GROQ": ("https://api.groq.com/openai/v1/models", lambda k: {"Authorization": "Bearer " + k}),
    "GEMINI": ("https://generativelanguage.googleapis.com/v1beta/models", lambda k: {"x-goog-api-key": k}),
    "OPENROUTER": ("https://openrouter.ai/api/v1/key", lambda k: {"Authorization": "Bearer " + k}),
}


def baca_env():
    sec = {}
    for f in FILES:
        if not os.path.exists(f):
            continue
        for line in open(f, encoding="utf-8-sig"):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = (x.strip() for x in line.split("=", 1))
            k = k.removeprefix("export ").strip()
            v = v.strip('"').strip("'").strip()
            if NAME.match(k) and v:
                sec[k] = v
    return sec


def req(url, method="GET", headers=None, body=None):
    h = {"Content-Type": "application/json", "User-Agent": "sporling-setup", **(headers or {})}
    r = urllib.request.Request(url, method=method, headers=h, data=json.dumps(body).encode() if body is not None else None)
    with urllib.request.urlopen(r, timeout=20) as res:
        t = res.read().decode()
        return json.loads(t) if t else None


def cek(prov, key):
    url, hdr = CEK[prov]
    try:
        req(url, headers=hdr(key))
        return "OK"
    except urllib.error.HTTPError as e:
        return {400: "DITOLAK", 401: "DITOLAK", 403: "DITOLAK", 429: "kena batas (tetap dipakai)"}.get(e.code, f"error {e.code}")
    except Exception as e:
        return f"tidak bisa dicek ({type(e).__name__})"


sec = baca_env()
keys = [(n, k) for n, v in sorted(sec.items()) if "_KEY" in n for k in re.split(r"[\s,]+", v) if k]
if not keys:
    raise SystemExit("Tidak ada key AI (GROQ/GEMINI/OPENROUTER) di .env.")

print(f"Urutan provider: {sec.get('LLM_ORDER', 'groq,gemini,openrouter (bawaan)')}")
print(f"Ditemukan {len(keys)} key:")
for n, k in keys:
    print(f"  {n} (...{k[-4:]}): {cek(n.split('_')[0], k)}")
for n in sorted(x for x in sec if "MODEL" in x):
    print(f"  {n} = {sec[n]}")

LINK = "https://supabase.com/dashboard/account/tokens"
print(f"\nBuat access token di: {LINK}  (Generate new token, salin, lalu tempel di sini)")
webbrowser.open(LINK)
for coba in range(3):
    tok = getpass.getpass("Supabase access token (sbp_...): ").strip()
    auth = {"Authorization": "Bearer " + tok}
    try:
        lama = {s["name"] for s in req(API, headers=auth) or []}
        break
    except urllib.error.HTTPError as e:
        if e.code != 401 or coba == 2:
            raise SystemExit(f"Gagal ({e.code}): {e.read().decode()[:200]}")
        print("Token ditolak. Pastikan disalin utuh (diawali sbp_), lalu tempel lagi.")
try:
    req(API, "POST", auth, [{"name": k, "value": v} for k, v in sec.items()])
    hapus = sorted(n for n in lama if NAME.match(n) and n not in sec)
    if hapus:
        req(API, "DELETE", auth, hapus)
    baru = {s["name"] for s in req(API, headers=auth) or []}
    assert all(k in baru for k in sec), "Secret belum muncul di Supabase"
    print(f"OK: {len(sec)} secret terkirim ke Supabase." + (f" Dihapus: {', '.join(hapus)}." if hapus else ""))
except urllib.error.HTTPError as e:
    raise SystemExit(f"Gagal ({e.code}): {e.read().decode()[:200]}")
