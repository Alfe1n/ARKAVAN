# ARKAVAN V5.9 · Rendering adaptif

Pada V5.8, satu kualitas berlaku sepanjang sesi WebGL. Foto sudah menjadi mode awal dan scene yang diam sudah memakai render on demand. Beban terbesar muncul ketika model diputar dengan bayangan VSM dan ukuran drawing buffer tetap. Pergantian tab juga melepas preview, sehingga pengguna harus membuka model lagi. V5.9 mengubah kebijakan frame aktif serta suspensi, sambil mempertahankan GLB dan desain V5.8.

## Kontrol kualitas

| Pilihan | Raster | Pencahayaan dan tekstur |
| --- | --- | --- |
| Auto (default) | Mulai di Balanced atau tingkat rendah saat viewport sempit dan perangkat melaporkan memori rendah, atau Save-Data aktif. Skala berubah dari tier Eco hingga High berdasarkan frame aktif. | Pada tier Eco, target bayangan dilepas dan pencahayaan disederhanakan. Tekstur tetap terpasang ketika tier berubah agar perpindahan tidak perlu fetch, decode, atau remount. |
| Eco | DPR hingga 0,75, sekitar 320.000 piksel maksimum. Rotasi otomatis dibatasi mendekati 30 FPS. | Tanpa shadow map atau MSAA. Normal map dilewati. Albedo 64 × 64 bila decoder ImageBitmap mendukung. Cache model terenkode dilewati. |
| High Quality | DPR hingga 1,6, sekitar 1,3 juta piksel maksimum. | Material penuh, pencahayaan studio, bayangan PCF, serta antialiasing jika tersedia saat konteks baru dibuka. |

Balanced membatasi DPR hingga 1 dan drawing buffer sekitar 640.000 piksel. Rotasi otomatis dibatasi mendekati 60 FPS pada Balanced dan High. Semua tier mengikuti DPR layar dan batas perangkat. Pada transisi tier Auto, konteks, GLB, state kamera dan profil tubuh dipertahankan. Pergantian pilihan pengguna dapat memuat ulang preview agar kebijakan tekstur dan antialiasing bisa diterapkan dengan konsisten. Eco yang dipilih pengguna pada versi sebelumnya tetap dihormati. Auto adalah default untuk sesi tanpa preferensi.

Auto mengambil jeda antargambar dan durasi pengajuan frame saat kontrol bergerak. Pelemahan kualitas memerlukan 14 sampel aktif dan rata-rata frame di atas 25 ms, dengan jeda minimal 1,8 detik antarpengurangan. Peningkatan memerlukan setidaknya 100 sampel aktif, biaya pengajuan di bawah 8 ms, dan jeda 9 detik setelah pergantian tier terakhir. Ambang cadence untuk naik dari Eco mempertimbangkan batas 30 FPS. Kontrol memakai rata-rata eksponensial. Jeda idle dan visibility dihapus dari sampling. Durasi pengajuan CPU memberi masukan tambahan untuk governor, tanpa mengasumsikan pengukuran waktu GPU.

## Jadwal frame dan perangkat sentuh

Frame diminta saat kamera, warna, ukuran, pencahayaan, atau viewport berubah. Damping melanjutkan frame selama kamera masih bergerak. Rotasi otomatis dapat diaktifkan dari UI. Browser yang meminta reduced motion tidak memulai putaran otomatis dan tidak memakai damping. Saat tab tersembunyi atau kanvas keluar dari viewport, frame terjadwal dibatalkan. Ketika kanvas kembali terlihat, sesi yang masih terbuka menggambar lagi. Keluar dari area Studio, kembali ke Foto, atau menutup detail membatalkan pemuatan dan melepas scene.

Canvas memberi scroll vertikal satu jari kepada browser. Drag horizontal dan pinch yang diterima canvas tetap mengontrol model. Tombol kamera, kualitas, dan mode memakai target sentuh minimum 44 px di perangkat coarse-pointer. Pengaturan Photo-first berlaku pada setiap pembukaan Studio.

## Kepemilikan resource

- Cache LRU menyimpan byte GLB terenkode untuk maksimal dua berkas dan total 768 KiB. Scene dan tekstur hasil decode dimiliki preview aktif. Eco melewati cache ini. Detail dan Studio tetap memakai satu pemilik preview.
- Parse GLB dijalankan berurutan. Sinyal abort memutus unduhan jika bisa, melewati parse yang masih antre dan membuang hasil parse yang tidak lagi relevan. Hanya permintaan produk aktif yang dapat menyetel state siap.
- Selama pergantian pakaian, renderer dapat dipakai ulang dengan konteks yang cocok. Teardown menghapus listener, rAF, orbit controls, geometry, material, texture, ImageBitmap, skeleton dan shadow target milik scene. Konteks hilang memakai fallback Foto atau Canvas2D yang sudah tersedia.
- Ketika tab di latar, sesi yang masih terbuka menahan scene untuk melanjutkan tanpa unduhan baru. Batas cache tetap berlaku dan keluar dari Studio melepas scene.
- GLB sudah memakai Meshopt dan tekstur 128 × 128. V5.9 mempertahankan 26 berkas biner. Lihat [audit aset V5.8](v58-assets.md) dan [kesiapan V6.0](v60-mix-match-readiness.md).

## Diagnostik developer

Tambahkan `?studio-debug=1#studio`, lalu buka Live 3D atau Try-On. Overlay lokal menampilkan FPS dan rata-rata waktu frame selama aktivitas terakhir, kualitas yang dipilih dan tier aktif, ukuran raster, DPR, draw call, segitiga, geometri, tekstur, jumlah model, jumlah renderer WebGL dan byte cache terenkode. Setelah aktivitas berakhir, overlay menampilkan idle. Untuk Canvas2D, penghitung renderer WebGL bernilai nol.

Estimasi memori menjumlahkan buffer geometri unik serta tekstur RGBA8 tingkat dasar. Mipmap, framebuffer, MSAA, overhead driver, dan VRAM di luar cakupannya. Canvas2D menghitung buffer utama di JavaScript. Overlay hanya berjalan jika query developer aktif serta dibuang bersama preview. Mode ini tidak membaca profil tubuh atau mengirim telemetri.

WebGL2 tetap dibutuhkan untuk Virtual Try-On. Tampilan Foto dan jalur Live 3D Canvas2D menyediakan fallback. Hasil Edge dan batas pengukuran dicatat di [audit performa](v59-performance-audit.md).
