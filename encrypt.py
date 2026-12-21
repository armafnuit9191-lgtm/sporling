"""Kunci game.html dengan password -> index.html (yang diunggah).

Jalankan:  python encrypt.py
Password diketik di terminal (tidak terlihat). game.html tidak pernah diunggah.
"""
import base64, getpass, os, sys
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
  const html=new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:b(I)},key,b(D)));
  document.open();document.write(html);document.close();
 }catch(_){m.textContent=crypto.subtle?"Password salah.":"Halaman harus dibuka lewat https.";b_.disabled=false;p.select();}};
const b_=document.getElementById("b");
</script></body></html>
"""

if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    src = open(os.path.join(here, "game.html"), "rb").read()
    pw = os.environ.get("SPORLING_PW") or ask()  # env hanya untuk uji
    salt, iv = os.urandom(16), os.urandom(12)
    data = AESGCM(key_for(pw, salt)).encrypt(iv, src, None)
    # cek: hasil enkripsi harus bisa dibuka lagi persis sama
    assert AESGCM(key_for(pw, salt)).decrypt(iv, data, None) == src
    e = lambda x: base64.b64encode(x).decode()
    out = (PAGE.replace("__SALT__", e(salt)).replace("__IV__", e(iv))
           .replace("__ITER__", str(ITER)).replace("__DATA__", e(data)))
    dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "index.html")
    open(dst, "w", encoding="utf-8", newline="\n").write(out)
    print(f"OK: {dst} terkunci ({len(out)//1024} KB).")
