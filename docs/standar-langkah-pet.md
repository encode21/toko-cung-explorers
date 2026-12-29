# Standar jalan dan lari pet berkaki empat

Gunakan panduan ini saat membuat pet berkaki empat atau mengubah gerak langkahnya. Terapkan pada setiap tahap usia yang berjalan dengan empat kaki, baik saat mengikuti pemain maupun saat ditunggangi. Periksa gerak di dunia game setelah skala, kecepatan, dan posisi pemain diterapkan.

## Sembilan langkah dari video referensi

Video acuan memperlihatkan perbaikan animasi lari serigala. Bandingkan contoh setelah perbaikan pada detik 3–4 dengan perbandingan akhir pada detik 33–36. Gunakan waktu di bawah untuk meninjau prosesnya. Angka sudut dan durasi di video berlaku untuk serigala contoh. Sesuaikan dengan anatomi, usia, dan kecepatan pet.

| Tahap | Detik | Yang dikerjakan |
| --- | --- | --- |
| 1. Amati langkah | 8–11 | Tentukan arah, kecepatan, panjang satu siklus, urutan sentuh, dan batas sendi. Tandai saat setiap kaki menahan beban. |
| 2. Gambar kerangka | 11–12 | Dari tampak samping, tandai bahu, siku, pergelangan depan, pinggul, lutut, pergelangan belakang, dan ujung telapak. |
| 3. Petakan otot | 13–14 | Tandai volume bahu, dada, paha, dan betis yang menggerakkan tiap ruas. Periksa siluet saat kaki menekuk dan melurus. |
| 4. Posisikan sendi | 14–17 | Cocokkan pusat putaran tulang dengan sketsa. Periksa arah tekuk dan panjang ruas dari samping dan belakang. |
| 5. Periksa perubahan bentuk | 18–19 | Saat menolak, paha memanjang dan bahu menerima beban. Atur bobot kulit agar sambungan tetap utuh saat tubuh merendah dan memanjang. |
| 6. Bandingkan 12 pose | 19–22 | Bagi satu siklus menjadi 12 bagian. Ukur sudut pergelangan belakang pada tiap pose. Contoh serigala bergerak sekitar 91°–146°. Periksa bila sendi berbalik atau berhenti lurus. |
| 7. Gerakkan seluruh tubuh | 23–26 | Dorong tanah lewat jari kaki. Lenturkan punggung saat kaki berkumpul dan panjangkan saat melesat. Biarkan pangkal ekor mengikuti pinggul, lalu ujungnya menyusul. |
| 8. Cari sentakan | 27–30 | Putar lambat dan bandingkan perubahan sudut antarbingkai, termasuk sambungan akhir ke awal. Contoh lonjakan di video turun dari 56° ke 15°. Periksa juga ketika arah atau kecepatan berubah. |
| 9. Sesuaikan tempo | 31–36 | Bandingkan pada kecepatan pemutaran normal. Video memperlihatkan siklus 0,53 detik yang terasa tergesa lalu 0,80 detik yang lebih tenang. Tentukan tempo dari ukuran dan jarak tempuh pet. |

## Urutan pijakan

Hitung satu siklus dari saat satu kaki menyentuh tanah sampai kaki itu menyentuh tanah lagi. Gunakan kiri dan kanan dari sudut pandang pet. Cerminkan urutannya bila kaki pemimpin berganti.

| Gerak | Contoh urutan | Yang terlihat |
| --- | --- | --- |
| Jalan | Belakang kiri → depan kiri → belakang kanan → depan kanan | Empat ketukan terpisah. Selalu ada kaki yang menyangga tubuh. Bahu dan pinggul berputar berlawanan. |
| Lari kecil dengan pasangan diagonal | Depan kiri bersama belakang kanan → depan kanan bersama belakang kiri | Berat badan berpindah antardiagonal. Pilih pola ini bila cocok untuk spesiesnya. |
| Lari cepat | Belakang kiri → belakang kanan → depan kiri → depan kanan | Kaki belakang menolak, kaki depan menerima beban. Kiri dan kanan punya jeda yang tampak jelas. Semua kaki bisa lepas sebentar saat melesat. |

Untuk setiap kaki, urutkan **sentuh → tumpu → tolak → ayun**. Ratakan telapak menjelang sentuh. Selama menumpu, telapak tetap di titik yang sama di lantai. Saat menolak, angkat tumit lalu ujung jari. Tekuk kaki saat ayun agar jari melewati tanah dan telapak lain. Pertahankan pandangan ke depan saat kepala mengikuti naik turunnya bahu.

## Penerapan di game

- Ambil kecepatan dari perpindahan aktual pet di [model.ts](../src/game/pets/model.ts). Untuk rig berskala seragam, kecepatan lokal sama dengan kecepatan dunia dibagi skala. Panjang siklus sama dengan kecepatan lokal dikali durasi siklus.
- Pakai satu fase waktu untuk seluruh tubuh. Untuk rig prosedural, ikuti [GroundGait](../src/game/pets/gait.ts) dan [pengendali telapak](../src/game/pets/paw.ts). Untuk model GLB, selaraskan waktu klip dan [koreksi pijakan](../src/game/pets/skinned-assets.ts). Saat berganti tempo, baurkan bobot gerak dan koreksi kaki pada fase yang sama.
- Saat tubuh maju lurus, geser telapak ke belakang sejauh perpindahan tubuh selama menumpu. Saat berbelok, periksa juga pergeseran samping terhadap garis lantai. Bila kaki pendek mencapai batas, lepaskan tumpuan lebih awal dan beri waktu untuk mengayun kembali.
- Pertahankan fase saat jarak kamera berubah. Uji pelana dan kaki bersama ketika pet dapat ditunggangi. Untuk pet bersayap, lepaskan pijakan ketika lepas landas dan siapkan telapak sebelum mendarat.

**Contoh Naga Biru.** Remaja dan Dewasa memakai [klip lari yang diatur ulang](../src/game/pets/dragon-gallop.ts). Klip sumber memiliki 16 interval. Kaki pemimpin maju satu interval dan pasangannya mundur satu interval. Jeda kiri dan kanan menjadi sekitar 18,4% siklus. Posisi bahu dan pinggul diperhitungkan agar telapak yang menumpu tidak ikut terseret. Bila mengekspor ulang model, cocokkan waktu keyframe dan urutan tulang dengan klip baru.

Bayi dan Junior Naga Biru serta Celestial Dragon masih memakai dua kaki belakang. Pertahankan tangan terangkat, tumpuan kiri dan kanan terpisah setengah siklus, dan pantulan rendah ketika mengejar. Aturan ini khusus tahap yang berjalan tegak.

## Pemeriksaan sebelum pet dipakai

- [ ] Tinjau tiap usia dalam landscape dari samping, belakang, dan serong di atas lantai bergaris. Bandingkan kecepatan normal dan gerak lambat. Sertakan satu putaran berisi 12 pose.
- [ ] Mulai dari diam, jalan pelan 1,2 m/s, ikuti pemain 3,6 m/s, lari 7,4 m/s, kejar hingga 9 m/s, belok, lalu berhenti. Ulangi pada 30 dan 60 FPS.
- [ ] Catat urutan kontak keempat telapak selama beberapa siklus. Periksa titik tumpu dalam koordinat dunia, jarak antarkaki, arah lutut, kelancaran ujung ekor, dan perubahan sudut di batas siklus.
- [ ] Uji jarak kamera dekat, sedang, dan jauh. Untuk model bertingkat detail, coba 3, 14, dan 40 meter. Periksa juga pet pemain lain dan peralihan ke trik, duduk, atau terbang bila didukung.
- [ ] Tambahkan tes untuk jenis pet baru. Untuk tumpuan yang lebih singkat dari satu frame layar, ukur dengan langkah waktu yang lebih kecil dan pastikan setiap kaki benar-benar menyentuh tanah.

Jalankan dari direktori proyek game dan sertakan tes khusus spesies yang ditambahkan.

```sh
node --import tsx --test tests/pet-gait.test.mjs tests/pet-follow.test.mjs tests/pet-hooves.test.mjs tests/pet-dragon.test.mjs tests/pets.test.mjs
```

Lihat [panduan gerak pet](gerak-pet.md) untuk contoh rig, trik, dan kontrol tunggangan.
