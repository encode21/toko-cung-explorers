# Audit tubuh sebelum memasang pakaian

Audit ini mengukur tubuh dewasa reguler dari dua rig produksi pada salinan terpisah. Kamera ortografis, arah cahaya dan skala sama di setiap pasangan gambar. Gambar menunjukkan mesh kontrol sebelum penutupan kulit di bawah pakaian. Panel atas menampilkan T-Pose dari depan, panel kedua dari serong belakang dan panel bawah saat lengan turun.

## Cowok

![Bahu cowok sebelum dan sesudah](Badan-Cowok.png)

Pada T-Pose, **30 dari 240** ruas mesh antara pangkal bahu dan lengan mengarah kembali ke badan. Titik terburuk mundur 20,37 mm. Setelah koreksi, seluruh ruas mengarah keluar dengan langkah minimum 20,89 mm. Bahu tidak lagi membentuk lipatan yang mengitari pangkal lengan. Di bawah lengan masih ada tekukan alami ketika mendekat ke dada.

- Skala seragam akar 1,03761 dan rantai lengan 0,09235 dalam koordinat dunia. Pusat pelvis, dada dan leher berada di X = 0. Kedua bahu berada pada Y = 1.451,34 mm dan X = ±154,31 mm. Z kiri dan kanan adalah 20,25 dan 33,60 mm. Selisih kedalaman 13,35 mm setara 4,33% bentang bahu. Perbedaan ini sudah ada dalam rig asal. Posisi sambungan mengikuti pivot masing-masing.
- Dalam pose bind, sudut lengan atas kiri/kanan terhadap sumbu lateral adalah 47,82°/47,97°, lengan bawah 29,60°/30,34°. Dalam T-Pose, X siku 355,87/−356,46 mm dan X pergelangan 597,24/−599,64 mm. Setiap sisi mempertahankan Y dan Z bahunya. Panjang lengan atas 201,56/202,15 mm dan bawah 241,38/243,18 mm. Selisih masing-masing 0,29% dan 0,74%.
- Lebar di loop panggul, pinggang, dada dan leher adalah 324,44, 273,78, 294,83 dan 101,40 mm. Bentuk di luar pangkal bahu tidak berubah. Diameter Y di lengan atas, siku, lengan bawah dan pergelangan kiri/kanan adalah 93,84/94,11, 77,57/77,99, 87,54/87,74 dan 52,24/52,54 mm. Kedalaman siku 89,79/91,44 mm berbeda 1,82% karena penampang mengikuti rotasi dua sendi asli. Titik dan bobot siku dipertahankan.

## Cewek

![Bahu cewek sebelum dan sesudah](Badan-Cewek.png)

Pada T-Pose, **25 dari 240** ruas mesh antara pangkal bahu dan lengan mengarah kembali ke badan. Titik terburuk mundur 15,86 mm. Setelah koreksi, seluruh ruas mengarah keluar dengan langkah minimum 18,66 mm. Tonjolan bersudut di bawah bahu berkurang. Gambar lengan turun memperlihatkan batas lengan dan sisi badan tanpa tambahan volume.

- Skala seragam akar dan rantai lengan 1,13119. Pusat pelvis, dada dan leher berada di X = 0. Posisi bahu X = ±121,75 mm, Y = 1.498,90/1.498,89 mm dan Z = −67,09 mm. Selisih kedalaman di bawah 0,01 mm atau 0,005% bentang bahu.
- Dalam pose bind, sudut lengan atas dan bawah terhadap sumbu lateral sekitar 0,46° pada kedua sisi. Dalam T-Pose, X siku 349,02/−349,02 mm dan X pergelangan 591,34/−591,35 mm. Y dan Z mengikuti bahu masing-masing. Panjang lengan atas 227,27/227,26 mm dan bawah 242,33/242,33 mm. Selisih di bawah 0,01%.
- Lebar di loop panggul, pinggang, dada dan leher adalah 352,06, 250,94, 258,73 dan 87,04 mm. Diameter Y lengan atas, siku, lengan bawah dan pergelangan kiri/kanan adalah 85,66/86,03, 64,42/64,73, 72,14/72,46 dan 43,81/43,98 mm. Kedalaman siku 79,31 mm di kedua sisi. Profil pinggang dan leher tetap.

## Metode dan batas pengukuran

Arah +Y ke atas, +Z ke depan dan +X ke kiri karakter. Bidang cermin melalui X = 0. Angka memakai milimeter sesudah skala dunia, dengan pembulatan. Lebar badan dihitung pada deret 64, 192, 352 dan 566, masing-masing 32 titik. Penampang lengan diambil dari deret 825, 897, 969 dan 1089, masing-masing 24 titik. Diameter adalah selisih maksimum dan minimum pada sumbu yang diuji. Sudut 3D ke sumbu ±X di T-Pose kurang dari 0,001° untuk seluruh ruas, sekitar 90° terhadap garis vertikal tubuh. Kedua telapak menghadap ke bawah. Rantai penggerak lengan memiliki skala positif dan seragam.

Generator menerjemahkan dua bentuk sumber Blender ke ruang bind. Pada peralihan dari bahu pose A ke lengan relaks, loop terakhir sebelumnya lewat melampaui awal lengan. Koreksi di `scripts/build-player-body.mjs` meratakan jarak empat loop perantara dalam kerangka lengan horizontal sementara, mempertahankan dua batas, lalu kembali melalui invers transformasi berbobot semula. Hanya posisi 192 dari 4.284 titik per tubuh berubah. Urutan, 4.282 quad, bobot, label tinggi serta 4.092 titik lainnya identik. Penyebab gelombang pada kain diperiksa terpisah karena kain memiliki mesh dan bobot sendiri.

Dalam pemakaian, hanya Forest dan Oasis membuka sebagian dari deret tersebut. Di Oasis, klip kulit diperpanjang satu loop ke dalam kerung di balik kedua gelang. Biaya tambahan 48 titik dan 96 segitiga hanya pada Oasis dalam panggilan gambar yang sama. Perubahan bentuk bahu dihitung saat membangun aset. Tidak ada simulasi baru di setiap frame.

Ulangi dari akar proyek dengan Blender di PATH atau isi variabel `BLENDER` dengan lokasi program.

```sh
node scripts/build-player-body.mjs
node --import tsx --test tests/trial-body.test.mjs
```

Tes memuat salinan baru untuk masing-masing rig dan memeriksa setiap ruas, skala induk, orientasi telapak, ketebalan dan kestabilan matriks bind. Urutan T-Pose → turun → siku menekuk → T-Pose mengembalikan setiap titik ke koordinat awal dalam toleransi 0,001 mm. Dua tes gagal pada aset awal di titik 1469 dan lulus setelah koreksi. Syarat ruas selalu maju berlaku saat T-Pose. Di pose turun, kulit ketiak perlu melipat.
