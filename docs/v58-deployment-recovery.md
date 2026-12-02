# ARKAVAN V5.8 · Pemulihan deployment

Pemeriksaan 2 Desember 2026 (WIB). URL produksi adalah [ARKAVAN Studio](https://arkavan-studio.coatedvanilla3.chatgpt.site/). Proyek Sites asli berstatus aktif dengan ID yang sama seperti di `.openai/hosting.json`. Direktori publikasi adalah `dist/`.

## Status dan penyebab

| Pemeriksaan | Status | Bukti |
| --- | --- | --- |
| Proyek Sites asli dan URL publik | PASS | `get_site` mengembalikan proyek aktif, versi 6, dan URL produksi yang sama. |
| Versi publik | V5.5 | Versi 6 sebelumnya diterbitkan dari SHA Sites `4e03675f0f2998e6ecb18ab4b36c51c155e2cb47`, yang berpadanan dengan GitHub `47fd402`. Browser memuat katalog dan pilihan Foto, Live 3D, Virtual Try-On. Tombol Eco V5.8 belum tampil. |
| Akses tulis dan riwayat Sites | BLOCKED | `create_source_repository_write_credential` dan `list_site_versions` mengembalikan 404 untuk ID manifest. Daftar owner serta editor masing-masing mengembalikan nol proyek. Pembacaan metadata tidak mengembalikan peran pengguna. |
| Jalur UI resmi | BLOCKED | ChatGPT Library pada browser in-app meminta login. Computer Use Windows berhenti karena URL Edge tidak dapat diverifikasi. Akun aktif di Edge serta pengaturan integrasi GitHub belum dapat diperiksa. |
| Commit V5.8 | PASS | Git fetch dan pemeriksaan remote memastikan `origin/main` menunjuk `5e000b25e720bd3c01c4c3fb856935557e856aeb` sebelum laporan ini ditambahkan. |
| Publikasi V5.8 | BLOCKED | Sites belum memberikan sesi dengan hak tulis. Versi publik sebelum dan sesudah pemeriksaan adalah V5.5. |
| Kecocokan byte aset publik | BLOCKED | HTTP langsung ke halaman, bundle, GLB, dan thumbnail yang disampel mengembalikan 403 pada klien terminal. Browser berhasil memuat UI. Hash respons publik belum dapat diperoleh. |

Blocker yang terverifikasi adalah akses pengelolaan proyek pada sesi ini. Bukti tersebut belum membedakan sesi kedaluwarsa, akun atau workspace yang berbeda, dan izin yang berubah. Proyek aktif dan ID-nya cocok. Status binding repositori sumber belum dapat diperiksa. GitHub `Alfe1n/ARKAVAN` merupakan repo pengembangan. Alur publikasi sebelumnya menyinkronkan repo sumber Sites secara terpisah.

## Build dan hasil uji

- **PASS lokal pada 2 Desember**. `npm.cmd run build:viewer` berhasil. Build ulang menghasilkan diff Git kosong. `node tools/check-sizing.cjs` lulus untuk 25 desain dan 73 SKU. Folder `dist/` berisi 140 file, termasuk 26 GLB pakaian dan mannequin.
- **PASS historis pada commit V5.8**. Pengujian lokal sebelumnya mencakup 25 desain, kampanye dan CTA, filter katalog, pencarian, Quick View, wishlist, keranjang, checkout demo, pergantian ukuran dan warna, Smart Fit, Live 3D, Try-On, Eco, fallback, dan daur hidup renderer. Bukti pengujian serta metode ada di [benchmark V5.8](v58-benchmark.md) dan [profil aset](v58-assets.md).
- **PASS pengamatan publik terbatas**. Browser menampilkan kampanye, 25 desain, filter, dan Smart Fit Studio versi 6.
- **NOT TESTED di produksi V5.8**. Lima viewport baru, transaksi demo, data profil, caching, validasi aset, pemuatan on demand, lifecycle WebGL, dan putaran 50/100/200 menunggu publikasi. LCP, CLS, TBT, INP, waktu eksekusi JS, jumlah permintaan, dan transfer jaringan produksi juga belum diukur. Pengukuran historis menggunakan Chrome dan SwiftShader pada desktop.

| Metrik aktual dari pengujian lokal | V5.5 | V5.8 Standard | V5.8 Eco |
| --- | ---: | ---: | ---: |
| Build produksi di disk | 14,28 MiB | 5,96 MiB | 5,96 MiB |
| Total GLB di disk | 12,64 MB | 3,96 MB | 3,96 MB |
| Isi respons awal landing | 401,36 KiB | 350,44 KiB | 350,44 KiB |
| Cache HTTP sesudah 75 pembukaan | 18,99 MiB | 6,94 MiB | 6,94 MiB |
| Median klik hingga 3D siap, 25 pembukaan berurutan | 685,10 ms | 649,00 ms | 511,00 ms |

Pada pengujian historis V5.8 Standard, backing store setelah kembali ke Foto bertahan di sekitar 0,70 MiB sampai 200 pergantian. Kontrol Chrome tanpa DevTools menunjukkan working set renderer sekitar 291 MiB pada pergantian 200–250. Working set masih meningkat pada uji dengan CDP. VRAM dan ponsel fisik belum diukur.

## Pemulihan, publikasi, dan rollback

1. Pemilik masuk ke akun dan workspace Sites yang mengelola proyek asli atau memberi akses editor pada sesi yang digunakan. Ulangi `get_site`, `list_site_versions`, dan permintaan akses tulis. Pastikan proyek, URL, serta branch sumber Sites cocok sebelum menyinkronkan build.
2. Catat versi 6 sebagai kandidat rollback. ID versi yang tercatat dari deployment sebelumnya adalah `appgprj_6b07e1c21098819181364fade51b492b~appgver_0ee9af0aa96c8191a1be594d30bf8e0d`. Verifikasi arsip dan kemampuan menerbitkan ulang versi itu pada proyek yang sama. Langkah rollback belum diuji.
3. Gunakan helper resmi Sites untuk membuka sumber, menyinkronkan commit V5.8 teruji, dan mengemas `dist/` secara utuh. Simpan versi dari SHA sumber Sites, lakukan deploy ke proyek asli, lalu tunggu status terminal. Jika verifikasi rilis gagal, publikasikan kembali versi 6 dan cek URL yang sama.
4. Setelah V5.8 tayang, jalankan regresi browser dengan profil bersih, cek hash aset terhadap build, dan audit performa pada lima viewport serta putaran 50/100/200. Catat metrik aktual dan sumber pengukuran. Jadikan hasil produksi sebagai baseline sebelum memulai Mix & Match Outfit.

Satu-satunya file yang ditambahkan pada pemeriksaan ini adalah laporan ini. Bukti sesi yang dapat dibagikan adalah status operasi, versi Sites, hash commit, hasil build, serta laporan benchmark historis.
