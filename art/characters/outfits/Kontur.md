# Membaca pengukuran kontur

Dari akar proyek jalankan `node --import tsx scripts/check-outfit-contours.mjs > cuts.json`. Hasilnya satu baris data per pasangan potongan dan avatar. Pemeriksa mengukur 9 profil pria dan 13 profil wanita. Setiap kelompok mencakup ketiga potongan netral (`000`) serta kaus dan celana netral dengan sepatu Basic Casual (`neutral`, kode `001`). Pengukuran dilakukan pada tubuh dewasa reguler dan mesh produksi setelah skinning di T-Pose. Alat pengembangan ini tidak ikut dirender saat bermain.

## Arti kolom

- `body` berisi lebar melintasi X = 0. Ambil tepi 12 mm di atas titik terbawah panel badan, dada 108 mm di bawah sendi bahu, dan pinggang pada 25/64 jarak dari tepi ke dada. Posisi landmark adalah perkiraan tetap untuk membandingkan sisi panel yang sama. Selain interval utama ada pengukuran terpisah dari pinggang ke dada untuk melihat efek lipatan dekat hem.
- `sleeves` mengurutkan kiri karakter (+1) lalu kanan (−1). `deg` menunjukkan deviasi setiap ruas dari arah lateral dalam 3D. `length` dari pivot bahu sampai tepi terjauh panel. `sections` menyimpan tinggi, kedalaman dan jari-jari maksimum terhadap sumbu setiap lengan di awal, tengah dan akhir bentang. `asymmetry` adalah selisih mutlak terhadap rata-rata dua sisi, dalam persen.
- Setiap garis menggunakan 65 stasiun berjarak sama. Iris sisi-sisi segitiga pada setiap stasiun. `upper` dan `lower` adalah permukaan tertinggi dan terendah. `shoulder` memeriksa kontur atas sambungan torso dengan pangkal lengan. `samples` menyimpan nilai mentah dalam mm. `at` menunjukkan lokasi simpangan terbesar dalam mm, dari pivot ke arah luar untuk lengan atau dari tanah ke atas untuk badan.
- Sebagai garis pembanding, gunakan satu kurva kuadrat dengan kuadrat terkecil untuk setiap bentang. Kurva ini dapat mengikuti pinggang atau taper satu lengkung. `mm` adalah simpangan bertanda, `pct` adalah nilai mutlak simpangan dibagi panjang bentang. `extrema` mencatat puncak dan lembah sisa terhadap kurva. `turns` mencatat saat kontur asli berganti arah dan bergerak lebih dari 0,5% panjang bentang, supaya perubahan sangat kecil akibat triangulasi tidak mengacaukan hitungan. Baca keduanya bersama siluet render.
- `warn` menandai sudut di atas 1° serta selisih dan simpangan di atas 1% untuk ditinjau secara visual. Satu lekuk pinggang yang wajar juga bisa memicu tanda. Kondisi yang menghalangi pengukuran menghasilkan `error` dan kode keluar gagal. Periksa seluruh baris termasuk yang berisi peringatan. Hasil angka saja tidak menentukan kelulusan.

## Batas potongan

- Kain lurus diukur setelah sambungan ketiak hingga sebelum manset. Panel sambungan memiliki pengukuran sendiri. Jaket bergaris Gloomy diukur hingga batas panel lengan atas. Pada Senja, mulai 80 mm setelah bahu dan berhenti sebelum ujung berkerut dan pita. Pada Awan, berhenti sebelum lipit di ujung. Pita, jam tangan dan ornamen diperiksa di render.
- Forest dan Oasis memiliki dua panel berlapis dengan tepi melengkung serta gelang terpisah. `gathered` menandai profil ini. Simpan pengukuran kontur atas dan bawah, lalu tinjau bentuk hiasan di gambar. Ambang kelurusan 1% tidak berlaku pada tepi kerut itu. Simetri, ketebalan penampang, sambungan ke badan dan celah kulit tetap diperiksa.
- Pada Arsa, pertahankan ambang 1% pada lengan lurus. Periksa tepi lipatan kedua tepat pada tepi lengan dan lapisan dalam. Pada pose duduk, perhatikan sambungan tengah celana dan posisi gesper.
- Pada Lensa, ukur sampai sebelum manset blazer. Periksa kedua kancing lengan dan garis bahu dengan dan tanpa tas. Tetap gunakan ambang 1% untuk potongan lurus.
- Pada `000` dan `neutral`, ukur panel kaus pada `SharedOutfit` dengan ambang yang sama seperti kaus lurus lain. Periksa sambungan bahu dan simetri lengan. Kerah harus mengikuti leher seperti pada kaus Basic Casual.

## Ambang regresi per jenis pola

Batas 1° selalu berlaku untuk sendi. Untuk potongan lurus baru, gunakan 1% terhadap panjang bagian dan periksa setiap sisi secara independen. Lebih dari satu pembalikan kontur bermakna di satu tepi lengan lurus juga menggagalkan uji. Dalam JSON, `warn` tetap menyimpan angka awal yang melewati 1% meskipun bagian tersebut masuk dalam kalibrasi berikut.

| Potongan | Alasan | Ambang tambahan pada pemeriksaan otomatis |
| --- | --- | --- |
| Gloomy, Senja, Awan | Transisi ke garis, pita dan ujung rajut membentuk lengkung pendek. Ada lekuk dari pinggang ke dada. | Tepi lengan hingga 1,5%, kontur badan hingga 2,2%. |
| Oasis dan Anak Hutan | Tepi lengan ganda terbuka dan berkerut. Badan mengikuti bentuk korset atau gaun. | Ujung berkerut ditinjau visual, tinggi penampang antar sisi hingga 2%, kontur badan hingga 4%. |

Angka ini dipakai untuk mendeteksi regresi pada keluarga potongan yang disebut. Jangan meneruskannya ke item baru secara otomatis. Nilai di bawah ambang tidak membenarkan sambungan putus, gelombang yang terlihat, motif rusak atau kulit menembus kain. Periksa sudut atas, samping, belakang dan cahaya dari kedua sisi. Sampel per stasiun beserta posisi puncak dan lembah dapat dibaca di `cuts-base.json` dan `cuts-final.json` pada paket bukti.
