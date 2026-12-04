export const QUALITY_LEVELS = [
  { name: 'Eco', ratio: .75, pixels: 320_000, shadows: false, fps: 30 },
  { name: 'Balanced', ratio: 1, pixels: 640_000, shadows: false, fps: 60 },
  { name: 'High Quality', ratio: 1.6, pixels: 1_300_000, shadows: true, fps: 60 }
];

export function createQualityController(mode, constrained = false) {
  let level = mode === 'eco' ? 0 : mode === 'high' ? 2 : constrained ? 0 : 1;
  let cadence = 0, submit = 0, count = 0, changed = -Infinity;
  function reset() { cadence = submit = count = 0; }
  return {
    get level() { return QUALITY_LEVELS[level]; },
    reset,
    sample(frameMs, submitMs, now) {
      if (mode !== 'auto' || !frameMs) return false;
      cadence = count ? cadence * .85 + frameMs * .15 : frameMs;
      submit = count ? submit * .85 + submitMs * .15 : submitMs;
      count++;
      // Downgrade sooner than we recover. Eco's own 30 FPS cap is expected.
      const down = level > 0 && count >= 14 && cadence > 25 && now - changed > 1800;
      const up = level < 2 && count >= 100 && now - changed > 9000 &&
        submit < 8 && cadence < (level === 0 ? 36 : 18.5);
      if (!down && !up) return false;
      level += down ? -1 : 1;
      changed = now;
      reset();
      return true;
    }
  };
}

export function renderPixelRatio(level, width, height, deviceRatio, bufferLimit) {
  return Math.min(deviceRatio, level.ratio, Math.sqrt(level.pixels / (width * height)),
    bufferLimit / Math.max(width, height));
}
