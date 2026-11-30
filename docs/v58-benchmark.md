# ARKAVAN V5.8 · hasil profil resource

Setiap konfigurasi menjalani 75 pembukaan produk pada profil Chrome baru. Urutan 25 desain diulang tiga kali. Setiap sesi memilih varian terakhir, ukuran terakhir, dan kamera ¾. Mode bergantian antara Live 3D dan Virtual Try-On, dengan 15 kali kembali ke Foto. Angka di bawah berasal dari build V5.5 pada commit `47fd402` dan build rilis V5.8 yang memakai 26 GLB teroptimasi. Pengujian regresi dan putaran benchmark berjalan berdekatan pada host yang sama. Gunakan pengukuran berurutan di bagian berikut untuk membandingkan waktu dan FPS.

## Perubahan yang memengaruhi resource

- Pada V5.5, masuknya Studio ke viewport mengaktifkan Three.js. Cache menahan hingga enam file beserta scene hasil decode, lalu viewer menyalin geometri, material dan tekstur. Pergantian warna sudah menggunakan GLB yang sama. Audit menemukan 26 hash GLB yang berbeda.
- V5.8 baru memuat modul Three.js dan GLB setelah tindakan membuka preview. Detail dan Studio berbagi satu pemilik preview. Beralih ke Foto, keluar dari bagian Studio, membuka keranjang, menutup detail, atau menyembunyikan tab membatalkan permintaan dan melepas scene. Produk, ukuran, serta input kalkulator dikelola terpisah dari renderer.
- Cache LRU Standard menyimpan byte GLB terenkode, hingga dua berkas dan 768 KiB secara total. Eco melewati cache itu. Fetch GLB memakai `cache: 'no-store'`. Satu scene memiliki resource hasil decode sendiri. Pergantian model atau mode 3D di Studio memakai ulang renderer sambil melepaskan scene sebelumnya. Buffer posisi acuan tetap diperlukan selama Try-On agar pengguna bisa mengganti ukuran secara berulang. Hasil parse native yang telanjur berjalan dibuang setelah selesai bila permintaannya dibatalkan.
- Eco memakai rasio piksel maksimum 0,75, pencahayaan sederhana, tanpa shadow map atau antialiasing multisample. Pada jalur ImageBitmap, albedo didekode ke 64 × 64 dan normal map dilewati. WebGL Standard membatasi rasio piksel hingga 1,25. Kedua mode menggambar ketika kamera, ukuran, warna, atau profil berubah. Putaran otomatis yang diaktifkan pengguna membutuhkan frame berkelanjutan.
- Foto katalog tersedia dalam WebP. Grid meminta gambar ketika kartu mendekati layar dan pemilih model memakai thumbnail kecil. Lima foto keluaran lama sudah digantikan oleh foto varian yang digunakan katalog. Generator disimpan. Wishlist, keranjang, riwayat demo dan preferensi lokal pengguna tetap dipertahankan.

## Unduhan dan disk

| Metrik | V5.5 | V5.8 Standard | V5.8 Eco |
|---|---:|---:|---:|
| Isi respons saat pertama membuka landing (KiB) | 401,36 | 350,44 | 350,44 |
| Permintaan GLB di landing | 0 | 0 | 0 |
| Viewer / permintaan GLB setelah menggulir ke Studio tanpa klik | Ya / 1 | Tidak / 0 | Tidak / 0 |
| Folder produksi `dist` (MiB) | 14,28 | 5,96 | 5,96 |
| Seluruh GLB dalam build (MiB) | 12,05 | 3,78 | 3,78 |
| Cache HTTP Chrome setelah 75 pembukaan (MiB) | 18,99 | 6,94 | 6,94 |
| Pemakaian storage origin dalam StorageManager (byte) | 0 | 0 | 0 |
| Jumlah IndexedDB / Cache Storage / registrasi service worker | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |

Ukuran isi file sumber yang dilacak Git, termasuk dokumentasi dan dist, sekitar 18.28 MiB pada V5.5 dan 10.01 MiB pada checkout V5.8 ini. Dependensi lokal node_modules menggunakan 39.87 MiB tambahan. Riwayat Git menyimpan versi aset lama. Ketiganya merupakan ruang kerja pengembang. Browser hanya mengakses file yang disajikan dari dist.

Folder Cache milik profil uji diukur setelah Chrome ditutup. Nilainya meliputi file indeks serta cache HTTP dan tidak termasuk cache shader, kode, atau storage profil Chrome lain. Pengisian HTTP cache bergantung pada header hosting. Pengukuran menggunakan SimpleHTTPRequestHandler lokal dengan Last-Modified. Transfer awal menjumlahkan encodedBodySize dari Navigation dan Resource Timing, tanpa header HTTP. Semua ukuran build memakai byte di filesystem sebelum kompresi transport.

## Memori, resource GPU dan pemuatan

| Metrik | V5.5 | V5.8 Standard | V5.8 Eco |
|---|---:|---:|---:|
| Puncak JS heap tersampel 50 ms (MiB) | 33,85 | 21,90 | 23,98 |
| Puncak V8 usedSize CDP pada titik setelah aktivasi (MiB) | 18,25 | 17,29 | 17,14 |
| Puncak external backing store CDP pada titik setelah aktivasi (MiB) | 14,61 | 4,19 | 4,41 |
| Puncak backing buffer atribut/index scene aktif (MiB) | 1,35 | 0,69 | 0,69 |
| Estimasi RGBA8 gambar material aktif, maksimum (MiB) | 0,50 | 0,12 | 0,02 |
| Geometry / texture / draw calls maksimum | 5 / 4 / 4 | 5 / 6 / 4 | 3 / 1 / 3 |
| Segitiga maksimum per frame | 53726 | 32286 | 32284 |
| Sesi tanpa uncaught page error | 75 | 75 | 75 |
| Median klik → siap Live 3D (ms) | 418,30 | 717,80 | 701,20 |
| Median klik → siap Try-On (ms) | 599,35 | 1.193,70 | 1.202,45 |
| P95 klik → siap, gabungan (ms) | 736,40 | 1.638,80 | 1.726,30 |
| FPS rotasi Core Tee, median 3 sampel | 9,70 | 6,60 | 11,30 |
| FPS tiap sampel dari 1,5 detik | 9,20 / 9,70 / 10,00 | 5,30 / 6,60 / 6,60 | 11,30 / 8,20 / 11,30 |

Peak 50 ms memakai `performance.memory` dengan precise-memory-info; alokasi singkat di antara sampel dapat terlewat. Titik CDP memakai Runtime.getHeapUsage. Backing store dapat mencakup ArrayBuffer, data WebAssembly, dan string eksternal. Angka-angka tersebut memiliki cakupan yang beririsan. Byte atribut/index dihitung satu kali per ArrayBuffer yang dapat dijangkau dari scene. Estimasi RGBA8 memakai dimensi gambar dengan empat byte per piksel. Alokasi mipmap, multisampling, shadow target, frame buffer, dan overhead driver memengaruhi penggunaan VRAM aktual.

Jumlah geometry, texture dan draw calls dibaca dari renderer.info Three.js untuk frame terakhir yang selesai. Setiap sesi aktif memastikan tepat satu renderer terpasang dengan context yang masih hidup. FPS menghitung pemanggilan render selama auto-rotation. Pengukuran ini menggunakan SwiftShader dan mencerminkan kondisi CPU mesin uji. Waktu klik → siap mencakup pemilihan produk, transfer localhost, decode, pemasangan scene, dan penyerahan frame pertama ke WebGL.

## Setelah satu, dua, dan tiga putaran

| Metrik | V5.5 | V5.8 Standard | V5.8 Eco |
|---|---:|---:|---:|
| Heap V8 pasca-GC pada Foto, 25 / 50 / 75 (MiB) | 5,68 / 5,83 / 5,92 | 5,48 / 5,72 / 5,83 | 5,33 / 5,59 / 5,65 |
| External backing store pasca-GC pada Foto, 25 / 50 / 75 (MiB) | 4,47 / 4,47 / 4,47 | 0,70 / 0,70 / 0,70 | 0,70 / 0,70 / 0,70 |
| Working set proses renderer pada Foto, 25 / 50 / 75 (MiB) | 251,44 / 260,94 / 276,38 | 232,48 / 232,82 / 241,74 | 225,01 / 231,81 / 241,36 |
| Working set proses GPU pada Foto, 25 / 50 / 75 (MiB) | 267,62 / 266,32 / 275,74 | 264,38 / 287,62 / 263,14 | 237,72 / 251,97 / 256,46 |
| Working set proses browser utama pada Foto, 25 / 50 / 75 (MiB) | 149,73 / 147,70 / 150,10 | 146,30 / 143,52 / 144,57 | 144,58 / 144,30 / 144,18 |
| Geometry / texture / renderer terbanyak pada 15 checkpoint Foto | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Geometry / texture / renderer setelah meninggalkan Studio | 3 / 4 / 1 | 0 / 0 / 0 | 0 / 0 / 0 |
| Heap setelah meninggalkan Studio dan GC (MiB) | 6,13 | 5,83 | 5,64 |

CDP meminta garbage collection setelah tiap lima aktivasi, saat scene masih aktif dan setelah kembali ke Foto. Titik pada putaran ke-25, 50, dan 75 berakhir dengan produk serta mode yang sama. Working set diambil dari proses profil Chrome uji melalui SystemInfo.getProcessInfo dan Windows GetProcessMemoryInfo. Halaman bersama bisa terhitung oleh beberapa proses. Working set proses GPU SwiftShader mencakup alokasi sistem, bukan pengukuran fisik VRAM. JIT, allocator, cache Chrome, dan driver dapat mempertahankan halaman memori meskipun scene sudah dilepas. Tiga putaran membatasi kesimpulan tentang sesi yang lebih lama.

## Fallback software

| Metrik | V5.5 | V5.8 Standard | V5.8 Eco |
|---|---:|---:|---:|
| Resolusi aktual canvas saat Live 3D | 610 × 455 | 480 × 358 | 320 × 239 |
| ImageData RGBA + float32 depth buffer (MiB) | 2,12 | 1,31 | 0,58 |
| Backing store saat aktif / Foto sesudah GC (MiB) | 4,12 / 1,30 | 2,60 / 0,69 | 1,68 / 0,69 |

Pengukuran Canvas2D memblokir WebGL melalui hook pengujian, membuka Core Oversized Tee, mengganti warna dan ukuran XL, memutar ke kamera ¾, kemudian menutup scene. Perhitungan delapan byte per piksel berasal dari ImageData RGBA8 dan float32 depth. Renderer juga menyimpan geometri dan buffer per vertex untuk proyeksi dan pencahayaan. Canvas sudah terlepas dari DOM pada ketiga checkpoint Foto.

## Putaran berurutan dan kontrol sesi lebih panjang

Satu putaran tambahan per versi menjalankan 25 pembukaan secara berurutan setelah uji browser lain selesai. Sampel FPS berasal dari satu interval putaran Core Tee sepanjang 1,5 detik per konfigurasi.

| Metrik | V5.5 | V5.8 Standard | V5.8 Eco |
|---|---:|---:|---:|
| Median klik ke tampilan siap (ms) | 685,10 | 649,00 | 511,00 |
| FPS rotasi Core Tee | 3,90 | 6,60 | 13,30 |

Uji terpisah menjalankan 200 pergantian pada Standard. Pengukuran kontrol menjalankan 250 pergantian dalam Chrome tanpa sambungan DevTools dan membaca working set proses dari Windows. Kedua pengujian memakai SwiftShader. Seluruh checkpoint Foto pada kontrol memiliki nol kanvas.

| Checkpoint | Heap V8 setelah GC (MiB) | Backing store CDP (MiB) | Working set renderer (MiB) |
|---|---:|---:|---:|
| CDP Standard 25 | 5,48 | 0,70 | 234,51 |
| CDP Standard 100 | 5,89 | 0,70 | 247,50 |
| CDP Standard 200 | 6,04 | 0,70 | 280,96 |
| Chrome tanpa DevTools 200 | 7,46 | — | 291,48 |
| Chrome tanpa DevTools 225 | 7,47 | — | 291,61 |
| Chrome tanpa DevTools 250 | 7,47 | — | 291,10 |

Pada uji dengan CDP, backing store setelah Foto bertahan di sekitar 0,70 MiB hingga pergantian ke-200. Working set proses renderer CDP masih meningkat. Pada Chrome tanpa DevTools, working set renderer mendatar di sekitar 291 MiB pada pergantian 200–250. Working set GPU berfluktuasi. Hasil ini mendukung pelepasan resource aplikasi dalam skenario uji. Penggunaan VRAM fisik dan perangkat ponsel belum diukur.

Ulangi kontrol tanpa DevTools pada Windows dengan `python tools/check_chrome_memory.py --switches 250 --out native.json`.

## Reproduksi

Mesin uji memakai Windows 11, Intel Core i5-12450H dan Chrome/158.0.8127.37 headless dengan SwiftShader pada viewport 1280 × 900, DPR 1. Jalankan setiap perintah secara berurutan dari root repository. Playwright dan Chromium diperlukan. Pada Windows, CHROME_PATH dapat diisi dengan lokasi Google Chrome yang terpasang.

~~~powershell
python -m pip install playwright
python -m playwright install chromium
python tools/benchmark_resources.py --revision 47fd402 --out before.json
python tools/benchmark_resources.py --out standard.json
python tools/benchmark_resources.py --eco --out eco.json
~~~

Tambahkan `--software-only` untuk pengukuran Canvas2D. Harness memakai server localhost sementara dan profil baru per konfigurasi. Salinan baseline dibuat dari git archive. Repository, folder dokumentasi, generator, node_modules dan riwayat Git menggunakan disk pengembang di luar origin browser. Perintah `git count-objects -vH` memperlihatkan ruang objek Git lokal yang dapat berbeda antar-checkout. Situs hanya menerbitkan isi dist.
