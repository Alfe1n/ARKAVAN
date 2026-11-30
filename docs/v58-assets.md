# Profil aset V5.8

Perbandingan memakai 25 desain dan satu mannequin dari commit `47fd402`. Asset WebGL dan renderer kompatibilitas memakai satu GLB per desain untuk semua warna.

| Ukuran seluruh library | Sebelum | Sesudah |
|---|---:|---:|
| GLB di disk, byte | 12.637.120 | 3.959.044 |
| Segitiga, semua material | 436.182 | 244.244 |
| Buffer atribut dan indeks setelah decode, byte | 10.631.172 | 6.246.912 |
| Piksel tekstur tertanam | 1.867.776 | 819.200 |
| Estimasi tekstur RGBA8 tanpa mipmap, byte | 7.471.104 | 3.276.800 |
| Dimensi tekstur terbesar | 256 × 256 | 128 × 128 |
| GLB dengan hash SHA-256 unik | 26 | 26 |

Jumlah byte geometri menghitung setiap bufferView satu kali. Estimasi tekstur memakai empat byte per piksel tanpa overhead allocator dan mipmap. Angka agregat mencakup seluruh katalog. Memori aktual satu sesi bergantung pada produk, mannequin, dan mode.

## Pipeline dan keputusan

`tools/optimize_glb.mjs` menyederhanakan mesh dengan meshoptimizer. Posisi ekstrem dikunci dan batas panel terbuka dipertahankan agar siluet dan sambungan tetap stabil. Normal digunakan sebagai atribut pembatas. Primitive hias berindeks kurang dari 3.000 dipertahankan. Mannequin memakai toleransi lebih ketat pada wajah dan tangan. Vertex yang terpakai dipadatkan per primitive sehingga bagian logam, kancing, atau motif dapat dimuat tanpa menyalin ulang vertex badan. Posisi float dalam meter dibulatkan ke grid 0,01 mm. Normal dan UV tetap berupa float.

Benchmark codec membandingkan geometri yang sudah disederhanakan dengan dan tanpa EXT_meshopt_compression. Sebanyak 6.246.912 byte geometri menjadi 3.315.751 byte payload terkompresi, penghematan 46,9%. Decoder WASM bawaan Three.js pada Node di mesin pengembangan membutuhkan median 0,21 ms per GLB pada pengukuran ini. Waktu setiap bufferView dirata-ratakan dari lima decode sesudah WASM siap, kemudian dijumlahkan per GLB. Waktu unduh, startup WASM, parsing scene, konstruksi fitter, dan upload GPU berada di luar pengukuran codec.

GLTFLoader membaca ekstensi meshopt langsung. Renderer Canvas2D mendekode saat dipilih melalui `src/mesh-codec.js`. Satu file GLB menyimpan satu representasi geometry terkompresi. `tools/resize_fabric.py` memperkecil map berukuran lebih dari 128 px dan menormalisasi kembali vektor normal setelah resampling. Generator pola asli tetap tersedia.

## Verifikasi siluet

Uji merasterisasi mesh authoring dan mesh produksi dari depan, sudut 45°, samping, dan belakang pada kanvas 256 × 256 dengan skala fisik dan kamera yang sama. IoU mengukur luas irisan siluet dibagi luas gabungannya. Seluruh 104 perbandingan melewati ambang 0,98. Tabel menampilkan skor terendah dari empat sudut per aset. Tes ini mengukur siluet pose acuan. Detail jahit, deformasi pakaian, dan pencahayaan tetap perlu diperiksa pada preview. Seluruh 26 GLB hasil decode lulus validasi struktur Khronos tanpa error. Pengulangan pipeline menghasilkan 26 file identik dengan aset dalam rilis ini.

| Aset | KiB awal | KiB akhir | Segitiga awal | Segitiga akhir | IoU min. |
|---|---:|---:|---:|---:|---:|
| baggy-denim.glb | 298.7 | 99.4 | 11886 | 6536 | 0.99816 |
| bomber.glb | 545.7 | 180.2 | 22210 | 12214 | 0.99701 |
| boxy.glb | 475.9 | 140.4 | 12148 | 6686 | 0.99461 |
| cardigan.glb | 396.0 | 127.4 | 16664 | 9290 | 0.99638 |
| cargo-pants.glb | 580.3 | 174.0 | 23988 | 13192 | 0.99613 |
| cargo-shorts.glb | 303.8 | 98.9 | 12090 | 6648 | 0.99704 |
| chino.glb | 246.2 | 83.6 | 9642 | 5302 | 0.99550 |
| core-tee.glb | 649.6 | 188.9 | 19760 | 10868 | 0.99617 |
| denim-jacket.glb | 486.4 | 156.7 | 20242 | 11352 | 0.99666 |
| district-hoodie.glb | 1150.2 | 332.1 | 41824 | 23002 | 0.99552 |
| field-cap.glb | 338.7 | 110.4 | 13402 | 7370 | 0.99394 |
| form-jacket.glb | 979.3 | 285.5 | 33644 | 18502 | 0.99655 |
| graphic.glb | 564.6 | 184.7 | 13850 | 8396 | 0.99606 |
| henley.glb | 368.3 | 126.4 | 12624 | 7086 | 0.99376 |
| jogger.glb | 566.9 | 164.6 | 15588 | 8572 | 0.99455 |
| longsleeve.glb | 481.8 | 143.6 | 12312 | 6770 | 0.99464 |
| parachute.glb | 331.2 | 108.2 | 13308 | 7318 | 0.99808 |
| polo.glb | 416.4 | 136.4 | 13360 | 7456 | 0.99495 |
| studio-mannequin.glb | 210.1 | 86.5 | 11900 | 9282 | 0.99756 |
| sweatshorts.glb | 489.7 | 139.6 | 12492 | 6870 | 0.99810 |
| tank.glb | 242.4 | 88.9 | 9544 | 5248 | 0.99516 |
| utility-shirt.glb | 348.8 | 120.8 | 14152 | 8034 | 0.99565 |
| vest.glb | 447.6 | 148.1 | 18074 | 9940 | 0.99652 |
| wide-trousers.glb | 266.6 | 87.9 | 10674 | 5870 | 0.99638 |
| windbreaker.glb | 438.8 | 139.6 | 18390 | 10114 | 0.99629 |
| zip-hoodie.glb | 716.8 | 213.5 | 22414 | 12326 | 0.99634 |

## Reproduksi

Setelah `npm ci`, jalankan `npm run optimize:assets` setelah membangun ulang model dari generator sumber. Optimizer melewati file yang sudah terkompresi. Pillow dan NumPy diperlukan untuk normal dan warna kain. Untuk membandingkan output dengan sumber asli, gunakan direktori masukan dan keluaran yang berbeda.

```powershell
node tools/optimize_glb.mjs path/to/original-glbs path/to/optimized-glbs
python tools/check_glb_silhouettes.py path/to/original-glbs path/to/optimized-glbs
```
