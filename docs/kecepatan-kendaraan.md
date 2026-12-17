# Kecepatan kendaraan Toko Cung

**McLaren Spider** paling cepat di Cung Motor dengan kecepatan puncak **210 km/j** dan **220 km/j saat NOS aktif**. Wuling Air ev mencapai **105 km/j** atau **115 km/j dengan NOS**. Angka ini adalah setelan permainan di jalan lurus.

## Mobil di Cung Motor

| Model | Kelas | Normal (km/j) | NOS (km/j) | 0–60 km/j | 0–100 km/j |
|:--|:--|--:|--:|--:|--:|
| McLaren Spider | Sport | 210 | 220 | 1,5 dtk | 2,5 dtk |
| BMW M4 CSL 2023 | Sport | 198 | 208 | 1,6 dtk | 2,8 dtk |
| GT-R R34 | Sport | 188 | 198 | 1,8 dtk | 3,0 dtk |
| Honda Civic Type R | Sport | 170 | 180 | 2,1 dtk | 3,7 dtk |
| Rolls-Royce Dawn 2016 | Biasa | 155 | 165 | 2,5 dtk | 4,6 dtk |
| Mazda 3 Hatchback 2020 | Biasa | 148 | 158 | 2,7 dtk | 4,9 dtk |
| Ford F-150 Raptor | Biasa | 142 | 152 | 2,9 dtk | 5,2 dtk |
| Toyota Alphard 2025 | Biasa | 135 | 145 | 3,3 dtk | 6,1 dtk |
| Toyota Kijang Innova Zenix 2023 | Biasa | 125 | 135 | 3,7 dtk | 7,0 dtk |
| Wuling Air ev | Biasa · Listrik | 105 | 115 | 3,6 dtk | 7,5 dtk |

Kolom **0–60 km/j** dan **0–100 km/j** menunjukkan waktu dari diam dengan gas penuh tanpa NOS, dibulatkan ke 0,1 detik dari simulasi 60 langkah per detik. Rem mobil bekerja lebih kuat di atas 90 km/j. Kurangi kecepatan sebelum masuk tikungan tajam. Tanda — berarti kendaraan tidak mencapai kecepatan tersebut tanpa NOS.

### Perbedaan saat berkendara

- **Sport** punya tarikan lebih kuat dan bisa berbelok lebih rapat pada kecepatan tinggi. Saat gigi naik dengan gas terbuka, api tipis menyala selama 0,17 detik. Setelan pengurangan gerakan menonaktifkan efek ini.
- **Biasa** memakai akselerasi sesuai jenis kendaraan. Tidak ada api saat pindah gigi.
- **Wuling Air ev** memakai penggerak listrik satu percepatan. Indikator menunjukkan D saat maju. Tidak ada suara mesin, starter, perpindahan gigi, atau asap knalpot. Ban, rem, klakson, dan benturan tetap terdengar.
- **NOS** menambah batas mobil sebesar 10 km/j selama 2,2 detik. Isi ulang perlu 4 detik setelah dorongan selesai. Kecepatan puncak lebih mudah dicapai jika NOS dipakai saat mobil sudah mendekati batas normal.
- **Patroli** tetap memakai batas 80 km/j. Batas kendaraan dan batas kecepatan jalan berbeda.

## Kendaraan Cung Niaga

| Model | Kelas | Normal (km/j) | NOS (km/j) | 0–60 km/j | 0–100 km/j |
|:--|:--|--:|--:|--:|--:|
| Pickup Bak Terbuka | Biasa | 95 | 105 | 4,4 dtk | — |
| Pickup Box Tertutup | Biasa | 92 | 102 | 4,7 dtk | — |
| Truk Engkel Bak Kayu | Biasa | 85 | 95 | 5,0 dtk | — |
| Truk Engkel Box Logistik | Biasa | 82 | 92 | 5,5 dtk | — |
| Viar Karya 150 | Biasa | 64 | 74 | 7,3 dtk | — |
| Viar Karya Long Bak | Biasa | 60 | 70 | 8,3 dtk | — |

Bentuk bak memengaruhi setelan. Mengganti warna, velg, kaliper, atau tinggi suspensi tidak mengubah kecepatan puncak.

## Model lain dalam sistem kendaraan

| Model | Kelas | Normal (km/j) | NOS (km/j) | 0–60 km/j | 0–100 km/j |
|:--|:--|--:|--:|--:|--:|
| Roadster | Sport | 178 | 188 | 1,9 dtk | 3,4 dtk |
| Sedan | Biasa | 120 | 130 | 3,4 dtk | 6,6 dtk |
| MPV | Biasa | 112 | 122 | 4,1 dtk | 8,2 dtk |
| Pickup Double Cabin | Biasa | 116 | 126 | 3,6 dtk | 7,2 dtk |
| Van pengantaran | Biasa | 88 | 98 | 4,9 dtk | — |
| Angkot | Biasa | 76 | 86 | 5,6 dtk | — |
| Jeepney | Biasa | 72 | 82 | 6,1 dtk | — |
| Bajaj | Biasa | 68 | 78 | 6,5 dtk | — |

Tabel terakhir mencakup model lama dan model yang dapat muncul sebagai pratinjau. Ketersediaan kendaraan mengikuti katalog. Kendaraan lalu lintas otomatis dan truk khusus misi pengantaran mengikuti aturan rutenya sendiri. Motor roda dua tetap memakai batas sebelumnya, 100 km/j normal dan 115 km/j dengan NOS.

[Setelan tiap model](../src/game/vehicles/performance.ts) · [Simulasi gerak](../src/game/vehicles/model.ts) · [Perpindahan gigi](../src/game/audio/ride-engine-params.ts)
