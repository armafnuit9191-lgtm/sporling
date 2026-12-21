---
title: Sporling
emoji: 🌱
colorFrom: green
colorTo: yellow
sdk: static
pinned: false
short_description: Game koloni pixel virtual-pet di browser
---

# Sporling

Game koloni pixel virtual-pet. Satu file statis (`index.html`), berjalan sepenuhnya di browser pemain.
Halaman depan dilindungi password.

## Data dan AI

- Tanpa login, simpanan game hanya ada di browser (localStorage).
- Login email bersifat opsional. Bila masuk, email dan simpanan game disimpan di Supabase.
- Fitur AI (dewan kota, chat, koran) hanya aktif setelah login. Ringkasan kota dan teks chat dikirim ke
  penyedia AI (Groq, Google Gemini, atau OpenRouter). Jangan menulis data pribadi di chat.
- Tulisan buatan AI adalah bagian dari cerita game dan bisa keliru.
- Game tidak memakai komputasi Hugging Face, tidak menambang kripto, dan berhenti saat tab disembunyikan.
