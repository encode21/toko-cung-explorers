# Kepulauan Seribu

Naik speedboat dari Dermaga Cung. Untuk pulang ke Jakarta, gunakan speedboat atau yacht di dermaga pulau. Perjalanan ini gratis.

## Penduduk dan pengunjung

| Tempat                           | Karakter         | Kegiatan                                                           |
| -------------------------------- | ---------------- | ------------------------------------------------------------------ |
| Dermaga kedatangan               | Kapten Damar     | Menyambut penumpang dan memberi petunjuk tentang kapal dan jet ski |
| Bar pantai                       | Mbak Nara        | Melayani pengunjung di balik meja bar                              |
| Lobi resor                       | Mbak Kinan       | Menjelaskan lokasi vila                                            |
| Tepi laguna                      | Bang Jati        | Memanggang jagung                                                  |
| Jalur dermaga, laguna, dan resor | Niko, Tari, Arga | Berkeliling dan berhenti saat diajak mengobrol                     |

Dekati karakter lalu ketuk tanda tanya untuk berbicara. Rute dan posisi disimpan di [people.ts](../src/game/seribu/people.ts), percakapan di [scripts.ts](../src/game/npc/scripts.ts).

## Menyelam

Berenang ke air dengan kedalaman minimal 2,35 m. Ketuk panah di bawah ombak atau tekan **F**. Gerakkan joystick atau gunakan **WASD** untuk berenang. Ketuk panah naik, tekan **F** lagi, atau gunakan tombol lompat untuk kembali ke permukaan. Untuk melompat keluar dari air, tekan lompat sekali lagi di permukaan.

Karakter menjaga jarak dari dasar laut dan otomatis naik saat kedalaman kurang dari 2,05 m. Kolam dangkal tetap memakai kontrol renang biasa. Coba lihat ikan di sekitar terumbu di sisi luar dermaga. Posisi terumbu dan gerak ikan ada di [reef-model.ts](../src/game/seribu/reef-model.ts). Ikan di terumbu merupakan bagian dari pemandangan. Gunakan aksi memancing di tepi pantai atau dermaga untuk memperoleh ikan.

## Jet ski

Pilih jet ski kuning atau ungu di ujung dermaga. Dorong joystick ke depan atau tekan **W** untuk melaju. Belok dengan joystick atau **A/D**. Tekan **Rem** atau **Spasi** untuk berhenti. Di dekat pantai, laju berkurang bertahap sejak sekitar 6 m dari garis air. Jet ski bisa naik sedikit ke pasir. Untuk lepas, arahkan kembali ke laut atau mundur dengan joystick atau **S**. Gunakan **Turun** untuk meninggalkan jet ski.

Pemain lain di dekatmu bisa melihat jejak buih jet ski. Setiap jejak mengikuti arah dan kecepatan pengendara, lalu memudar ketika jet ski berhenti.

## Memancing bersama

Buka **Tas → Alat Pancing** dan ketuk **Pakai** untuk membawa joran di pundak. Ketuk tanda silang untuk menyimpannya. Pilihan joran untuk memancing tetap sama.

Di tepi pantai atau dermaga, ketuk ikon pancing atau tekan **F**. Teman di dekatmu bisa melihat lemparan, pelampung, dan saat kamu menarik senar. Ketuk **Pamer** setelah mendapat ikan atau **Pamerkan** dari detail ikan di Tas. Tombol **Pamer** di atas tombol lompat menampilkan kembali nama, panjang, dan kualitas ikan tanpa mengirim pesan ke chat.

## Masuk kembali

ID lokasi adalah `seribu`. Pusat peta berada di X = −1500 dan Z = 0. Titik cadangan di dermaga mengikuti `SERIBU_DOCK.spawn` di [model.ts](../src/game/seribu/model.ts). [Pemulihan posisi pulau](../src/game/seribu/resume.ts) mempertahankan lantai vila, menempatkan pemain yang beristirahat di dekat perabot, dan mengangkat penyelam ke permukaan air atau ke atas dek jika berada di bawahnya. Jet ski kembali ke tempat sewanya pada sesi baru.

Ikuti [panduan penyimpanan lokasi](lokasi-baru.md) untuk aturan per akun, batas waktu pulang, dan pengujian server. Jalankan `node --import tsx --test tests/seribu*.test.mjs tests/swimming*.test.mjs tests/resume.test.mjs` untuk memeriksa lokasi ini.
