# Inventaris GLB pet

Jalankan `npm run pets:validate` untuk memeriksa seluruh berkas dan memperbarui tabel ini. Untuk memeriksa satu jenis tanpa menulis ulang inventaris, jalankan `npm run pets:validate -- gorila`. Semua jalur relatif terhadap `public/assets/pets/`.

## Hasil konversi

Terdapat 180 berkas untuk 15 jenis pet dengan ukuran total 19.694.844 byte. Ukuran setiap berkas mencakup semua mode. Jumlah vertex, segitiga, mesh, material dan tulang dihitung pada mode `Follow` tanpa aksesori. Jumlah tulang mencakup sendi unik yang terikat pada mesh. Efek permainan yang dibuat terpisah tidak ikut dihitung.

Setiap tahap memiliki mode pendamping biasa dan mode aksesori. Pet dewasa yang mendukung tunggangan atau gendongan memiliki dua mode tambahan. Animasi memakai pengendali gerak di dalam game. GLB menyimpan geometri, material, bobot kulit dan hubungan sendi.

Validasi membaca GLB dengan dekoder yang digunakan game dan membandingkan setiap mode dengan model sumber saat diam. Pemeriksaan meliputi geometri, indeks, bobot, matriks sendi, titik pemasangan, batas tubuh dan konsistensi saat berganti LOD.

| Berkas                  | Usia   | LOD | Mode |   Byte | Vertex | Segitiga | Mesh | Material | Tulang |
| ----------------------- | ------ | --: | ---: | -----: | -----: | -------: | ---: | -------: | -----: |
| `gorila/0/LOD0.glb`     | Bayi   |   0 |    2 | 162420 |   8787 |    17298 |    2 |        1 |     19 |
| `gorila/0/LOD1.glb`     | Bayi   |   1 |    2 |  74748 |   3353 |     6430 |    2 |        1 |     19 |
| `gorila/0/LOD2.glb`     | Bayi   |   2 |    2 |  39264 |   1274 |     2272 |    2 |        1 |     19 |
| `gorila/1/LOD0.glb`     | Junior |   0 |    2 | 166704 |   8735 |    17210 |    2 |        1 |     19 |
| `gorila/1/LOD1.glb`     | Junior |   1 |    2 |  76620 |   3329 |     6398 |    2 |        1 |     19 |
| `gorila/1/LOD2.glb`     | Junior |   2 |    2 |  39868 |   1245 |     2230 |    2 |        1 |     19 |
| `gorila/2/LOD0.glb`     | Remaja |   0 |    2 | 173748 |   9139 |    17858 |    3 |        2 |     20 |
| `gorila/2/LOD1.glb`     | Remaja |   1 |    2 |  82380 |   3529 |     6638 |    3 |        2 |     20 |
| `gorila/2/LOD2.glb`     | Remaja |   2 |    2 |  44396 |   1373 |     2326 |    3 |        2 |     20 |
| `gorila/LOD0.glb`       | Dewasa |   0 |    4 | 204032 |   9139 |    17858 |    4 |        2 |     20 |
| `gorila/LOD1.glb`       | Dewasa |   1 |    4 | 102440 |   3529 |     6638 |    4 |        2 |     20 |
| `gorila/LOD2.glb`       | Dewasa |   2 |    4 |  60928 |   1378 |     2336 |    4 |        2 |     20 |
| `naga_merah/0/LOD0.glb` | Bayi   |   0 |    2 | 200748 |   6921 |    13326 |    3 |        2 |     58 |
| `naga_merah/0/LOD1.glb` | Bayi   |   1 |    2 | 108728 |   3021 |     5526 |    3 |        2 |     58 |
| `naga_merah/0/LOD2.glb` | Bayi   |   2 |    2 |  71428 |   1352 |     2180 |    3 |        2 |     58 |
| `naga_merah/1/LOD0.glb` | Junior |   0 |    2 | 219464 |   7837 |    14870 |    3 |        2 |     59 |
| `naga_merah/1/LOD1.glb` | Junior |   1 |    2 | 119232 |   3469 |     6150 |    3 |        2 |     59 |
| `naga_merah/1/LOD2.glb` | Junior |   2 |    2 |  83860 |   1793 |     2812 |    3 |        2 |     59 |
| `naga_merah/2/LOD0.glb` | Remaja |   0 |    2 | 270836 |   9765 |    18102 |    3 |        2 |     59 |
| `naga_merah/2/LOD1.glb` | Remaja |   1 |    2 | 145048 |   4412 |     7458 |    3 |        2 |     59 |
| `naga_merah/2/LOD2.glb` | Remaja |   2 |    2 | 105920 |   2507 |     3660 |    3 |        2 |     59 |
| `naga_merah/LOD0.glb`   | Dewasa |   0 |    4 | 508580 |  10708 |    19740 |    4 |        2 |     59 |
| `naga_merah/LOD1.glb`   | Dewasa |   1 |    4 | 274008 |   4868 |     8120 |    4 |        2 |     59 |
| `naga_merah/LOD2.glb`   | Dewasa |   2 |    4 | 207180 |   2928 |     4258 |    4 |        2 |     59 |
| `naga_mecha/0/LOD0.glb` | Bayi   |   0 |    2 | 193696 |  12033 |    15160 |    2 |        1 |     30 |
| `naga_mecha/0/LOD1.glb` | Bayi   |   1 |    2 | 122500 |   6932 |     6240 |    2 |        1 |     30 |
| `naga_mecha/0/LOD2.glb` | Bayi   |   2 |    2 |  95428 |   5070 |     3136 |    2 |        1 |     30 |
| `naga_mecha/1/LOD0.glb` | Junior |   0 |    2 | 208832 |  12832 |    15398 |    2 |        1 |     30 |
| `naga_mecha/1/LOD1.glb` | Junior |   1 |    2 | 135860 |   7677 |     6436 |    2 |        1 |     30 |
| `naga_mecha/1/LOD2.glb` | Junior |   2 |    2 | 110508 |   5850 |     3370 |    2 |        1 |     30 |
| `naga_mecha/2/LOD0.glb` | Remaja |   0 |    2 | 224712 |  13749 |    15674 |    2 |        1 |     30 |
| `naga_mecha/2/LOD1.glb` | Remaja |   1 |    2 | 153476 |   8648 |     6834 |    2 |        1 |     30 |
| `naga_mecha/2/LOD2.glb` | Remaja |   2 |    2 | 126244 |   6782 |     3686 |    2 |        1 |     30 |
| `naga_mecha/LOD0.glb`   | Dewasa |   0 |    4 | 269508 |  14289 |    15846 |    3 |        1 |     30 |
| `naga_mecha/LOD1.glb`   | Dewasa |   1 |    4 | 190736 |   9205 |     7006 |    3 |        1 |     30 |
| `naga_mecha/LOD2.glb`   | Dewasa |   2 |    4 | 160904 |   7338 |     3868 |    3 |        1 |     30 |
| `pegasus/0/LOD0.glb`    | Bayi   |   0 |    2 | 171436 |   8735 |    15462 |    1 |        1 |     35 |
| `pegasus/0/LOD1.glb`    | Bayi   |   1 |    2 |  85920 |   3650 |     5894 |    1 |        1 |     35 |
| `pegasus/0/LOD2.glb`    | Bayi   |   2 |    2 |  59316 |   2084 |     3072 |    1 |        1 |     35 |
| `pegasus/1/LOD0.glb`    | Junior |   0 |    2 | 197928 |  10242 |    18128 |    1 |        1 |     35 |
| `pegasus/1/LOD1.glb`    | Junior |   1 |    2 |  96696 |   4292 |     6924 |    1 |        1 |     35 |
| `pegasus/1/LOD2.glb`    | Junior |   2 |    2 |  70584 |   2660 |     3940 |    1 |        1 |     35 |
| `pegasus/2/LOD0.glb`    | Remaja |   0 |    2 | 202268 |  10446 |    18424 |    1 |        1 |     35 |
| `pegasus/2/LOD1.glb`    | Remaja |   1 |    2 |  98728 |   4382 |     7020 |    1 |        1 |     35 |
| `pegasus/2/LOD2.glb`    | Remaja |   2 |    2 |  72380 |   2732 |     4006 |    1 |        1 |     35 |
| `pegasus/LOD0.glb`      | Dewasa |   0 |    4 | 278840 |  13727 |    23210 |    2 |        1 |     35 |
| `pegasus/LOD1.glb`      | Dewasa |   1 |    4 | 141624 |   5837 |     8788 |    2 |        1 |     35 |
| `pegasus/LOD2.glb`      | Dewasa |   2 |    4 | 102604 |   3665 |     5120 |    2 |        1 |     35 |
| `feniks/0/LOD0.glb`     | Bayi   |   0 |    2 | 133068 |   6362 |    11644 |    4 |        2 |     28 |
| `feniks/0/LOD1.glb`     | Bayi   |   1 |    2 |  77760 |   2907 |     4734 |    4 |        2 |     28 |
| `feniks/0/LOD2.glb`     | Bayi   |   2 |    2 |  56432 |   1630 |     2242 |    4 |        2 |     28 |
| `feniks/1/LOD0.glb`     | Junior |   0 |    2 | 147340 |   6997 |    12650 |    4 |        2 |     28 |
| `feniks/1/LOD1.glb`     | Junior |   1 |    2 |  85696 |   3233 |     5122 |    4 |        2 |     28 |
| `feniks/1/LOD2.glb`     | Junior |   2 |    2 |  63436 |   1940 |     2578 |    4 |        2 |     28 |
| `feniks/2/LOD0.glb`     | Remaja |   0 |    2 | 155276 |   7534 |    13636 |    4 |        2 |     28 |
| `feniks/2/LOD1.glb`     | Remaja |   1 |    2 |  89404 |   3479 |     5526 |    4 |        2 |     28 |
| `feniks/2/LOD2.glb`     | Remaja |   2 |    2 |  65088 |   2089 |     2792 |    4 |        2 |     28 |
| `feniks/LOD0.glb`       | Dewasa |   0 |    4 | 248012 |   8743 |    15910 |    4 |        2 |     28 |
| `feniks/LOD1.glb`       | Dewasa |   1 |    4 | 143832 |   4039 |     6502 |    4 |        2 |     28 |
| `feniks/LOD2.glb`       | Dewasa |   2 |    4 | 103196 |   2371 |     3212 |    4 |        2 |     28 |
| `raptor/0/LOD0.glb`     | Bayi   |   0 |    2 | 112632 |   5706 |    11108 |    2 |        1 |     18 |
| `raptor/0/LOD1.glb`     | Bayi   |   1 |    2 |  57952 |   2398 |     4492 |    2 |        1 |     18 |
| `raptor/0/LOD2.glb`     | Bayi   |   2 |    2 |  32520 |    955 |     1606 |    2 |        1 |     18 |
| `raptor/1/LOD0.glb`     | Junior |   0 |    2 | 118224 |   6091 |    11766 |    2 |        1 |     18 |
| `raptor/1/LOD1.glb`     | Junior |   1 |    2 |  61004 |   2587 |     4758 |    2 |        1 |     18 |
| `raptor/1/LOD2.glb`     | Junior |   2 |    2 |  34220 |   1082 |     1744 |    2 |        1 |     18 |
| `raptor/2/LOD0.glb`     | Remaja |   0 |    2 | 121724 |   6366 |    12236 |    2 |        1 |     18 |
| `raptor/2/LOD1.glb`     | Remaja |   1 |    2 |  62552 |   2722 |     4948 |    2 |        1 |     18 |
| `raptor/2/LOD2.glb`     | Remaja |   2 |    2 |  35160 |   1138 |     1778 |    2 |        1 |     18 |
| `raptor/LOD0.glb`       | Dewasa |   0 |    4 | 180308 |   6808 |    12992 |    3 |        1 |     19 |
| `raptor/LOD1.glb`       | Dewasa |   1 |    4 |  99000 |   2940 |     5256 |    3 |        1 |     19 |
| `raptor/LOD2.glb`       | Dewasa |   2 |    4 |  59268 |   1281 |     1936 |    3 |        1 |     19 |
| `panda/0/LOD0.glb`      | Bayi   |   0 |    2 | 132532 |   6918 |    13676 |    2 |        1 |     19 |
| `panda/0/LOD1.glb`      | Bayi   |   1 |    2 |  66580 |   2846 |     5532 |    2 |        1 |     19 |
| `panda/0/LOD2.glb`      | Bayi   |   2 |    2 |  35208 |   1016 |     1872 |    2 |        1 |     19 |
| `panda/1/LOD0.glb`      | Junior |   0 |    2 | 132820 |   6973 |    13770 |    2 |        1 |     19 |
| `panda/1/LOD1.glb`      | Junior |   1 |    2 |  67548 |   2873 |     5570 |    2 |        1 |     19 |
| `panda/1/LOD2.glb`      | Junior |   2 |    2 |  35376 |   1031 |     1886 |    2 |        1 |     19 |
| `panda/2/LOD0.glb`      | Remaja |   0 |    2 | 132464 |   6945 |    13702 |    2 |        1 |     19 |
| `panda/2/LOD1.glb`      | Remaja |   1 |    2 |  67360 |   2865 |     5542 |    2 |        1 |     19 |
| `panda/2/LOD2.glb`      | Remaja |   2 |    2 |  35504 |   1032 |     1876 |    2 |        1 |     19 |
| `panda/LOD0.glb`        | Dewasa |   0 |    2 | 133296 |   6945 |    13702 |    2 |        1 |     19 |
| `panda/LOD1.glb`        | Dewasa |   1 |    2 |  68312 |   2865 |     5542 |    2 |        1 |     19 |
| `panda/LOD2.glb`        | Dewasa |   2 |    2 |  35992 |   1032 |     1876 |    2 |        1 |     19 |
| `shiba/0/LOD0.glb`      | Bayi   |   0 |    2 | 128508 |   6370 |    12612 |    6 |        1 |     12 |
| `shiba/0/LOD1.glb`      | Bayi   |   1 |    2 |  69016 |   2614 |     5100 |    6 |        1 |     12 |
| `shiba/0/LOD2.glb`      | Bayi   |   2 |    2 |  39868 |    924 |     1720 |    6 |        1 |     12 |
| `shiba/1/LOD0.glb`      | Junior |   0 |    2 | 130004 |   6471 |    12798 |    6 |        1 |     12 |
| `shiba/1/LOD1.glb`      | Junior |   1 |    2 |  69108 |   2660 |     5176 |    6 |        1 |     12 |
| `shiba/1/LOD2.glb`      | Junior |   2 |    2 |  39488 |    945 |     1746 |    6 |        1 |     12 |
| `shiba/2/LOD0.glb`      | Remaja |   0 |    2 | 131456 |   6606 |    13048 |    6 |        1 |     12 |
| `shiba/2/LOD1.glb`      | Remaja |   1 |    2 |  69852 |   2721 |     5278 |    6 |        1 |     12 |
| `shiba/2/LOD2.glb`      | Remaja |   2 |    2 |  40124 |    972 |     1780 |    6 |        1 |     12 |
| `shiba/LOD0.glb`        | Dewasa |   0 |    2 | 132316 |   6716 |    13236 |    6 |        1 |     12 |
| `shiba/LOD1.glb`        | Dewasa |   1 |    2 |  69876 |   2775 |     5354 |    6 |        1 |     12 |
| `shiba/LOD2.glb`        | Dewasa |   2 |    2 |  39788 |   1000 |     1804 |    6 |        1 |     12 |
| `husky/0/LOD0.glb`      | Bayi   |   0 |    2 | 212588 |   9571 |    18184 |    7 |        2 |     14 |
| `husky/0/LOD1.glb`      | Bayi   |   1 |    2 | 107956 |   4051 |     7208 |    7 |        2 |     14 |
| `husky/0/LOD2.glb`      | Bayi   |   2 |    2 |  58068 |   1577 |     2434 |    7 |        2 |     14 |
| `husky/1/LOD0.glb`      | Junior |   0 |    2 | 211920 |   9571 |    18184 |    7 |        2 |     14 |
| `husky/1/LOD1.glb`      | Junior |   1 |    2 | 107692 |   4053 |     7208 |    7 |        2 |     14 |
| `husky/1/LOD2.glb`      | Junior |   2 |    2 |  57712 |   1580 |     2434 |    7 |        2 |     14 |
| `husky/2/LOD0.glb`      | Remaja |   0 |    2 | 211808 |   9571 |    18184 |    7 |        2 |     14 |
| `husky/2/LOD1.glb`      | Remaja |   1 |    2 | 107604 |   4053 |     7208 |    7 |        2 |     14 |
| `husky/2/LOD2.glb`      | Remaja |   2 |    2 |  57600 |   1575 |     2434 |    7 |        2 |     14 |
| `husky/LOD0.glb`        | Dewasa |   0 |    2 | 211920 |   9571 |    18184 |    7 |        2 |     14 |
| `husky/LOD1.glb`        | Dewasa |   1 |    2 | 107240 |   4051 |     7208 |    7 |        2 |     14 |
| `husky/LOD2.glb`        | Dewasa |   2 |    2 |  57708 |   1579 |     2434 |    7 |        2 |     14 |
| `doberman/0/LOD0.glb`   | Bayi   |   0 |    2 | 143296 |   7635 |    15086 |    8 |        1 |     15 |
| `doberman/0/LOD1.glb`   | Bayi   |   1 |    2 |  79988 |   3143 |     6102 |    8 |        1 |     15 |
| `doberman/0/LOD2.glb`   | Bayi   |   2 |    2 |  50392 |   1196 |     2208 |    8 |        1 |     15 |
| `doberman/1/LOD0.glb`   | Junior |   0 |    2 | 143252 |   7635 |    15086 |    8 |        1 |     15 |
| `doberman/1/LOD1.glb`   | Junior |   1 |    2 |  79940 |   3143 |     6102 |    8 |        1 |     15 |
| `doberman/1/LOD2.glb`   | Junior |   2 |    2 |  50380 |   1207 |     2230 |    8 |        1 |     15 |
| `doberman/2/LOD0.glb`   | Remaja |   0 |    2 | 142744 |   7635 |    15086 |    8 |        1 |     15 |
| `doberman/2/LOD1.glb`   | Remaja |   1 |    2 |  80156 |   3143 |     6102 |    8 |        1 |     15 |
| `doberman/2/LOD2.glb`   | Remaja |   2 |    2 |  49888 |   1165 |     2142 |    8 |        1 |     15 |
| `doberman/LOD0.glb`     | Dewasa |   0 |    2 | 141544 |   7635 |    15086 |    8 |        1 |     15 |
| `doberman/LOD1.glb`     | Dewasa |   1 |    2 |  78576 |   3143 |     6102 |    8 |        1 |     15 |
| `doberman/LOD2.glb`     | Dewasa |   2 |    2 |  48732 |   1176 |     2164 |    8 |        1 |     15 |
| `poodle/0/LOD0.glb`     | Bayi   |   0 |    2 | 137704 |   7965 |    15436 |    7 |        1 |     14 |
| `poodle/0/LOD1.glb`     | Bayi   |   1 |    2 |  76092 |   3344 |     6244 |    7 |        1 |     14 |
| `poodle/0/LOD2.glb`     | Bayi   |   2 |    2 |  47648 |   1230 |     2106 |    7 |        1 |     14 |
| `poodle/1/LOD0.glb`     | Junior |   0 |    2 | 137328 |   7967 |    15436 |    7 |        1 |     14 |
| `poodle/1/LOD1.glb`     | Junior |   1 |    2 |  75956 |   3344 |     6244 |    7 |        1 |     14 |
| `poodle/1/LOD2.glb`     | Junior |   2 |    2 |  46356 |   1241 |     2106 |    7 |        1 |     14 |
| `poodle/2/LOD0.glb`     | Remaja |   0 |    2 | 136876 |   7967 |    15436 |    7 |        1 |     14 |
| `poodle/2/LOD1.glb`     | Remaja |   1 |    2 |  76160 |   3349 |     6244 |    7 |        1 |     14 |
| `poodle/2/LOD2.glb`     | Remaja |   2 |    2 |  46412 |   1241 |     2106 |    7 |        1 |     14 |
| `poodle/LOD0.glb`       | Dewasa |   0 |    2 | 136196 |   7967 |    15436 |    7 |        1 |     14 |
| `poodle/LOD1.glb`       | Dewasa |   1 |    2 |  75168 |   3348 |     6244 |    7 |        1 |     14 |
| `poodle/LOD2.glb`       | Dewasa |   2 |    2 |  45496 |   1235 |     2106 |    7 |        1 |     14 |
| `samoyed/0/LOD0.glb`    | Bayi   |   0 |    2 | 150208 |   7638 |    15040 |    8 |        1 |     15 |
| `samoyed/0/LOD1.glb`    | Bayi   |   1 |    2 |  84028 |   3160 |     6084 |    8 |        1 |     15 |
| `samoyed/0/LOD2.glb`    | Bayi   |   2 |    2 |  52732 |   1168 |     2100 |    8 |        1 |     15 |
| `samoyed/1/LOD0.glb`    | Junior |   0 |    2 | 152260 |   7712 |    15140 |    8 |        1 |     15 |
| `samoyed/1/LOD1.glb`    | Junior |   1 |    2 |  85240 |   3204 |     6124 |    8 |        1 |     15 |
| `samoyed/1/LOD2.glb`    | Junior |   2 |    2 |  53936 |   1216 |     2148 |    8 |        1 |     15 |
| `samoyed/2/LOD0.glb`    | Remaja |   0 |    2 | 154860 |   7786 |    15240 |    8 |        1 |     15 |
| `samoyed/2/LOD1.glb`    | Remaja |   1 |    2 |  86684 |   3248 |     6164 |    8 |        1 |     15 |
| `samoyed/2/LOD2.glb`    | Remaja |   2 |    2 |  55084 |   1247 |     2162 |    8 |        1 |     15 |
| `samoyed/LOD0.glb`      | Dewasa |   0 |    2 | 156244 |   7896 |    15428 |    8 |        1 |     15 |
| `samoyed/LOD1.glb`      | Dewasa |   1 |    2 |  86824 |   3302 |     6240 |    8 |        1 |     15 |
| `samoyed/LOD2.glb`      | Dewasa |   2 |    2 |  54780 |   1290 |     2216 |    8 |        1 |     15 |
| `oyen/0/LOD0.glb`       | Bayi   |   0 |    2 | 165564 |  10261 |    20286 |    6 |        1 |     14 |
| `oyen/0/LOD1.glb`       | Bayi   |   1 |    2 |  81656 |   3962 |     7688 |    6 |        1 |     14 |
| `oyen/0/LOD2.glb`       | Bayi   |   2 |    2 |  45188 |   1420 |     2604 |    6 |        1 |     14 |
| `oyen/1/LOD0.glb`       | Junior |   0 |    2 | 165464 |  10261 |    20286 |    6 |        1 |     14 |
| `oyen/1/LOD1.glb`       | Junior |   1 |    2 |  81492 |   3962 |     7688 |    6 |        1 |     14 |
| `oyen/1/LOD2.glb`       | Junior |   2 |    2 |  45192 |   1420 |     2604 |    6 |        1 |     14 |
| `oyen/2/LOD0.glb`       | Remaja |   0 |    2 | 165264 |  10261 |    20286 |    6 |        1 |     14 |
| `oyen/2/LOD1.glb`       | Remaja |   1 |    2 |  81240 |   3962 |     7688 |    6 |        1 |     14 |
| `oyen/2/LOD2.glb`       | Remaja |   2 |    2 |  44936 |   1420 |     2604 |    6 |        1 |     14 |
| `oyen/LOD0.glb`         | Dewasa |   0 |    2 | 164572 |  10261 |    20286 |    6 |        1 |     14 |
| `oyen/LOD1.glb`         | Dewasa |   1 |    2 |  80860 |   3962 |     7688 |    6 |        1 |     14 |
| `oyen/LOD2.glb`         | Dewasa |   2 |    2 |  44240 |   1420 |     2604 |    6 |        1 |     14 |
| `kucing/0/LOD0.glb`     | Bayi   |   0 |    2 | 158852 |  10261 |    20286 |    6 |        1 |     14 |
| `kucing/0/LOD1.glb`     | Bayi   |   1 |    2 |  79656 |   3962 |     7688 |    6 |        1 |     14 |
| `kucing/0/LOD2.glb`     | Bayi   |   2 |    2 |  45660 |   1420 |     2604 |    6 |        1 |     14 |
| `kucing/1/LOD0.glb`     | Junior |   0 |    2 | 158772 |  10261 |    20286 |    6 |        1 |     14 |
| `kucing/1/LOD1.glb`     | Junior |   1 |    2 |  79492 |   3962 |     7688 |    6 |        1 |     14 |
| `kucing/1/LOD2.glb`     | Junior |   2 |    2 |  45656 |   1420 |     2604 |    6 |        1 |     14 |
| `kucing/2/LOD0.glb`     | Remaja |   0 |    2 | 158548 |  10261 |    20286 |    6 |        1 |     14 |
| `kucing/2/LOD1.glb`     | Remaja |   1 |    2 |  79364 |   3962 |     7688 |    6 |        1 |     14 |
| `kucing/2/LOD2.glb`     | Remaja |   2 |    2 |  45440 |   1420 |     2604 |    6 |        1 |     14 |
| `kucing/LOD0.glb`       | Dewasa |   0 |    2 | 157756 |  10261 |    20286 |    6 |        1 |     14 |
| `kucing/LOD1.glb`       | Dewasa |   1 |    2 |  78576 |   3962 |     7688 |    6 |        1 |     14 |
| `kucing/LOD2.glb`       | Dewasa |   2 |    2 |  44768 |   1420 |     2604 |    6 |        1 |     14 |
| `persia/0/LOD0.glb`     | Bayi   |   0 |    2 | 171508 |  10686 |    21004 |    7 |        1 |     15 |
| `persia/0/LOD1.glb`     | Bayi   |   1 |    2 |  85596 |   4164 |     7960 |    7 |        1 |     15 |
| `persia/0/LOD2.glb`     | Bayi   |   2 |    2 |  50840 |   1568 |     2768 |    7 |        1 |     15 |
| `persia/1/LOD0.glb`     | Junior |   0 |    2 | 171892 |  10686 |    21004 |    7 |        1 |     15 |
| `persia/1/LOD1.glb`     | Junior |   1 |    2 |  85720 |   4164 |     7960 |    7 |        1 |     15 |
| `persia/1/LOD2.glb`     | Junior |   2 |    2 |  50952 |   1568 |     2768 |    7 |        1 |     15 |
| `persia/2/LOD0.glb`     | Remaja |   0 |    2 | 171200 |  10686 |    21004 |    7 |        1 |     15 |
| `persia/2/LOD1.glb`     | Remaja |   1 |    2 |  85416 |   4164 |     7960 |    7 |        1 |     15 |
| `persia/2/LOD2.glb`     | Remaja |   2 |    2 |  50516 |   1568 |     2768 |    7 |        1 |     15 |
| `persia/LOD0.glb`       | Dewasa |   0 |    2 | 170828 |  10686 |    21004 |    7 |        1 |     15 |
| `persia/LOD1.glb`       | Dewasa |   1 |    2 |  84648 |   4164 |     7960 |    7 |        1 |     15 |
| `persia/LOD2.glb`       | Dewasa |   2 |    2 |  49736 |   1568 |     2768 |    7 |        1 |     15 |

## Palet warna tambahan

Terdapat 66 palet dengan ukuran total 441.924 byte. Setiap berkas berisi warna RGB 16 bit per kanal untuk satu varian bulu. Setiap jenis pet menggunakan palet yang sama pada semua tahap usia dan LOD. Varian dasar sudah tersimpan di GLB.

| Berkas                  | Byte | Warna |
| ----------------------- | ---: | ----: |
| `doberman/coats/1.bin`  | 9132 |  1522 |
| `doberman/coats/2.bin`  | 9132 |  1522 |
| `doberman/coats/3.bin`  | 9132 |  1522 |
| `doberman/coats/4.bin`  | 9132 |  1522 |
| `doberman/coats/5.bin`  | 9132 |  1522 |
| `doberman/coats/6.bin`  | 9132 |  1522 |
| `doberman/coats/7.bin`  | 9132 |  1522 |
| `doberman/coats/8.bin`  | 9132 |  1522 |
| `doberman/coats/9.bin`  | 9132 |  1522 |
| `doberman/coats/10.bin` | 9132 |  1522 |
| `doberman/coats/11.bin` | 9132 |  1522 |
| `doberman/coats/12.bin` | 9132 |  1522 |
| `doberman/coats/13.bin` | 9132 |  1522 |
| `doberman/coats/14.bin` | 9132 |  1522 |
| `doberman/coats/15.bin` | 9132 |  1522 |
| `doberman/coats/16.bin` | 9132 |  1522 |
| `doberman/coats/17.bin` | 9132 |  1522 |
| `doberman/coats/18.bin` | 9132 |  1522 |
| `doberman/coats/19.bin` | 9132 |  1522 |
| `poodle/coats/1.bin`    | 2454 |   409 |
| `poodle/coats/2.bin`    | 2454 |   409 |
| `poodle/coats/3.bin`    | 2454 |   409 |
| `poodle/coats/4.bin`    | 2454 |   409 |
| `poodle/coats/5.bin`    | 2454 |   409 |
| `poodle/coats/6.bin`    | 2454 |   409 |
| `poodle/coats/7.bin`    | 2454 |   409 |
| `poodle/coats/8.bin`    | 2454 |   409 |
| `poodle/coats/9.bin`    | 2454 |   409 |
| `poodle/coats/10.bin`   | 2454 |   409 |
| `poodle/coats/11.bin`   | 2454 |   409 |
| `poodle/coats/12.bin`   | 2454 |   409 |
| `poodle/coats/13.bin`   | 2454 |   409 |
| `poodle/coats/14.bin`   | 2454 |   409 |
| `poodle/coats/15.bin`   | 2454 |   409 |
| `poodle/coats/16.bin`   | 2454 |   409 |
| `poodle/coats/17.bin`   | 2454 |   409 |
| `poodle/coats/18.bin`   | 2454 |   409 |
| `poodle/coats/19.bin`   | 2454 |   409 |
| `samoyed/coats/1.bin`   | 7572 |  1262 |
| `samoyed/coats/2.bin`   | 7572 |  1262 |
| `samoyed/coats/3.bin`   | 7572 |  1262 |
| `samoyed/coats/4.bin`   | 7572 |  1262 |
| `samoyed/coats/5.bin`   | 7572 |  1262 |
| `samoyed/coats/6.bin`   | 7572 |  1262 |
| `samoyed/coats/7.bin`   | 7572 |  1262 |
| `samoyed/coats/8.bin`   | 7572 |  1262 |
| `samoyed/coats/9.bin`   | 7572 |  1262 |
| `samoyed/coats/10.bin`  | 7572 |  1262 |
| `samoyed/coats/11.bin`  | 7572 |  1262 |
| `samoyed/coats/12.bin`  | 7572 |  1262 |
| `samoyed/coats/13.bin`  | 7572 |  1262 |
| `samoyed/coats/14.bin`  | 7572 |  1262 |
| `samoyed/coats/15.bin`  | 7572 |  1262 |
| `samoyed/coats/16.bin`  | 7572 |  1262 |
| `samoyed/coats/17.bin`  | 7572 |  1262 |
| `samoyed/coats/18.bin`  | 7572 |  1262 |
| `samoyed/coats/19.bin`  | 7572 |  1262 |
| `kucing/coats/1.bin`    | 8658 |  1443 |
| `kucing/coats/2.bin`    | 8658 |  1443 |
| `kucing/coats/3.bin`    | 8658 |  1443 |
| `kucing/coats/4.bin`    | 8658 |  1443 |
| `kucing/coats/5.bin`    | 8658 |  1443 |
| `kucing/coats/6.bin`    | 8658 |  1443 |
| `kucing/coats/7.bin`    | 8658 |  1443 |
| `kucing/coats/8.bin`    | 8658 |  1443 |
| `kucing/coats/9.bin`    | 8658 |  1443 |

## Aset GLB sebelumnya

Inventaris terpisah ini mencakup 31 berkas dengan ukuran total 73.212.624 byte. Kolom geometri mengikuti adegan utama. Jumlah gambar dan klip mengikuti isi berkas. Jumlah LOD dan tahap usia mengikuti susunan tiap aset.

Kirana dan Nila menggunakan aset bersama untuk semua usia. Celestial Dragon berbagi aset remaja dan dewasa. Berkas `oyen.glb` lama tercatat terpisah dari hasil konversi di folder `oyen/`.

| Berkas                 |    Byte | Vertex | Segitiga | Mesh | Material | Tulang | Klip | Gambar |
| ---------------------- | ------: | -----: | -------: | ---: | -------: | -----: | ---: | -----: |
| `celestial/0/LOD0.glb` | 3491036 |  10938 |    18224 |    1 |        1 |     37 |   13 |      3 |
| `celestial/0/LOD1.glb` | 1588220 |   5785 |     8918 |    1 |        1 |     37 |   13 |      3 |
| `celestial/0/LOD2.glb` |  905032 |   2924 |     4018 |    1 |        1 |     37 |   13 |      3 |
| `celestial/0/LOD3.glb` |  663860 |   1814 |     2202 |    1 |        1 |     37 |   13 |      3 |
| `celestial/1/LOD0.glb` | 3532436 |  11123 |    18508 |    1 |        1 |     37 |   13 |      3 |
| `celestial/1/LOD1.glb` | 1592080 |   5729 |     8686 |    1 |        1 |     37 |   13 |      3 |
| `celestial/1/LOD2.glb` |  901244 |   2883 |     3864 |    1 |        1 |     37 |   13 |      3 |
| `celestial/1/LOD3.glb` |  661700 |   1803 |     2156 |    1 |        1 |     37 |   13 |      3 |
| `celestial/LOD0.glb`   | 8502704 |  52869 |    77232 |    6 |        6 |     55 |   11 |      4 |
| `celestial/LOD1.glb`   | 3940788 |  27156 |    37490 |    6 |        6 |     55 |   11 |      4 |
| `celestial/LOD2.glb`   | 1986296 |  11196 |    13458 |    6 |        6 |     55 |   11 |      4 |
| `celestial/LOD3.glb`   | 1275676 |   4765 |     5972 |    6 |        6 |     55 |   11 |      4 |
| `kirana/LOD0.glb`      | 2797900 |  13095 |    22300 |    3 |        3 |     30 |    6 |      1 |
| `kirana/LOD1.glb`      | 1330920 |   6359 |    10266 |    3 |        3 |     30 |    6 |      1 |
| `kirana/LOD2.glb`      |  991108 |   2881 |     4328 |    3 |        3 |     30 |    6 |      1 |
| `naga/0/LOD0.glb`      | 5175896 |  12891 |    21146 |    1 |        1 |     37 |   13 |      3 |
| `naga/0/LOD1.glb`      | 2117640 |   6984 |    10598 |    1 |        1 |     37 |   13 |      3 |
| `naga/0/LOD2.glb`      | 1029592 |   3549 |     4782 |    1 |        1 |     37 |   13 |      3 |
| `naga/1/LOD0.glb`      | 5199836 |  12896 |    21146 |    1 |        1 |     37 |   13 |      3 |
| `naga/1/LOD1.glb`      | 2101264 |   6786 |    10186 |    1 |        1 |     37 |   13 |      3 |
| `naga/1/LOD2.glb`      | 1013884 |   3401 |     4488 |    1 |        1 |     37 |   13 |      3 |
| `naga/2/LOD0.glb`      | 5763396 |  15035 |    24166 |    1 |        1 |     37 |   13 |      3 |
| `naga/2/LOD1.glb`      | 2255764 |   7397 |    10644 |    1 |        1 |     37 |   13 |      3 |
| `naga/2/LOD2.glb`      | 1120132 |   3774 |     4616 |    1 |        1 |     37 |   13 |      3 |
| `naga/3/LOD0.glb`      | 5465712 |  15056 |    24166 |    1 |        1 |     37 |   13 |      3 |
| `naga/3/LOD1.glb`      | 2183944 |   7397 |    10678 |    1 |        1 |     37 |   13 |      3 |
| `naga/3/LOD2.glb`      | 1104044 |   3753 |     4616 |    1 |        1 |     37 |   13 |      3 |
| `nila/LOD0.glb`        | 2217564 |  11615 |    20532 |    3 |        3 |     29 |    8 |      1 |
| `nila/LOD1.glb`        | 1231608 |   6983 |    11990 |    3 |        3 |     29 |    8 |      1 |
| `nila/LOD2.glb`        |  970480 |   2991 |     4794 |    3 |        3 |     29 |    8 |      1 |
| `oyen.glb`             |  100868 |   5442 |     4158 |    1 |        1 |      9 |    0 |      1 |
