# ARKAVAN V5.9.2 — Minimalist 3D Studio

Penyederhanaan antarmuka **3D Studio** agar terasa seperti showroom fashion interaktif, bukan alat konfigurasi teknis. Seluruh peningkatan performa V5.9, penyempurnaan **Find your fit** V5.9.1, auto-advance carousel hero, 25 desain / 73 SKU, dan 26 GLB tetap dipertahankan.

## Perubahan UI & perilaku viewer

- **Kontrol kualitas grafis dihapus dari UI pelanggan:** Tombol **Auto**, **Eco**, dan **High Quality** beserta wadah `#studio-quality` dan bilah kualitas di Quick View modal dihapus seluruhnya. Kualitas adaptif **Auto** menjadi default permanen. Preferensi manual lama di `localStorage` (`arkavan-quality`, `arkavan-eco`) diabaikan sehingga tidak menimpa default Auto.
- **Preset internal tetap tersedia:** Pengujian otomatis dan diagnostik pengembang tetap dapat memakai parameter URL `?studio-quality=eco|high|auto` (dan `?studio-debug=1`) tanpa menampilkan kontrol apa pun kepada pelanggan. Logika `src/adaptive-quality.js` dan `dist/tee-viewer.min.js` tidak diubah.
- **Live 3D default & tab Foto dihapus:** Pemilih mode Studio kini hanya menampilkan **Live 3D** dan **Virtual Try-On**. Saat bagian `#studio` masuk ke viewport (baik lewat scroll, tombol Studio, tautan produk, maupun URL `#studio`), viewer otomatis memuat **Live 3D** tanpa perlu klik tambahan. Produk, warna, ukuran, dan profil tubuh tetap dipertahankan saat berpindah antara Live 3D dan Virtual Try-On.
- **Lazy loading tetap terjaga:**
  - Landing page & katalog: nol permintaan `tee-viewer.min.js` atau `.glb`.
  - Quick View modal: tetap foto statis hingga pelanggan menekan `Lihat 3D`.
  - Masuk Studio: otomatis memuat bundle Three.js dan GLB pakaian terpilih saja.
  - Virtual Try-On: memuat mannequin saat mode dipilih.
  - Keluar dari Studio (scroll menjauh, membuka modal produk/keranjang/wishlist, atau `pagehide`): membersihkan resource viewer, melepas konteks WebGL, dan beralih ke status internal `idle` (bukan tab Foto) agar tidak menghabiskan memori di latar belakang. Saat kembali ke Studio, Live 3D dimuat kembali secara otomatis.
- **Loading & fallback:**
  - Selama pemuatan awal: foto produk tampil redup dengan indikator spinner ringan `Memuat 3D…`.
  - Saat WebGL gagal, konteks hilang, atau GLB gagal dimuat (`503`/offline): foto produk tampil penuh dengan pesan singkat dan tombol **Coba lagi** (`#config-retry`), tanpa menambah tab Foto dan tanpa mengganggu alur belanja.
- **Desain viewer minimalist:**
  - Latar belakang netral polos (`#f2f2ec`), garis grid dihapus.
  - Teks redundan (`Pilih Live 3D untuk memuat model interaktif.`, `Model siap · ... · 360°`) dihapus pada kondisi normal.
  - Preset kamera (`Depan / Samping / Belakang / 3/4`) memakai garis bawah editorial; kontrol kamera (`Putar otomatis`, `Perkecil`, `Perbesar`, `Reset`) memakai ikon minimalis tanpa kotak berlapis.
  - Satu baris petunjuk singkat: `Geser untuk memutar · Cubit atau scroll untuk zoom`.
  - Breakpoint tablet (`≤ 900px`) menumpuk viewer di atas panel konfigurasi agar tampilan `768 × 1024` lapang dan proporsional.

## Perbandingan performa & ukuran area preview

Diukur pada Microsoft Edge headless (SwiftShader, Windows, `1366 × 768`, `?studio-debug=1`). Inisialisasi otomatis Live 3D **memiliki biaya pemuatan yang sama** saat pelanggan masuk ke area Studio (tidak nol biaya), namun menghemat satu klik pengguna dan tetap nol biaya di katalog/landing page.

| Metrik | V5.9.1 (klik Live 3D) | V5.9.2 (auto-init saat masuk Studio) |
| --- | ---: | ---: |
| Request 3D / GLB di landing page | 0 | 0 |
| Waktu ke frame 3D pertama yang dapat digunakan | 1.916 ms | 1.934 ms |
| Frame idle selama 1 detik setelah diam | 0 | 0 |
| `<canvas>` tersisa setelah keluar Studio | 0 | 0 |
| Request 3D saat membuka Studio | 2 (`tee-viewer.min.js` + 1 GLB) | 2 (`tee-viewer.min.js` + 1 GLB) |

Output diagnostik internal (`?studio-debug=1`) saat idle di `1366 × 768`:
`auto → Balanced · idle · — ms/frame | 747×461 · DPR 1.00 | Calls 1 · tris 10868 · geo 1 · textures 2 | Models 1 · renderers 1 · encoded cache 189 KiB | Geometry/texture estimate 394 KiB`.

| Viewport | `stage` V5.9.1 | `stage` V5.9.2 | Tinggi viewer V5.9.1 | Tinggi viewer V5.9.2 | Kontrol kualitas / tab Foto |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop 1920 × 1080 | 867 × 626 px | 875 × 648 px | 830 px | 800 px | 0 / 0 |
| Desktop 1366 × 768 | 739 × 445 px | 747 × 461 px | 649 px | 613 px | 0 / 0 |
| Tablet 768 × 1024 | 354 × 594 px | 691 × 512 px | 877 px | 664 px | 0 / 0 |
| Mobile 390 × 844 | 358 × 405 px | 360 × 414 px | 708 px | 645 px | 0 / 0 |
| Mobile 360 × 800 | 328 × 384 px | 330 × 392 px | 687 px | 623 px | 0 / 0 |

## Screenshot sebelum & sesudah

Tersimpan di [`docs/v592/`](v592/):

- Desktop 1920 × 1080: [sebelum](v592/before-desktop-1920x1080-viewer.png) · [sesudah](v592/after-desktop-1920x1080-viewer.png)
- Desktop 1366 × 768: [sebelum viewer](v592/before-desktop-1366x768-viewer.png) · [sesudah viewer](v592/after-desktop-1366x768-viewer.png) · [sesudah studio](v592/after-desktop-1366x768-studio.png)
- Tablet 768 × 1024: [sebelum viewer](v592/before-tablet-768x1024-viewer.png) · [sesudah viewer](v592/after-tablet-768x1024-viewer.png) · [sesudah studio](v592/after-tablet-768x1024-studio.png)
- Mobile 390 × 844: [sebelum viewer](v592/before-mobile-390x844-viewer.png) · [sesudah viewer](v592/after-mobile-390x844-viewer.png)
- Mobile 360 × 800: [sebelum viewer](v592/before-mobile-360x800-viewer.png) · [sesudah viewer](v592/after-mobile-360x800-viewer.png)

## Berkas yang diubah

- `dist/index.html` — Versi `5.9.2`, menghapus tab `Foto` dan wadah `#studio-quality`, menambah spinner loading dan tombol `#config-retry`, serta cache-bust `?v=592` pada aset statis.
- `dist/app.js` — Permanen default `auto` (mengabaikan `localStorage` lama), mempertahankan override internal `?studio-quality=...`, menghapus markup & handler tombol kualitas dari UI pelanggan dan Quick View.
- `dist/configurator.js` — Default `mode = '3d'`, auto-init Live 3D lewat `IntersectionObserver` saat `#studio` terlihat, `suspendStudio()` saat keluar tanpa menambah tab Foto, tombol retry, pembersihan status teks normal, dan re-init otomatis saat modal/panel ditutup.
- `dist/styles.css` — Latar netral polos, spinner loading ringan, gaya minimalis preset & ikon kamera, tumpukan 1 kolom untuk tablet `≤ 900px`, dan ukuran target sentuh `≥ 44px` pada layar sentuh.
- `README.md` & `docs/v592-studio-refinement.md` — Pembaruan versi dan dokumentasi.

`dist/fit-profile.js`, `dist/library*.js`, `dist/tee-viewer.min.js`, `src/adaptive-quality.js`, `src/outfit-layers.js`, dan seluruh 26 GLB **tidak diubah**.

## Hasil verifikasi

Tujuh suite browser Edge headless lulus tanpa error:
- `lazy-loading-no-ui-clutter-and-auto-default` — nol request 3D di landing & Quick View photo, preferensi manual lama di `localStorage` diabaikan, `auto →` aktif internal, pembersihan `<canvas>` saat keluar Studio, dan auto-init ulang saat kembali.
- `direct-studio-url-and-dev-eco-override` — membuka `/#studio` langsung memulai Live 3D; `?studio-debug=1&studio-quality=eco` tetap berfungsi internal dengan nol tombol UI.
- `tryon-camera-rapid-switch-and-fallback` — perpindahan `Live 3D ↔ Virtual Try-On` menjaga warna, ukuran, dan tinggi; preset & kontrol kamera lulus; pergantian cepat `cardigan → jogger → bomber → cargo` stabil dengan 1 canvas; simulasi `WEBGL_lose_context` menampilkan foto + pesan + tombol `Coba lagi` dan pulih saat retry.
- `glb-503-fallback-and-retry` — kegagalan HTTP 503 menampilkan foto fallback + `Coba lagi` dan pulih setelah route dibuka kembali.
- `all-25-designs-render-in-live-3d` — seluruh 25 desain berhasil dirender di Live 3D dengan 1 canvas aktif dan nol error.
- `commerce-and-modal-cleanup` — membuka keranjang melepas `<canvas>` Studio; checkout demo lulus; menutup keranjang saat Studio terlihat memuat ulang Live 3D.
- `mobile-tablet-overflow-and-touch-targets` — nol overflow dan nol tombol kecil pada kelima viewport.
- `node tools/check-sizing.cjs` (25 desain, 73 SKU) dan `node tools/check-adaptive-quality.mjs` lulus.

## Status deployment & handoff untuk Codex

Sesi Antigravity ini **tidak memiliki akses ke connector/alat deployment ChatGPT Sites**.
- Perubahan V5.9.2 sudah diverifikasi secara lokal, didokumentasikan, dan didorong ke `main` (`Alfe1n/ARKAVAN`).
- Proyek Sites aktif (`appgprj_6b0fd04f3294819195a9ba98473831e5`, URL publik `https://arkavan-studio-v58.steelyant4.chatgpt.site/`) masih menyajikan V5.9.

**Langkah handoff untuk Codex:**
1. Pull commit terbaru `main` yang memuat V5.9.2 (`dist/` siap terbit tanpa rebuild `tee-viewer.min.js`).
2. Terbitkan ulang `dist/` ke proyek Sites yang **sama** (`appgprj_6b0fd04f3294819195a9ba98473831e5`). Jangan membuat proyek Sites baru.
3. Verifikasi `<meta name="arkavan-version" content="5.9.2">` di URL publik dan jalankan regresi produksi (sesuaikan skrip Python lama yang sebelumnya menekan tombol `[data-quality]` atau tab `Foto`).
4. Pertahankan revisi V5.9 (`appgver_a797d542b044819195a9ba98473831e5`) untuk rollback.

## Keterbatasan yang tersisa

- Pengukuran dilakukan pada Microsoft Edge headless (SwiftShader) di Windows; performa ponsel fisik (iOS Safari, Android Chrome) dan VRAM nyata belum diukur.
- Skrip Python lama (`tools/check_adaptive.py`, `tools/check_lightweight.py`, `tools/check_tryon.py`, `tools/check_smart_studio.py`) masih memiliki beberapa langkah yang merujuk UI tombol kualitas/tab Foto V5.9; verifikasi V5.9.2 dijalankan menggunakan Playwright Node pada binary Edge yang sama karena `playwright` Python belum terpasang di lingkungan lokal.
- Pengujian multi-layer V6.0 (`src/outfit-layers.js`) tidak disentuh sesuai batasan ruang lingkup TASK 01.1.
