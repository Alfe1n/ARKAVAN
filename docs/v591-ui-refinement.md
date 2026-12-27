# ARKAVAN V5.9.1 — Minimalist UI Refinement

Penyempurnaan antarmuka Studio dan kalkulator **Find your fit** tanpa mengubah algoritma ukuran, katalog 25 desain / 73 SKU, aset GLB, maupun arsitektur rendering adaptif V5.9.

## Isu UI yang ditemukan (baseline V5.9)

- **Kepadatan tinggi di kalkulator ukuran:** Tinggi `#fit-panel` mencapai **637 px** di desktop (1366 × 768 dan 1920 × 1080), **637 px** di 390 × 844, dan **678 px** di 360 × 800 dalam kondisi default karena seluruh penjelasan, angka tubuh/pakaian, catatan reliabilitas, tombol `Hitung ukuran`, dan empat tombol `Compare Sizes` tampil sekaligus.
- **Kontrol ukuran ganda:** Empat tombol `Compare Sizes` tampil tepat di atas baris `Ukuran`, menimbulkan kebingungan antara preview mannequin dan ukuran pembelian.
- **Dropdown preferensi kurang taktis:** `Preferensi fit` tersembunyi di dalam `<select>` bawaan OS.
- **Kotak hijau & beban visual di panel Studio:** Latar hijau pucat dengan garis tepi kiri pada blok hasil, kartu produk berbingkai tebal disertai daftar ukuran berulang (`S · M · L · XL`), swatch warna berbentuk persegi lebar, serta bilah kualitas `Auto / Eco / High Quality` berwarna lime terang yang bersaing dengan tahap visual produk dan tombol CTA.
- **Judul & harga bertabrakan:** Pada beberapa lebar layar, judul produk berpotensi terpotong menjadi 2–3 baris saat berdampingan dengan harga coret.

## Keputusan desain V5.9.1

- **Identitas visual tetap ARKAVAN:** Palet ink (`#181a17`), paper (`#f6f6f1`), garis halus netral, dan aksen lime (`#d0eb60`) yang digunakan selektif untuk CTA utama dan penanda rekomendasi halus.
- **Find your fit (progressive disclosure):**
  - Bagian kalkulator diganti namanya menjadi **Find your fit**, selaras dengan istilah mikro editorial yang sudah ada (*Find My Size*, *Quick View*, *Fit details*).
  - Input **Tinggi (cm)** dan **Berat (kg)** dirapikan dalam grid dua kolom sejajar dengan label satuan di dalam bidang input dan spinner angka bawaan disembunyikan.
  - **Preferensi fit** diubah menjadi segmented control empat opsi (**Slim / Regular / Relaxed / Oversized**) dengan `role="radiogroup"`, `aria-checked`, dan navigasi keyboard panah/Home/End. Elemen `<select id="fit-preference">` tetap disinkronkan secara internal untuk kompatibilitas.
  - Tombol redundan `Hitung ukuran` dihapus dari tampilan karena perhitungan berjalan otomatis saat input berubah.
  - **Hasil rekomendasi ringkas:** Label kecil `Rekomendasi`, ukuran besar (`M`, `L`, `One Size`, atau `—`), deskripsi pendek (`Relaxed fit`), disclaimer singkat (`Estimasi lokal · data hanya di tab ini.`), satu tombol aksi utama (`Pilih ukuran M`), dan tautan ringkas `Preview 3D`.
  - **Pengukuran tubuh (opsional)** tetap tertutup secara default di dalam `<details id="fit-measurements-details">`, dengan penanda jumlah kolom terisi pada ringkasan.
  - **Fit details** ditutup secara default di dalam `<details id="fit-details">` berisi detail ease & target, ukuran alternatif, tabel perbandingan area **Tubuh vs Pakaian**, catatan reliabilitas, dan chip `Bandingkan ukuran di 3D` (tanpa menduplikasi baris ukuran pembelian di tampilan awal).
- **Panel konfigurasi Studio:**
  - Hierarki judul: eyebrow koleksi (`EVERYDAY ESSENTIALS`, dll.), judul satu baris rapi, harga dan harga coret di bawah judul, serta baris meta kategori & material.
  - Pemilih produk: garis bawah minimalis untuk pencarian/filter kategori dan daftar produk kompak dengan thumbnail 34 px tanpa teks ukuran berulang (`max-height: 176px`).
  - Swatch warna: titik warna sirkular dengan cincin luar ink pada pilihan aktif dan nama warna ditampilkan di label `Warna`. Target sentuh tetap ≥ 40–44 px.
  - Baris **Ukuran**: tombol tajam dengan penanda titik lime 5 px untuk ukuran rekomendasi kalkulator (`aria-label` menyertakan `(rekomendasi)`).
  - Kontrol **Auto / Eco / High Quality**: diredam menjadi bilah netral minimal agar tidak mendominasi tahap visual, dengan `Foto / Live 3D / Virtual Try-On` memakai tab garis bawah editorial.
  - Baris pembelian: **Jumlah**, total harga, ringkasan warna/ukuran/qty, dan tombol penuh `Tambahkan ke keranjang` beraksen lime.

## Ringkasan ukuran panel (default collapsed)

| Viewport | Panel V5.9 | Panel V5.9.1 | `fit-panel` V5.9 | `fit-panel` V5.9.1 | Perubahan `fit-panel` |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop 1366 × 768 | 1.519 px | 1.235 px | 637 px | 430 px | −32,5% |
| Desktop 1920 × 1080 | 1.520 px | 1.235 px | 637 px | 430 px | −32,5% |
| Mobile 390 × 844 | 1.609 px | 1.266 px | 637 px | 454 px | −28,7% |
| Mobile 360 × 800 | 1.685 px | 1.346 px | 678 px | 510 px | −24,8% |

## Screenshot sebelum & sesudah

Tangkapan layar Microsoft Edge headless tersimpan di [`docs/v591/`](v591/):

- Desktop 1366 × 768: [sebelum studio](v591/before-desktop-1366x768-studio.png) · [sesudah studio](v591/after-desktop-1366x768-studio.png) · [sebelum Find your fit](v591/before-desktop-1366x768-fit-collapsed.png) · [sesudah Find your fit](v591/after-desktop-1366x768-fit-collapsed.png) · [Fit details terbuka](v591/after-desktop-1366x768-fit-expanded.png) · [modal Find My Size](v591/after-desktop-1366x768-fit-dialog.png)
- Desktop 1920 × 1080: [sebelum](v591/before-desktop-1920x1080-studio.png) · [sesudah](v591/after-desktop-1920x1080-studio.png)
- Mobile 390 × 844: [sebelum panel](v591/before-mobile-390x844-panel.png) · [sesudah panel](v591/after-mobile-390x844-panel.png) · [sesudah studio](v591/after-mobile-390x844-studio.png)
- Mobile 360 × 800: [sebelum Find your fit](v591/before-mobile-360x800-fit-collapsed.png) · [sesudah Find your fit](v591/after-mobile-360x800-fit-collapsed.png)

## Berkas yang diubah

- `dist/index.html` — Markup **Find your fit**, hierarki header panel Studio, `<meta name="arkavan-version" content="5.9.1">`.
- `dist/configurator.js` — Segmented control preferensi fit dengan navigasi keyboard, progressive disclosure `Fit details` (tabel + compare chips), penanda titik rekomendasi di baris ukuran, swatch warna sirkular, dan sinkronisasi penuh dengan modal `#fit-dialog`.
- `dist/styles.css` — Aturan gaya editorial minimalist V5.9.1 untuk Studio, tahap visual, **Find your fit**, kontrol kualitas, dan responsif mobile/coarse pointer.
- `tools/check_tryon.py`, `tools/check_smart_studio.py`, `tools/check_lightweight.py`, `tools/check_library.py` — Penyesuaian selektor untuk UI baru (`[data-fit-pref]`, `#fit-details summary`, `#fit-measurements-details summary`, `#fit-result` = ukuran saja).
- `README.md` — Memperbarui ringkasan versi terbaru V5.9.1 dan tautan dokumentasi.

`dist/fit-profile.js`, `dist/app.js`, `dist/library*.js`, `dist/tee-viewer.min.js`, dan seluruh 26 aset GLB **tidak diubah**.

## Hasil verifikasi & paritas Smart Fit

- **Paritas kalkulasi Smart Fit:** 700 kombinasi (25 desain × 7 profil sintetis × 4 preferensi `Slim / Regular / Relaxed / Oversized`) **identik** dengan baseline V5.9 (`assert.deepEqual` lulus). `node tools/check-sizing.cjs` lulus untuk 25 desain dan 73 SKU.
- **Adaptive quality check:** `node tools/check-adaptive-quality.mjs` lulus.
- **Responsif & aksesibilitas (Edge headless):** Nol horizontal overflow, nol kontrol bertumpukan, dan nol target tombol kecil pada `1366×768`, `1920×1080`, `390×844`, `360×800`, serta `844×390`.
- **State kalkulator & keyboard:** Default `M`, panah/Home/End pada segmented control, pengukuran tubuh opsional, input tidak valid (`250 cm`), no-match (`dada 125 Slim`, `pinggang 116`), `One Size` pada topi, `Fit details` terbuka/tertutup, tombol `Pilih ukuran`, `Reset`, persistensi `sessionStorage`, serta modal `#fit-dialog` terbuka/terapkan/tutup/kembali ke Studio lulus.
- **Lazy loading & WebGL:** Mode Foto tidak memuat `tee-viewer.min.js` maupun `.glb`. Live 3D, Virtual Try-On, pergantian `Auto / Eco / High Quality`, preset kamera, swatch warna, chip `Bandingkan ukuran di 3D` (tanpa mengubah ukuran beli), perpindahan kategori pakaian, pembersihan `<canvas>` saat kembali ke Foto, dan fallback `WEBGL_lose_context` lulus.
- **E-commerce:** Katalog 25 desain, filter kategori, wishlist persistensi, tambah ke keranjang dari Studio (2 × Bone White M = Rp498.000 + ongkir Rp20.000 = Rp518.000), checkout demo, dan riwayat pesanan lulus dengan nol console/page error.

## Status deployment & handoff untuk Codex

Sesi Antigravity ini **tidak memiliki akses ke connector/alat deployment ChatGPT Sites**. Oleh karena itu:
- Perubahan V5.9.1 telah diverifikasi secara lokal, didokumentasikan, dan didorong ke `main` di GitHub (`Alfe1n/ARKAVAN`).
- Proyek Sites aktif (`appgprj_6b0fd04f3294819195a9ba98473831e5`, URL publik `https://arkavan-studio-v58.steelyant4.chatgpt.site/`) **belum diubah** dan masih menyajikan V5.9 (revisi 2).

**Langkah handoff untuk Codex:**
1. Pastikan berada di commit terbaru `main` yang berisi perubahan V5.9.1 (`dist/` sudah siap terbit, tanpa perlu rebuild `tee-viewer.min.js`).
2. Terbitkan ulang direktori `dist/` ke proyek Sites yang **sama** (`appgprj_6b0fd04f3294819195a9ba98473831e5`). Jangan membuat proyek Sites baru.
3. Setelah status deployment `succeeded`, verifikasi penanda `<meta name="arkavan-version" content="5.9.1">` di URL publik dan jalankan suite regresi produksi (`check_lightweight.py`, `check_storefront.py`, `check_adaptive.py`, `check_tryon.py`).
4. Simpan revisi V5.9 (`appgver_a797d542b0448191ba41c025b2be6865`) sebagai jalur rollback.

## Keterbatasan yang tersisa

- Verifikasi visual menggunakan Microsoft Edge headless (SwiftShader) di Windows; pengujian pada ponsel fisik (iOS Safari, Android Chrome) belum dilakukan.
- Paket `playwright` Python tidak terpasang di lingkungan Python lokal saat ini, sehingga skrip `tools/*.py` diperbarui sesuai selektor V5.9.1 namun regresi browser dieksekusi menggunakan Playwright Node dengan binary Edge sistem yang sama.
- Isu V6.0 mengenai lengan kaus yang menembus jaket pada uji multi-layer internal belum diubah sesuai batasan cakupan TASK 01.
