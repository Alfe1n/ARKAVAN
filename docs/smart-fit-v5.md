# ARKAVAN Smart Fit Studio V5

V5 mencakup lima desain dan enam SKU yang ada di katalog. Produk dapat dicoba dari kartu, detail, atau studio. Find My Size tersedia di kartu, detail dan panduan ukuran. Studio menyediakan pencarian, filter kategori, pilihan varian, dan calculator inline. Compare Sizes mengganti ukuran pratinjau. Pilihan pembelian hanya berubah melalui pilihan ukuran manual atau Terapkan ukuran.

## Matriks cakupan

Kolom browser mencakup pemuatan Foto, Live 3D dan Virtual Try-On melalui Chromium. Pemeriksaan keranjang membaca ID SKU dan ukuran yang benar-benar tersimpan.

| SKU / warna | GLB | Try-On | Chart dan calculator | Deformasi ukuran | Keranjang | Browser |
| --- | --- | --- | --- | --- | --- | --- |
| tee-black / Washed Black | core-tee.glb | Lulus | Core Tee, S–XL | S–XL | Lulus | [Screenshot](v5-tee-black.png) |
| tee-ivory / Bone White | core-tee.glb | Lulus | Core Tee, S–XL | S–XL | Lulus | [Screenshot](v5-tee-ivory.png) |
| hoodie-olive / Muted Olive | district-hoodie.glb | Lulus | District Hoodie, S–XL | Badan, lengan dan tudung | Lulus | [Screenshot](v5-hoodie-olive.png) |
| jacket-charcoal / Charcoal | form-jacket.glb | Lulus | Form Utility Jacket, S–XL | Badan, lengan, kerah dan detail panel | Lulus | [Screenshot](v5-jacket-charcoal.png) |
| cargo-black / Jet Black | cargo-pants.glb | Lulus | Transit Cargo, S–XL | Pinggang, panggul, paha dan panjang kaki | Lulus | [Screenshot](v5-cargo-black.png) |
| cap-sand / Sand | field-cap.glb | Lulus | Field Cap, One Size | Setelan lingkar kepala 54–62 cm | Lulus | [Screenshot](v5-cap-sand.png) |

## Data dan perhitungan

Registry dalam `dist/fit-profile.js` menyimpan ID SKU, kategori, ukuran fisik, ukuran tersedia, aset, titik acuan, material, dan kebijakan kontak. Warna dan harga tetap berasal dari katalog storefront. Semua ukuran chart dalam sentimeter. Untuk tee, keliling dada nominal adalah dua kali lebar datar. Nilai chart tambahan dan batas kelayakan merupakan kalibrasi konsep.

Model estimasi menggunakan profil referensi 175 cm / 65 kg. Tinggi memengaruhi panjang. Faktor volume memakai akar dari rasio berat terhadap rasio tinggi. Tiap dimensi memakai koefisien tersendiri dan setiap pengukuran aktual menggantikan estimasi pada bidang tersebut. Formula, bobot, target kelonggaran empat preferensi, dan ambang kelayakan ada di source engine. Profil disimpan di sessionStorage tab; cart menyimpan SKU, ukuran dan jumlah.

Untuk setiap ukuran, engine menghitung selisih ukuran pakaian dan profil, lalu membandingkannya terhadap target kelonggaran per dimensi. Selisih dinormalisasi menurut interval grading dan diberi bobot kategori. Atasan menekankan dada, outerwear juga memasukkan ruang lapisan dalam dan panjang lengan, sementara cargo memakai pinggang, pinggul, paha dan inseam. Kandidat yang lolos syarat ruang gerak dan selisih maksimum diurutkan menurut skor. Kandidat kedua menjadi alternatif jika tersedia. Klasifikasi fit dihitung dari jarak ke empat profil fit. Topi menggunakan kecocokan dengan rentang tali belakang. Jika tidak ada kandidat yang memenuhi syarat, penerapan rekomendasi dinonaktifkan. Stok fisik belum tersedia di katalog demo.

## Implementasi dan verifikasi

- `dist/fit-profile.js`, `dist/app.js`, `dist/configurator.js`, `dist/index.html`, `dist/styles.css` menghubungkan calculator, size guide, pemilih produk, perbandingan, modal dan cart.
- `src/tee-viewer.js`, `src/mannequin.js`, `src/model-cache.js` mengelola scene, profil, framing dan cache GLB. Cache menyimpan data model dasar katalog pada tab. Tiap viewer memiliki salinan mesh dan material sendiri untuk deformasi dan pelepasan GPU. Permintaan lama dibatalkan ketika produk atau mode berubah. Perubahan ukuran dan profil memperbarui mesh pada scene aktif.
- `src/tee-fit.js`, `src/outerwear-fit.js`, `src/accessory-bottom-fit.js` menerapkan adapter menurut kategori, chart dan geometri pakaian. Jaket mempunyai kerah, kantong flap dan ritsleting. Cargo mempunyai kaki terpisah, lipit dan saku samping. Cap mempunyai enam panel, visor, dan jahitan.
- `tools/generate_jacket.py`, `tools/generate_cargo_cap.py` serta tiga GLB baru di `dist/assets/` menyediakan aset orisinal. Bundle siap pakai berada di `dist/tee-viewer.min.js`.
- `tools/check-sizing.cjs` memeriksa empat preferensi, override hasil ukur, semua SKU, nilai invalid, One Size dan profil di luar cakupan. Pada 175 cm / 55 kg, Core Tee Oversized menghasilkan L dari chart.
- `tools/check_smart_studio.py` menguji semua SKU dari kartu sampai keranjang, perubahan piksel antara ukuran, perpindahan produk, pencarian, mode foto/3D, persistensi sesi, dan Find My Size tanpa GPU. `tools/check_storefront.py` serta `tools/check_tryon.py` mencakup regresi katalog, wishlist, checkout, model, kamera, dan fallback.

Untuk menjalankan server dari root gunakan `python -m http.server 8473 --bind 127.0.0.1 --directory dist`. Jalankan pemeriksaan dengan server aktif:

```sh
npm ci
npm run build:viewer
node tools/check-sizing.cjs
python tools/check_storefront.py
python tools/check_tryon.py
python tools/check_smart_studio.py
```

Tes browser memerlukan Playwright Chromium dan Pillow. `STORE_URL` dan `CHROME_PATH` memilih server dan browser. `QA_SCREENSHOTS` memilih folder screenshot. Validasi menggunakan Chrome desktop dengan WebGL software dan emulasi sentuh. Bentuk pakaian adalah deformasi geometris berpose tetap. Profil ekstrem dapat menimbulkan persinggungan atau distorsi lokal. Kalibrasi pakaian fisik dan pengukuran performa pada perangkat ponsel asli masih terbuka.

Referensi alur masukan dan rekomendasi: [SizeMate](https://size-mate.vercel.app/) dan [Sederet](https://www.sederet.com/tutorial/kalkulator-ukuran-pakaian/). Desain, data konsep, dan implementasi kalkulator dibuat untuk ARKAVAN.
