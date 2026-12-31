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
Latarnya Semarang tempo dulu.

## Kota maket 3D

Kota ditampilkan sebagai maket Semarang tempo dulu di atas meja kayu: bayangan matahari yang bergerak, lampu malam,
pantulan air, hujan dan salju yang menempel di atap. Mesinnya sama dengan dungeon, tanpa pustaka dan tanpa unduhan
tambahan. Tombol "Kota" mengganti 3D ke peta 2D, dan "Grafik: Ringan" menurunkan beban 3D. Tanpa WebGL2, kota tampil 2D.

## Dungeon Lawang Sewu

Ketuk Lawang Sewu di peta untuk masuk. Warga dewasa bisa direkrut menjadi pemburu. Pemain memasang hadiah,
lalu mereka sendiri yang memutuskan mau berangkat atau tidak. Peralatan dari Pasar hanya berlaku di dalam dungeon.

Gobang tiap ekspedisi, termasuk peti harta bos, dibelah dua: 50% rata ke pemburu yang ikut, 50% ke kas kota. Hadiah dari
pemain seluruhnya untuk pemburu yang masih berdiri. Mereka menabung, lalu belanja sendiri di Pasar. Jika pemain
membelikan, tabungan pemburu dipakai dulu dan kas hanya membayar kekurangannya.

Setiap ekspedisi melewati 4 sampai 6 ruang dengan jalur yang berbeda-beda. Ada 14 jenis ruang: pertarungan biasa,
kawanan, juara, lorong gelap, peti, jebakan, sendang, arsip, sel, altar, rel hantu, warung jamu, penjaga gerbang, dan
bos. Di antara ruang ada dua pintu. Pemain boleh memilih, dan jika didiamkan para pemburu memilih sendiri. Di ruang
khusus, mengetuk bendanya sampai lingkarannya penuh membuat hasilnya lebih baik. Keadaan tiap lantai (banjir rob, kabut,
obor padam, bulan purnama, Jumat Kliwon) berganti setiap hari permainan.

Adegan 3D-nya ditulis langsung dengan WebGL2, tanpa pustaka dan tanpa unduhan tambahan: bentuk dan tekstur dibuat
di perangkat pemain. Dungeon baru disiapkan saat pertama dibuka dan berhenti digambar saat ditutup. Tombol "Tampilan"
di dalam dungeon mengganti 3D ke 2D. Tanpa WebGL2, dungeon memakai gambar 2D.

## Data peta

Kali, rel, dan jalan berasal dari OpenStreetMap, © [kontributor OpenStreetMap](https://www.openstreetmap.org/copyright),
lisensi [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Geometrinya diambil lewat Overpass API
untuk kawasan Kota Lama Semarang, disederhanakan, lalu diskalakan 1 piksel = 5 meter dengan titik nol di
110,4222 BT dan 6,9612 LS. Gambar bangunan dibuat sendiri, dan sebagian letaknya digeser untuk permainan.

## Data dan AI

- Tanpa login, simpanan game hanya ada di browser (localStorage).
- Login email bersifat opsional. Bila masuk, email dan simpanan game disimpan di Supabase.
- Fitur AI (dewan kota, chat, koran) hanya aktif setelah login. Ringkasan kota dan teks chat dikirim ke
  penyedia AI (Groq, Google Gemini, atau OpenRouter). Jangan menulis data pribadi di chat.
- Tulisan buatan AI adalah bagian dari cerita game dan bisa keliru.
- Game tidak memakai komputasi Hugging Face, tidak menambang kripto, dan berhenti saat tab disembunyikan.
