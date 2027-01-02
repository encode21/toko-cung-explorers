# Katalog pakaian pemain

Ada **288 penampilan** termasuk pakaian awal. Pria memiliki 4 × 4 × 4 kombinasi dan 3 set (67). Wanita memiliki 6 × 6 × 6 kombinasi dan 5 set (221). Senja, Awan, Oasis dan Anak Hutan memakai potongan wanita. Gloomy bersifat UNISEX. Lihat [manifest varian](../../../src/identity/garment-variants.ts). Aksesori dan rambut dapat dipilih terpisah.

## Membaca kode

Tiga angka menunjukkan atasan, bawahan dan alas kaki secara berurutan. Misalnya, `245` memakai polo Toko Cung Starter, rok lipit Senja, dan sandal hak Awan. Kode ini hanya untuk pemeriksaan visual. ID toko, harga dan kepemilikan tetap mengikuti katalog game.

| Angka | Koleksi           | Atasan                  | Bawahan                    | Alas kaki                    |
| ----- | ----------------- | ----------------------- | -------------------------- | ---------------------------- |
| 0     | Bawaan            | `explorer-jacket`       | `jeans`                    | `boots`                      |
| 1     | Basic Casual      | `basic-casual-top`      | `basic-casual-bottom`      | `basic-casual-footwear`      |
| 2     | Toko Cung Starter | `toko-cung-starter-top` | `toko-cung-starter-bottom` | `toko-cung-starter-footwear` |
| 3     | Mampang ’65       | `mampang-65-top`        | `mampang-65-bottom`        | `mampang-65-footwear`        |
| 4     | Senja             | `senja-top`             | `senja-bottom`             | `senja-footwear`             |
| 5     | Awan              | `awan-top`              | `awan-bottom`              | `awan-footwear`              |

- `000` mempertahankan kostum bawaan dari GLB. Saat ada item satuan yang dipilih, setiap angka nol memakai potongan netral. Lembar `001` memperlihatkan atasan dan bawahan netral bersama sepatu Basic Casual.
- Paket Gloomy Teenager (`set-gloomy`), Set Oasis Fantasi (`set-oasis`) dan Set Anak Hutan (`set-forest`) memakai grup pakaian GLB lama yang dipasang ke kerangka pemain. Set Midnight Comet (`set-midnight-comet`) dan Set Bromo Sunrise (`set-bromo-sunrise`) memakai pola dan hak kepemilikan set utuh.
- Dari 238 entri [katalog lokal](../../../src/identity/wardrobe-catalog.json), [filter pemain](../../../src/identity/player-wardrobe.ts) menerima 15 potong pakaian, 5 set, 4 rambut, 8 sayap, 6 efek serta syal, tas dan kacamata Awan. Sisa entri mencakup komponen paket dan data lama. `set-oasis-dress` memakai tiga bagian yang sama dengan Oasis. `set-oasis-look` hanya berisi rambut dan ekspresi. Daftar yang terlihat di toko juga mengikuti data server dan akun.

## Memeriksa perubahan

Dari akar proyek jalankan perintah berikut. Nama berkas keluaran bersifat opsional.

```sh
node --import tsx scripts/check-outfit-catalog.mjs /tmp/katalog-outfit.json
```

Pemeriksa memuat model dan memeriksa pemetaan slot, pemulihan setelah ganti pakaian, referensi kerangka, bobot, indeks, serta 12 tekstur panel WebP. Untuk setiap penampilan, pemeriksa merentangkan lengan, menurunkannya, menekuk siku, lalu mengulang T-Pose. Pemeriksa mengambil satu sampel dari masing-masing 12 klip gerak untuk dua usia dan empat bentuk tubuh. Pengujian tambahan memakai variasi rambut untuk setiap avatar dengan pakaian yang sesuai. Totalnya 360 pemasangan dan 34.560 sampel animasi.

Saat syal dan tas dipakai, keduanya harus terpasang pada satu mesh `SharedOutfit`. Kacamata dan sayap hanya terpasang sekali saat efek visual berpindah di antara tiga tingkat kualitas. Kolom `triangles` dan `withTrim` menghitung segitiga mesh tersebut sebelum dan sesudah memasang syal serta tas. Kostum bawaan pada GLB, rambut dan aksesori terpisah berada di luar hitungan itu.

Uji lokal menyimulasikan kepemilikan item dan memeriksa kestabilan titik sampel animasi. Periksa pula render dan gerakan penuh sesuai [standar T-Pose](../../../docs/standar-outfit-t-pose.md) untuk menilai celah, benturan, motif dan kinerja. Saat menambah koleksi satuan, tambahkan kode pada akhir daftar pemeriksa dan galeri agar arti kode lama tetap konsisten.
