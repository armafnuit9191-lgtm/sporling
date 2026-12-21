"""Daftarkan alamat game di Supabase supaya link masuk dari email kembali ke game.

Jalankan:  python supabase_auth.py
Tempel access token (sbp_...) dari supabase.com/dashboard/account/tokens saat diminta.
Token tidak disimpan di mana pun. Hapus tokennya di dashboard setelah selesai.
"""
import getpass, json, urllib.request, urllib.error

REF = "sdywnyrwppevdmfeemcu"
URL = f"https://api.supabase.com/v1/projects/{REF}/config/auth"
GH = "https://armafnuit9191-lgtm.github.io/sporling/"
HF = "https://armaf27-sporling.static.hf.space/"
WANT = {"site_url": GH, "uri_allow_list": ",".join([GH, GH + "**", HF, HF + "**"])}

tok = getpass.getpass("Supabase access token (sbp_...): ").strip()


def call(method, body=None):
    req = urllib.request.Request(URL, method=method,
                                 data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + tok,
                                          "Content-Type": "application/json",
                                          "User-Agent": "sporling-setup"})
    with urllib.request.urlopen(req) as r:
        return json.load(r)


try:
    call("PATCH", WANT)
    cek = call("GET")
    assert cek.get("site_url") == GH and all(u in (cek.get("uri_allow_list") or "") for u in (GH, HF))
    print("OK: alamat GitHub Pages dan Hugging Face sudah terdaftar untuk link masuk.")
except urllib.error.HTTPError as e:
    raise SystemExit(f"Gagal ({e.code}): {e.read().decode()[:200]}")
