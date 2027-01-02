# Katalog pakaian pemain

Ada **416 penampilan** termasuk pakaian awal. Pria memiliki 4 × 4 × 4 kombinasi dan 4 set (68). Wanita memiliki 7 × 7 × 7 kombinasi dan 5 set (348). Senja, Awan, Lensa, Oasis dan Anak Hutan memakai potongan wanita. Gloomy bersifat UNISEX. Lihat [manifest varian](../../../src/identity/garment-variants.ts). Aksesori dan rambut dapat dipilih terpisah.

## Membaca kode

Tiga angka menunjukkan atasan, bawahan dan alas kaki secara berurutan. Misalnya, pada karakter wanita `245` memakai polo Toko Cung Starter, rok lipit Senja, dan sandal hak Awan. Kode ini hanya untuk pemeriksaan visual. ID toko, harga dan kepemilikan tetap mengikuti katalog game.

| Angka | Koleksi           | Atasan                  | Bawahan                    | Alas kaki                    |
| ----- | ----------------- | ----------------------- | -------------------------- | ---------------------------- |
| 0     | Netral            | `explorer-jacket`       | `jeans`                    | `boots`                      |
| 1     | Basic Casual      | `basic-casual-top`      | `basic-casual-bottom`      | `basic-casual-footwear`      |
| 2     | Toko Cung Starter | `toko-cung-starter-top` | `toko-cung-starter-bottom` | `toko-cung-starter-footwear` |
| 3     | Mampang ’65       | `mampang-65-top`        | `mampang-65-bottom`        | `mampang-65-footwear`        |
| 4     | Senja             | `senja-top`             | `senja-bottom`             | `senja-footwear`             |
| 5     | Awan              | `awan-top`              | `awan-bottom`              | `awan-footwear`              |
| 6     | Lensa             | `lensa-top`              | `lensa-bottom`             | `lensa-footwear`              |

- `000` menampilkan kaus berkerah bundar, celana dan sepatu netral pada kedua karakter. Ketiganya juga tampil saat menunggu tekstur pakaian. Setiap angka nol memakai potongan netral yang sama. Lembar `001` memperlihatkan atasan dan bawahan netral bersama sepatu Basic Casual.
- Paket Gloomy Teenager (`set-gloomy`), Set Oasis Fantasi (`set-oasis`) dan Set Anak Hutan (`set-forest`) memakai grup pakaian GLB lama yang dipasang ke kerangka pemain. Set Midnight Comet (`set-midnight-comet`) dan Set Bromo Sunrise (`set-bromo-sunrise`) memakai pola dan hak kepemilikan set utuh.
- Dari 245 entri [katalog lokal](../../../src/identity/wardrobe-catalog.json), [filter pemain](../../../src/identity/player-wardrobe.ts) menerima 18 potong pakaian, 6 set, 5 rambut, 8 sayap, 6 efek, syal, tas dan kacamata Awan serta kalung dan tas Lensa. Sisa entri mencakup komponen paket dan data lama. `set-oasis-dress` memakai tiga bagian yang sama dengan Oasis. `set-oasis-look` hanya berisi rambut dan ekspresi. Daftar yang terlihat di toko juga mengikuti data server dan akun.

## Set Arsa

`set-arsa` adalah satu paket Epic seharga Rp89.000 khusus pria. Satu pembelian memasang kemeja putih gulung, celana bahan hitam berikat pinggang dan pantofel hitam. Gesper menyatu dengan celana. Ketiga bagian tidak dijual satuan. Rambut, wajah dan aksesori pilihan pemain tetap dipakai.

[Tripo · doskoinoue](https://studio.tripo3d.ai/3d-model/a-young-male-character-with-messy-silver-hair-wearing-a-white-button-2678441d-ba9f-4c7b-8ce5-a59d959a68da) · [Acuan depan](acuan-t-pose/Cowok/14-Arsa-depan.webp) · [Acuan belakang](acuan-t-pose/Cowok/14-Arsa-belakang.webp) · [Hasil di game](hasil-t-pose/Cowok/14-Arsa-Cowok.png) · [Detail](hasil-t-pose/Cowok/14-Arsa-Cowok-detail.png)

Gambar acuan adalah pratinjau asli dengan tangan turun. Pola dibuat pada rig pria dalam T-Pose. Referensi hanya digunakan untuk peninjauan visual dan tidak dimuat game.

## Koleksi Lensa

Kode `666` berisi tiga potongan wanita. Blazer mencakup dalaman biru. Rambut Pita Biru (`salon-lensa`), kalung cincin (`lensa-necklace`) dan tas bahu (`lensa-bag`) dijual satuan dan bisa dipasang pada kedua karakter. Tas ini menggantung pada bahu kiri. Kalung memakai slot leher dan dapat dipakai bersamaan dengan tas serta sayap.

[Model sumber](acuan-t-pose/Cewek/13-Lensa-Cewek.png) · [Hasil di game](hasil-t-pose/Cewek/13-Lensa-Cewek.png) · [Detail](hasil-t-pose/Cewek/13-Lensa-Cewek-detail.png) · [Kredit](../../../public/assets/wardrobe/lensa.txt)

## Memeriksa perubahan

Dari akar proyek jalankan perintah berikut. Nama berkas keluaran bersifat opsional.

```sh
node --import tsx scripts/check-outfit-catalog.mjs /tmp/katalog-outfit.json
```

Pemeriksa memuat model dan memeriksa pemetaan slot, pemulihan setelah ganti pakaian, referensi kerangka, bobot, indeks, serta 13 tekstur panel WebP. Untuk setiap penampilan, pemeriksa merentangkan lengan, menurunkannya, menekuk siku, lalu mengulang T-Pose. Pemeriksa mengambil satu sampel dari masing-masing 12 klip gerak untuk dua usia dan empat bentuk tubuh. Pengujian tambahan memakai variasi rambut untuk setiap avatar dengan pakaian yang sesuai. Totalnya 516 pemasangan dan 49.536 sampel animasi.

Saat kalung atau syal dipadukan dengan tas, keduanya harus terpasang pada satu mesh `SharedOutfit`. Kacamata dan sayap hanya terpasang sekali saat efek visual berpindah di antara tiga tingkat kualitas. Kolom `triangles` dan `withTrim` menghitung segitiga mesh tersebut sebelum dan sesudah memasang aksesori leher serta tas. Hitungan mencakup potongan netral yang dipakai. Rambut dan aksesori terpisah berada di luar hitungan itu.

Uji lokal menyimulasikan kepemilikan item dan memeriksa kestabilan titik sampel animasi. Periksa pula render dan gerakan penuh sesuai [standar T-Pose](../../../docs/standar-outfit-t-pose.md) untuk menilai celah, benturan, motif dan kinerja. Saat menambah koleksi satuan, tambahkan kode pada akhir daftar pemeriksa dan galeri agar arti kode lama tetap konsisten.
