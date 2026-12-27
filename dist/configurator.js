/* 3D Studio: catalogue-backed configuration, separate from detail modal state. */
(() => {
  'use strict';
  const root = $('studio');
  if (!root) return;
  const groups = garmentRegistry;
  const groupOf = id => Object.keys(groups).find(key => groups[key].ids.includes(id));
  const state = { group: 'tee', id: 'tee-black', size: null, qty: 1, mode: '3d', view: 'front' };
  let request = null, session = null, studioVisible = false;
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
  function syncFitPreferenceUI() {
    const current = preference();
    document.querySelectorAll('[data-fit-pref]').forEach(btn => {
      const active = btn.dataset.fitPref === current;
      btn.setAttribute('aria-checked', String(active));
      btn.tabIndex = active ? 0 : -1;
    });
  }
  function setFitPreference(value) {
    if (!['Slim','Regular','Relaxed','Oversized'].includes(value)) return;
    $('fit-preference').value = value;
    syncFitPreferenceUI();
    refreshFit();
  }
  function previewSize() {
    return compareSize || state.size || recommendFit(currentEntry(),profile,preference()).best?.size || Object.keys(currentEntry().chart)[0];
  }
  const inputs = fields.map(key => $('fit-' + key));
  const fieldLabels = {height:'Tinggi',weight:'Berat',chest:'Dada',waist:'Pinggang',shoulder:'Bahu',hip:'Pinggul',inseam:'Inseam',head:'Kepala'};
  const profileKey = 'arkavan-fit-v5';
  try {
    const saved = JSON.parse(sessionStorage.getItem(profileKey));
    if (saved) {
      estimateProfile(...fields.map(key => saved[key]));
      inputs.forEach((input,i) => input.value = saved[fields[i]] ?? '');
      if (['Slim','Regular','Relaxed','Oversized'].includes(saved.preference)) $('fit-preference').value = saved.preference;
    }
  } catch {}
  syncFitPreferenceUI();
  let recommendation;
  function refreshSizeRecommendations() {
    const recSize = !calcId ? recommendation?.best?.size : null;
    all('[data-studio-size]').forEach(btn => {
      const isRec = !!recSize && btn.dataset.studioSize === recSize;
      btn.classList.toggle('is-recommended', isRec);
      btn.setAttribute('aria-label', isRec ? btn.dataset.studioSize + ' (rekomendasi)' : btn.dataset.studioSize);
    });
  }
  function refreshFit() {
    syncFitPreferenceUI();
    const invalid = inputs.find(input => !input.validity.valid);
    const resultBlock = $('fit-result-block');
    if (invalid) {
      recommendation = null;
      const key = invalid.id.replace('fit-','');
      const label = fieldLabels[key] || key;
      resultBlock.dataset.state = 'invalid';
      $('fit-rec-kicker').textContent = 'Periksa input';
      $('fit-result').textContent = '—';
      $('fit-result').classList.add('is-empty');
      $('fit-explanation').textContent = label + ': masukkan angka ' + invalid.min + '–' + invalid.max + '.';
      $('fit-apply').disabled = true;
      $('fit-apply').textContent = 'Pilih ukuran';
      for (const id of ['fit-ease-detail','fit-alt-detail','fit-measures','fit-confidence','fit-compare']) $(id).textContent = '';
      $('fit-details-hint').textContent = 'Ease & ukuran';
      refreshSizeRecommendations();
      return;
    }
    profile = estimateProfile(...inputs.map(input => input.value || null));
    try { sessionStorage.setItem(profileKey, JSON.stringify({...Object.fromEntries(fields.map((k,i)=>[k,inputs[i].value])),preference:preference()})); } catch {}
    const entry = fitEntry();
    recommendation = recommendFit(entry,profile,preference());
    const {best,alternative,candidates,reason,reliability} = recommendation;
    const size = calcId ? (best?.size || candidates[0].size) : previewSize();
    const sample = candidates.find(c=>c.size===size);
    const metrics = Object.keys(sample.areas);
    const isAdjusted = Object.values(profile.measured).some(Boolean);
    const measuredHint = $('fit-measurements-details')?.querySelector('.fit-summary-hint');
    if (measuredHint) {
      const count = Object.values(profile.measured).filter(Boolean).length;
      measuredHint.textContent = count ? count + ' diisi' : 'Opsional';
    }
    resultBlock.dataset.state = best ? 'matched' : 'none';
    $('fit-apply').disabled = !best;
    $('fit-apply').textContent = best ? 'Pilih ukuran ' + best.size : 'Tidak sesuai';
    if (best) {
      $('fit-rec-kicker').textContent = isAdjusted ? 'Rekomendasi terukur' : 'Rekomendasi';
      $('fit-result').textContent = best.size;
      $('fit-result').classList.remove('is-empty');
      $('fit-result').classList.toggle('is-long', best.size.length > 3);
      $('fit-explanation').textContent = entry.key === 'cap'
        ? 'Adjustable · 54–62 cm'
        : best.classification + ' fit';
    } else {
      $('fit-rec-kicker').textContent = 'Di luar rentang';
      $('fit-result').textContent = '—';
      $('fit-result').classList.add('is-empty');
      $('fit-result').classList.remove('is-long');
      $('fit-explanation').textContent = entry.key === 'cap'
        ? 'Kepala di luar 54–62 cm.'
        : 'Tidak ada ukuran yang sesuai.';
    }
    $('fit-details-hint').textContent = entry.key === 'cap'
      ? '54–62 cm'
      : 'Detail · ' + size;
    $('fit-ease-detail').textContent = reason;
    $('fit-alt-detail').textContent = alternative
      ? 'Alternatif: ' + alternative.size + ' (' + alternative.classification + ', ' + Math.round(alternative.ease) + ' cm).'
      : '';
    $('fit-alt-detail').hidden = !alternative;
    if (entry.key === 'cap') {
      $('fit-measures').innerHTML = '<div class="fit-measure-grid"><span>Profil kepala</span><strong>' + Math.round(profile.head) + ' cm</strong><span>Rentang setelan</span><strong>54–62 cm</strong></div>';
    } else {
      const rows = metrics.filter(k => Number.isFinite(profile[k]) || sample.dimensions[k] !== undefined).map(k => {
        const bodyVal = Number.isFinite(profile[k]) ? Math.round(profile[k]) + ' cm' : '—';
        const garmentVal = sample.dimensions[k] !== undefined ? sample.dimensions[k] + ' cm' : '—';
        const mark = profile.measured[k] ? ' <small>(ukur)</small>' : '';
        return '<tr><th scope="row">' + measureNames[k] + mark + '</th><td>' + bodyVal + '</td><td>' + garmentVal + '</td></tr>';
      }).join('');
      $('fit-measures').innerHTML = '<table class="fit-table"><thead><tr><th>Area</th><th>Tubuh</th><th>' + size + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
    }
    $('fit-confidence').textContent = reliability;
    $('fit-compare').innerHTML = !calcId && candidates.length>1
      ? '<fieldset class="fit-compare-set"><legend>Bandingkan ukuran di 3D · preview ' + size + '</legend><div class="fit-compare-chips">' +
        candidates.map(c => '<button type="button" data-compare="' + c.size + '" aria-pressed="' + (c.size===size) + '"><span>' + c.size + '</span><small>' + (c.eligible ? c.classification : 'Di luar') + ' · ' + Math.round(c.ease) + ' cm</small></button>').join('') +
        '</div></fieldset>'
      : '';
    refreshSizeRecommendations();
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(()=>session?.updateFit?.(profile, previewSize()));
  }
  $('fit-panel').addEventListener('input', refreshFit);
  $('fit-preference').addEventListener('change', () => { syncFitPreferenceUI(); refreshFit(); });
  $('fit-pref-segmented').addEventListener('keydown', e => {
    const buttons = [...$('fit-pref-segmented').querySelectorAll('[data-fit-pref]')];
    const index = buttons.indexOf(e.target.closest('[data-fit-pref]'));
    if (index < 0) return;
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % buttons.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    if (next >= 0) {
      e.preventDefault();
      buttons[next].focus();
      setFitPreference(buttons[next].dataset.fitPref);
    }
  });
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
    const countEl = $('config-model-count');
    if (countEl) countEl.textContent = matches.length + ' desain';
    $('config-models').innerHTML = matches.map(g=>`<button type="button" class="config-model-option" data-studio-model="${g.key}" aria-pressed="${g.key===state.group}"><img loading="lazy" decoding="async" src="assets/thumbs/${g.key}.webp" alt=""><span>${g.name}</span></button>`).join('') || '<p class="config-models-empty">Tidak ada produk yang cocok.</p>';
  }
  $('model-query').addEventListener('input',renderModels);
  $('model-category').addEventListener('change',renderModels);
  function renderConfiguration() {
    const item = p();
    refreshFit();
    $('config-kicker').textContent = (item.collection || 'DROP 01').toUpperCase();
    $('config-product-name').textContent = item.name;
    $('config-model-name').textContent = item.name.toUpperCase();
    $('config-price').innerHTML = rupiah(item.price) + (item.old ? ' <del>' + rupiah(item.old) + '</del>' : '');
    $('config-meta-line').textContent = item.category + ' · ' + item.material;
    $('config-color-name').textContent = item.color;
    $('config-photo').src = 'assets/' + item.img;
    $('config-photo').alt = item.name + ' — ' + item.color;
    renderModels();
    $('config-colors').innerHTML = groups[state.group].ids.map(id => {
      const v = getProduct(id);
      return `<button type="button" class="config-color" data-studio-color="${id}" aria-pressed="${id === state.id}" aria-label="${v.color}" title="${v.color}"><span class="swatch" style="background:${v.hex}" aria-hidden="true"></span></button>`;
    }).join('');
    $('config-sizes').innerHTML = item.sizes.map(size =>
      `<button type="button" data-studio-size="${size}" aria-pressed="${size === state.size}">${size}</button>`).join('');
    refreshSizeRecommendations();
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

  function setVisualState(status, message = '') {
    $('config-visual').dataset.state = status;
    press('[data-studio-mode]', 'studioMode', state.mode);
    $('config-status').textContent = message;
    const retry = $('config-retry');
    if (retry) retry.hidden = status !== 'error';
    all('[data-studio-view], [data-studio-camera]').forEach(btn => btn.disabled = status !== 'ready');
  }
  function stop(replaceModel=false) {
    cancelAnimationFrame(fitFrame);
    if (releasePreview===suspendStudio) releasePreview=null;
    request?.abort(replaceModel ? 'replace-model' : undefined);
    request = null;
    session = null;
  }
  function updateCameraState() {
    press('[data-studio-view]', 'studioView', state.view);
    find('[data-studio-camera="rotate"]').setAttribute('aria-pressed', String(!!session?.rotating()));
  }
  async function load3D(mode = state.mode) {
    if (mode !== '3d' && mode !== 'tryon') mode = '3d';
    if (mode !== state.mode) stop(true);
    state.mode = mode;

    refreshFit();
    if (request) return;
    claimPreview(suspendStudio);
    const active = new AbortController();
    request = active;
    state.view = 'front';
    setVisualState('loading', '');
    function fallback() {
      if (request !== active) return;
      stop();
      trimAssets();
      if (mode === 'tryon') {
        setVisualState('error', 'Virtual Try-On belum tersedia di perangkat ini.');
        return;
      }
      setVisualState('error', 'Model 3D belum dapat dimuat. Foto produk ditampilkan.');
    }
    try {
      const { mountGarment } = await import('./tee-viewer.min.js');
      if (active.signal.aborted) return;
      const loaded = await mountGarment($('config-stage'), {
        signal: active.signal, quality:qualityMode,
        entry: currentEntry(),
        fitting: mode === 'tryon' ? {profile, size:previewSize()} : null,
        hex: p().hex,
        autoRotate: true,
        onContextLost: fallback
      });
      if (active.signal.aborted) return;
      session = loaded;
      refreshFit();
      session.setColor(p().hex);
      if (session.rotating()) state.view = '';
      setVisualState('ready', session.compatibility ? 'Mode kompatibilitas 3D' : '');
      updateCameraState();
      $('config-stage').querySelector('canvas')?.addEventListener('pointerdown', () => {
        state.view = '';
        updateCameraState();
      },{signal:active.signal});
    } catch { fallback(); }
  }
  function suspendStudio() {
    trimAssets();
    stop();
    setVisualState('idle', '');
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
    if (load && studioVisible) {
      if (session && !changedModel) {
        session.setColor(p().hex);
        $('config-status').textContent = session.compatibility ? 'Mode kompatibilitas 3D' : '';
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
      load3D(d.studioMode);
      return;
    }
    if (button.id === 'config-retry') {
      load3D(state.mode);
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
      setVisualState('ready', session.compatibility ? 'Mode kompatibilitas 3D' : '');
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
    else if (d.fitPref) {
      setFitPreference(d.fitPref);
    } else if (button.id==='fit-reset') {
      inputs.forEach(input=>input.value=input.defaultValue);
      setFitPreference('Relaxed');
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
  window.addEventListener('arkavan:quality',()=>{
    if (!request) return;
    stop();load3D(state.mode);
  });
  function resumeStudioIfVisible() {
    if (studioVisible && !request && !productDialog.open && !panel.open && !fitDialog.open && $('config-visual').dataset.state === 'idle') {
      load3D(state.mode);
    }
  }
  productDialog.addEventListener('close', () => { if (!productDialog.open) resumeStudioIfVisible(); });
  panel.addEventListener('close', () => { if (!panel.open) resumeStudioIfVisible(); });
  // Keep the configurator state while initializing Live 3D only when Studio
  // becomes visible, and releasing WebGL resources when leaving Studio.
  new IntersectionObserver(([entry])=>{
    studioVisible = entry.isIntersecting;
    if (entry.isIntersecting) {
      resumeStudioIfVisible();
    } else if (releasePreview===suspendStudio) {
      leavePreview();
    }
  },{threshold:0.01}).observe(root);
})();
