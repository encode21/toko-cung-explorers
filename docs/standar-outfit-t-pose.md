# Standar outfit T-Pose · Toko Cung World

T-Pose adalah satu-satunya pose acuan untuk membuat, mengubah, dan mengepas pakaian. Gunakan lembar [Cowok](../art/characters/outfits/acuan-t-pose/Cowok/) dan [Cewek](../art/characters/outfits/acuan-t-pose/Cewek/) untuk desain. Ukur badan dan sendi pada model 3D game dengan proporsi pemain. File gambar asli hanya untuk tim pembuat aset dan tetap di luar `public`.

Lihat [audit kedua tubuh](../art/characters/outfits/Badan.md), [katalog per karakter](../art/characters/outfits/Katalog.md), [audit pemasangan](../art/characters/outfits/Audit.md) dan lembar hasil di `art/characters/outfits/hasil-t-pose/`. Setelah QA, salin hanya lembar yang ditambah atau diubah dari folder hasil render ke arsip tersebut. Pertahankan acuan sumber.

## Pengepasan Arsa

Gunakan `npm run render:outfit -- --collection=arsa` untuk memeriksa [set pria ini](../art/characters/outfits/Katalog.md#set-arsa). Jalankan `node --import tsx scripts/render-collections.mjs --thumbs --collection=arsa` untuk membuat ulang kartu. ID paket `set-arsa` mendaftarkan tiga slot MALE. Gunakan set utuh saja.

Pola badan, lengan dan celana berasal dari `collection-tops.ts` dan `collection-bottoms.ts`. [Detail kain](../src/game/avatar/arsa-tailoring.ts) dan [pantofel](../src/game/avatar/arsa-shoes.ts) menggunakan warna verteks pada mesh pakaian yang sama. Pertahankan bukaan kerah, saku kiri, lima kancing, lipit celana, gesper berlubang dan hak sepatu. Kedua gulungan mengikuti lengan hingga 0,635 dari bahu ke pergelangan, dengan siku di 0,5. Periksa tumpang tindih kulit di delapan arah dan sambungan lapisan di tiap titik tepi. Bandingkan depan, belakang, siku menekuk, jalan, lari dan duduk. Pastikan gesper mengikuti bobot pinggang kemeja.

## Pengepasan Lensa

Jalankan `node scripts/build-lensa-outfit.mjs /lokasi/umamusume_etsuko_otonashi.glb` untuk membuat ulang lima panel dari sumber yang sama. Blazer dan celana memakai satu atlas. Sepatu, tas dan kalung menyimpan warna pada verteks. Uji kalung dan tas secara terpisah dengan pakaian netral serta dengan syal atau tas lain pada slot yang sesuai. Cek ujung celana dengan sepatu rendah dan kontur betis dengan rok. Untuk rambut ikuti [panduan Lensa](standar-rambut.md#2-januari-2027--rambut-pita-biru-lensa).

Gunakan `npm run render:outfit -- --collection=lensa` untuk ketiga potongan wanita. Tambahkan `--with-styling` untuk keenam produk. Atur `COLLECTION_QA_OUTPUT` berbeda untuk setiap hasil. Kode padu padan ada di [Katalog](../art/characters/outfits/Katalog.md).

## Varian dan antrean visual

Daftarkan tiap potongan di [manifest](../src/identity/garment-variants.ts) dan periksa lewat aturan bersama sebelum mengambil aset. Satu ID produk boleh menunjuk dua potongan MALE dan FEMALE. UNISEX memerlukan keputusan desain eksplisit. Varian khusus didahulukan. Tolak gender dan varian yang tak dikenal. Pertahankan barang lama di inventaris dan gunakan potongan netral pada slot pakaian yang tidak cocok. Periksa ketiga slot set sebelum memasang set secara utuh.

Gunakan [antrean terfilter](../tests/fixtures/collections/queue.mjs) untuk alat render. Arsip lama lintas gender tidak lagi berlaku. Dua gender dengan lima tema menghasilkan sepuluh pasangan. Kode 111, 222 dan 333 menunjuk Basic Casual, Starter dan Mampang. Comet dan Bromo adalah set. Tolak 245 pada pria melalui data saja, pertahankan polo dan ganti dua slot yang tidak cocok. Uji penolakan arah sebaliknya juga hanya lewat data.

Buat lembar depan dan belakang per varian sebelum memasukkan desain ke antrean. Simpan cetak asli di luar aset runtime. Gunakan UV terpisah untuk lengan, panel depan dan punggung. Pastikan pinggir pulau UV bersih dan motif tetap tegak pada tampak serong. Bandingkan bahan dasar, lampu dua arah, mesh polos dan hasil final. Periksa lebar angka 65 pada tinggi motif, sekitar 65% panel pria dan 67% panel wanita. Gunakan protokol [toyxyz](https://github.com/toyxyz/Anime-Character-AI-Guide/blob/main/Guide.md) sebagai rujukan tambahan.

Gunakan kaus, celana dan sepatu netral (`000`) sebagai pakaian awal kedua karakter. Setiap slot netral memakai pola yang sama saat dipadukan dengan pakaian lain. Jika profil atau tekstur belum siap saat karakter pertama kali terlihat, tampilkan potongan netral tanpa mengubah data tersimpan. Tampilkan pilihan pemain segera setelah asetnya siap. Jaga agar pakaian asli GLB selalu tersembunyi.

Gunakan kerah kaus Basic Casual sebagai acuan kaus netral. Untuk kaus berleher bulat, gunakan tepi bukaan yang sama pada jaring badan kaus dan rib. Bagian depan melengkung lebih rendah dari tengkuk. Sisakan tumpang tindih kulit yang cukup untuk putaran leher. Periksa jarak dagu, garis bahu dan keliling rib dari depan, samping dan belakang pada kedua pose. Jaga panjang tulang leher dan posisi kepala.

## Acuan dan templat

Sediakan satu lembar lanskap per outfit dan per avatar. Contoh penamaan file adalah `Cowok/01-Basic-Casual-Cowok.png` dan `Cewek/01-Basic-Casual-Cewek.png`. Pertahankan nama dan nomor saat memperbarui desain yang sama.

| Outfit | Detail yang dipertahankan |
| --- | --- |
| 01 Basic Casual | Kaos putih polos di luar jeans untuk cowok. Kaos merah muda dimasukkan ke jeans lebar dengan ujung dilipat untuk cewek. |
| 02 Toko Cung Starter | Polo krem, kerah merah, dua garis pada tiap lengan, C di dada kiri pemakai, bintang kecil di bawah kerah belakang. Celana pendek atau rok lipit biru tua sesuai avatar. |
| 03 Midnight Comet | Hoodie ungu, tudung turun, panel lilac, garis bercahaya, orbit kecil di depan, komet besar di belakang, celana kargo dan gantungan bintang. |
| 04 Mampang ’65 | Varsity marun, lengan krem, manset bergaris, C di dada kiri, angka 65 di punggung. Jeans berlipat untuk cowok dan rok denim untuk cewek. |
| 05 Bromo Sunrise | Rompi hijau tua bermotif gunung dan matahari, kaos kuning, bandana jingga, jam tangan kiri, celana kargo khaki dan sepatu hiking. |

**Templat gambar untuk outfit berikutnya**

> Buat satu PNG lanskap lebar dengan rasio sekitar 2,15 banding 1, bergaya anime sesuai acuan. Gunakan karakter dan outfit dari referensi. Bila model 3D tersedia, render dua sisi model yang sama agar motif, jahitan, dan aksesori konsisten. Tampilkan seluruh tubuh dua kali dengan kamera ortografis pada skala sama. Kiri menghadap tepat ke depan, kanan memperlihatkan karakter yang sama diputar 180°. Sejajarkan puncak kepala, bahu, pinggul, dan telapak kaki. Kepala tegak, kaki sedikit terbuka, berat badan merata. Pada kedua tampilan, bentangkan lengan lurus ke samping setinggi bahu dalam T-Pose. Siku lurus alami, pergelangan netral, telapak menghadap lantai, jari terulur. Sisakan ruang di antara ujung jari kedua tampilan dan di tepi kanvas. Pertahankan panjang lengan dan proporsi tubuh saat menyesuaikan komposisi. Arahkan jahitan memanjang sejajar lengan, dengan tepi manset tegak dan lipatan kain alami. Hindari tonjolan bulat di bahu dan siku. Jaga wajah, rambut, warna, jahitan, logo, panjang pakaian, dan sisi anatomis aksesori. Latar polos lembut tanpa label tambahan.

## Pembuatan dan pemasangan

1. Simpan tampak awal depan, samping, dan belakang di kamera tetap. Catat ID, ukuran tubuh, umur, pose, dan fase animasi. Ambil foto lembar awal sebelum mengubah pola. Gunakan dua folder keluaran berbeda.
2. Ikuti alur `LocalAvatarTrial` → `createTrialOutfit` → `drawCollection` atau grup pakaian GLB lama → `SharedOutfit`. Periksa data `src/identity/wardrobe-catalog.json`, `player-wardrobe.ts`, status set atau satuan, dan perilaku saat ganti item. Pertahankan ID, hak kepemilikan dan slot yang sudah ada.
3. Untuk koleksi berpola, buat bagian atas di [collection-tops.ts](../src/game/avatar/collection-tops.ts) dan bagian bawah di [collection-bottoms.ts](../src/game/avatar/collection-bottoms.ts). Ukuran horizontal di [collection-pattern.ts](../src/game/avatar/collection-pattern.ts) berasal dari kedua kerangka. `sleeveStation` memakai 0 pada bahu, 0,5 pada siku dan 1 pada pergelangan. Ukur lebar dan kedalaman terpisah, tegakkan tepi bukaan, dan tempatkan kampuh dalam lubang lengan. Sisakan ruang ketiak. Pisahkan batas kain, rib, lipatan, dan aksesori. Cek setiap UV, termasuk tepi yang berdekatan dengan kulit. `pack-collection-textures.mjs` hanya untuk atlas panel UV sumber lama berukuran 1122 × 1402. Jangan memasukkan lembar T-Pose ke atlas ini.
4. Jalankan generator di bawah. [Blender](../scripts/tailor-collections.py) menyimpan pola yang dapat disunting beserta teksturnya. Generator menulis pergeseran vertex bertanda pada skala 1/4096. Hitung dari pola awal setiap kali. Pertahankan urutan titik, saluran UV, garis jahitan dan ujung lengan. Pastikan jumlah pergeseran cocok dengan `collection-mesh.ts`. Jika ada perbedaan siluet, periksa pola mentah lalu coba operasikan setiap modifier pada salinan secara terpisah sebelum menilai hasil di game.
5. [Adaptor pakaian](../src/game/avatar/trial-outfit.ts) mengambil pusat sendi dari matriks bind asli saat memasang pakaian. Konversi sumbu lokal per sisi tepat satu kali. Pindahkan bobot dari dada ke lengan atas secara bertahap, lalu ke lengan bawah. Pertahankan posisi kerah dan akar jahitan saat mengangkat tangan. Periksa lekukan siku saat menekuk. Biarkan ujung manset mengikuti lengan bawah saat tangan memutar. Untuk pola impor, cek juga [Senja](../src/game/avatar/senja-outfit.ts), [Awan](../src/game/avatar/awan-outfit.ts) dan [Lensa](../src/game/avatar/lensa-outfit.ts). Panel lama berorientasi vertikal dikonversi di adaptor.
6. Jika sumbernya GLB, impor ulang hasil ekspor. Periksa skala induk, `skin.joints`, urutan dan jumlah `inverseBindMatrices`, `JOINTS_n` dan `WEIGHTS_n`. Transfer bobot hanya di ruang yang sama, batasi per sisi, dan normalkan total per vertex menjadi 1 dengan maksimum empat pengaruh. Pertahankan kerangka dan pose bind produksi. Dilarang memakai Apply Pose as Rest Pose pada rig produksi, mengikat ulang hasil deformasi, memutar dua kali, atau mengecilkan tubuh untuk menutupi masalah pakaian. Pola prosedural tetap menggunakan rig GLB pemain dan data lipatan hasil Blender.
7. Periksa tekstur asli serta bentuk mesh tanpa tekstur. Bila hanya cahaya yang mengubah kesan bentuk, telusuri normal, tangent, dan material. Simpan perbaikan pada tahap pertama yang terbukti bermasalah. Hindari tambahan draw call, material, tekstur, atau hitung ulang geometri tiap frame.

## Garis pundak dan lengan

- Cocokkan tepi atas pola badan dengan tepi atas lengan pada kedua sisi. Bentuk sedikit kemiringan dari leher ke lengan. Hindari cekungan di sambungan dan puncak kedua di atas bisep. Atur ruang ketiak dan kedalaman kain secara terpisah. Pertahankan kemiringan manset, jahitan, gambar dan garis kerah.
- Di Blender, haluskan perubahan di sekitar baris yang dipilih. Gunakan normal permukaan untuk menjaga relief di bagian depan dan belakang. Kurangi pengaruhnya menuju garis siluet. Kunci garis sambungan dan ujung manset saat membuat lipatan. Hindari penghalusan seluruh baju.
- Untuk penyuntingan manual ada [alat Luruskan Jahitan Lengan](../scripts/blender/Panduan.md). Koreksi permanen mengikuti generator. Simpan perubahan pada pola sumber sebelum membuat ulang data Blender. Jangan menerapkan pose baru pada kerangka produksi.

## Sambungan dan pengukuran wajib

- Sebelum memilih pola, periksa tubuh saja pada salinan setiap rig. Catat sumbu, kedalaman, pusat, panjang ruas, orientasi telapak dan ketebalan. Pertahankan anatomi asli. Bila sumber tubuh berubah, jalankan `node scripts/build-player-body.mjs` dengan Blender dan uji lagi semua pemakai. Pemeriksaan `tests/trial-body.test.mjs` mencakup seluruh deret pangkal lengan yang bisa tertutup baju.
- Untuk atasan berpola, gunakan batas kerung yang sama untuk badan dan pangkal lengan. Tepi yang digandakan untuk UV harus memiliki posisi, pengaruh tulang, dan normal yang sama. Sematkan titik jahit selama proses Blender. Uji ulang setelah data hasil ekspor dibaca. Pertahankan gerak sendi dan ruang lipatan ketiak. Jangan menutupi lubang dengan menghapus kulit tambahan.
- Ukur setelah skinning. Bandingkan tiap ruas dengan sumbu lateral dalam tiga dimensi. Periksa selisih panjang, tinggi, kedalaman, ketebalan, dada, pinggang dan kelim pada kedua sisi. Ukur kontur atas dan bawah lengan dan kedua sisi badan secara terpisah. Alat `scripts/check-outfit-contours.mjs` mengambil 65 irisan per garis, menyimpan simpangan terbesar dari tren kuadrat satu lengkung beserta lokasinya, semua puncak dan lembah sisa serta perubahan arah kontur.
- Tandai sudut di atas 1° dan simpangan atau selisih di atas 1%. Pertahankan batas ini untuk potongan lurus baru. Baca [cara menilai kurva khusus](../art/characters/outfits/Kontur.md) sebelum mengukur. Jika bentuknya berkerut, terbuka, berlapis, atau sengaja asimetris, tentukan daerah dan alasannya sebelum pengujian. Simpan hasil mentah dan periksa setiap peringatan secara visual. Cacat yang terlihat tetap gagal walaupun rata-rata baik.
- Periksa bahan polos dengan dua arah lampu, siluet, tekstur tanpa lampu, mesh dan hasil final dari depan, belakang, samping, atas dan serong. File `-detail.png` berisi tiga baris empat kolom. Saat menambah item, perbarui daftar kode pada verifikator, cakupan render serta arsip sebelum dan sesudah. Cocokkan ID dengan katalog, kelas LOD dan pemasangan asli di game. Pisahkan arsip QA dari aset yang diunduh pemain.

## Perintah dari akar proyek

```sh
COLLECTION_QA_OUTPUT=/tmp/outfit-sebelum npm run render:outfit

node --import tsx scripts/check-outfit-contours.mjs > /tmp/kontur-sebelum.json
# Bangun turunan tekstur dari sumber atlas, lalu jalankan Blender.
node scripts/finish-collection-fabric.mjs
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender node --import tsx scripts/tailor-collections.mjs /tmp/atelier --install
npm run check:outfit
COLLECTION_QA_OUTPUT=/tmp/outfit-sesudah npm run render:outfit

node --import tsx scripts/check-outfit-contours.mjs > /tmp/kontur-sesudah.json
node --import tsx scripts/check-outfit-catalog.mjs /tmp/katalog.json
node --import tsx scripts/check-outfit-motion.mjs /tmp/gerak.json
npm run build
npm run preview:wardrobe
```

Untuk galeri tiga kolom, gunakan folder `acuan`, `before` dan `after` berisi subfolder `Cowok` dan `Cewek` dengan nama lembar yang sama. Jalankan `node --import tsx scripts/render-visual-comparison.mjs /lokasi/direktori`. Simpan bukti gerak serta hasil ukur dari versi yang sama. Periksa semua varian sesuai gender sebelum menandai kelulusan masing-masing aspek. Pisahkan uji katalog berbasis data dari pengambilan gambar.

`npm run check:outfit` juga menjalankan siklus diam, jalan dan lari. Verifikasi jahitan pada tiap sampel siklus serta transisi, termasuk sesudah melepas dan memasang ulang baju di tengah lari. Uji ini mendeteksi celah pada pasangan titik jahitan dan perubahan mendadak pada titik sampel. Periksa juga benturan di luar titik sampel pada render bergerak.

Sesuaikan lokasi Blender dengan mesin yang dipakai. Hilangkan `--install` untuk memeriksa `Pola Pakaian.blend` dan `collection-drape.json` di folder kerja sebelum memasang data. Untuk desain baru, sambungkan item ke katalog, ikuti penamaan koleksi, dan tambahkan sampel ukuran serta toleransi di tes. Periksa set atau item baru pada tiap varian yang diizinkan. `npm run render:outfit` merender lima acuan dan satu potongan netral per avatar. Gunakan `node --import tsx scripts/render-collections.mjs --t-pose --all-outfits --audit` hanya untuk tinjauan katalog yang lebih luas. Gunakan `--preview-thumbs` pada skrip render tanpa `--t-pose` untuk menilai gambar toko sebelum memindahkan gambar yang berubah.

## Daftar uji setiap perubahan

- [ ] Pada kedua karakter, tunda pemuatan tekstur. Periksa tampilan pertama, pergantian ke pilihan tersimpan dan hasil saat melepas pakaian. Pastikan kostum asli GLB tidak terlihat sesaat pun. Bandingkan kerah kaus netral pada `000` dan `001` dengan kerah Basic Casual.
- [ ] Periksa seluruh lembar 2752 × 1280. Gunakan kamera ortografis, tampak depan di kiri, belakang di kanan dan klon yang diputar 180°. Cocokkan detail pada tabel, sisi kiri pemakai, ujung jari, telapak menghadap lantai, tinggi kepala dan telapak kaki. Gunakan [panduan lanskap](tampilan-landscape.md).
- [ ] Di ruang pas, pilih **Cek bahu**. Pada layar sempit, buka pengaturan karakter terlebih dahulu. Periksa T-Pose → Lengan turun → T-Pose → Siku 90° → T-Pose. Geser untuk memutar model. Tinjau dari depan, samping, dan belakang, termasuk bagian bawah lengan. Periksa titik sendi kedua sisi pada ketinggian yang sama dalam toleransi 1 mm di T-Pose. Pastikan bentuk pulih dan kerah tidak ikut tertarik.
- [ ] Periksa kontur atas pada kedua sisi setelah pemasangan. Uji lima pola dewasa reguler menyampel tepi segitiga tiap 2 mm. Selisih tinggi antara lembah pundak dan puncak lengan atas harus di bawah 6 mm. Dari tengah lengan atas sampai sebelum manset, jumlah naik dan turun di luar kemiringan keseluruhan harus di bawah 4 mm. Untuk potongan khusus, pertahankan lipit dan volume yang disengaja serta tentukan batasnya sendiri.
- [ ] Ikuti titik kain yang sama di ruang lokal tulang. Untuk lima acuan, [uji lengan](../tests/trial-sleeves.test.mjs) mengukur radius pertengahan lengan atas 47–76 mm pada lengan pendek dan 53–83 mm pada lengan panjang untuk dewasa reguler. Di dekat ujung, batasnya 48–77 dan 36–62 mm. Selisih tepi bukaan antardelapan sektor kurang dari 6 mm. Ukur juga penampang sebelum pemasangan lewat [uji pola](../tests/collection-outfit.test.mjs). Tentukan batas sesuai jenis potongan baru, termasuk kerutan atau lengan lonceng yang disengaja.
- [ ] Putar satu siklus penuh diam → jalan → lari → diam, termasuk transisi dan kedua puncak ayunan. Ulangi kaus → jaket → kaus saat diam dan sambil berjalan. Periksa celah, puntiran, kain melayang, tangan, gelang, dan kulit yang menembus. Uji kedua karakter, bentuk tubuh, usia, set, pakaian satuan, dan kombinasi campuran. Periksa juga saat melompat, duduk, berkendara, dan membawa barang.
- [ ] Pastikan GLB, animasi normal dan penampilan setelah berpindah preset tetap berfungsi. Periksa jumlah segitiga, draw call, biaya ganti baju dan gerak pada lanskap mobile. Catat perangkat dan batas pengujian. Simpan bukti sebelum dan sesudah, penyebab terukur, daftar file dan status tes. Bila hanya PNG tersedia, tandai uji 3D yang masih memerlukan aset atau akses.
