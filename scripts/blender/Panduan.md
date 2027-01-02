# Luruskan Jahitan Lengan untuk Blender 5

Alat opsional ini membantu merapikan pola T-Pose secara manual. Simpan salinan pola sebelum menyunting. Untuk mencoba tanpa memasang add-on, buka **Scripting → Text Editor → Open**, pilih `tcw_luruskan_lengan.py` lalu klik **Run Script** satu kali. Untuk memakainya lagi setelah Blender ditutup, pasang file Python tersebut melalui **Preferences → Add-ons → Install from Disk**.

1. Gunakan tampak depan dengan lengan horizontal sepanjang sumbu X dunia dan tinggi pada sumbu Z. Kerjakan satu panel pakaian dalam **Edit Mode → Edge Select**.
2. Hilangkan seleksi lain. Pilih satu rangkaian tepi yang menyambung dari titik stabil di bahu ke arah siku, minimal dua edge. Berhenti sebelum lipatan atau manset yang ingin dipertahankan. Kedua titik ujung menjadi patokan kemiringan. Untuk hasil horizontal, pilih dua titik setinggi sama.
3. Jalankan **Edge → Luruskan Jahitan Lengan** atau cari namanya dengan **F3**. Di **F9**, atur **Kekuatan** antara 0 dan 1. Mulai dari 0,7 untuk kain dengan lipatan alami. Nilai 1 meratakan seluruh jalur ke garis lurus.
4. **Baris sekitar** mengatur sejauh mana pergeseran menyebar melalui edge yang terhubung. Nilai 0 hanya menggerakkan bagian dalam jalur. Gunakan 1–2 untuk transisi lembut. Periksa ketiak dan jarak kain terhadap kulit.
5. Ulangi untuk sisi belakang dan panel terpisah dengan titik ujung dan pengaturan yang sama. Dua panel yang bertemu tanpa berbagi vertex perlu dikerjakan masing-masing. Periksa dari samping dan saat siku ditekuk. Gunakan **Undo** bila perlu.

Alat ini hanya menggeser tinggi vertex. Posisi X dan Y, UV, bobot rig, serta topologi dipertahankan. Jalur bercabang, tertutup, tegak, atau yang berbalik arah pada sumbu X akan ditolak. Gunakan pola yang memang terbentang dalam T-Pose sebelum deformasi rig. Jangan mengubah rest pose produksi.

Perubahan manual berlaku pada file Blender yang sedang disunting. Generator game membuat ulang pola dari kode. Simpan koreksi permanen di sumber pola dan ulangi uji outfit sebelum memperbarui aset.
