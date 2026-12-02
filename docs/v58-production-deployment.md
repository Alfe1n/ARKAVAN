# ARKAVAN Studio V5.8 · Deployment produksi

Rilis 2 Desember 2026 (WIB). Build berasal dari commit aplikasi GitHub [`5e000b2`](https://github.com/Alfe1n/ARKAVAN/commit/5e000b25e720bd3c01c4c3fb856935557e856aeb), dengan `dist/` sebagai direktori publikasi. Tidak ada perubahan desain, fitur, atau kode aplikasi pada tahap rilis ini.

| Informasi | Nilai |
| --- | --- |
| Situs V5.8 | [ARKAVAN Studio](https://arkavan-studio-v58.steelyant4.chatgpt.site/) |
| Pengelolaan | [Settings ARKAVAN Studio](https://chatgpt.com/space?tab=suggested&artifact=sites&site_path=%2Fsites%2Fappgprj_6b0fd04f3294819195a9ba98473831e5%2Fsettings) |
| Proyek Sites | `appgprj_6b0fd04f3294819195a9ba98473831e5` |
| Repositori pengembangan | [Alfe1n/ARKAVAN](https://github.com/Alfe1n/ARKAVAN) · `main` |
| Commit sumber Sites | `aed39806e1ba22e27b78f9886d0642072827dbc4` |
| Versi Sites | 1 |
| ID versi | `appgprj_6b0fd04f3294819195a9ba98473831e5~appgver_e790b34b398081918ee0259537da0ad3` |
| ID deployment | `appgdep_6b0fd0ff324481919423629a57062ea2` |
| Akses | Publik. Konektor Sites melaporkan peran `owner` dalam sesi aktif. |
| Situs V5.5 | [URL historis](https://arkavan-studio.coatedvanilla3.chatgpt.site/). Riwayat pemulihan ada di [laporan sebelumnya](v58-deployment-recovery.md). |

Situs baru muncul di daftar **Sites** pada Edge yang sudah login. Kartu ARKAVAN Studio menyediakan **Ask for changes**, **Share**, dan menu **Settings**. Settings membuka ID proyek dan domain yang sama. Setelah publikasi, akses tulis diperbarui melalui konektor resmi dan checkout sumber baru berhasil dibuka pada branch Sites `main` dengan SHA yang sama. Repo sumber Sites dan GitHub pengembangan memiliki riwayat commit masing-masing.

## Integritas dan uji publik

- `node tools/check-sizing.cjs` lulus untuk 25 desain, 73 SKU, preferensi fit dan batas pengukuran.
- Arsip deployment mencakup 140 file `dist/` V5.8 dan satu manifest hosting yang disiapkan helper Sites. Seluruh 26 GLB termasuk mannequin lolos pemeriksaan header dan isi.
- Permintaan HTTP tanpa login mendapatkan 139 aset yang identik byte demi byte dengan paket, termasuk bundle Three.js dan seluruh GLB. HTML root identik setelah satu skrip Cloudflare yang disisipkan platform dikeluarkan dari perbandingan.
- Pemeriksaan Edge melalui sesi pengguna dan konteks uji baru menampilkan 25 desain, 73 SKU, dan tombol Eco. Kelima viewport 360 × 800, 390 × 844, 768 × 1024, 1366 × 768, serta 1920 × 1080 tidak mengalami overflow horizontal pada halaman dan menampilkan katalog serta kontrol Studio.
- Pada keenam sesi audit, katalog serta Studio dalam mode Foto memuat nol bundle viewer dan nol GLB. Live 3D memuat pakaian. Mannequin baru diminta saat Virtual Try-On. Kembali ke Foto menghapus kanvas. IndexedDB, Cache Storage, dan registrasi service worker kosong di profil uji.
- HTML dan GLB dikirim dengan `Cache-Control: public, max-age=0, must-revalidate`. GLB dilayani sebagai `application/octet-stream` dan berhasil didekode viewer.

Kelima suite browser lulus pada URL publik. `tools/check_storefront.py`, `tools/check_tryon.py`, `tools/check_smart_studio.py`, dan `tools/check_lightweight.py` menjalankan 10 kasus untuk katalog, filter, pencarian, wishlist, demo checkout, pergantian warna dan ukuran, Eco, fallback ketika WebGL gagal, serta penggunaan ulang dan pelepasan konteks. `tools/check_library.py` membuka Live 3D dan Virtual Try-On pada seluruh 25 desain, memeriksa perubahan ukuran secara visual, dan menambahkan tiap desain ke keranjang. Quick View dan filter ukuran One Size juga lulus pengujian tersendiri.

Untuk mengulang regresi, gunakan `STORE_URL` dengan URL produksi. Skrip Playwright yang sudah tersedia menerima path executable Edge melalui variabel `CHROME_PATH`. Gunakan konteks browser uji baru dan data checkout sintetis.

## Audit performa produksi

Median dari tiga kunjungan per viewport di Microsoft Edge 158.0.4370.45 headless dengan konteks baru, koneksi yang digunakan saat pengujian, dan SwiftShader untuk 3D. Mode mobile merupakan emulasi viewport dan sentuh. Aksi 3D mencakup waktu dari klik Playwright sampai UI berstatus siap.

| Metrik | Desktop 1366 × 768 | Mobile 390 × 844 |
| --- | ---: | ---: |
| LCP | 1,04 dtk (2 sampel) | 0,90 dtk (3 sampel) |
| Skor pergeseran layout yang teramati | < 0,001 | 0 |
| Waktu blocking long task pada jendela awal audit | 309 ms | 205 ms |
| Eksekusi skrip sebelum interaksi (CDP) | 306 ms | 271 ms |
| Transfer sampai akhir pengamatan awal | 239,75 KiB | 239,79 KiB |
| Permintaan sampai akhir pengamatan awal | 14 | 14 |
| Live 3D siap | 1,07 dtk | 1,03 dtk |
| Virtual Try-On siap setelah Live 3D | 0,85 dtk | 0,67 dtk |

Satu sampel desktop tidak menghasilkan entri LCP. Waktu blocking menjumlahkan bagian durasi long task yang melebihi 50 ms dalam pengamatan awal, hingga sekitar 1,8 detik sesudah event load. Angka itu memakai jendela pengamatan lab sendiri. INP pengguna nyata, VRAM, dan performa ponsel fisik belum diukur. Angka historis lokal dan uji memori 200–250 pergantian tersedia di [benchmark V5.8](v58-benchmark.md).

## Deployment berikutnya

1. Sinkronkan `main` GitHub dan periksa `.openai/hosting.json` masih menunjuk ID proyek di atas. Perbarui bundle dengan `npm ci` dan `npm run build:viewer` bila sumber viewer berubah. Jalankan `node tools/check-sizing.cjs` serta regresi yang relevan.
2. Dari sesi pemilik, buka [Settings](https://chatgpt.com/space?tab=suggested&artifact=sites&site_path=%2Fsites%2Fappgprj_6b0fd04f3294819195a9ba98473831e5%2Fsettings) untuk memeriksa situs. Gunakan konektor ChatGPT Sites dan helper sumber resmi untuk memperoleh akses tulis baru, membuka checkout proyek yang sama, menyinkronkan sumber teruji dan mengemas `dist/`. Ambil SHA yang dikembalikan helper untuk menyimpan versi Sites.
3. Simpan versi lalu terbitkan ke proyek yang sama. Tunggu status sukses, lalu buka URL publik di konteks browser baru. Bandingkan hash berkas terhadap paket yang diunggah dan jalankan regresi sebelum menyatakan rilis selesai.
4. Catat ID versi sebelumnya sebelum rilis berikutnya. Jika perlu rollback, terbitkan kembali versi tersebut pada proyek yang sama dan ulangi pemeriksaan publik. Versi 1 pada tabel adalah kandidat rollback pertama. Rollback belum dijalankan.

Wishlist, keranjang, dan sesi fit tersimpan per origin browser. Situs baru memakai penyimpanan browser sesuai domain barunya.
