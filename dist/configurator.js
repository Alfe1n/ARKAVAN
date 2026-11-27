/* 3D Studio: catalogue-backed configuration, separate from detail modal state. */
(() => {
  'use strict';
  const root = $('studio');
  if (!root) return;
  const groups = Object.freeze({
    tee: { name: 'Core Tee', ids: ['tee-black', 'tee-ivory'], image: 'tee-black.webp' },
    hoodie: { name: 'District Hoodie', ids: ['hoodie-olive'], image: 'hoodie-olive.webp' }
  });
  const groupOf = id => Object.keys(groups).find(key => groups[key].ids.includes(id));
  const state = { group: 'tee', id: 'tee-black', size: null, qty: 1, mode: '3d', view: 'front' };
  let request = null, session = null, started = false;
  const find = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const p = () => getProduct(state.id);
  const press = (selector, key, value) => all(selector).forEach(button =>
    button.setAttribute('aria-pressed', String(button.dataset[key] === value)));

  function renderConfiguration() {
    const item = p();
    $('config-product-name').textContent = item.name;
    $('config-model-name').textContent = item.name.toUpperCase();
    $('config-price').textContent = rupiah(item.price);
    $('config-color-name').textContent = item.color;
    $('config-photo').src = 'assets/' + item.img;
    $('config-photo').alt = item.name + ' — ' + item.color;
    $('config-models').innerHTML = Object.entries(groups).map(([key, group]) =>
      `<button type="button" class="config-model-option" data-studio-model="${key}" aria-pressed="${key === state.group}"><img src="assets/${group.image}" alt=""><span>${group.name}</span></button>`).join('');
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
    press('[data-studio-mode]', 'studioMode', status === 'ready' || status === 'loading' ? '3d' : 'photo');
    $('config-status').textContent = message;
    all('[data-studio-view], [data-studio-camera]').forEach(btn => btn.disabled = status !== 'ready');
  }
  function stop() {
    request?.abort();
    request = null;
    session = null;
  }
  function updateCameraState() {
    press('[data-studio-view]', 'studioView', state.view);
    find('[data-studio-camera="rotate"]').setAttribute('aria-pressed', String(!!session?.rotating()));
  }
  async function load3D() {
    started = true;
    state.mode = '3d';
    if (request) return;
    const active = new AbortController();
    request = active;
    state.view = 'front';
    setVisualState('loading', 'Memuat model 3D ' + p().name + '…');
    function fallback() {
      if (request !== active) return;
      stop();
      setVisualState('error', '3D tidak tersedia di perangkat ini. Foto tetap dapat digunakan. Pilih Live 3D untuk mencoba lagi.');
    }
    try {
      const { mountGarment } = await import('./tee-viewer.min.js');
      if (active.signal.aborted) return;
      const loaded = await mountGarment($('config-stage'), {
        signal: active.signal,
        model: state.group,
        hex: p().hex,
        autoRotate: false,
        onContextLost: fallback
      });
      if (active.signal.aborted) return;
      session = loaded;
      session.setColor(p().hex);
      setVisualState('ready', (session.compatibility ? 'Mode kompatibilitas 3D' : 'Model siap') + ' · ' + p().color + ' · 360°');
      updateCameraState();
      $('config-stage').querySelector('canvas')?.addEventListener('pointerdown', () => {
        state.view = '';
        updateCameraState();
      });
    } catch { fallback(); }
  }
  function photoMode() {
    started = true;
    state.mode = 'photo';
    stop();
    setVisualState('photo', 'Mode foto katalog. Pilih Live 3D untuk kembali.');
  }

  function chooseProduct(id, { keepSize = true } = {}) {
    const nextGroup = groupOf(id);
    if (!nextGroup) return;
    const changedModel = nextGroup !== state.group;
    if (changedModel) stop();
    state.group = nextGroup;
    state.id = id;
    if (!keepSize || !p().sizes.includes(state.size)) state.size = null;
    renderConfiguration();
    if (state.mode === '3d' && started) {
      if (session && !changedModel) {
        session.setColor(p().hex);
        $('config-status').textContent = (session.compatibility ? 'Mode kompatibilitas 3D' : 'Model siap') + ' · ' + p().color + ' · 360°';
      } else if (changedModel || !request) load3D();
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
        chooseProduct(groups[d.studioModel].ids[0]);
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
      if (d.studioMode === 'photo') photoMode(); else load3D();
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

  // Transfer the selected catalogue SKU from the existing detail dialog to the studio.
  document.addEventListener('click', e => {
    const link = e.target.closest('[data-open-studio]');
    if (!link) return;
    const id = link.dataset.openStudio;
    if (!groupOf(id)) return;
    const carriedSize = selectedSize;
    closeProduct();
    chooseProduct(id, {keepSize:false});
    if (p().sizes.includes(carriedSize)) {
      state.size = carriedSize;
      renderConfiguration();
    }
    root.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    history.replaceState(null, '', '#studio');
    load3D();
  });
  renderConfiguration();
  // Defer the 3D bundle and model until the configurator is visible or explicitly opened.
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (!started) load3D();
  }, {threshold:.12});
  observer.observe($('config-visual'));
})();
