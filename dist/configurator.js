/* 3D Studio: catalogue-backed configuration, separate from detail modal state. */
(() => {
  'use strict';
  const root = $('studio');
  if (!root) return;
  const groups = garmentRegistry;
  const groupOf = id => Object.keys(groups).find(key => groups[key].ids.includes(id));
  const state = { group: 'tee', id: 'tee-black', size: null, qty: 1, mode: 'photo', view: 'front' };
  let request = null, session = null;
  const find = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const p = () => getProduct(state.id);
  const press = (selector, key, value) => all(selector).forEach(button =>
    button.setAttribute('aria-pressed', String(button.dataset[key] === value)));

  const fields = ['height','weight','chest','waist','shoulder','hip','inseam','head'];
  let calcId = null, compareSize = null, fitFrame = 0;
  let profile = estimateProfile(175,65);
  const currentEntry = () => groups[state.group];
  const fitEntry = () => calcId ? entryForSku(calcId) : currentEntry();
  const preference = () => $('fit-preference').value;
  function previewSize() {
    return compareSize || state.size || recommendFit(currentEntry(),profile,preference()).best?.size || Object.keys(currentEntry().chart)[0];
  }
  const inputs = fields.map(key => $('fit-' + key));
  const profileKey = 'arkavan-fit-v5';
  try {
    const saved = JSON.parse(sessionStorage.getItem(profileKey));
    if (saved) {
      estimateProfile(...fields.map(key => saved[key]));
      inputs.forEach((input,i) => input.value = saved[fields[i]] ?? '');
      if (['Slim','Regular','Relaxed','Oversized'].includes(saved.preference)) $('fit-preference').value = saved.preference;
    }
  } catch {}
  let recommendation;
  function refreshFit() {
    const invalid = inputs.find(input => !input.validity.valid);
    if (invalid) {
      recommendation = null;
      $('fit-apply').disabled = true;
      $('fit-result').textContent = 'Periksa pengukuran';
      $('fit-explanation').textContent = invalid.parentElement.firstChild.textContent + ' · masukkan angka ' + invalid.min + '–' + invalid.max + '.';
      for (const id of ['fit-measures','fit-confidence','fit-compare']) $(id).textContent='';
      return;
    }
    profile = estimateProfile(...inputs.map(input => input.value || null));
    try { sessionStorage.setItem(profileKey, JSON.stringify({...Object.fromEntries(fields.map((k,i)=>[k,inputs[i].value])),preference:preference()})); } catch {}
    const entry = fitEntry();
    recommendation = recommendFit(entry,profile,preference());
    const {best,alternative,candidates,reason,reliability} = recommendation;
    const size = calcId ? (best?.size || candidates[0].size) : previewSize();
    const sample = candidates.find(c=>c.size===size);
    $('fit-apply').disabled = !best;
    $('fit-apply').textContent = best ? 'Terapkan ukuran '+best.size : 'Terapkan ukuran';
    $('fit-result').textContent = best ? 'Rekomendasi · '+best.size : 'Tidak ada ukuran yang sesuai';
    $('fit-explanation').textContent = reason + (best ? ' Karakter fit '+best.classification+'.' : '') + (alternative ? ' Alternatif '+alternative.size+' ('+alternative.classification+').' : '');
    const metrics = Object.keys(sample.areas);
    $('fit-measures').textContent = 'Profil (cm) · '+metrics.filter(k=>Number.isFinite(profile[k])).map(k=>measureNames[k]+' '+Math.round(profile[k])).join(' / ') +
      '. '+(entry.key==='cap' ? 'Rentang setelan 54–62 cm.' : 'Pakaian '+size+' (cm) · '+metrics.map(k=>measureNames[k]+' '+sample.dimensions[k]).join(' / ')+'.');
    $('fit-confidence').textContent = reliability;
    $('fit-compare').innerHTML = !calcId && candidates.length>1 ? '<fieldset><legend>Compare Sizes · preview '+size+'</legend>'+candidates.map(c=>'<button type="button" data-compare="'+c.size+'" aria-pressed="'+(c.size===size)+'">'+c.size+' · '+(c.eligible ? c.classification : 'Di luar target')+' ('+Math.round(c.ease)+' cm)</button>').join('')+'</fieldset>' : '';
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(()=>session?.updateFit?.(profile, previewSize()));
  }
  $('fit-panel').addEventListener('input', refreshFit);
  let modelFilterKey;
  function renderModels() {
    const query=$('model-query').value.trim().toLowerCase(), category=$('model-category').value;
    const filterKey=JSON.stringify([category,query]);
    if (filterKey===modelFilterKey) {
      press('[data-studio-model]','studioModel',state.group);
      return;
    }
    modelFilterKey=filterKey;
    const matches=Object.values(groups).filter(g=>(!category || g.category===category) &&
      [g.name,...g.ids.map(id=>getProduct(id).color)].join(' ').toLowerCase().includes(query));
    $('config-models').innerHTML = matches.map(g=>`<button type="button" class="config-model-option" data-studio-model="${g.key}" aria-pressed="${g.key===state.group}"><img loading="lazy" decoding="async" src="assets/thumbs/${g.key}.webp" alt=""><span>${g.name}<small>${Object.keys(g.chart).join(' · ')}</small></span></button>`).join('') || '<p>Tidak ada produk yang cocok.</p>';
  }
  $('model-query').addEventListener('input',renderModels);
  $('model-category').addEventListener('change',renderModels);
  function renderConfiguration() {
    const item = p();
    refreshFit();
    $('config-product-name').textContent = item.name;
    $('config-model-name').textContent = item.name.toUpperCase();
    $('config-price').textContent = rupiah(item.price);
    $('config-color-name').textContent = item.color;
    $('config-photo').src = 'assets/' + item.img;
    $('config-photo').alt = item.name + ' — ' + item.color;
    renderModels();
    $('config-colors').innerHTML = groups[state.group].ids.map(id => {
      const v = getProduct(id);
      return `<button type="button" class="config-color" data-studio-color="${id}" aria-pressed="${id === state.id}"><span class="swatch" style="background:${v.hex}" aria-hidden="true"></span>${v.color}</button>`;
    }).join('');
    $('config-sizes').innerHTML = item.sizes.map(size =>
      `<button type="button" data-studio-size="${size}" aria-pressed="${size === state.size}">${size}</button>`).join('');
    $('config-guide').innerHTML = 'Ukuran dalam cm (estimasi konsep).' + sizeGuide(item);
    renderQuantity();
  }

  function renderQuantity() {
    $('config-qty').textContent = state.qty;
    $('config-total').textContent = rupiah(p().price * state.qty);
    $('config-summary-line').textContent = p().color + ' · ' + (state.size || 'pilih ukuran') + ' · ' + state.qty + ' pcs';
    find('[data-studio-qty="-1"]').disabled = state.qty <= 1;
    find('[data-studio-qty="1"]').disabled = state.qty >= 10;
  }

  function setVisualState(status, message) {
    $('config-visual').dataset.state = status;
    press('[data-studio-mode]', 'studioMode', status === 'ready' || status === 'loading' ? state.mode : 'photo');
    $('config-status').textContent = message;
    all('[data-studio-view], [data-studio-camera]').forEach(btn => btn.disabled = status !== 'ready');
  }
  function stop(replaceModel=false) {
    cancelAnimationFrame(fitFrame);
    if (releasePreview===photoMode) releasePreview=null;
    request?.abort(replaceModel ? 'replace-model' : undefined);
    request = null;
    session = null;
  }
  function updateCameraState() {
    press('[data-studio-view]', 'studioView', state.view);
    find('[data-studio-camera="rotate"]').setAttribute('aria-pressed', String(!!session?.rotating()));
  }
  async function load3D(mode = '3d') {

    if (mode !== state.mode) stop(mode!=='photo');
    state.mode = mode;

    refreshFit();
    if (request) return;
    claimPreview(photoMode);
    const active = new AbortController();
    request = active;
    state.view = 'front';
    setVisualState('loading', 'Memuat model 3D ' + p().name + '…');
    function fallback() {
      if (request !== active) return;
      stop();
      trimAssets();
      if (mode === 'tryon') {
        setVisualState('error', 'Virtual Try-On belum tersedia di perangkat ini. Gunakan Foto atau Live 3D.');
        return;
      }
      setVisualState('error', '3D tidak tersedia di perangkat ini. Foto tetap dapat digunakan. Pilih Live 3D untuk mencoba lagi.');
    }
    try {
      const { mountGarment } = await import('./tee-viewer.min.js');
      if (active.signal.aborted) return;
      const loaded = await mountGarment($('config-stage'), {
        signal: active.signal, quality:qualityMode,
        entry: currentEntry(),
        fitting: mode === 'tryon' ? {profile, size:previewSize()} : null,
        hex: p().hex,
        autoRotate: false,
        onContextLost: fallback
      });
      if (active.signal.aborted) return;
      session = loaded;
      refreshFit();
      session.setColor(p().hex);
      setVisualState('ready', (session.compatibility ? 'Mode kompatibilitas 3D' : 'Model siap') + ' · ' + p().color + ' · 360°');
      updateCameraState();
      $('config-stage').querySelector('canvas')?.addEventListener('pointerdown', () => {
        state.view = '';
        updateCameraState();
      },{signal:active.signal});
    } catch { fallback(); }
  }
  function photoMode() {

    state.mode = 'photo';
    trimAssets();

    stop();
    setVisualState('photo', 'Mode foto katalog. Pilih Live 3D untuk kembali.');
  }

  function chooseProduct(id, { keepSize = true, load = true } = {}) {
    const nextGroup = groupOf(id);
    if (!nextGroup) return;
    const changedModel = nextGroup !== state.group;
    if (changedModel) stop(true);
    if (changedModel) compareSize = null;
    state.group = nextGroup;
    state.id = id;
    if (!keepSize || !p().sizes.includes(state.size)) state.size = null;
    renderConfiguration();
    if (load && state.mode !== 'photo') {
      if (session && !changedModel) {
        session.setColor(p().hex);
        $('config-status').textContent = (session.compatibility ? 'Mode kompatibilitas 3D' : 'Model siap') + ' · ' + p().color + ' · 360°';
      } else if (changedModel || !request) load3D(state.mode);
    }
  }
  function camera(action) {
    if (!session) return;
    if (action === 'rotate') {
      session.toggleRotation();
      if (session.rotating()) state.view = '';
    } else if (action === 'reset') {
      session.setView('front');
      session.reset();
      state.view = 'front';
    } else if (action === 'in' || action === 'out') {
      session.zoom(action === 'in' ? 0.84 : 1 / 0.84);
    }
    updateCameraState();
  }

  root.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if (d.studioModel) {
      if (d.studioModel !== state.group) {
        chooseProduct(groups[d.studioModel].ids[0], {keepSize:false});
        find('[data-studio-model="' + state.group + '"]').focus({preventScroll:true});
      }
      return;
    }
    if (d.studioColor) {
      chooseProduct(d.studioColor);
      find('[data-studio-color="' + state.id + '"]').focus({preventScroll:true});
      return;
    }
    if (d.studioSize) {
      state.size = d.studioSize;
      compareSize = null;
      refreshFit();
      press('[data-studio-size]', 'studioSize', state.size);
      renderQuantity();
      return;
    }
    if (d.studioQty) {
      state.qty = Math.max(1, Math.min(10, state.qty + Number(d.studioQty)));
      renderQuantity();
      return;
    }
    if (d.studioMode) {
      if (d.studioMode === 'photo') photoMode(); else load3D(d.studioMode);
      return;
    }
    if (d.studioView && session) {
      state.view = d.studioView;
      session.setView(state.view);
      updateCameraState();
      return;
    }
    if (d.studioCamera) { camera(d.studioCamera); return; }
    if (button.id === 'config-guide-toggle') {
      const guide = $('config-guide');
      guide.hidden = !guide.hidden;
      button.setAttribute('aria-expanded', String(!guide.hidden));
      return;
    }
    if (button.id === 'config-add') {
      if (!state.size) {
        toast('Pilih ukuran terlebih dahulu');
        find('[data-studio-size]')?.focus();
        return;
      }
      if (addToCart(state.id, state.size, state.qty)) {
        if (session?.rotating()) { session.toggleRotation(); updateCameraState(); }
        showCart();
      }
    }
  });

  const fitDialog = $('fit-dialog');
  function restoreCalculator() {
    calcId = null;
    $('fit-home').after($('fit-panel'));
    refreshFit();
  }
  fitDialog.addEventListener('close',()=>{ if (!fitDialog.open) restoreCalculator(); });
  function enterTryOn(id, size, mode = 'tryon') {
    if (fitDialog.open) { fitDialog.close(); restoreCalculator(); }
    closeProduct();
    if (panel.open) panel.close();
    chooseProduct(id,{keepSize:false,load:false});
    state.size = p().sizes.includes(size) ? size : null;
    compareSize = null;
    renderConfiguration();
    root.scrollIntoView({behavior:'instant'});
    history.replaceState(null,'','#studio');
    if (session && mode===state.mode) {
      session.setColor(p().hex);
      setVisualState('ready','Model siap · '+p().color+' · 360°');
    }
    load3D(mode);
  }
  document.addEventListener('click', e => {
    const button=e.target.closest('button');
    if (!button) return;
    const d=button.dataset;
    if (d.findSize) {
      leavePreview();
      calcId=d.findSize;
      $('fit-product').textContent=getProduct(calcId).name+' · '+getProduct(calcId).color;
      $('fit-modal-slot').append($('fit-panel'));
      refreshFit();
      fitDialog.showModal();
    } else if (d.liveStudio) {
      enterTryOn(d.liveStudio,null,'3d');
    } else if (d.openStudio) {
      const carried=productDialog.open && selectedProduct?.id===d.openStudio ? selectedSize : null;
      enterTryOn(d.openStudio,carried);
    } else if (button.id==='fit-close') fitDialog.close();
    else if (button.id==='fit-reset') {
      inputs.forEach(input=>input.value=input.defaultValue);
      $('fit-preference').value='Relaxed';
      compareSize=null; refreshFit();
    } else if (button.id==='fit-calculate') refreshFit();
    else if (d.compare) {
      compareSize=d.compare;
      if (state.mode==='3d') load3D('tryon');
      refreshFit();
    } else if (button.id==='fit-preview') {
      const id=calcId || state.id;
      const purchase=calcId ? (productDialog.open && selectedProduct?.id===id ? selectedSize : null) : state.size;
      enterTryOn(id,purchase);
    } else if (button.id==='fit-apply' && recommendation?.best) {
      const size=recommendation.best.size;
      if (calcId) {
        const id=calcId;
        fitDialog.close(); restoreCalculator();
        chooseProduct(id,{keepSize:false});
        state.size=size; compareSize=null;
        renderConfiguration();
        openProduct(id);
        productDialog.querySelector('[data-size="'+size+'"]').click();
      } else {
        state.size=size; compareSize=null;
        renderConfiguration();
      }
    }
  });
  renderConfiguration();
  $('studio-quality').innerHTML=qualityMarkup();
  syncQualityControls();
  window.addEventListener('arkavan:quality',()=>{
    if (!request) return;
    stop();load3D(state.mode);
  });
  // Keep the configurator state while releasing a preview outside the whole
  // studio. The controls below the viewport still belong to the studio on mobile.
  new IntersectionObserver(([entry])=>{
    if (!entry.isIntersecting && releasePreview===photoMode) leavePreview();
  }).observe(root);
})();
