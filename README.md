# ARKAVAN — Urban Essentials

## V5.9.2 · Minimalist 3D Studio

**Sumber terbaru adalah V5.9.2** (Live 3D otomatis menjadi tampilan default Studio, kontrol kualitas grafis manual dan tab Foto dihapus dari antarmuka pelanggan, dan kualitas adaptif Auto aktif permanen; belum diterbitkan ulang ke Sites dari sesi ini). Produksi aktif masih menjalankan **V5.9** pada revisi Sites 2 dari commit aplikasi `bd41264`. [Buka situs](https://arkavan-studio-v58.steelyant4.chatgpt.site/) · [Settings pemilik](https://chatgpt.com/space?tab=suggested&artifact=sites&site_path=%2Fsites%2Fappgprj_6b0fd04f3294819195a9ba98473831e5%2Fsettings) · [Catatan V5.9.2](docs/v592-studio-refinement.md) · [Catatan V5.9.1](docs/v591-ui-refinement.md) · [Audit, deployment, dan rollback V5.9](docs/v59-performance-audit.md)

Katalog menampilkan foto saat dibuka. Pilih **Live 3D** untuk memutar pakaian atau **Virtual Try-On** untuk melihatnya pada mannequin. Pilih **Auto**, **Eco**, atau **High Quality** di Studio dan detail produk. Auto menyesuaikan kualitas mengikuti frame aktif. Preferensi tersimpan di browser. Setelah keluar dari Studio, pilihan produk, ukuran, dan kalkulator tetap tersedia. Buka lagi salah satu mode 3D untuk memuat preview.

Untuk menjalankan storefront, gunakan `python -m http.server 8473 --bind 127.0.0.1 --directory dist`. Untuk mengubah sumber viewer, jalankan `npm ci` lalu `npm run build:viewer`. Seusai regenerasi GLB, jalankan `npm run optimize:assets`. Aset siap pakai tersimpan di `dist`.

Lihat [rendering adaptif dan diagnostik](docs/v59-adaptive-rendering.md), [audit aset](docs/v58-assets.md), serta [kesiapan V6.0](docs/v60-mix-match-readiness.md).

ARKAVAN V5.5 memuat 24 desain pakaian dan satu aksesori, dengan 73 SKU, tiga campaign, Live 3D, Smart Size Calculator, dan Virtual Try-On. Lihat [arsitektur, matriks per produk, screenshot dan cara menjalankan pengujian](docs/garment-library-v55.md).

Bagian berikut menyimpan riwayat desain awal dan proof of concept.

## Strategy
- Target: 18–30, campus and urban lifestyle, unisex, accessible-premium streetwear.
- Positioning: everyday essentials with relaxed silhouettes, muted colours, utilitarian designs.
- Identity: ARKAVAN Studio; "Built for the everyday"; ink, bone, olive, lime accent.
- Launch: Drop 01, six SKUs across tees, hoodie, cargo, jacket, cap. Concept price points Rp159.000–Rp599.000.
- Conversion path: campaign → collection → search/sort/category → detail & sizing → wishlist/cart → demo checkout → local order history.
- Marketing plan: pre-launch lookbook and short videos; launch limited collection; organic social content, email opt-in and customer feedback after live deployment.
- Before real launch: verify brand name/trademark and domain, finalize suppliers, garment specifications, product photos, margins and stock, return policy, privacy policy and contact details. Implement shared order/inventory database, secure authenticated admin, payment gateway (sandbox before live), shipping integration, privacy-compliant customer data and transactional communications. Perform accessibility, fulfillment, security and mobile checkout testing before public rollout.

## Implementation
Static storefront in dist/ with a locally bundled, on-demand Three.js product viewer. Use the HTTP server command below for local development.
- Category filter, text search, price/name sort, size guide; wishlist, size-specific cart and quantities, shipping threshold, demo checkout and order history.
- Browser local storage stores cart, wishlist and order snapshot, NOT customer name/address/contact. Forms are demo only. Do not enter real personal information. No orders are transmitted, no payment processor or merchant account is connected.
- AI-generated photos are concept imagery, not photos of physical inventory. Campaign prompt: photoreal editorial Southeast Asian streetwear models in relaxed neutral garments against concrete architecture, dark negative space on left. Catalog prompt: consistent 3x2 product photography contact sheet of charcoal and ivory tees, olive hoodie, black cargo pants, charcoal utility jacket, tan cap.
- All pricing, materials, sizing, shipping and policy details are illustrative.

## Files
- dist/index.html: storefront and semantic layout
- dist/styles.css: desktop/mobile theme
- dist/app.js: catalogue and commerce interactions
- dist/assets/: generated campaign and product photos, favicon

## Core Oversized Tee · proof of concept 3D

### Audit dan keputusan integrasi

Source storefront pada commit `9cdb37c` memakai HTML, CSS dan JavaScript statis. Katalog berisi enam SKU. Washed Black dan Bone White merupakan dua SKU Core Oversized Tee dengan harga Rp249.000 dan ukuran S–XL. Modal detail, keranjang dan riwayat pesanan sudah menggunakan ID produk tersebut. Foto WebP tersedia untuk keduanya. Palet ink, bone dan lime serta komponen katalog asli menjadi dasar tampilan.

Rencana integrasi terdiri dari tiga langkah. Pertama, buat satu GLB dengan material yang dapat diwarnai. Kedua, pasang pemilih Foto/3D pada modal kedua SKU dan gunakan pilihan warna untuk memperbarui data pembelian. Ketiga, uji unduhan aset, kontrol kamera, alur transaksi demo dan pemulihan dari kegagalan rendering.

### Menjalankan lokal

Dari direktori yang memuat README ini, jalankan server statis dengan Python 3.

```powershell
python -m http.server 8473 --bind 127.0.0.1 --directory dist
```

Buka [storefront lokal](http://127.0.0.1:8473/), pilih Core Oversized Tee, lalu **Lihat 3D**. Bundle siap pakai dan GLB sudah ada di `dist/`. Drag satu jari atau mouse untuk memutar. Gunakan pinch, roda mouse, atau tombol −/+ untuk zoom. Saat kanvas menerima fokus keyboard, panah memutar model dan −/+ mengubah zoom. **Reset** mengembalikan kamera ke tampak depan. Preferensi sistem untuk mengurangi gerakan menonaktifkan putaran otomatis saat dibuka.

### Arsitektur dan perubahan file

| File | Tanggung jawab |
| --- | --- |
| `dist/app.js` | Mengelola modal, mode media, status pemuatan, pilihan SKU dan ukuran. Saat warna berganti, foto, deskripsi, harga, material dan SKU keranjang mengikuti varian terpilih. |
| `dist/styles.css` | Menata kanvas, kontrol kamera dan pemilih warna pada modal desktop dan ponsel. |
| `src/tee-viewer.js` | Memuat GLB melalui GLTFLoader, memasang OrbitControls, mengatur pencahayaan studio, bayangan dan kamera, serta melepas sumber daya WebGL. |
| `dist/tee-viewer.min.js`, `dist/three-LICENSE.txt` | Bundle ES module lokal yang mencakup Three.js dan add-on beserta lisensinya. Halaman mengimpor bundle ketika pengunjung memilih 3D. |
| `tools/generate_tee.py`, `dist/assets/core-tee.glb` | Generator geometri dan tekstur orisinal beserta hasil glTF biner yang memuat seluruh aset. |
| `package.json`, `package-lock.json`, `.gitignore` | Versi dependensi untuk membangun ulang bundle dan pengecualian direktori instalasi. |
| `tools/check_storefront.py` | Pengujian end-to-end browser untuk interaksi model, kontrol sentuh, pemulihan, dan alur belanja. |

Model berisi 19.760 segitiga dan satu material `Cotton`. Kerah, manset, kelim, bukaan lengan dan lipatan dibentuk secara prosedural. Tekstur warna dan normal rajutan tertanam dalam GLB. Jaringannya mewakili satu bentuk statis. Perubahan ukuran S–XL berlaku untuk pesanan. Fit di tubuh dan gerakan kain belum disimulasikan.

Bundle viewer berukuran 578 KiB dan GLB 650 KiB sebelum kompresi HTTP. Foto katalog tetap menjadi tampilan pertama. Kedua varian berbagi satu aset. Mengganti warna pada viewer aktif memperbarui material secara langsung. Renderer membatasi pixel ratio ke 1,75, menghitung ulang bayangan hanya saat diperlukan, dan berhenti menggambar ketika tab atau kanvas tersembunyi. Pada kamera diam dengan putaran otomatis dimatikan, frame digambar saat ada perubahan. Berganti ke Foto atau menutup modal membatalkan permintaan aktif dan melepas sumber daya. Jika aset gagal atau konteks WebGL hilang, pengunjung melihat foto dan dapat mencoba lagi.

### Membangun ulang

Setelah mengedit viewer, jalankan dari direktori proyek dengan Node.js dan npm.

```powershell
npm ci
npm run build:viewer
```

Untuk mengubah pola atau tekstur, hasilkan ulang GLB dengan Python 3.

```powershell
python -m pip install numpy pillow
python tools/generate_tee.py
```

### Validasi

Dengan server lokal aktif di terminal lain, jalankan pemeriksaan berikut.

```powershell
python -m pip install playwright pillow
python -m playwright install chromium
python tools/check_storefront.py
```

`STORE_URL` dapat diatur untuk port lokal lain. `CHROME_PATH` memilih executable Chrome yang sudah terpasang. `QA_SCREENSHOTS` memilih direktori untuk tangkapan layar. Pengujian membuat konteks browser terisolasi dan memakai data pesanan fiktif.

| Skenario | Pemeriksaan |
| --- | --- |
| Katalog dan wishlist | Enam kartu, kategori, pencarian dan urutan harga, persistensi wishlist, serta pembukaan detail dari wishlist. |
| Desktop 1280 × 900 | Foto awal tanpa request bundle/GLB. Perubahan piksel sesudah drag, zoom, rotasi keyboard, putaran otomatis dan pergantian warna. Reset mengembalikan tampilan awal. |
| Ponsel 390 × 844 | Emulasi sentuh Chromium dengan drag satu jari dan pinch dua jari. Kontrol serta modal muat pada lebar layar. |
| Keranjang dan checkout | Ukuran M tetap terpilih ketika warna berganti. Dua Bone White tersimpan setelah reload. Checkout mencatat SKU dan total Rp518.000 termasuk ongkir demo, kemudian mengosongkan keranjang. |
| Gangguan | Membatalkan pemuatan dan membuka produk lain, GLB dengan respons 503, kembali ke foto, kehilangan konteks WebGL, mencoba kembali dan menutup dengan Escape. |

Keempat pengujian browser lulus di Chrome dengan WebGL software. Alur normal menghasilkan nol error console dan nol exception halaman. Skenario gangguan mengizinkan pesan jaringan 503 yang sengaja dipicu. Pengujian ponsel menggunakan emulasi Chromium. Performa GPU ponsel fisik dan Safari iOS belum diukur. Validator glTF Khronos melaporkan nol error dan satu peringatan portabilitas karena tangent space untuk normal map dihitung renderer saat digunakan.

[Tampilan desktop](docs/desktop-ivory.png) · [Tampilan ponsel](docs/mobile-black.png)

## ARKAVAN 3D Studio · Product Configurator

The storefront now has a dedicated `#studio` section, reached from the navigation, hero and supported product detail dialogs. Select the Core Tee or District Hoodie; choose a catalogue-backed colour, size and quantity; and add that exact SKU to the existing cart. The new original hoodie asset is generated by `tools/generate_hoodie.py` with a raised open hood, long sleeves, hem, cuff and pouch panel; the Core Tee asset is unchanged. The two tee colours use the same GLB; the hoodie offers its existing Muted Olive SKU. No inventory or physical fit claims are introduced.

- `dist/configurator.js`: studio state, lazy loading, navigation from details and cart handoff.
- `src/tee-viewer.js`: shared GLB viewer; model selection, camera presets (front, side, back, three-quarter), zoom and optional rotation. Existing modal API remains backward compatible.
- `src/software-viewer.js`: geometry-based Canvas2D fallback for browsers that cannot create WebGL2. It reads positions, normals and indices from the actual local GLB and renders with a CPU depth buffer. Fallback supports drag, pinch, keyboard, camera presets, colour and zoom, with simplified shading compared to the GPU renderer.
- `dist/assets/district-hoodie.glb`: original textured procedural model, approximately 1.2 MB. It is a visual concept, not a physically simulated garment or a manufacturing pattern.

Rebuild the assets and viewer:
```sh
python tools/generate_hoodie.py
npm ci
npm run build:viewer
```

The studio and product details retain a photo fallback for asset/render failures. The studio auto-loads only on entry and supports photo mode. The previous catalogue, wishlist, and demo-checkout implementation stays intact.

## Virtual Try-On · Core Oversized Tee

Pada bagian 3D Studio, pilih **Core Tee → Virtual Try-On**. Tampilan awal memakai mannequin 175 cm dan 65 kg. Ubah tinggi, berat, preferensi fit, atau tambahkan hasil pengukuran. Jika sudah memilih ukuran manual, ukuran itu tetap menjadi ukuran preview dan pembelian. **Terapkan ukuran** menyalin rekomendasi ke pilihan produk. Tombol tambah ke keranjang menggunakan SKU warna, ukuran terpilih, dan jumlah. Reset mengembalikan input profil. Data tubuh hanya ada di memori tab.

Model manusia orisinal dibuat dari satu permukaan anatomi tersambung, dengan 5.952 vertex dan 11.900 segitiga. Generator menggunakan permukaan implisit, marching cubes, dan penyederhanaan mesh. GLB 215.184 byte dimuat ketika Try-On dibuka. Scene menggunakan meter. Panjang tungkai dan torso serta volume dada, pinggang, dan anggota badan dapat berubah. Modul fitting mendeformasi GLB tee awal per ukuran dan profil, kemudian mengoreksi kontak dengan tubuh. WebGL2 digunakan untuk scene gabungan. Saat rendering gagal, foto, rekomendasi, keranjang, dan Live 3D kompatibilitas tersedia. District Hoodie memakai viewer produk.

Chart konsep menggunakan lebar dada pakaian datar. Rekomendasi memilih ukuran dengan jarak terkecil antara kelonggaran dada dan target 10 cm (Regular), 17 cm (Relaxed), atau 24 cm (Oversized). Estimasi awal menggunakan profil referensi dan dapat diganti dengan ukuran dada aktual. Hasil dan bentuk kain merupakan perkiraan visual dalam pose tetap. Aturan ini belum divalidasi terhadap pakaian fisik.

| File | Peran |
| --- | --- |
| src/mannequin.js, tools/generate_mannequin.py, dist/assets/studio-mannequin.glb | Geometri anatomi, aset dasar, dan pembaruan proporsi |
| src/tee-fit.js, src/tee-viewer.js | Fitting tee dan integrasi scene, kontrol kamera dan lifecycle |
| dist/fit-profile.js, dist/app.js | Chart tee, estimasi tubuh, rekomendasi dan panduan ukuran |
| dist/configurator.js, dist/index.html, dist/styles.css | Mode Try-On, kontrol ukuran tubuh dan integrasi pilihan pembelian |
| dist/tee-viewer.min.js | Bundle hasil npm run build:viewer |
| tools/check_tryon.py | Pengujian browser, keranjang dan tangkapan layar |

Dengan server lokal berjalan dan Playwright terpasang sesuai petunjuk di atas, jalankan pemeriksaan berikut.

```powershell
python tools/check_storefront.py
python tools/check_tryon.py
```

Gunakan npm run build:viewer setelah mengubah source viewer. Untuk membuat ulang aset manusia, instal numpy, scipy, scikit-image dan fast-simplification, lalu jalankan python tools/generate_mannequin.py.

[Tampak depan](docs/tryon-front.png) · [Tiga perempat](docs/tryon-angle.png) · [Samping](docs/tryon-side.png) · [Belakang](docs/tryon-back.png) · [Ponsel](docs/tryon-mobile.png)
