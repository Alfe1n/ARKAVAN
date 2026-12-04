// Enabled for a local developer session with ?studio-debug=1.
export function viewerDiagnostics(host, mode, snapshot) {
  if (new URLSearchParams(location.search).get('studio-debug') !== '1') return null;
  const meter = document.createElement('output');
  meter.className = 'viewer-diagnostics';
  meter.setAttribute('aria-live', 'off');
  host.append(meter);
  let count = 0, start = performance.now(), timer;
  function refresh(now, idle = false) {
    const stats = snapshot();
    const fps = idle ? 0 : 1000 * count / Math.max(1, now - start);
    meter.textContent = [
      `${mode} → ${stats.quality} · ${idle ? 'idle' : fps.toFixed(1) + ' FPS'} · ${idle ? '—' : (1000 / fps).toFixed(1)} ms/frame`,
      `${stats.width}×${stats.height} · DPR ${stats.dpr.toFixed(2)}`,
      `Calls ${stats.calls} · tris ${stats.triangles} · geo ${stats.geometries} · textures ${stats.textures}`,
      `Models ${stats.models} · renderers ${stats.renderers} · encoded cache ${Math.round(stats.cacheBytes / 1024)} KiB`,
      `Geometry/texture estimate ${Math.round(stats.estimatedBytes / 1024)} KiB`
    ].join('\n');
    start = now;
    count = 0;
  }
  return {
    frame(now) {
      clearTimeout(timer);
      count++;
      if (now - start >= 500) refresh(now);
      timer = setTimeout(() => refresh(performance.now(), true), 500);
    },
    dispose() { clearTimeout(timer); meter.remove(); }
  };
}

export function estimateSceneBytes(scene) {
  const arrays = new Set(), images = new Set();
  scene.traverse(object => {
    if (!object.isMesh) return;
    for (const attribute of [...Object.values(object.geometry.attributes), object.geometry.index]) {
      const buffer = (attribute?.array ?? attribute?.data?.array)?.buffer;
      if (buffer) arrays.add(buffer);
    }
    for (const material of [].concat(object.material)) {
      for (const value of Object.values(material)) {
        if (value?.isTexture && value.image?.width) images.add(value.image);
      }
    }
  });
  // Base-level RGBA8 and uploaded attribute/index storage, excluding mipmaps and render targets.
  return [...arrays].reduce((sum, item) => sum + item.byteLength, 0) +
    [...images].reduce((sum, image) => sum + image.width * image.height * 4, 0);
}
