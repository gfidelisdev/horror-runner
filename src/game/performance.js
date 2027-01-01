// Frame timing is based on real elapsed time, independent of the simulation clamp.
// Auto quality uses hysteresis to avoid constantly reallocating render targets.
const GRAPHICS_PROFILES = Object.freeze({
  high: Object.freeze({ maxPixelRatio: 2, postScale: 1 }),
  low: Object.freeze({ maxPixelRatio: 1, postScale: 0.65 })
});

class AdaptiveGraphicsQuality {
  constructor() {
    this.mode = 'high';
    this.effective = 'high';
    this.resetWindow();
  }
  resetWindow() {
    this.elapsed = 0;
    this.frames = 0;
    this.slow = 0;
    this.fast = 0;
  }
  setMode(mode) {
    if (!['high','low','auto'].includes(mode) || this.mode === mode) return;
    this.mode = mode;
    this.effective = mode === 'low' ? 'low' : 'high';
    this.resetWindow();
  }
  sample(ms, playing = true) {
    if (this.mode !== 'auto' || !playing || !Number.isFinite(ms) || ms <= 0 || ms > 1000) {
      this.resetWindow();
      return this.effective;
    }
    this.elapsed += ms;
    this.frames++;
    if (this.elapsed < 500) return this.effective;
    const fps = 1000 * this.frames / this.elapsed;
    this.slow = fps < 28 ? this.slow + this.elapsed : 0;
    this.fast = fps >= 50 ? this.fast + this.elapsed : 0;
    if (this.effective === 'high' && this.slow >= 3000) {
      this.effective = 'low';
      this.resetWindow();
    } else if (this.effective === 'low' && this.fast >= 8000) {
      this.effective = 'high';
      this.resetWindow();
    }
    this.elapsed = 0;
    this.frames = 0;
    return this.effective;
  }
}

const adaptiveGraphics = new AdaptiveGraphicsQuality();
const frameTimes = [];
let fpsBadgeTime = 0;

// Smoothly widen vertical FOV on narrow portrait phones (e.g. 20:9) so outer
// lanes remain visible, while preserving exact 68 deg (landscape) and 84 deg (9:16).
function computeResponsiveBaseFov(aspect) {
  if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= 1) return 68;
  if (aspect <= 0.5625) {
    const extra = Math.min(8, Math.max(0, (0.5625 - aspect) * 64));
    return Math.round((84 + extra) * 10) / 10;
  }
  return 84;
}

function defaultGraphicsQualityMode() {
  try {
    if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) return 'auto';
  } catch (e) {}
  return 'high';
}

function currentGraphicsProfile() {
  return GRAPHICS_PROFILES[adaptiveGraphics.effective];
}

function syncGraphicsResolution() {
  const ratio = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1,
    currentGraphicsProfile().maxPixelRatio);
  if (R.getPixelRatio() !== ratio) R.setPixelRatio(ratio);
}

function applyGraphicsQuality(mode) {
  adaptiveGraphics.setMode(mode);
  syncGraphicsResolution();
}

function frameTimingSummary() {
  if (!frameTimes.length) return { samples: 0, fps: null, p50Ms: null, p95Ms: null };
  const ordered = [...frameTimes].sort((a,b) => a-b);
  const quantile = p => Math.round(ordered[Math.ceil(p * ordered.length) - 1] * 10) / 10;
  return {
    samples: ordered.length,
    fps: Math.round(ordered.length * 1000 / ordered.reduce((sum, n) => sum + n, 0)),
    p50Ms: quantile(.5), p95Ms: quantile(.95)
  };
}

function recordFramePerformance(ms) {
  const visible = !document.hidden;
  const valid = visible && Number.isFinite(ms) && ms > 0 && ms <= 1000;
  const previous = adaptiveGraphics.effective;
  adaptiveGraphics.sample(ms, valid && state === 'play' && !paused);
  if (previous !== adaptiveGraphics.effective) syncGraphicsResolution();
  if (!valid) {
    frameTimes.length = 0;
    fpsBadgeTime = 0;
    return;
  }
  frameTimes.push(ms);
  if (frameTimes.length > 120) frameTimes.shift();
  fpsBadgeTime += ms;
  if (fpsBadgeTime >= 500) {
    fpsBadgeTime = 0;
    const badge = $('fpsBadge');
    if (badge) {
      const show = immortal || location.search.includes('debug=1');
      badge.style.display = show ? '' : 'none';
      if (show) badge.textContent = frameTimingSummary().fps + ' FPS';
    }
  }
}

// Local development diagnostics; no telemetry or remote reporting.
function performanceStats() {
  const vortexTargets = typeof _vortexRT !== 'undefined' && _vortexRT
    ? { allocated: true, width: _vortexRT.width, height: _vortexRT.height }
    : { allocated: false, width: 0, height: 0 };
  return {
    ...frameTimingSummary(), mode: adaptiveGraphics.mode, quality: adaptiveGraphics.effective,
    pixelRatio: R.getPixelRatio(), width: R.domElement.width, height: R.domElement.height,
    postScale: currentGraphicsProfile().postScale,
    drawCalls: R.info.render.calls, triangles: R.info.render.triangles,
    vortexTargets,
    assets: assetLoadingStats(), resources: trackResourceStats()
  };
}
