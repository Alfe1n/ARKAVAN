# Audit performa ARKAVAN V5.9

## Metode

`tools/benchmark_adaptive.py` membandingkan folder `dist` dari komit V5.8 `af0bcdd` dengan kandidat V5.9. Keduanya disajikan melalui server HTTP lokal yang sama. Pengujian produksi menggunakan opsi `--url`.

Uji menggunakan Microsoft Edge 158.0.4370.45 headless di Windows, dengan SwiftShader dan konteks browser baru per kunjungan. Profil desktop menggunakan 1366 × 768 dan DPR 1. Profil mobile emulasi menggunakan 390 × 844, DPR 2, CPU diperlambat 4×, latensi tambahan 80 ms, serta throughput 8 Mb/s unduh dan 1,6 Mb/s unggah. Hasil ini tidak mewakili GPU atau baterai ponsel fisik.

Setiap sampel mengukur landing tanpa interaksi hingga sekitar 1,8 detik sesudah event load, membuka Foto di Studio, mengaktifkan Live 3D, lalu mengaktifkan Virtual Try-On. Pengukuran siap 3D menunggu status UI dan satu panggilan render. FPS menghitung panggilan render selama 4,5 detik rotasi otomatis. Distribusi waktu frame memakai jarak antar-pemanggilan render. Durasi pengiriman pekerjaan render memakai jam CPU dan dapat mencakup biaya SwiftShader. Keduanya tidak mengukur durasi kerja GPU fisik. Beban ini memakai rotasi Core Oversized Tee, mannequin dimuat sesudahnya.

Skor CLS memakai jendela sesi entri layout-shift. Waktu blocking lab menjumlahkan bagian long task di atas 50 ms dari FCP hingga akhir pengamatan. Ini memakai jendela lab tetap. INP pengguna nyata belum diukur. Konteks, draw calls, primitive, geometri, dan tekstur dibaca dari `renderer.info` dan daftar WebGL dengan referensi lemah. Working set proses Windows dan pembacaan heap CDP memberi ukuran yang berbeda dan tidak menunjukkan VRAM.

## Hasil pembandingan lokal

Nilai di bawah adalah median tiga kunjungan kecuali p50 dan p95 yang dihitung dari seluruh interval dalam jendela rotasi. Panggilan render awal sudah selesai sebelum jendela idle sesudah rotasi.

| Metrik | 5.8 Desktop | 5.9 Auto Desktop | 5.8 Mobile throttled | 5.9 Auto Mobile throttled |
| --- | ---: | ---: | ---: | ---: |
| Transfer awal (KiB) | 321,06 | 322,10 | 326,21 | 327,25 |
| LCP (ms) | 1.268 | 354 | 2.072 | 972 |
| CLS | 0,0004 | 0,0000 | 0,0000 | 0,0000 |
| Waktu blocking lab (ms) | 0 | 0 | 266 | 85 |
| Live 3D siap (ms) | 590 | 397 | 1.825 | 1.485 |
| Virtual Try-On siap setelah Live 3D (ms) | 295 | 124 | 773 | 561 |
| Rotasi otomatis (FPS) | 11,1 | 28,8 | 14,6 | 29,5 |
| Interval frame p50 (ms) | 96,6 | 35,0 | 67,7 | 34,9 |
| Interval frame p95 (ms) | 108,0 | 62,5 | 125,0 | 54,2 |
| Render submit p95 (ms) | 0,8 | 0,4 | 44,4 | 2,9 |
| Piksel viewport render selama rotasi | 332.415 | 186.480 | 227.700 | 81.810 |
| Draw calls selama rotasi | 2 | 1 | 2 | 1 |
| Segitiga per frame selama rotasi | 10.870 | 10.868 | 10.870 | 10.868 |
| Geometri / tekstur selama rotasi | 3 / 4 | 1 / 2 | 3 / 4 | 1 / 2 |
| Frame setelah settling, 1,5 dtk | 0 | 0 | 0 | 0 |
| Frame idle Try-On, 1 dtk | 1 | 2 | 2 | 2 |

Selisih transfer awal adalah +1.065 byte pada setiap profil. Ketiga kunjungan pada kedua profil memuat nol bundle 3D atau GLB sebelum interaksi. Ukuran `dist/` berubah dari 6.243.377 menjadi 6.250.241 byte (140 file pada keduanya).

LCP kandidat dan waktu blocking memakai dua sampel valid pada setiap profil. Satu kunjungan per profil tidak menghasilkan entri paint dalam jendela ukur. Rentang LCP yang terukur untuk baseline adalah 616–2.604 ms (desktop) dan 1.564–2.532 ms (mobile). Untuk kandidat rentangnya 252–456 ms dan 904–1.040 ms. Variasi host dan sampel kandidat yang hilang membatasi kesimpulan tentang peningkatan landing page.

Kedua versi mencapai nol frame setelah kamera statis. Pada Auto, viewport dan pekerjaan per frame turun selama rotasi sambil mempertahankan jumlah segitiga pakaian. Peningkatan terukur ada pada FPS dan interval frame saat 3D aktif.

Sampel mode eksplisit di desktop memakai satu kunjungan per mode. Pengujian regresi berjalan pada host yang sama saat pengambilan dua sampel ini. Penghitung menunjukkan jalur kualitas yang berbeda dan FPS menunjukkan kondisi host saat pengujian tersebut.

| Mode V5.9 | FPS | Piksel buffer | Draw calls | Geometri / tekstur |
| --- | ---: | ---: | ---: | ---: |
| Eco | 16,7 | 186.480 | 1 | 1 / 1 |
| High Quality | 7,5 | 332.415 | 2 | 2 / 3 |

## Uji switch dan cleanup

Urutan yang sama menjalankan 250 aktivasi V5.8 dan 250 aktivasi V5.9. Setiap kelompok berisi pembukaan Live 3D atau Try-On, perubahan warna, ukuran, sudut, dan kembali ke Foto setiap sepuluh aktivasi. Sampel Photo diambil setelah garbage collection CDP. Semua ukuran memori pada tabel berikut memakai MiB. Backing store CDP mencakup penyimpanan eksternal seperti ArrayBuffer. Working set adalah proses renderer Edge pada Windows.

| Checkpoint | V5.8 konteks / backing store / working set / JS heap | V5.9 konteks / backing store / working set / JS heap |
| --- | ---: | ---: |
| Sebelum Studio | 0 / 0,07 / 121,4 / 2,39 | 0 / 0,07 / 125,9 / 2,38 |
| 50 | 0 / 0,70 / 185,0 / 5,39 | 0 / 0,70 / 182,6 / 5,27 |
| 100 | 0 / 0,70 / 195,5 / 5,70 | 0 / 0,70 / 199,8 / 5,54 |
| 200 | 0 / 0,70 / 236,9 / 5,86 | 0 / 0,70 / 239,5 / 5,60 |
| 250 | 0 / 0,70 / 252,7 / 5,77 | 0 / 0,70 / 252,1 / 5,64 |
| Keluar Studio | 0 / 0,70 / 252,5 / 5,76 | 0 / 0,70 / 254,1 / 5,63 |

Uji regresi memakai Edge otomatis. Sesi Edge pengguna tidak menyelesaikan inspeksi manual karena Computer Use tidak dapat memverifikasi URL. Uji fisik ponsel belum dilakukan.

Pada siklus 250, median waktu klik sampai render naik dari 450,6 ms menjadi 691,7 ms. Uji regresi Edge berjalan bersamaan dengan pengukuran V5.9, sehingga beban host berbeda. Pengulangan terpisah dengan 50 pergantian per versi dan tanpa suite browser lain menghasilkan median 490,7 → 340,0 ms secara keseluruhan, 434,5 → 284,8 ms untuk Live 3D, dan 520,6 → 382,1 ms untuk Try-On. Kedua versi memiliki tepat satu renderer aktif saat tampilan terbuka dan nol konteks hidup pada semua checkpoint serta setelah keluar Studio. Model aktif mencapai dua pada kedua versi, termasuk mannequin saat Try-On. Pada siklus 250, puncak draw calls, geometri, dan tekstur aktif berubah dari 4 / 5 / 9 menjadi 3 / 3 / 2.

Backing store stabil pada 0,70 MiB dari checkpoint 50 sampai keluar Studio. Heap JS V5.9 bergerak dari 5,27 MiB pada checkpoint 50 ke 5,64 MiB pada 250. Working set renderer Edge masih naik di kedua versi sepanjang pengujian. Penghitung scene, konteks, dan backing store menunjukkan resource aplikasi tetap terbatas selama pengujian ini. Working set yang diukur mencakup alokasi eksternal browser dan belum menunjukkan plateau.

Bundle kandidat sampel desktop memiliki SHA-256 `8cb0f9df0d77d3410a4251ae238c3d016e99dc7ab299dbecad498b31c0781eb6`.

## Aset dan keputusan kompresi

Semua 26 GLB tetap memakai Meshopt. Katalog berjumlah 3.959.044 byte. GLB memiliki 38 primitive mesh, 1–2 per model, dan 5.248–23.002 segitiga per model. Median segitiga per model adalah 8.215. Ada 50 gambar PNG 128 × 128 dan 24 hash gambar unik. PNG tertanam berjumlah 566.363 byte di seluruh katalog, termasuk 413.991 byte gambar berulang antaraset. Terdapat 38 entri material dan 5 bentuk JSON material unik. Indeks tekstur pada JSON tersebut berlaku per GLB, sehingga deduplikasi material membutuhkan identitas gambar dan parameter material.

Dua peta kain 128 × 128 pada satu pakaian memakai sekitar 128 KiB dalam RGBA8 tanpa mipmap atau 171 KiB dengan rangkaian mipmap penuh. Jika browser mendukung resize bitmap dan kedua peta dimuat pada 64 × 64 di Eco, estimasinya turun menjadi 32 KiB atau 43 KiB. Angka tersebut hanya mencakup peta kain dan mengasumsikan empat byte per piksel. Ukuran alokasi driver, target framebuffer, dan tekstur internal renderer dapat berbeda. Semua warna desain memakai GLB dan geometri yang sama. Data geometri yang sudah didekode mencapai 6.246.912 byte untuk seluruh katalog pada audit pipeline V5.8. [Audit aset sebelumnya](v58-assets.md)

Three.js yang ada menyertakan transcoder Basis JS dan WASM sebesar 584.862 byte sebelum kompresi transfer. Nilai itu lebih besar daripada semua PNG saat ini, sementara sesi satu pakaian hanya memerlukan peta dari model aktif. Pengurangan transfer dan manfaat VRAM KTX2 belum dibuktikan pada perangkat ini, jadi rilis mempertahankan PNG dan Meshopt.

## Reproduksi

```powershell
python -m pip install playwright
$env:EDGE_PATH = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
python tools/benchmark_adaptive.py --revision af0bcdd --out before-desktop.json
python tools/benchmark_adaptive.py --out after-desktop.json
python tools/benchmark_adaptive.py --revision af0bcdd --profile mobile-throttled --out before-mobile.json
python tools/benchmark_adaptive.py --profile mobile-throttled --out after-mobile.json
python tools/benchmark_adaptive.py --revision af0bcdd --repeats 1 --stress-only --switches 250 --out before-stress.json
python tools/benchmark_adaptive.py --repeats 1 --stress-only --switches 250 --out after-stress.json
```

Tambahkan `--quality eco` atau `--quality high` untuk pengujian mode manual V5.9. Gunakan `--url` dan URL aktif untuk mengukur produksi. Profil uji dibuat terpisah dari sesi Edge pengguna dan data pengukuran tubuh nyata tidak dipakai.

Untuk mereproduksi uji terpisah, jalankan dua perintah stress berurutan dengan `--switches 50` setelah suite browser lainnya selesai. Gunakan `--revision bd41264` untuk mengunci kandidat persis ke commit aplikasi rilis.

## Deployment V5.9

V5.9 diterbitkan pada 4 Desember 2026 pukul 18.38 WIB di proyek Sites ARKAVAN Studio. URL publik dan akses publik dipertahankan. [Studio produksi](https://arkavan-studio-v58.steelyant4.chatgpt.site/) · [Settings pemilik](https://chatgpt.com/space?tab=suggested&artifact=sites&site_path=%2Fsites%2Fappgprj_6b0fd04f3294819195a9ba98473831e5%2Fsettings) · [Commit aplikasi](https://github.com/Alfe1n/ARKAVAN/commit/bd412641c620dbf2f2cf45537de367201ea8bb1c)

| Bukti | Nilai |
| --- | --- |
| Proyek Sites | `appgprj_6b0fd04f3294819195a9ba98473831e5` |
| Revisi Sites | 2 |
| ID versi | `appgprj_6b0fd04f3294819195a9ba98473831e5~appgver_a797d542b0448191ba41c025b2be6865` |
| Commit sumber Sites | `5ab272ebef2dc28c2355bf2977e70ca80372d01c` |
| ID deployment | `appgdep_6b12a62c363c819184fd42ed7cfefec7` |
| Status | `succeeded` |
| SHA-256 arsip lokal | `87550c9bddd063cd67140a61bb1ca0f4fb3d2c2d8f024963e3f49344f76de95b` |
| SHA-256 tercatat di Sites | `bfc6296e09011293cb60058c8324c600a145f7268c07a9adc8aeef2b4b0908f4` |

Arsip berisi 140 berkas statis yang identik dengan commit aplikasi dan satu metadata hosting. Permintaan HTTP independen memverifikasi penanda aplikasi `5.9` dan seluruh 140 berkas publik. Sebanyak 139 berkas, termasuk 26 GLB, cocok byte demi byte. HTML cocok setelah satu skrip yang disisipkan Cloudflare dikeluarkan dari perbandingan. Aset GLB mempertahankan byte V5.8.

### Audit Edge di URL publik

Median tiga kunjungan baru per profil. Desktop memakai 1366 × 768. Profil emulasi mobile memakai 390 × 844 serta pembatasan CPU dan jaringan yang dijelaskan pada bagian metode. Ini adalah pengukuran V5.9 publik. Perbandingan V5.8 dan V5.9 memakai build lokal agar profil dan metode pengujian setara.

| Metrik | Desktop | Mobile throttled |
| --- | ---: | ---: |
| Transfer awal | 239,99 KiB | 239,99 KiB |
| Permintaan awal | 14 | 14 |
| Permintaan bundle 3D atau GLB sebelum interaksi | 0 | 0 |
| LCP (ms) | 820 | 1.408 |
| CLS | 0,0004 | 0,0000 |
| Waktu blocking lab (ms) | 60 | 728 |
| Live 3D siap (ms) | 954 | 1.189 |
| Virtual Try-On siap setelah Live 3D (ms) | 286 | 637 |
| Rotasi otomatis (FPS) | 16,7 | 22,6 |
| Interval frame p50 / p95 (ms) | 61,0 / 73,3 | 43,7 / 54,9 |
| Draw calls selama rotasi | 1 | 1 |
| Geometri / tekstur selama rotasi | 1 / 2 | 1 / 2 |
| Model Live 3D / Try-On | 1 / 2 | 1 / 2 |
| Frame setelah settling, 1,5 dtk | 0 | 0 |

Waktu blocking mobile di produksi bervariasi dari 476 hingga 1.222 ms. Nilai tersebut memakai jendela lab dan mencakup skrip yang dijalankan hosting. Performa ponsel fisik, INP pengguna nyata, dan VRAM belum diukur.

### Cakupan regresi

Build lokal lulus mode Auto, Eco, dan High Quality, jeda offscreen dan saat tab tersembunyi, kelanjutan render, pergantian produk saat throttling, dan lima ukuran layar yang diminta berikut rotasi landscape 844 × 390. Regresi mencakup tiga campaign, pencarian dan filter, Quick View, wishlist, cart, checkout demo, gestur sentuh, fallback, dan semua 25 desain di Live 3D, Try-On, dan cart. Kalkulator memvalidasi 25 desain dan 73 SKU. Data profil saat pengujian adalah sintetis dan tetap diproses di browser. Pemeriksaan visual mengikuti tangkapan layar yang dihasilkan Edge otomatis. Inspeksi manual melalui sesi Edge pengguna terhenti saat Computer Use tidak dapat memverifikasi URL jendela aktif.

Di URL publik, sembilan skenario Edge otomatis lulus. `check_lightweight.py` memverifikasi pemuatan atas permintaan, fallback Canvas2D dalam Eco dan pelepasan viewer. `check_storefront.py` memverifikasi pencarian, wishlist, keranjang, checkout demo, gestur sentuh, retry, pembatalan, dan context loss. `check_adaptive.py` memverifikasi mode kualitas, suspend dan resume, perubahan viewport, pergantian produk saat throttling, dan penurunan tier Auto saat beban render bertahan.

### Rollback

Versi 1 V5.8 terverifikasi masih memiliki arsip pada proyek yang sama. Jika diperlukan, terbitkan ulang versi `appgprj_6b0fd04f3294819195a9ba98473831e5~appgver_e790b34b398081918ee0259537da0ad3` lewat kontrol pemilik Sites. Tunggu status `succeeded`, verifikasi HTML dan bundle V5.8 di URL yang sama, lalu ulangi uji publik. Rollback belum dijalankan. [Bukti V5.8 dan prosedur deployment](v58-production-deployment.md)
