"""Kunci game.html dengan password -> index.html (yang diunggah).

Jalankan:  python encrypt.py
Password dibaca dari .pw (jika ada), atau diketik di terminal (tidak terlihat).
Simpan password sekali:  python encrypt.py --simpan
game.html dan .pw tidak pernah diunggah.
"""
import base64, getpass, gzip, os, re, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

ITER = 600_000  # PBKDF2-SHA256, sama dengan di halaman


def key_for(pw: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(hashes.SHA256(), 32, salt, ITER).derive(pw.encode())


def ask() -> str:
    pw = getpass.getpass("Password baru: ")
    if len(pw) < 8:
        sys.exit("Password minimal 8 karakter.")
    if getpass.getpass("Ulangi password: ") != pw:
        sys.exit("Password tidak sama.")
    return pw


def opens(pw: str, path: str) -> bool:
    """Apakah pw membuka index.html yang sudah ada? (cegah salah ketik saat menyimpan)"""
    try:
        s, i, d = re.search(r'const S="([^"]+)",I="([^"]+)",N=\d+,D="([^"]+)"',
                            open(path, encoding="utf-8").read()).groups()
        b = base64.b64decode
        AESGCM(key_for(pw, b(s))).decrypt(b(i), b(d), None)
        return True
    except Exception:
        return False


PAGE = """<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sporling</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1b1f2a;color:#e8e4d8;font:16px system-ui,sans-serif}
form{display:grid;gap:12px;width:min(300px,86vw);padding:28px;background:#262c3a;border:3px solid #3d4559;border-radius:6px}
h1{margin:0 0 4px;font-size:22px;letter-spacing:1px}
input,button{font:inherit;padding:10px 12px;border-radius:4px;border:2px solid #4a5470}
input{background:#1b1f2a;color:inherit}
button{background:#7bbf5a;color:#14210d;border-color:#7bbf5a;font-weight:700;cursor:pointer}
button:disabled{opacity:.6;cursor:wait}
input:focus-visible,button:focus-visible{outline:3px solid #f2c94c;outline-offset:2px}
#m{min-height:1.3em;margin:0;color:#f28b82;font-size:14px}
</style></head><body>
<form id="f"><h1>&#127793; Sporling</h1>
<label for="p">Masukkan password</label>
<input id="p" type="password" autocomplete="current-password" required autofocus>
<button id="b">Masuk</button><p id="m" role="status" aria-live="polite"></p></form>
<script>
const S="__SALT__",I="__IV__",N=__ITER__,D="__DATA__";
const b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
f.onsubmit=async e=>{e.preventDefault();b_.disabled=true;m.textContent="Membuka\\u2026";
 try{const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(p.value),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b(S),iterations:N,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["decrypt"]);
  const z=await crypto.subtle.decrypt({name:"AES-GCM",iv:b(I)},key,b(D));
  const html=await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  document.open();document.write(html);document.close();
 }catch(_){m.textContent=!crypto.subtle?"Halaman harus dibuka lewat https.":self.DecompressionStream?"Password salah.":"Browser ini terlalu lama. Perbarui dulu, lalu coba lagi.";b_.disabled=false;p.select();}};
const b_=document.getElementById("b");
</script></body></html>
"""

if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    pwf, idx = os.path.join(here, ".pw"), os.path.join(here, "index.html")
    if "--simpan" in sys.argv:
        pw = getpass.getpass("Password game (yang sekarang dipakai): ")
        if os.path.exists(idx) and not opens(pw, idx):
            sys.exit("Password ini tidak membuka index.html yang sekarang. Tidak disimpan.")
        open(pwf, "w", encoding="utf-8", newline="").write(pw)
        sys.exit("OK: password disimpan di .pw. Berikutnya cukup: python encrypt.py")
    src = open(os.path.join(here, "game.html"), "rb").read()
    saved = open(pwf, encoding="utf-8").read().rstrip("\r\n") if os.path.exists(pwf) else ""
    pw = os.environ.get("SPORLING_PW") or saved or ask()  # env hanya untuk uji
    salt, iv = os.urandom(16), os.urandom(12)
    # dikompres sebelum dikunci: hasil enkripsi tidak bisa dikompres lagi oleh server
    data = AESGCM(key_for(pw, salt)).encrypt(iv, gzip.compress(src, 9), None)
    # cek: hasil enkripsi harus bisa dibuka lagi persis sama
    assert gzip.decompress(AESGCM(key_for(pw, salt)).decrypt(iv, data, None)) == src
    e = lambda x: base64.b64encode(x).decode()
    out = (PAGE.replace("__SALT__", e(salt)).replace("__IV__", e(iv))
           .replace("__ITER__", str(ITER)).replace("__DATA__", e(data)))
    dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "index.html")
    open(dst, "w", encoding="utf-8", newline="\n").write(out)
    print(f"OK: {dst} terkunci ({len(out)//1024} KB).")
