# Kesiapan Mix & Match Outfit V6.0

V5.9 memeriksa kemampuan viewer untuk merender mannequin dengan atasan, bawahan, outerwear, dan aksesori dalam satu scene. Pengujian multi-layer tersedia sebagai fixture pengembangan. Katalog dan Studio publik tetap menggunakan alur satu garment.

## Struktur saat ini

- `src/outfit-layers.js` mengelola slot `baseTop`, `bottom`, `outerwear` dan `accessory` melalui satu Three.js Group. Semua model memakai koordinat fisik mannequin dalam meter, dengan sumbu Y ke atas dan Z ke depan. Kompatibilitas dicek dua arah. Slot terisi dan model yang sudah berada dalam outfit ditolak sebelum scene berubah.
- `dist/library.js` menyediakan slot, daftar lapisan kompatibel, titik pemasangan, cakupan tubuh, ketebalan kain, jarak untuk lapisan dalam, dimensi, dan data fit. Kompatibilitas ini menunjukkan bahwa dua kategori dapat dipasang bersama. Kecocokan visual per SKU memerlukan pemeriksaan tambahan.
- Fitter atasan, bawahan, outerwear, dan topi menyesuaikan mesh pada profil mannequin. Fitter atasan dan outerwear memproyeksikan kontak terhadap permukaan tubuh menggunakan irisan horizontal. `innerLayerClearance` tersedia pada data katalog dan belum digunakan untuk memproyeksikan pakaian luar terhadap pakaian dalam.
- Asset GLB mannequin dan 25 desain memakai deformasi posisi vertex dan kalkulasi ulang normal. Audit GLB menemukan nol `skins`, sehingga calon outfit saat ini berbagi mannequin statis berukuran variabel. Rig animasi akan memerlukan keputusan authoring terpisah.
- GLB cache menyimpan buffer terenkode dengan batas ukuran. Model hasil decode memiliki resource sendiri. `detachGarment(slot)` memindahkan kepemilikan model ke pemanggil. Tes menggunakan `releaseScene` untuk membuang model yang dilepas setelah renderer selesai memakainya.

## Fixture pengembangan

Jalankan dari root repo dengan dependency Node.js terpasang dan Playwright Python tersedia.

```powershell
python tools/check_outfit_layers.py --edge "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
```

Gunakan opsi `--screenshot <path>` untuk memeriksa pose akhir. Fixture hanya melayani loopback dan tidak masuk `dist/`.

Fixture lulus di Microsoft Edge headless menggunakan SwiftShader. Ia memuat mannequin dan empat GLB produksi, yaitu Core Oversized Tee M, Transit Cargo Pants M, Form Utility Jacket L, dan Field 6-Panel Cap One Size. Geometri tetap memiliki bounding box terhingga pada profil sintetis 160 cm/53 kg, 191 cm/83 kg, serta 175 cm/65 kg. Tes juga menolak pemasangan ganda dan lapisan inkompatibel. Melepas dan memasang kembali cargo tidak mengubah slot pakaian lain.

| Kondisi | Draw calls | Segitiga | Geometri | Tekstur |
| --- | ---: | ---: | ---: | ---: |
| Mannequin dan empat garment | 6 | 59.214 | 6 | 8 |
| Cargo dilepas dan dilepas resource-nya | 5 | 46.022 | 5 | 6 |
| Semua resource scene dilepas | 0 | 0 | 0 | 0 |

Angka memakai `renderer.info` pada frame fixture dengan pencahayaan dasar dan tanpa shadow map. Pemeriksaan visual menunjukkan bagian lengan kaus menerobos bahu dan lengan jaket pada kombinasi uji. Fixture menguji perakitan, perubahan profil, dan pelepasan resource. Pemeriksaan kontak antarpakaian dan ukuran ekstrem masih diperlukan sebelum fitur publik.

## Audit aset dan peluang berbagi

Seluruh 26 GLB memiliki total 38 primitive. Empat belas berkas memiliki satu primitive dan satu material, sedangkan dua belas memiliki dua primitive dan dua material. Setiap garment membawa dua PNG 128 × 128. Mannequin tidak membawa tekstur. Dari 50 PNG yang tertanam, terdapat 24 payload SHA-256 unik. Enam payload unik dipakai berulang, dan satu payload dipakai di sembilan lokasi. Temuan ini menunjukkan peluang berbagi tekstur saat beberapa garment hidup di scene yang sama.

Delapan tekstur pada fixture mengandung sekitar 0,50 MiB piksel dasar bila terurai ke RGBA8. Mipmap, buffer render, shadow map dan driver menambah biaya. VRAM aktual tidak diukur. Asset V5.8 sudah memakai Meshopt, peta kain kecil, dan satu GLB per desain untuk seluruh warna. KTX2/Basis atau Draco layak diuji bila profil outfit multi-layer menunjukkan penghematan yang lebih besar dari biaya decoder dan upload pada perangkat sasaran. Pertahankan generator dan uji siluet pada setiap perubahan format. [Profil aset V5.8](v58-assets.md)

## Rancangan V6.0

1. Gunakan satu scene, renderer, kamera, dan mannequin untuk satu outfit. Simpan state pemilihan per slot berisi SKU, ukuran, dan varian. Pisahkan state outfit dari DOM dan cache render.
2. Saat mengganti satu lapisan, unduh dan bentuk kandidat terlebih dahulu. Periksa saldo resource, kompatibilitas serta versi permintaan slot, lalu pasang kandidat dalam satu transaksi. Lepas model terdahulu setelah kandidat berhasil. Buang kandidat kedaluwarsa dan tangani loading gagal per slot.
3. Pertahankan posisi, normal dan material berwarna sebagai milik instance garment. Bila tekstur memang identik, gunakan pool per hash dengan hitungan referensi. Sertakan color space, sampler, kanal dan resolusi dalam key pool. Lepas tekstur dan `ImageBitmap` pada referensi terakhir. Hindari berbagi atribut geometri yang akan ditulis fitter.
4. Bentuk mannequin saat profil berubah. Terapkan fitter per slot menggunakan hasil tubuh yang sama, lalu selesaikan kontak dari lapisan dalam ke luar. Gunakan zona tubuh dan landmark untuk batas proyeksi. Ukur neckline, bagian bahu, jatuhnya lengan, kelim bertumpuk, perpotongan pinggang, dan volume hood terhadap topi.
5. Susun matriks kombinasi dari pasangan SKU dan ukuran. Verifikasi pose depan, samping, belakang, perubahan profil, serta clipping setelah perubahan ukuran. Tolak kombinasi yang belum memenuhi toleransi. Pengurutan render dapat membantu aksesori transparan, sementara penetrasi mesh memerlukan perbaikan geometri.
6. Ukur draw calls, frame time, resolusi, texture counts, puncak resource saat penggantian, dan pelepasan setelah keluar. Pakai hasil itu untuk menentukan budget per tier Auto, Eco, dan High Quality. Ukur perangkat mobile fisik ketika perangkat tersedia.
