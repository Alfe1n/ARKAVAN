'use strict';
const products = buildCatalog([
{id:'tee-black',name:'Core Oversized Tee',category:'Atasan',color:'Washed Black',hex:'#41413e',price:249000,old:289000,img:'catalog/tee-washed-black.webp',label:'SIGNATURE',sizes:['S','M','L','XL'],material:'Cotton combed 24s',desc:'Kaos oversized berwarna hitam washed dengan bahu jatuh dan siluet relaxed. Fondasi wardrobe yang mudah dipadukan dari pagi sampai malam.',features:['Relaxed oversized fit','Ribbed crew neck','Care: cuci dingin, balik pakaian']},
{id:'tee-ivory',name:'Core Oversized Tee',category:'Atasan',color:'Bone White',hex:'#eae6da',price:249000,img:'catalog/tee-bone-white.webp',label:'DROP 01',sizes:['S','M','L','XL'],material:'Cotton combed 24s',desc:'Essentials dalam warna bone white. Potongan yang clean, bahu jatuh, dan tekstur katun untuk layering maupun dipakai sendiri.',features:['Relaxed oversized fit','Ribbed crew neck','Care: pisahkan warna terang']},
{id:'hoodie-olive',name:'District Hoodie',category:'Outerwear',color:'Muted Olive',hex:'#687054',price:449000,img:'catalog/hoodie-military-olive.webp',label:'NEW',sizes:['S','M','L','XL'],material:'Cotton fleece',desc:'Hoodie pullover dengan siluet sedikit boxy, saku kanguru, dan warna olive yang understated. Untuk malam di kota atau hari yang santai.',features:['Boxy relaxed fit','Kangaroo pocket','Care: hindari pengering panas']},
{id:'cargo-black',name:'Transit Cargo Pants',category:'Bawahan',color:'Jet Black',hex:'#262925',price:429000,img:'catalog/cargo-washed-black.webp',label:'DROP 01',sizes:['S','M','L','XL'],material:'Cotton twill',desc:'Cargo pants dengan potongan straight-wide, saku praktis, dan konstruksi minimalis. Memberi ruang gerak tanpa mengorbankan karakter.',features:['Straight wide fit','Functional cargo pockets','Care: cuci dengan warna serupa']},
{id:'jacket-charcoal',name:'Form Utility Jacket',category:'Outerwear',color:'Charcoal',hex:'#3d3f40',price:599000,old:649000,img:'catalog/jacket-charcoal.webp',label:'LIMITED DROP',sizes:['S','M','L','XL'],material:'Cotton canvas',desc:'Utility jacket dengan detail saku, ritsleting depan, dan siluet modern. Dirancang sebagai lapisan luar yang serbaguna.',features:['Relaxed fit','Zip front & utility pockets','Care: cuci lembut']},
{id:'cap-sand',name:'Field 6-Panel Cap',category:'Aksesori',color:'Sand',hex:'#ada189',price:159000,img:'cap-sand.webp',label:'NEW',sizes:['One Size'],material:'Cotton twill',desc:'Topi enam panel berwarna sand dengan curved brim. Aksesori sederhana yang melengkapi setiap kombinasi outfit.',features:['Adjustable back strap','One size fits most','Care: bersihkan dengan lap lembap']}
]);
const categories=['Semua','Atasan','Outerwear','Bawahan','Aksesori'];
const $=id=>document.getElementById(id);
const svg=(id)=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
const rupiah=n=>'Rp'+n.toLocaleString('id-ID');
function read(key, def){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}}
function save(key, value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
function getProduct(id){return products.find(p=>p.id===id)}
let cart=read('arkavan-cart',[]).filter(i=>getProduct(i.id)&&getProduct(i.id).sizes.includes(i.size)&&Number.isInteger(i.qty)&&i.qty>0).map(i=>({...i,qty:Math.min(i.qty,10)}));
let favorites=read('arkavan-wishlist',[]).filter(id=>getProduct(id));
let orders=read('arkavan-orders',[]);
let category='Semua',query='',sort='featured',viewMode='all',selectedProduct=null,selectedSize=null,toastTimer;
let panelMode='';
const panel=$('panel'), productDialog=$('product-dialog');
const subtotal=()=>cart.reduce((acc,i)=>acc+getProduct(i.id).price*i.qty,0);
const shipping=()=>subtotal()>=750000||!cart.length?0:20000;
const totalCount=()=>cart.reduce((n,i)=>n+i.qty,0);
function sync(){save('arkavan-cart',cart);save('arkavan-wishlist',favorites);$('cart-count').textContent=totalCount();$('wishlist-count').textContent=favorites.length;$('wishlist-count').hidden=!favorites.length}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2600)}
function renderTabs(){$('category-tabs').innerHTML=categories.map(c=>'<button class="tab '+(category===c&&viewMode==='all'?'active':'')+'" type="button" data-tab="'+c+'" aria-pressed="'+(category===c&&viewMode==='all')+'">'+c+'</button>').join('')}
const facetIds = ['collection-filter','edit-filter','size-filter','color-filter'];
for (const color of Object.keys(palette)) $('color-filter').add(new Option(color,color));
for (const id of facetIds) $(id).addEventListener('change', renderProducts);
function filteredProducts() {
  const [collection,edit,size,color] = facetIds.map(id=>$(id).value);
  const found = new Map();
  for (const p of products) {
    if (category!=='Semua' && p.category!==category || collection && p.collection!==collection ||
        edit==='New arrivals' && !newArrivals.has(p.design) || edit==='Featured products' && !featuredDesigns.has(p.design) ||
        size && !p.sizes.includes(size) || color && p.color!==color || viewMode!=='all' && !favorites.includes(p.id)) continue;
    if (query && ![p.name,p.category,p.collection,p.material,p.color,...p.styleTags].join(' ').toLowerCase().includes(query.toLowerCase())) continue;
    if (!found.has(p.design)) found.set(p.design,p);
  }
  const list=[...found.values()];
  if (sort==='low') list.sort((a,b)=>a.price-b.price);
  if (sort==='high') list.sort((a,b)=>b.price-a.price);
  if (sort==='name') list.sort((a,b)=>a.name.localeCompare(b.name));
  return list;
}
const cardImages=new IntersectionObserver(entries=>{
  for (const {target,isIntersecting} of entries) {
    if (!isIntersecting) continue;
    target.src=target.dataset.src;
    cardImages.unobserve(target);
  }
},{rootMargin:'180px'});
function renderProducts(){cardImages.disconnect();renderTabs();const list=filteredProducts();$('products').innerHTML=list.map(p=>`
<article class="product-card">
<div class="product-image-wrap">
<button class="product-open" data-product="${p.id}" aria-label="Lihat ${p.name} — ${p.color}"><img data-src="assets/${p.img}" alt="${p.name} warna ${p.color}" loading="lazy" decoding="async"></button>
<span class="product-label ${p.label==='NEW'?'accent':''}">${p.label}</span>
<button class="heart-btn ${favorites.includes(p.id)?'active':''}" data-favorite="${p.id}" aria-pressed="${favorites.includes(p.id)}" aria-label="${favorites.includes(p.id)?'Hapus dari':'Tambahkan ke'} wishlist: ${p.name}">${svg('heart')}</button>
<button class="quick-btn" data-product="${p.id}">Quick View ${svg('plus')}</button>
</div>
<div class="product-meta"><h3><button data-product="${p.id}">${p.name}</button></h3><div class="price">${rupiah(p.price)}${p.old?'<span class="old-price">'+rupiah(p.old)+'</span>':''}</div></div>
<p class="product-sub">${p.category} · ${p.material}</p>
<div class="swatch-row"><span class="swatch" style="background:${p.hex}" aria-hidden="true"></span>${p.color}</div><div class="card-fit"><button data-live-studio="${p.id}">Live 3D</button><button data-open-studio="${p.id}">Try On</button><button data-find-size="${p.id}">Find My Size</button></div></article>`).join('');
$('products').querySelectorAll('img[data-src]').forEach(img=>cardImages.observe(img));
$('result-count').textContent=list.length+' desain'+(viewMode==='wishlist'?' · Wishlist':'');
$('empty-products').hidden=!!list.length;$('reset-filter').hidden=category==='Semua'&&!query&&viewMode==='all'&&sort==='featured'&&!facetIds.some(id=>$(id).value)}
function resetFilters(){facetIds.forEach(id=>$(id).value='');category='Semua';query='';sort='featured';viewMode='all';$('search-input').value='';$('sort').value='featured';renderProducts()}
function jumpShop(){document.getElementById('shop').scrollIntoView({behavior:'smooth'})}
function selectCategory(c){facetIds.forEach(id=>$(id).value='');viewMode='all';category=c;query='';$('search-input').value='';renderProducts();jumpShop()}
function toggleFavorite(id){if(favorites.includes(id)){favorites=favorites.filter(x=>x!==id);toast('Dihapus dari wishlist')}else{favorites.push(id);toast('Disimpan ke wishlist')}sync();renderProducts();if(panel.open&&panelMode==='wishlist')renderWishlist()}
function addToCart(id,size,qty=1){const p=getProduct(id);if(!p||!p.sizes.includes(size)||!Number.isInteger(qty)||qty<1)return false;let item=cart.find(i=>i.id===id&&i.size===size);if((item?.qty||0)+qty>10){toast('Maksimal 10 per ukuran');return false}if(item)item.qty+=qty;else cart.push({id,size,qty});sync();toast(p.name+' ditambahkan');return true}
function entryForSku(id) { return Object.values(garmentRegistry).find(entry => entry.ids.includes(id)); }
const measureNames = {chest:'Dada',shoulder:'Bahu',length:'Panjang',sleeve:'Lengan',waist:'Pinggang',hip:'Pinggul',thigh:'Paha',inseam:'Inseam',head:'Kepala'};
function sizeGuide(p) {
  const entry = entryForSku(p.id);
  const rows = Object.entries(entry.chart);
  const fields = Object.keys(rows[0][1]).filter(key => measureNames[key]);
  const table = entry.key === 'cap' ? '<p>One Size · lingkar kepala 54–62 cm, strap dapat disetel.</p>' :
    '<div class="guide-scroll"><table><thead><tr><th>Ukuran</th>'+fields.map(k=>'<th>'+measureNames[k]+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(([size,row])=>'<tr><td>'+size+'</td>'+fields.map(k=>'<td>'+row[k]+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  return table+'<p>Dimensi pakaian dalam cm. Dada, pinggang, pinggul, dan paha diukur sebagai keliling.</p><button type="button" class="text-btn" data-find-size="'+p.id+'">Find My Size</button>';
}

const modelIds = Object.values(garmentRegistry).flatMap(entry => entry.ids);
let viewerRequest, viewer;

function colorChoices(p) {
  const variants=entryForSku(p.id).ids;
  if (variants.length===1) return `<div class="swatch-row"><span class="swatch" style="background:${p.hex}"></span><strong>${p.color}</strong></div>`;
  return `<fieldset class="tee-colors"><legend>Warna</legend>${variants.map(id => {
    const variant = getProduct(id);
    return `<button type="button" data-variant="${id}" aria-pressed="${id === p.id}"><span class="swatch" style="background:${variant.hex}"></span>${variant.color}</button>`;
  }).join('')}</fieldset>`;
}

function productInfo(p) {
  return `<p class="eyebrow"><span class="dot"></span> DROP 01 / ${p.category.toUpperCase()}</p><h2 id="product-title">${p.name}</h2><div class="detail-price">${rupiah(p.price)}${p.old?'<del>'+rupiah(p.old)+'</del>':''}</div><p>${p.desc}</p>${colorChoices(p)}<div class="size-heading"><strong>Ukuran: <span id="selected-size">${selectedSize||'Pilih ukuran'}</span></strong><button class="text-btn" id="size-guide-btn" aria-expanded="false">Panduan ukuran</button></div><div id="size-guide" class="detail-guide" hidden>Ukuran dalam cm (estimasi konsep).${sizeGuide(p)}</div><div class="sizes">${p.sizes.map(s=>'<button class="size-btn '+(s===selectedSize?'selected':'')+'" data-size="'+s+'" aria-pressed="'+(s===selectedSize)+'">'+s+'</button>').join('')}</div><button class="btn btn-dark detail-add" id="add-cart">${svg('bag')} Tambah ke keranjang</button>${modelIds.includes(p.id) ? `<button type="button" class="studio-detail-link" data-open-studio="${p.id}">${svg("box")} Try On</button><button type="button" class="studio-detail-link" data-find-size="${p.id}">Find My Size</button>` : ""}<ul class="detail-features">${p.features.map(f=>'<li>'+f+'</li>').join('')}</ul>`;
}

// Photo, calculator and commerce do not import the viewer bundle.
let releasePreview=null;
const qualityModes=['auto','eco','high'];
let qualityMode=read('arkavan-quality',read('arkavan-eco',false) ? 'eco' : 'auto');
if (!qualityModes.includes(qualityMode)) qualityMode='auto';
function qualityMarkup() {
  return '<div class="viewer-quality" role="group" aria-label="Kualitas rendering">'+
    [['auto','Auto'],['eco','Eco'],['high','High Quality']].map(([id,label])=>
      '<button type="button" data-quality="'+id+'"'+(id==='eco'?' data-eco':'')+
      ' aria-pressed="'+(id===qualityMode)+'">'+label+'</button>').join('')+'</div>';
}
function trimAssets() {window.dispatchEvent(new Event('arkavan:trim-models'));}
function leavePreview() {
  const release=releasePreview;
  releasePreview=null;
  release?.();
  trimAssets();
}
function claimPreview(release) {
  if (releasePreview && releasePreview!==release) leavePreview();
  releasePreview=release;
}
function syncQualityControls() {
  document.querySelectorAll('[data-quality]').forEach(button=>
    button.setAttribute('aria-pressed',String(button.dataset.quality===qualityMode)));
}
document.addEventListener('click',event=>{
  const next=event.target.closest('[data-quality]')?.dataset.quality;
  if (!qualityModes.includes(next) || next===qualityMode) return;
  qualityMode=next;
  save('arkavan-quality',qualityMode);
  syncQualityControls();
  trimAssets();
  if (viewerRequest) {stopViewer();selectMedia('3d');}
  window.dispatchEvent(new Event('arkavan:quality'));
});
window.addEventListener('pagehide',leavePreview);
function detailPhoto() {stopViewer();setMediaState('photo');}

function mediaMarkup(p) {
  const photo = `<img class="product-photo" src="assets/${p.img}" alt="${p.name} — ${p.color}">`;
  if (!modelIds.includes(p.id)) return `<div class="detail-image">${photo}</div>`;
  return `<div class="detail-image tee-media" data-state="photo">
    ${photo}<div class="tee-stage" id="tee-stage"></div>
    <div class="media-switch" role="group" aria-label="Tampilan produk">
      <button data-media="photo" aria-pressed="true">Foto</button>
      <button data-media="3d" aria-pressed="false">${svg('box')} Lihat 3D</button>
      ${qualityMarkup()}
    </div>
    <p class="viewer-message" id="viewer-message" role="status"></p>
    <div class="studio-tools" id="studio-tools" hidden>
      <span class="orbit-hint">Geser untuk memutar</span>
      <div class="camera-buttons" role="group" aria-label="Kontrol kamera">
        <button data-camera="rotate" aria-pressed="false">Putar otomatis</button>
        <button data-camera="out" aria-label="Perkecil">${svg('minus')}</button>
        <button data-camera="in" aria-label="Perbesar">${svg('plus')}</button>
        <button data-camera="reset" aria-label="Reset kamera">Reset</button>
      </div>
    </div>
  </div>`;
}

function stopViewer() {
  if (releasePreview===detailPhoto) releasePreview=null;
  viewerRequest?.abort();
  viewerRequest = null;
  viewer = null;
}
function setMediaState(state, message = '') {
  const media = productDialog.querySelector('.tee-media');
  if (!media) return;
  media.dataset.state = state;
  media.querySelector('[data-media="photo"]').setAttribute('aria-pressed', String(state === 'photo' || state === 'error'));
  media.querySelector('[data-media="3d"]').setAttribute('aria-pressed', String(state === 'loading' || state === 'ready'));
  $('viewer-message').textContent = message;
  $('studio-tools').hidden = state !== 'ready';
}
async function selectMedia(mode) {
  if (mode === 'photo') { detailPhoto(); trimAssets(); return; }
  if (viewerRequest) return;
  claimPreview(detailPhoto);
  const request = new AbortController();
  viewerRequest = request;
  setMediaState('loading', 'Memuat model 3D…');
  function showFallback() {
    if (viewerRequest !== request) return;
    stopViewer();
    setMediaState('error', 'Tampilan 3D belum tersedia. Foto produk ditampilkan. Pilih Lihat 3D untuk mencoba lagi.');
  }
  try {
    const { mountTee } = await import('./tee-viewer.min.js');
    if (request.signal.aborted) return;
    const session = await mountTee($('tee-stage'), {
      signal: request.signal, quality:qualityMode, autoRotate:qualityMode!=='eco', hex: selectedProduct.hex, entry: entryForSku(selectedProduct.id), onContextLost: showFallback
    });
    if (request.signal.aborted) return;
    viewer = session;
    viewer.updateFit?.(null,selectedSize);
    viewer.setColor(selectedProduct.hex);
    setMediaState('ready');
    productDialog.querySelector('[data-camera="rotate"]').setAttribute('aria-pressed', String(viewer.rotating()));
  } catch { showFallback(); }
}
function adjustCamera(action) {
  if (!viewer) return;
  if (action === 'rotate') {
    viewer.toggleRotation();
    productDialog.querySelector('[data-camera="rotate"]').setAttribute('aria-pressed', String(viewer.rotating()));
  } else if (action === 'reset') viewer.reset();
  else if (action === 'in' || action === 'out') viewer.zoom(action === 'in' ? 0.84 : 1 / 0.84);
}
function selectProductVariant(id) {
  if (selectedProduct.id === id || !entryForSku(selectedProduct.id).ids.includes(id)) return;
  selectedProduct = getProduct(id);
  const photo = productDialog.querySelector('.product-photo');
  photo.src = 'assets/' + selectedProduct.img;
  photo.alt = selectedProduct.name + ' — ' + selectedProduct.color;
  productDialog.querySelector('.detail-info').innerHTML = productInfo(selectedProduct);
  productDialog.querySelector('[data-variant="' + id + '"]').focus({ preventScroll: true });
  viewer?.setColor(selectedProduct.hex);
}
function openProduct(id) {
  leavePreview();
  selectedProduct = getProduct(id);
  selectedSize = selectedProduct.sizes.length === 1 ? selectedProduct.sizes[0] : null;
  $('product-content').innerHTML = `<div class="detail">
    <button class="icon-btn detail-close" data-close-product aria-label="Tutup detail produk">${svg('close')}</button>
    ${mediaMarkup(selectedProduct)}
    <div class="detail-info">${productInfo(selectedProduct)}</div></div>`;
  if (panel.open) panel.close();
  if (!productDialog.open) productDialog.showModal();
  document.body.style.overflow = 'hidden';
}
productDialog.addEventListener('close', () => { if (!productDialog.open && releasePreview===detailPhoto) leavePreview(); });

function closeProduct(){if(productDialog.open)productDialog.close()}
function panelHeader(title){return '<div class="panel-header"><h2 id="panel-title">'+title+'</h2><button class="icon-btn" data-close-panel aria-label="Tutup panel">'+svg('close')+'</button></div>'}
function openPanel(mode){leavePreview();panelMode=mode;if(productDialog.open)productDialog.close();if(!panel.open)panel.showModal();document.body.style.overflow='hidden'}
function closePanel(){if(panel.open)panel.close()}
function showEmpty(icon,title,copy){return '<div class="panel-empty">'+svg(icon)+'<h3>'+title+'</h3><p>'+copy+'</p><button class="btn btn-dark" data-continue>Lihat koleksi</button></div>'}
function renderCart(){panelMode='cart';const sub=subtotal();$('panel-content').innerHTML=panelHeader('Keranjang ('+totalCount()+')')+(cart.length?`
<div class="panel-body"><p class="muted" style="font-size:13px;margin:0">${sub>=750000?'Gratis ongkir demo tercapai!':'Tambahkan '+rupiah(750000-sub)+' untuk gratis ongkir demo'}</p><div class="cart-progress"><span style="width:${Math.min(100,sub/750000*100)}%"></span></div>
${cart.map((i,index)=>{let p=getProduct(i.id);return `<article class="cart-item"><img src="assets/${p.img}" alt="${p.name}"><div><h3>${p.name}</h3><p>${p.color} / ${i.size}</p><div class="qty"><button data-qty="${index}" data-change="-1" aria-label="Kurangi jumlah">${svg('minus')}</button><span>${i.qty}</span><button data-qty="${index}" data-change="1" aria-label="Tambah jumlah" ${i.qty>=10?'disabled':''}>${svg('plus')}</button></div></div><div class="item-right"><strong>${rupiah(p.price*i.qty)}</strong><button class="icon-btn" data-remove="${index}" aria-label="Hapus ${p.name}">${svg('trash')}</button></div></article>`}).join('')}</div>
<div class="panel-footer"><div class="total-line"><span>Subtotal</span><strong>${rupiah(sub)}</strong></div><div class="total-line"><span>Estimasi ongkir</span><strong>${shipping()?rupiah(shipping()):'Gratis'}</strong></div><div class="total-line big"><span>Total estimasi</span><span>${rupiah(sub+shipping())}</span></div><button class="btn btn-dark" id="checkout-btn">Checkout demo</button><button class="btn btn-outline" data-continue>Lanjut belanja</button></div>`:'<div class="panel-body">'+showEmpty('bag','Keranjang masih kosong','Temukan essentials untuk melengkapi wardrobe kamu.')+'</div>')}
function showCart(){renderCart();openPanel('cart')}
function renderWishlist(){panelMode='wishlist';$('panel-content').innerHTML=panelHeader('Wishlist ('+favorites.length+')')+'<div class="panel-body">'+(favorites.length?favorites.map(id=>{let p=getProduct(id);return `<article class="cart-item wishlist-item"><img src="assets/${p.img}" alt="${p.name}"><div><h3>${p.name}</h3><p>${p.color}</p><strong>${rupiah(p.price)}</strong></div><div class="item-right"><button class="btn btn-dark" data-product="${id}">Pilih ukuran</button><button class="text-btn remove" data-favorite="${id}">Hapus</button></div></article>`}).join(''):showEmpty('heart','Wishlist masih kosong','Ketuk ikon hati pada produk untuk menyimpannya.'))+'</div>'}
function showWishlist(){renderWishlist();openPanel('wishlist')}
function showCheckout(){if(!cart.length)return showCart();panelMode='checkout';$('panel-content').innerHTML=panelHeader('Checkout demo')+`<div class="panel-body"><p class="demo-note">Ini simulasi pemesanan. Jangan masukkan data pribadi sungguhan. Tidak ada pembayaran, pengiriman, atau transaksi nyata.</p><form id="checkout-form" class="fields"><h3 class="checkout-section">Informasi pengiriman (contoh)</h3><label class="field">Nama penerima<input name="name" placeholder="Contoh: Pelanggan Demo" required maxlength="100" autocomplete="off"></label><label class="field">Email<input type="email" name="email" placeholder="demo@example.com" required autocomplete="off"></label><label class="field">No. telepon<input name="phone" type="tel" placeholder="081234567890" pattern="[0-9]{8,15}" required autocomplete="off"></label><label class="field">Alamat<textarea name="address" required placeholder="Alamat contoh (bukan alamat asli)" maxlength="250" autocomplete="off"></textarea></label><div class="form-row"><label class="field">Kota<input name="city" placeholder="Bandung" required maxlength="80"></label><label class="field">Kode pos<input name="postal" inputmode="numeric" pattern="[0-9]{5}" placeholder="40123" required></label></div><label class="field">Metode pembayaran simulasi<select name="payment"><option>QRIS (demo)</option><option>Virtual Account (demo)</option><option>COD (demo)</option></select></label><div class="checkout-summary"><strong>Ringkasan pesanan</strong>${cart.map(i=>'<p>'+getProduct(i.id).name+' · '+i.size+' × '+i.qty+'</p>').join('')}<div class="total-line"><span>Subtotal</span><b>${rupiah(subtotal())}</b></div><div class="total-line"><span>Ongkir estimasi</span><b>${shipping()?rupiah(shipping()):'Gratis'}</b></div><div class="total-line big" style="margin-bottom:0"><span>Total</span><span>${rupiah(subtotal()+shipping())}</span></div></div><button type="submit" class="btn btn-dark full">Buat pesanan demo</button><button type="button" class="btn btn-outline full" id="back-cart">Kembali ke keranjang</button></form></div>`;panel.scrollTop=0}
function createOrder(form){if(!cart.length)return;const order={id:'ARK-'+Date.now().toString(36).toUpperCase(),date:new Date().toISOString(),items:cart.map(i=>({...i})),total:subtotal()+shipping(),method:new FormData(form).get('payment')};orders.unshift(order);save('arkavan-orders',orders);cart=[];sync();renderCart();panelMode='success';$('panel-content').innerHTML=panelHeader('Pesanan demo berhasil')+`<div class="panel-body"><div class="panel-empty"><div class="success-mark">${svg('check')}</div><h3>Thank you for your order.</h3><p>Simulasi berhasil. Nomor pesanan:</p><h3>${order.id}</h3><p>Total: <strong>${rupiah(order.total)}</strong></p><p>Tidak ada dana ditagih. Tidak ada pesanan yang dikirim ke penjual.</p><button id="order-history" class="btn btn-dark full">Lihat riwayat demo</button><button data-continue class="btn btn-outline full" style="margin-top:10px">Lanjut belanja</button></div></div>`;panel.scrollTop=0}
function showOrders(){panelMode='orders';$('panel-content').innerHTML=panelHeader('Riwayat pesanan demo')+'<div class="panel-body">'+(orders.length?'<p class="demo-note">Riwayat hanya tersimpan di browser ini. Tidak ada pengiriman sebenarnya.</p>'+orders.map(o=>`<article class="order-card"><h3>${o.id}</h3><p>${new Date(o.date).toLocaleString('id-ID')}</p><span class="product-label accent" style="position:static;display:inline-block">SIMULASI SELESAI</span><p>${o.items.map(i=>getProduct(i.id).name+' ('+i.size+') × '+i.qty).join('<br>')}</p><p><strong>${rupiah(o.total)}</strong> · ${o.method}</p></article>`).join(''):showEmpty('box','Belum ada pesanan','Lakukan checkout demo untuk membuat pesanan pertama.'))+'</div>';openPanel('orders')}
const info={
shipping:['Pengiriman & retur','<h3>Pengiriman (konsep)</h3><p>Rencana layanan: pengiriman seluruh Indonesia dengan estimasi ongkir demo Rp20.000, gratis ongkir untuk subtotal minimal Rp750.000.</p><h3>Retur (konsep)</h3><p>Kebijakan awal: penukaran ukuran dalam 7 hari sejak barang diterima, dengan ketentuan produk belum digunakan dan tag masih lengkap. Belum berlaku di demo ini.</p>'],
sizes:['Panduan ukuran',Object.values(garmentRegistry).map(entry=>'<h3>'+entry.name+'</h3>'+sizeGuide(getProduct(entry.ids[0]))).join('')+'<p>Chart estimasi konsep.</p>'],
faq:['FAQ','<h3>Apakah ARKAVAN sudah menjual produk?</h3><p>Belum. ARKAVAN adalah konsep brand dan semua produk adalah contoh katalog.</p><h3>Bagaimana cara membeli?</h3><p>Pilih produk, ukuran, masukkan ke keranjang, lalu lakukan checkout simulasi.</p><h3>Apakah pembayaran sungguhan?</h3><p>Tidak. Semua metode pembayaran adalah simulasi dan tidak meminta informasi kartu atau rekening.</p><h3>Di mana pesanan saya?</h3><p>Buka Riwayat pesanan demo melalui menu Help pada footer.</p>'],
privacy:['Privasi & demo','<p>ARKAVAN merupakan prototipe e-commerce. Gunakan data fiktif saat menguji checkout dan newsletter. Alamat, nama serta kontak tidak disimpan dalam riwayat order. Keranjang, wishlist, dan ringkasan pesanan demo disimpan secara lokal di browser.</p><p>Belum ada database pelanggan, payment gateway, inventori sungguhan, ataupun layanan logistik yang terintegrasi.</p>']
};
function showInfo(key){if(!info[key])return;$('panel-content').innerHTML=panelHeader(info[key][0])+'<div class="panel-body info-prose">'+info[key][1]+'</div>';openPanel('info')}
document.addEventListener('click',e=>{let el=e.target.closest('button,a');if(!el)return;const d=el.dataset;
if(d.category){e.preventDefault();selectCategory(d.category);$('nav').classList.remove('open');$('menu-toggle').setAttribute('aria-expanded','false')}
if(d.variant)selectProductVariant(d.variant);
if(d.media)selectMedia(d.media);
if(d.camera)adjustCamera(d.camera);
if(d.tab){category=d.tab;viewMode='all';renderProducts()}if(d.product)openProduct(d.product);if(d.favorite)toggleFavorite(d.favorite);
if('closeProduct' in d)closeProduct();if('closePanel' in d)closePanel();if('continue' in d){closePanel();resetFilters();jumpShop()}
if(d.size){selectedSize=d.size;viewer?.updateFit?.(null,selectedSize);$('selected-size').textContent=selectedSize;document.querySelectorAll('.size-btn').forEach(b=>{b.classList.toggle('selected',b.dataset.size===selectedSize);b.setAttribute('aria-pressed',String(b.dataset.size===selectedSize))})}
if('qty' in d){let i=Number(d.qty);if(cart[i]){cart[i].qty=Math.min(10,cart[i].qty+Number(d.change));if(cart[i].qty<=0)cart.splice(i,1);sync();renderCart()}}
if('remove' in d){cart.splice(Number(d.remove),1);sync();renderCart();toast('Produk dihapus dari keranjang')}
if(d.info)showInfo(d.info);
switch(el.id){
case'add-cart':if(!selectedSize){toast('Pilih ukuran terlebih dahulu');document.querySelector('.size-btn')?.focus();return}if(addToCart(selectedProduct.id,selectedSize))showCart();break;
case'size-guide-btn':$('size-guide').hidden=!$('size-guide').hidden;el.setAttribute('aria-expanded',String(!$('size-guide').hidden));break;
case'cart-toggle':showCart();break;case'wishlist-toggle':showWishlist();break;case'checkout-btn':showCheckout();break;case'back-cart':renderCart();break;case'orders-toggle':case'order-history':showOrders();break;
case'reset-filter':case'empty-reset':resetFilters();break;
case'search-toggle':resetFilters();jumpShop();$('search-input').focus({preventScroll:true});break;
case'menu-toggle':$('nav').classList.toggle('open');el.setAttribute('aria-expanded',String($('nav').classList.contains('open')));break;
}
if(el.closest('#nav')&&(el.href?.endsWith('#about')||el.href?.endsWith('#studio'))){$('nav').classList.remove('open');$('menu-toggle').setAttribute('aria-expanded','false')}
});
$('search-input').addEventListener('input',e=>{query=e.target.value.trim();renderProducts()});
$('sort').addEventListener('change',e=>{sort=e.target.value;renderProducts()});
document.addEventListener('submit',e=>{if(e.target.id==='checkout-form'){e.preventDefault();createOrder(e.target)}if(e.target.id==='newsletter-form'){e.preventDefault();$('newsletter-message').textContent='Pendaftaran demo berhasil! Tidak ada email yang dikirim.';e.target.reset()}});
for(const dialog of [panel,productDialog]){dialog.addEventListener('close',()=>{if(!panel.open&&!productDialog.open)document.body.style.overflow='';});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}})}
sync();renderProducts();
