# ARKAVAN Studio V5.5

Katalog memuat 24 desain pakaian, masing-masing dalam tiga warna, serta Field 6-Panel Cap dalam satu warna. ID SKU lama tetap digunakan untuk membaca keranjang, wishlist, dan riwayat pesanan dari versi sebelumnya. Harga dan stok adalah data demo.

## Campaign dan foto produk

Foto hero sebelumnya berukuran 1672 × 941 px. Pengaturan cover dengan titik fokus vertikal 48% membuang bagian atas foto pada layar lebar. Ketiga campaign kini memakai foto dengan ruang kosong di kiri dan fokus pada bagian atas gambar. Pada lebar hingga 820 px, foto menempati baris sendiri di atas teks. Carousel dapat dioperasikan melalui tombol, indikator, panah keyboard, dan swipe. Transisi mengikuti preferensi reduced motion. CTA membuka koleksi yang sesuai.

Everyday Essentials dan Modern Minimalist memakai foto campaign yang dibuat untuk rilis ini. Urban Utility memakai foto ARKAVAN sebelumnya. Sebanyak 72 tampilan produk WebP dibuat dari 24 gambar referensi dalam Fashion.zip. Warna varian diolah secara digital. Motif Archive Graphic Tee memakai grafis ARK yang sama dengan model 3D.

## Data, rendering, dan fitting

- `dist/library-{tops,outer,bottoms}.js` berisi spesifikasi produk dan ukuran pakaian jadi dalam cm. `dist/library.js` menggabungkan spesifikasi baru dan empat pakaian lama menjadi registry desain dan SKU. Foto, warna Three.js, rekomendasi, dan keranjang memakai registry yang sama.
- `dist/campaign.js`, `dist/index.html`, `dist/app.js`, dan `dist/styles.css` menangani carousel, filter katalog, modal, serta jalur langsung ke Studio. Pemilihan warna mengganti SKU. Satu desain ditampilkan sekali pada grid.
- `dist/fit-profile.js` menilai kelonggaran menurut bagian tubuh dan preferensi. Tank berbahan rib memakai toleransi regang dan ukuran dada. Pendekatan ini juga membedakan panjang inseam celana pendek dan celana panjang. Chart merupakan ukuran konsep. Profil hanya berada di memori dan sessionStorage browser.
- `src/tee-viewer.js`, `src/top-library-fit.js`, `src/outerwear-fit.js`, dan `src/accessory-bottom-fit.js` memuat garment pilihan. Live 3D mengubah dimensi relatif terhadap sampel M. Try-On memakai ukuran fisik dan bentuk mannequin yang sama saat berpindah pakaian. Bounding box mengatur jarak kamera. Data gambar dan GLB dimuat sesuai kebutuhan, dengan cache enam aset dan pelepasan resource GPU saat viewer ditutup.
- `src/outfit-layers.js` dapat memasang mesh kompatibel ke slot baseTop, bottom, outerwear, dan accessory pada satu parent. Metadata mencakup zona tubuh, titik pemasangan, ketebalan dalam cm, kelonggaran, dimensi dan ruang untuk lapisan dalam. Koordinat lokal memakai meter, sumbu Y ke atas dan Z ke depan.
- `tools/generate_{top,outer,bottom}_library.py` menghasilkan 20 GLB baru dari pola prosedural. Empat model pakaian awal, cap, dan mannequin digunakan kembali. Tekstur dan detail geometri tersimpan di GLB. `tools/generate_catalog_photos.py` dapat membangun ulang 72 foto dengan arsip masukan.

## Menjalankan dan memeriksa

Aset dan bundle siap pakai tersedia di `dist/`. Dari root repositori jalankan perintah berikut dan buka http://127.0.0.1:8473/.

```powershell
python -m http.server 8473 --bind 127.0.0.1 --directory dist
```

Untuk membangun ulang viewer dan memeriksa registry, gunakan Node.js dan npm.

```powershell
npm ci
npm run build:viewer
node tools/check-sizing.cjs
```

Suite browser memakai Python, Pillow, Playwright, dan Chromium. `CHROME_PATH` dapat menunjuk ke executable Chrome lokal. `STORE_URL` default ke server di atas. Jalankan dengan server aktif.

```powershell
python -m pip install playwright Pillow
python -m playwright install chromium
python tools/check_storefront.py
python tools/check_tryon.py
python tools/check_smart_studio.py
$env:QA_SCREENSHOTS = "docs/v55"
python tools/check_library.py
```

Generator geometri memakai Python, NumPy, dan Pillow. Generator foto juga memerlukan SciPy, Node.js, dan Fashion.zip.

## Pengujian dan batasan

Screenshot di direktori [v55](v55/) berasal dari Chromium. Terdapat 15 tampilan hero pada lima resolusi, katalog, tiga Live 3D, tiga Try-On, dan kalkulator ukuran. Pengujian menggunakan WebGL2 melalui SwiftShader. Performa GPU pada perangkat fisik belum diukur.

Matriks berikut mencatat pengujian melalui antarmuka katalog. Setiap desain dibuka di Live 3D dan dikenakan pada mannequin. Suite memilih varian warna terakhir, membandingkan S dengan XL pada pakaian, mempertahankan tinggi badan lintas desain, dan memeriksa SKU serta ukuran keranjang. Uji calculator terpisah memeriksa semua chart dan empat preferensi, termasuk kondisi tanpa rekomendasi.

| Desain | Kategori | Jumlah warna | Aset GLB | Live 3D | Try-On | Kalkulator & keranjang |
|---|---|---:|---|---|---|---|

| Core Oversized Tee | Atasan | 3 | `core-tee.glb` | Lulus | Lulus | Lulus |
| Heavyweight Boxy Tee | Atasan | 3 | `boxy.glb` | Lulus | Lulus | Lulus |
| Archive Graphic Tee | Atasan | 3 | `graphic.glb` | Lulus | Lulus | Lulus |
| Form Longsleeve | Atasan | 3 | `longsleeve.glb` | Lulus | Lulus | Lulus |
| Utility Shirt | Atasan | 3 | `utility-shirt.glb` | Lulus | Lulus | Lulus |
| Studio Knit Polo | Atasan | 3 | `polo.glb` | Lulus | Lulus | Lulus |
| Base Rib Tank | Atasan | 3 | `tank.glb` | Lulus | Lulus | Lulus |
| Essential Henley | Atasan | 3 | `henley.glb` | Lulus | Lulus | Lulus |
| District Hoodie | Outerwear | 3 | `district-hoodie.glb` | Lulus | Lulus | Lulus |
| Form Utility Jacket | Outerwear | 3 | `form-jacket.glb` | Lulus | Lulus | Lulus |
| District Zip Hoodie | Outerwear | 3 | `zip-hoodie.glb` | Lulus | Lulus | Lulus |
| Aero Bomber | Outerwear | 3 | `bomber.glb` | Lulus | Lulus | Lulus |
| Archive Denim Jacket | Outerwear | 3 | `denim-jacket.glb` | Lulus | Lulus | Lulus |
| Storm Windbreaker | Outerwear | 3 | `windbreaker.glb` | Lulus | Lulus | Lulus |
| Studio Cardigan | Outerwear | 3 | `cardigan.glb` | Lulus | Lulus | Lulus |
| Modular Utility Vest | Outerwear | 3 | `vest.glb` | Lulus | Lulus | Lulus |
| Transit Cargo Pants | Bawahan | 3 | `cargo-pants.glb` | Lulus | Lulus | Lulus |
| Form Wide Trousers | Bawahan | 3 | `wide-trousers.glb` | Lulus | Lulus | Lulus |
| Archive Baggy Denim | Bawahan | 3 | `baggy-denim.glb` | Lulus | Lulus | Lulus |
| Core Jogger | Bawahan | 3 | `jogger.glb` | Lulus | Lulus | Lulus |
| Studio Chino | Bawahan | 3 | `chino.glb` | Lulus | Lulus | Lulus |
| Aero Parachute Pants | Bawahan | 3 | `parachute.glb` | Lulus | Lulus | Lulus |
| Terrain Cargo Shorts | Bawahan | 3 | `cargo-shorts.glb` | Lulus | Lulus | Lulus |
| Core Sweatshorts | Bawahan | 3 | `sweatshorts.glb` | Lulus | Lulus | Lulus |
| Field 6-Panel Cap | Aksesori | 1 | `field-cap.glb` | Lulus | Lulus | Lulus |

Mannequin menampilkan perkiraan proporsi. Deformasi mesh memperkirakan kelonggaran, dengan kemungkinan clipping pada kombinasi ukuran ekstrem. Detail tudung jaket utilitas, bukaan kardigan, dan ritsleting windbreaker pada model masih berbeda dari foto referensi. Pencocokan pola fisik, simulasi jatuh kain, serta tumbukan antarpakaian memerlukan tahap lanjutan. Try-On memerlukan WebGL2. Pada perangkat yang gagal merender, foto dan kalkulator ukuran tetap tersedia.
