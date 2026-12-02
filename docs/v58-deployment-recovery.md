# ARKAVAN V5.8 · Pemulihan deployment

> Catatan historis. V5.8 kini diterbitkan melalui proyek Sites baru. Lihat [deployment produksi V5.8](v58-production-deployment.md) untuk URL aktif, akses pengelolaan, dan prosedur rilis berikutnya.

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

## Phase 2 · Pemeriksaan Chrome terautentikasi

Pemeriksaan lanjutan pada 2 Desember 2026 (WIB). Chrome menampilkan situs produksi ARKAVAN pada URL asli dan Studio masih menampilkan Foto, Live 3D, dan Virtual Try-On tanpa tombol Eco. Versi publik yang teramati tetap V5.5. Tidak ada publikasi atau perubahan konfigurasi hosting pada tahap ini.

| Pemeriksaan | Hasil |
| --- | --- |
| Sesi Chrome | Jalur browser Chrome terintegrasi tidak tersedia. Computer Use Windows berhasil mengakses Chrome yang sudah terbuka dan memverifikasi bahwa ChatGPT di Chrome sedang login. |
| Pencarian obrolan | Pencarian global ChatGPT untuk ARKAVAN menampilkan “Tidak ada hasil”. |
| Pencarian Pustaka | Pencarian ARKAVAN menampilkan “Sebagian hasil pencarian tidak dapat dimuat”. Percobaan ulang melalui tombol “Coba lagi” menghasilkan pesan yang sama. Hasil tersebut tidak memastikan bahwa proyek tidak ada pada akun. |
| Peran dan kontrol publikasi | Menu profil yang diperiksa tidak menampilkan pengalih workspace. Halaman pengelolaan Sites untuk proyek asli belum ditemukan, sehingga peran owner/editor, repo binding dan kontrol Publish belum terverifikasi. Operasi API tulis yang sudah gagal tidak diulang. |
| Artefak kandidat | HEAD GitHub sebelum pembaruan laporan adalah `361c4da`. Diff antara HEAD dan `5e000b2` hanya berisi dokumentasi. Arsip Git kandidat memuat 140 file `dist/`, termasuk 26 GLB. Perbandingan dengan checkout Windows menemukan perbedaan akhir baris saja pada tiga berkas JS. Untuk verifikasi produksi, catat SHA-256 dari artefak yang benar-benar diunggah. |
| Rollback dan verifikasi V5.8 | Versi Sites 6 masih menjadi kandidat rollback yang tercatat. Aksi penerbitan ulang belum terverifikasi di antarmuka pemilik. Uji hash publik, regresi dan performa V5.8 menunggu rilis. |

**Tindakan pemilik pada pemeriksaan Chrome.** Di Chrome, buka ChatGPT dengan akun dan workspace tempat proyek tersebut pertama kali diterbitkan. Buka obrolan penerbitan ARKAVAN atau kartu situs di Pustaka jika tersedia. Buka halaman pengelolaan proyek dan pastikan URL aktifnya `arkavan-studio.coatedvanilla3.chatgpt.site` serta riwayatnya menampilkan versi 6. Kirim tautan obrolan asli atau halaman pengelolaan proyek. Jika akun yang sedang dipakai berbeda, gunakan profil Chrome yang sudah login ke akun pemilik atau masuk ke akun pemilik melalui halaman login ChatGPT. Akses ke tautan harus memakai akun yang sudah berwenang.

## Phase 3 · Investigasi pada sesi Microsoft Edge

Pemeriksaan 2 Desember 2026 (WIB) memakai Computer Use pada jendela Edge yang sudah berjalan. URL Edge berhasil diverifikasi dan ChatGPT terbuka dalam sesi yang sudah login.

| Pemeriksaan | Bukti |
| --- | --- |
| Obrolan dan proyek ChatGPT | Tab `Status Optimasi ARKAVAN` terbuka di proyek ChatGPT **Website**. Isi tab dan daftar proyek menunjukkan obrolan yang membahas laporan pemulihan, tanpa kartu pengelolaan situs. Pencarian global dengan `ARKAVAN` menampilkan obrolan tersebut. Pencarian `ARKAVAN Studio`, `V5.5`, `V5.8`, dan `Live 3D` belum mengidentifikasi obrolan penerbitan asli. |
| Dashboard Sites | Menu **Sites** membuka [daftar Sites](https://chatgpt.com/space?tab=suggested&artifact=sites). Setelah dimuat, daftar menampilkan **No sites yet**. Dialog **Sites terms** sempat muncul. Tidak ada tindakan persetujuan syarat pada pemeriksaan ini. |
| Pustaka dan workspace | Pencarian `ARKAVAN` di [Space](https://chatgpt.com/space) menampilkan **No results found**. Tampilan **Shared with you** tidak menampilkan koleksi pada pemeriksaan ini. Di menu profil, pilihan workspace pengelola proyek asli belum ditemukan. |
| Situs publik | Tab Edge produksi memuat URL yang tercantum di manifest. Studio menampilkan Foto, Live 3D, dan Virtual Try-On. Tombol Eco V5.8 belum tampil. Versi publik yang teramati konsisten dengan V5.5. |
| Edit, Publish, dan rollback | **BLOCKED**. Halaman pengelolaan proyek asli belum ditemukan dalam sesi Edge ini, sehingga peran edit, kontrol Publish, dan rollback ke versi 6 belum terverifikasi. |
| V5.8 di produksi | **NOT TESTED**. Publikasi belum berjalan. Verifikasi aset, regresi browser, dan audit performa produksi menunggu akses publikasi. |

**Intervensi yang dibutuhkan.** Di Edge, buka tab ChatGPT dan gunakan sidebar **Sites** dari workspace yang mengelola ARKAVAN. Jika proyek dapat ditemukan dari obrolan Codex yang menerbitkan situs, buka kartu ARKAVAN di obrolan itu atau buka tautan pengelolaan proyek yang sudah ada. Tampilkan halaman yang memperlihatkan URL publik asli dan kontrol edit atau Publish, lalu berikan tautan pengelolaannya. Jika halaman menampilkan dialog **Sites terms**, pemilik dapat meninjau dan menyetujuinya sendiri sebelum menyerahkan kembali kontrol. Proyek ChatGPT **Website** dan dashboard Sites merupakan dua tampilan yang telah diperiksa secara terpisah.

Commit aplikasi tetap `5e000b2`. Tahap ini mengubah laporan saja.

## Proposal hosting cadangan · Menunggu persetujuan

Cloudflare Pages adalah kandidat untuk menerbitkan build statis yang sama jika pemulihan Sites gagal. Repo tetap `Alfe1n/ARKAVAN`, branch produksi `main`, output `dist/`. Untuk rilis ini, direktori tersebut sudah memuat bundle dan aset yang siap diterbitkan. Arsip berisi 140 file dengan aset terbesar di bawah 1 MiB, dalam batas Pages. [Konfigurasi build](https://developers.cloudflare.com/pages/configuration/build-configuration/) · [Batas platform](https://developers.cloudflare.com/pages/platform/limits/)

1. Setelah pemilik menyetujui provider pengganti, gunakan proyek Pages pada akun milik pemilik. Batasi akses integrasi GitHub ke repo ARKAVAN. Validasi V5.8 pada alamat preview sebelum mengganti tujuan publik. [Integrasi Git](https://developers.cloudflare.com/pages/configuration/git-integration/)
2. Cocokkan hash halaman, bundle dan GLB terhadap artefak preview. Jalankan regresi Studio dan checkout demo, fallback WebGL, lima viewport serta pengukuran performa dengan profil browser bersih. Rekam SHA dan ID deployment yang lolos.
3. Gunakan domain yang DNS-nya dikelola pemilik. Mempertahankan subdomain `chatgpt.site` melalui provider lain memerlukan dukungan dari pengelola domain tersebut. Penyimpanan browser berlaku per origin, sehingga wishlist, keranjang, dan sesi fit yang disimpan lokal tidak otomatis muncul di domain baru. [Custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
4. Pertahankan proyek Sites asli sebagai jalur kembali selama pemeriksaan. Untuk rilis berikutnya pada Pages, catat satu deployment produksi yang sudah lolos uji agar dapat dikembalikan dari menu Deployments. [Rollback Pages](https://developers.cloudflare.com/pages/configuration/rollbacks/)

Proposal ini tidak membuat proyek hosting, menghubungkan GitHub ke provider baru, atau mengubah DNS. Satu-satunya perubahan pada branch `main` di tahap ini adalah pembaruan laporan.
