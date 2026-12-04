/**
 * Shared widget client bridge:
 * - Reads widgetId from URL query string
 * - Fetches initial widget config from main process
 * - Applies glassmorphism CSS variables, size preset classes, and lock state
 * - Notifies widget-specific script via window.onGlassDeskConfig(widget)
 */

(function () {
  function hexToRgb(hex) {
    if (typeof hex !== 'string') return { r: 15, g: 23, b: 42 };
    const clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16);
      const g = parseInt(clean[1] + clean[1], 16);
      const b = parseInt(clean[2] + clean[2], 16);
      return Number.isNaN(r) ? { r: 15, g: 23, b: 42 } : { r, g, b };
    }
    if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return Number.isNaN(r) ? { r: 15, g: 23, b: 42 } : { r, g, b };
    }
    return { r: 15, g: 23, b: 42 };
  }

  function applyTheme(widget) {
    if (!widget) return;
    const root = document.documentElement;
    const app = widget.appearance || {};
    const rgb = hexToRgb(app.bgColor || '#0f172a');
    const bgOpacity = Math.max(0, Math.min(0.95, Number(app.bgOpacity ?? 0.30)));
    const blurPx = Math.max(0, Math.min(40, Number(app.blurIntensity ?? 18)));
    const borderOpacity = Math.max(0, Math.min(0.85, Number(app.borderOpacity ?? 0.24)));
    const textColor = app.textColor || '#ffffff';
    const accentColor = app.accentColor || '#38bdf8';

    root.style.setProperty('--glass-bg-rgba', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${bgOpacity})`);
    root.style.setProperty('--glass-blur', `${blurPx}px`);
    root.style.setProperty('--glass-text', textColor);
    root.style.setProperty('--glass-accent', accentColor);
    root.style.setProperty('--glass-border-rgba', `rgba(255, 255, 255, ${borderOpacity})`);

    // Compute muted text color preserving contrast
    const textRgb = hexToRgb(textColor);
    root.style.setProperty('--glass-text-muted', `rgba(${textRgb.r}, ${textRgb.g}, ${textRgb.b}, 0.68)`);

    // Adjust text shadow subtly when opacity is very low so text remains readable on bright wallpapers
    const shadowAlpha = bgOpacity < 0.2 ? 0.62 : 0.42;
    root.style.setProperty('--glass-text-shadow', `0 1px 7px rgba(0, 0, 0, ${shadowAlpha})`);

    // Lock / unlock state
    document.body.classList.toggle('is-locked', Boolean(widget.locked));
    document.body.classList.toggle('is-unlocked', !widget.locked);

    // Size mode class
    const sizeMode = widget.options?.sizeMode || 'normal';
    document.body.classList.remove('size-compact', 'size-normal', 'size-expanded');
    document.body.classList.add(`size-${sizeMode}`);

    const statusLabel = document.getElementById('widget-status-label');
    if (statusLabel) {
      statusLabel.textContent = widget.locked ? 'Locked' : 'Drag';
    }
  }

  async function init() {
    const params = new URLSearchParams(window.location.search);
    const widgetId = params.get('widgetId');

    if (!window.glassdesk || !widgetId) {
      return;
    }

    const res = await window.glassdesk.getWidgetConfig(widgetId);
    if (res && res.widget) {
      applyTheme(res.widget);
      if (typeof window.onGlassDeskConfig === 'function') {
        window.onGlassDeskConfig(res.widget);
      }
    }

    window.glassdesk.onWidgetUpdate((updated) => {
      if (!updated || updated.id !== widgetId) return;
      applyTheme(updated);
      if (typeof window.onGlassDeskConfig === 'function') {
        window.onGlassDeskConfig(updated);
      }
    });
  }

  window.GlassDeskWidgetBridge = {
    applyTheme,
    getWidgetId: () => new URLSearchParams(window.location.search).get('widgetId')
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
