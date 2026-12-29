# Celestial Dragon di dunia game

Efek kosmetik berjalan di klien. Tidak ada perubahan pada ID, level, kepemilikan, tabrakan, kontrol, jaringan, target follow, tinggi terbang atau hadiah. Pemain lain bisa melihat aksi yang dipilih klien mereka sendiri. Waktu mulai aksi khusus antarperangkat bisa berbeda. Game tidak menyediakan event sosial bertanda waktu untuk kedua aksi ini.

## Melihat dan menguji

Jalankan `npm run dev` dan buka game dalam tampilan landscape. Panggil Celestial Dragon Remaja atau Dewasa di tempat datar dan lapang. Tetap dekat dengan pemilik, tanpa kendaraan, trik, atau interaksi lain. Biarkan keduanya diam. Setelah satu detik stabil, jadwal memilih waktu tunggu sekali per aksi. Blessing pertama dijadwalkan setelah 60–85 detik dan Awakening setelah 90–120 detik. Animasi yang sedang berjalan, waktu tenang dan ketersediaan ruang bisa menunda giliran.

Di Pengaturan Game, sakelar **Efek Celestial Dragon pemain lain** hanya mengubah pet pemain lain. Pilihan disimpan per perangkat. Kualitas mengikuti pengatur grafis adaptif game. Mode pengurangan gerak perangkat mematikan levitasi, debu, jejak panjang, dan kilau cepat. Profil hemat daya membatasi anggaran ke Low.

Konsol pengembangan menyediakan kontrol berikut saat komponen `Pets` aktif. Jalankan satu pemicu setiap kali, setelah pet terlihat dan sudah berhenti. Objek kontrol dilepas saat meninggalkan adegan dan tidak diekspos oleh build produksi.

```js
const fx = window.celestialVfx
fx.enabled = true
fx.tier = 0
fx.hour = 21
fx.rain = 0
fx.delayRate = 1
fx.trigger("awakening")
console.table(fx.stats)
```

- Gunakan `tier` 0, 1 atau 2 untuk Low, Medium atau High. Nilai `null` memulihkan pengaturan game. Setel `hour` 0–24 dan `rain` 0–1 untuk menguji cahaya pada naga. Nilai `null` memakai waktu serta cuaca dunia. Kontrol itu tidak mengubah cuaca dunia.
- Gunakan `enabled = false` untuk pembanding tanpa VFX. Gunakan `delayRate = 10` untuk mempercepat waktu tunggu idle. Durasi gerak dan jeda keamanan tetap memakai detik simulasi.
- `trigger` menerima `look`, `stretch`, `affection`, `levitate`, `stars`, `awakening`, `blessing`, `pet`, `feed`, `sleep`, `summon`, `dismiss`, `level`, `jump`, `land`, atau `swim`. Pemicu aktivitas memperlihatkan efek tanpa memberi hadiah, membeli, menghapus atau menaikkan level pet.
- Setel `fx.activity` ke `"walk"`, `"run"`, `"fly"`, `"hover"` atau `"swim"` untuk melihat emisi terkait, lalu kembalikan ke `null`. Gunakan kontrol permainan biasa untuk menguji lintasan fisik saat berjalan atau terbang.
- `stats` memuat jumlah naga yang masuk jangkauan, jumlah penerima efek termasuk sisa yang memudar, aksi khusus aktif, pemakaian sprite dan kapasitas, segmen pita, jumlah panggilan gambar tambahan, aksi lokal, fase dalam detik, dan waktu frame terakhir dalam milidetik.
- Untuk menguji interupsi, mulai Awakening lalu gerakkan avatar pada detik 0,5, 3,5, 5,5 dan 7,5 dalam percobaan terpisah. Ketika mencoba Blessing, keluar dari jangkauan, masuk kendaraan, atau pindah tempat. Periksa supaya mahkota tidak tertinggal di posisi avatar lama.

## Aset dan gerak

| Bagian | Sumber dan penerapan |
|---|---|
| GLB | `public/assets/pets/celestial` memuat empat LOD bersama untuk Remaja dan Dewasa. Subfolder `0` dan `1` masing-masing memuat empat LOD kecil. Semua memakai kulit berbobot. Tidak diperlukan morph target baru. |
| Gerakan dasar | Remaja dan Dewasa memakai Idle, Walk, Run, Rest, Roar, Jump, TakeOff, Land, Hover, Fly dan Glide. Pose bentangan diambil dari Hover. Napas Idle disesuaikan menjadi empat detik. Kelopak memakai pose tertutup dari klip yang ada. |
| Gerakan tambahan | `celestial-pose.ts` menyimpan kurva waktu yang bisa disunting. Pulihkan pose frame sebelumnya, jalankan mixer, lalu koreksi telapak dan terapkan gerakan tambahan sekali. Levitasi hanya mengubah pivot visual. `Mount` tetap mengikuti pelana. |
| Wajah dan aksesori | Head, Jaw, EyeL/R, LidL/R, Neck, Throat, Chest, Halo, PearlL/R, ChimeL/R dan WingCharmL/R mengikuti rig. Bandul memakai gerakan bawaan. Kilau bergerak di lintasan orbit tanpa memutar bintang tegak. Kristal memakai posisi terkalibrasi pada Head dan Chest. |
| Sayap, ekor, kaki | WingL/R, WingArmL/R, WingTipL/R, FanL/R, Tail7 serta ForePaw dan HindPaw kiri dan kanan menggerakkan detail lokal. Titik jejak memakai pose sendi dan bidang kontak dari Rapier. Jejak kaki mati saat berlari. |
| Bahan | Pearl, Regalia, Iris, Plumage, Orbital dan Pinion memakai peta emisi yang ada. Faktor emisi dan kekasaran dipisahkan per pet terpilih. Tekstur tetap bersama. Detail galaksi memakai kilau pada bulu dan atlas bawaan. |
| Bayi dan Junior | Model dua kaki memakai satu atlas, Tail6, mata dan klip khusus dari rig anak naga. Cahaya kecil dipasang pada safir dahi. Tidak ada halo atau permata dada tiruan. Aksi besar empat kaki hanya untuk Remaja dan Dewasa. |
| Pemilik | Head dan Socket_headwear mengarahkan mahkota. RightWrist_skin, RightHand atau RightWrist menjadi acuan arah saat tangan tersedia. Naga membungkuk tanpa memaksa emote, mengubah pose avatar, atau menjamin kontak hidung persis di telapak. |

## Batas dan penghematan

`celestial-config.ts` memuat palet, jarak, jadwal, skala dan koordinat titik tempel. `celestial-idle.ts` menyimpan satu aksi dan satu jam per naga. `celestial-scene.ts` mengutamakan pet lokal yang terlihat lalu interaksi dan jarak. `celestial-world.ts` membaca kualitas, lokasi, waktu, cuaca, avatar dan permukaan. `celestial-sockets.ts` mengikat titik ke tulang dengan inverse bind. `celestial-effects.ts`, `celestial-batch.ts` dan `celestial-atlas.ts` menangani efek dari seluruh pet dalam satu mesh dan satu atlas 512 × 512.

| Profil | Pet | Aksi langka | Sprite | Segmen pita | Pembaruan kosmetik | Panggilan gambar |
|---|---:|---:|---:|---:|---:|---:|
| Low | 1 | 1 | 12 | 0 | 15 Hz | 0–1 |
| Medium | 3 | 1 | 32 | 12 | 24 Hz | 0–1 |
| High | 5 | 2 | 64 | 32 | 30 Hz | 0–1 |

Waktu pose dan posisi gambar mengikuti frame. Pembuatan jejak, serpihan, kontak dan penyesuaian material mengikuti anggaran kosmetik. Pada Low, sayap memakai kilau pendek, mahkota dan rasi menjadi satu gambar. Tidak ada lampu, pemrosesan layar penuh atau target render tambahan. Jangkauan dekat 8 m dan jauh 18 m memakai histeresis 15%.

Sumber `store.ts` menandai elusan, makanan dan kenaikan level setelah respons sukses dengan perubahan bond. Tidak ada mode berenang pet yang aktif bersama avatar. Efek riak hanya memakai garis air yang tersedia ketika pet masih terlihat atau simulasi pengembangan. Rune dihilangkan pada permukaan tak valid. Gerak vertikal diganti versi ringkas dekat penghalang.

## Pemeriksaan otomatis

```sh
node --import tsx --test tests/pet-*.test.mjs tests/pets.test.mjs tests/home-pet-furniture.test.mjs
node_modules/.bin/tsc --noEmit
npm run build
```

Pengujian mencakup jadwal tiga menit dengan beberapa seed, pembatalan pada empat fase, pemeriksaan sendi GLB, lereng dan tepian Rapier, pergantian map, batas 1/5/10/20 naga serta 50 siklus membuat dan melepaskan sumber daya. Simulasi dua pemilik dalam satu klien tidak membuktikan keserentakan lintas perangkat.

## Status implementasi lokal

| Kelompok | Status | Catatan |
|---|---|---|
| Napas, kedip, pandangan, regang sayap, manja, levitasi, panggil bintang dan tidur | Terpasang | Hanya satu gestur pada satu waktu. Aktivitas pemain membatalkan gestur. |
| Divine Awakening dan Celestial Blessing | Terpasang | Masing-masing 8 dan 5 detik. Gerak tambahan memakai tulang yang ada. Posisi tangan menjadi arah menunduk jika bebas. Belum ada klip avatar khusus untuk menyentuh hidung naga. |
| Halo, galaksi, permata, perhiasan, kilau dan cuaca | Versi ringan | Kilau orbit dan kilau bulu mengikuti soket, tanpa tekstur bergerak seluas sayap. Bandul mengikuti animasi GLB. Bayangan kontak lembut di Medium dan High memudar saat naga naik tanpa menambah peta bayangan. |
| Jalan, lari, lompat, lepas landas, terbang, melayang dan mendarat | Terpasang | Jejak muncul pada lantai valid. Pita hanya di Medium dan High. Posisi pelana dan kecepatan terbang mengikuti game. |
| Makan, elus, naik level, panggil dan simpan | Terpasang | Memakai perubahan data setelah aksi berhasil serta siklus hidup objek. Kilau setelah disimpan bisa dilewati jika slot penuh. |
| Berenang | Terbatas | Pet disembunyikan ketika avatar berenang. Tersedia pemicu riak dan pengambilan sampel air, tanpa klip renang atau mode pendamping berenang baru. |
| Multiplayer | Lokal | Tidak menambah pesan jaringan. Efek sosial tidak punya ID dan waktu mulai bersama dari server. Pengujian dua perangkat belum dilakukan. |

Berkas yang berubah mencakup `src/game/pets/{Pets.tsx,PetMount.tsx,cat-rig.ts,celestial.ts,store.ts}`, sembilan modul `celestial-{atlas,batch,config,effects,idle,pose,scene,sockets,world}.ts` dalam direktori yang sama, `src/state/game-settings.ts`, `src/ui/game-ui/GameSettingsPanel.tsx`, `tests/pet-celestial-{batch,idle,pose,scene,world}.test.mjs`, panduan ini dan `docs/catatan-rilis.md`. GLB lama tetap dipakai.

## Pengukuran A/B lokal, 29 Desember 2026

Simulasi desktop di macOS, Apple M1 Pro melalui ANGLE Metal, Chrome headless 159.0.8154.113. Resolusi 844 × 390, profil Low, 30 FPS. Satu GLB Dewasa dan satu avatar Explorer dengan kamera, lintasan, pencahayaan serta latar uji yang sama. Pengukuran memakai renderer Three.js dan komponen efek game pada adegan terisolasi dengan data permukaan simulasi. Angka ini tidak mencakup seluruh kota, fisika, jaringan atau Plaza ramai. B mencakup dua Awakening, dua Blessing dan fase jalan. Pemanasan 15 detik diikuti 60 detik pencatatan untuk masing-masing kondisi.

| Metrik | A · GLB dan gerak dasar | B · dengan VFX |
|---|---:|---:|
| Frame terukur | 1.800 | 1.800 |
| Interval frame game, median / p95 (ms) | 33,3 / 33,4 | 33,3 / 33,4 |
| Interval aktual callback, median / p95 (ms) | 33,3 / 34,4 | 33,3 / 34,3 |
| Waktu JS hingga pengiriman gambar, median / p95 (ms) | 3,0 / 4,6 | 1,9 / 4,5 |
| Puncak panggilan gambar total / khusus VFX | 69 / 0 | 70 / 1 |
| Puncak sprite / segmen pita | 0 / 0 | 7 / 0 |
| Puncak heap JS halaman (MiB) | 39,8 | 48,3 |

Pada percobaan awal, pembatas FPS di skrip memakai waktu saat callback dijalankan. P95 interval aktual tercatat 34,2 ms untuk A dan 48,1 ms untuk B. Untuk pengukuran tabel, pembatas FPS memakai timestamp dari requestAnimationFrame seperti WorldCanvas. Urutan dibalik menjadi B lalu A dan interval callback dicatat terpisah. Lonjakan awal tidak terulang. Tidak ada perubahan pada pembatas FPS dalam game. P95 aktual kedua kondisi sedikit di atas 33,3 ms. Selisih p95 di bawah 2 ms dalam pengulangan ini tidak membuktikan peningkatan kecepatan.

Heap mencakup seluruh halaman dan dipengaruhi oleh pembersihan memori browser. Waktu JS tidak mengukur penyelesaian GPU. Belum ada pengujian di ponsel fisik, profil 60 FPS, pengukuran waktu GPU terpisah, atau rekaman sesi multiplayer langsung.
