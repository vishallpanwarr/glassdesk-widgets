/**
 * GlassDesk Control Center UI Controller
 * Manages widget instances, live theme/opacity/blur sliders, and global settings.
 */
(function () {
  let appState = null;
  let selectedWidgetId = null;
  let renderedSchemaKey = null;

  const widgetListEl = document.getElementById('widget-list');
  const addWidgetListEl = document.getElementById('add-widget-list');
  const emptyStateEl = document.getElementById('empty-state');
  const inspectorContentEl = document.getElementById('inspector-content');

  const selectedNameEl = document.getElementById('selected-widget-name');
  const selectedTypeEl = document.getElementById('selected-widget-type');
  const btnFocusWidget = document.getElementById('btn-focus-widget');
  const btnResetPos = document.getElementById('btn-reset-pos');
  const btnRemoveWidget = document.getElementById('btn-remove-widget');
  const btnApplyAll = document.getElementById('btn-apply-all');

  const toggleAutoStart = document.getElementById('toggle-autostart');
  const btnToggleAll = document.getElementById('btn-toggle-all');
  const btnLockAll = document.getElementById('btn-lock-all');

  const ctrlBgOpacity = document.getElementById('ctrl-bg-opacity');
  const valBgOpacity = document.getElementById('val-bg-opacity');
  const ctrlBlur = document.getElementById('ctrl-blur');
  const valBlur = document.getElementById('val-blur');
  const ctrlBorderOpacity = document.getElementById('ctrl-border-opacity');
  const valBorderOpacity = document.getElementById('val-border-opacity');

  const ctrlBgColor = document.getElementById('ctrl-bg-color');
  const ctrlTextColor = document.getElementById('ctrl-text-color');
  const ctrlAccentColor = document.getElementById('ctrl-accent-color');

  const sizeSegmented = document.getElementById('size-segmented');
  const ctrlLocked = document.getElementById('ctrl-locked');
  const ctrlAlwaysOnTop = document.getElementById('ctrl-always-on-top');
  const dynamicOptionsEl = document.getElementById('dynamic-options');

  const previewSample = document.getElementById('preview-glass-sample');
  const previewDot = document.getElementById('preview-dot');
  const previewTime = document.getElementById('preview-sample-time');

  function hexToRgb(hex) {
    const clean = (hex || '#0f172a').replace('#', '').trim();
    if (clean.length === 6) {
      return {
        r: parseInt(clean.slice(0, 2), 16) || 0,
        g: parseInt(clean.slice(2, 4), 16) || 0,
        b: parseInt(clean.slice(4, 6), 16) || 0
      };
    }
    return { r: 15, g: 23, b: 42 };
  }

  function getSelectedWidget() {
    if (!appState || !Array.isArray(appState.widgets)) return null;
    return appState.widgets.find((w) => w.id === selectedWidgetId) || null;
  }

  function getDefinition(type) {
    return appState?.registry?.find((d) => d.type === type) || null;
  }

  function updatePreview(appearance) {
    if (!appearance) return;
    const rgb = hexToRgb(appearance.bgColor);
    const bgOp = Number(appearance.bgOpacity ?? 0.3);
    const blur = Number(appearance.blurIntensity ?? 18);
    const borderOp = Number(appearance.borderOpacity ?? 0.24);
    const textCol = appearance.textColor || '#ffffff';
    const accentCol = appearance.accentColor || '#38bdf8';

    previewSample.style.background = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${bgOp})`;
    previewSample.style.backdropFilter = `blur(${blur}px) saturate(140%)`;
    previewSample.style.webkitBackdropFilter = `blur(${blur}px) saturate(140%)`;
    previewSample.style.borderColor = `rgba(255, 255, 255, ${borderOp})`;
    previewSample.style.color = textCol;
    previewDot.style.background = accentCol;

    const now = new Date();
    previewTime.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function renderSidebar() {
    if (!appState) return;

    // Active widgets list
    widgetListEl.innerHTML = '';
    for (const widget of appState.widgets) {
      const item = document.createElement('div');
      item.className = 'widget-item' + (widget.id === selectedWidgetId ? ' is-selected' : '');

      const meta = document.createElement('div');
      meta.className = 'widget-item-meta';

      const name = document.createElement('span');
      name.className = 'widget-item-name';
      name.textContent = widget.label || widget.type;

      const sub = document.createElement('span');
      sub.className = 'widget-item-sub';
      const stateParts = [widget.enabled ? 'Visible' : 'Hidden'];
      if (widget.locked) stateParts.push('Locked');
      sub.textContent = stateParts.join(' • ');

      meta.appendChild(name);
      meta.appendChild(sub);

      const toggleWrap = document.createElement('label');
      toggleWrap.className = 'toggle-row';
      toggleWrap.title = widget.enabled ? 'Hide widget' : 'Show widget';
      toggleWrap.addEventListener('click', (e) => e.stopPropagation());

      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.className = 'switch-input';
      chk.checked = Boolean(widget.enabled);
      chk.addEventListener('change', async () => {
        await window.glassdesk.updateWidget(widget.id, { enabled: chk.checked });
      });

      const track = document.createElement('span');
      track.className = 'switch-track';
      toggleWrap.appendChild(chk);
      toggleWrap.appendChild(track);

      item.appendChild(meta);
      item.appendChild(toggleWrap);

      item.addEventListener('click', () => {
        selectedWidgetId = widget.id;
        renderAll();
      });

      widgetListEl.appendChild(item);
    }

    // Add widget cards
    addWidgetListEl.innerHTML = '';
    for (const def of appState.registry || []) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'add-widget-card';

      const info = document.createElement('div');
      info.className = 'add-widget-info';
      const title = document.createElement('strong');
      title.textContent = def.name;
      const desc = document.createElement('span');
      desc.textContent = def.shortDesc;
      info.appendChild(title);
      info.appendChild(desc);

      const plus = document.createElement('span');
      plus.className = 'add-plus';
      plus.textContent = '+';

      btn.appendChild(info);
      btn.appendChild(plus);

      btn.addEventListener('click', async () => {
        const created = await window.glassdesk.addWidget(def.type);
        if (created) {
          selectedWidgetId = created.id;
        }
      });

      addWidgetListEl.appendChild(btn);
    }

    // Global controls
    toggleAutoStart.checked = Boolean(appState.autoStart);
    const anyVisible = appState.widgets.some((w) => w.enabled);
    const allLocked = appState.widgets.length > 0 && appState.widgets.every((w) => w.locked);
    btnToggleAll.textContent = anyVisible ? 'Hide All' : 'Show All';
    btnLockAll.textContent = allLocked ? 'Unlock All' : 'Lock All';
  }

  function renderInspector() {
    const widget = getSelectedWidget();
    if (!widget) {
      emptyStateEl.hidden = false;
      inspectorContentEl.style.display = 'none';
      return;
    }

    emptyStateEl.hidden = true;
    inspectorContentEl.style.display = 'flex';

    selectedNameEl.textContent = widget.label || widget.type;
    selectedTypeEl.textContent = widget.type;

    const app = widget.appearance || {};
    const bgOpPct = Math.round(Number(app.bgOpacity ?? 0.3) * 100);
    const blurPx = Math.round(Number(app.blurIntensity ?? 18));
    const borderOpPct = Math.round(Number(app.borderOpacity ?? 0.24) * 100);

    ctrlBgOpacity.value = bgOpPct;
    valBgOpacity.textContent = `${bgOpPct}%`;

    ctrlBlur.value = blurPx;
    valBlur.textContent = `${blurPx}px`;

    ctrlBorderOpacity.value = borderOpPct;
    valBorderOpacity.textContent = `${borderOpPct}%`;

    ctrlBgColor.value = app.bgColor || '#0f172a';
    ctrlTextColor.value = app.textColor || '#ffffff';
    ctrlAccentColor.value = app.accentColor || '#38bdf8';

    updatePreview(app);

    // Size segmented control
    const currentSize = widget.options?.sizeMode || 'normal';
    sizeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.size === currentSize);
    });

    ctrlLocked.checked = Boolean(widget.locked);
    ctrlAlwaysOnTop.checked = Boolean(widget.alwaysOnTop);

    // Render schema-driven widget options without destroying active controls mid-drag
    const def = getDefinition(widget.type);
    const schemaKey = `${widget.id}:${widget.type}`;

    if (renderedSchemaKey !== schemaKey) {
      renderedSchemaKey = schemaKey;
      dynamicOptionsEl.innerHTML = '';

      if (def && Array.isArray(def.schema)) {
        for (const field of def.schema) {
          const currentVal = widget.options?.[field.key];

          if (field.type === 'boolean') {
            const label = document.createElement('label');
            label.className = 'toggle-row';

            const span = document.createElement('span');
            span.className = 'toggle-label';
            span.textContent = field.label;

            const input = document.createElement('input');
            input.type = 'checkbox';
            input.className = 'switch-input';
            input.dataset.optionKey = field.key;
            input.checked = Boolean(currentVal);
            input.addEventListener('change', () => {
              patchWidgetOptions({ [field.key]: input.checked });
            });

            const track = document.createElement('span');
            track.className = 'switch-track';

            label.appendChild(span);
            label.appendChild(input);
            label.appendChild(track);
            dynamicOptionsEl.appendChild(label);
          } else if (field.type === 'range') {
            const wrap = document.createElement('div');
            wrap.className = 'slider-control';

            const row = document.createElement('div');
            row.className = 'control-label-row';
            const lbl = document.createElement('label');
            lbl.textContent = field.label;
            const badge = document.createElement('span');
            badge.className = 'value-badge';
            badge.dataset.badgeKey = field.key;
            badge.textContent = `${currentVal ?? field.min}${field.unit || ''}`;
            row.appendChild(lbl);
            row.appendChild(badge);

            const range = document.createElement('input');
            range.type = 'range';
            range.min = field.min;
            range.max = field.max;
            range.step = field.step || 1;
            range.value = currentVal ?? field.min;
            range.dataset.optionKey = field.key;
            range.addEventListener('input', () => {
              const num = Number(range.value);
              badge.textContent = `${num}${field.unit || ''}`;
              patchWidgetOptions({ [field.key]: num });
            });

            wrap.appendChild(row);
            wrap.appendChild(range);
            dynamicOptionsEl.appendChild(wrap);
          } else if (field.type === 'text') {
            const wrap = document.createElement('div');
            wrap.className = 'slider-control';

            const lbl = document.createElement('label');
            lbl.className = 'field-title';
            lbl.textContent = field.label;

            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'text-input';
            input.maxLength = field.maxLength || 40;
            input.value = currentVal || '';
            input.dataset.optionKey = field.key;
            input.addEventListener('change', () => {
              patchWidgetOptions({ [field.key]: input.value });
            });

            wrap.appendChild(lbl);
            wrap.appendChild(input);
            dynamicOptionsEl.appendChild(wrap);
          }
        }
      }
    } else if (def && Array.isArray(def.schema)) {
      for (const field of def.schema) {
        const el = dynamicOptionsEl.querySelector(`[data-option-key="${field.key}"]`);
        if (!el || document.activeElement === el) continue;
        const currentVal = widget.options?.[field.key];
        if (field.type === 'boolean') {
          el.checked = Boolean(currentVal);
        } else if (field.type === 'range') {
          el.value = currentVal ?? field.min;
          const badge = dynamicOptionsEl.querySelector(`[data-badge-key="${field.key}"]`);
          if (badge) badge.textContent = `${el.value}${field.unit || ''}`;
        } else if (field.type === 'text') {
          el.value = currentVal || '';
        }
      }
    }
  }

  function renderAll() {
    if (!appState) return;
    if (!selectedWidgetId || !appState.widgets.some((w) => w.id === selectedWidgetId)) {
      selectedWidgetId = appState.widgets[0]?.id || null;
    }
    renderSidebar();
    renderInspector();
  }

  async function patchWidgetAppearance(appearancePatch) {
    const widget = getSelectedWidget();
    if (!widget) return;
    widget.appearance = { ...widget.appearance, ...appearancePatch };
    updatePreview(widget.appearance);
    await window.glassdesk.updateWidget(widget.id, { appearance: appearancePatch });
  }

  async function patchWidgetOptions(optionsPatch) {
    const widget = getSelectedWidget();
    if (!widget) return;
    widget.options = { ...widget.options, ...optionsPatch };
    await window.glassdesk.updateWidget(widget.id, { options: optionsPatch });
  }

  // Event bindings
  ctrlBgOpacity.addEventListener('input', () => {
    const pct = Number(ctrlBgOpacity.value);
    valBgOpacity.textContent = `${pct}%`;
    patchWidgetAppearance({ bgOpacity: pct / 100 });
  });

  ctrlBlur.addEventListener('input', () => {
    const px = Number(ctrlBlur.value);
    valBlur.textContent = `${px}px`;
    patchWidgetAppearance({ blurIntensity: px });
  });

  ctrlBorderOpacity.addEventListener('input', () => {
    const pct = Number(ctrlBorderOpacity.value);
    valBorderOpacity.textContent = `${pct}%`;
    patchWidgetAppearance({ borderOpacity: pct / 100 });
  });

  ctrlBgColor.addEventListener('input', () => {
    patchWidgetAppearance({ bgColor: ctrlBgColor.value });
  });

  ctrlTextColor.addEventListener('input', () => {
    patchWidgetAppearance({ textColor: ctrlTextColor.value });
  });

  ctrlAccentColor.addEventListener('input', () => {
    patchWidgetAppearance({ accentColor: ctrlAccentColor.value });
  });

  document.querySelectorAll('.swatch-row').forEach((row) => {
    const targetKey = row.dataset.target;
    row.querySelectorAll('.swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        const color = btn.dataset.color;
        if (targetKey === 'bgColor') ctrlBgColor.value = color;
        if (targetKey === 'textColor') ctrlTextColor.value = color;
        if (targetKey === 'accentColor') ctrlAccentColor.value = color;
        patchWidgetAppearance({ [targetKey]: color });
      });
    });
  });

  sizeSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sizeMode = btn.dataset.size;
      patchWidgetOptions({ sizeMode });
    });
  });

  ctrlLocked.addEventListener('change', async () => {
    const widget = getSelectedWidget();
    if (!widget) return;
    await window.glassdesk.updateWidget(widget.id, { locked: ctrlLocked.checked });
  });

  ctrlAlwaysOnTop.addEventListener('change', async () => {
    const widget = getSelectedWidget();
    if (!widget) return;
    await window.glassdesk.updateWidget(widget.id, { alwaysOnTop: ctrlAlwaysOnTop.checked });
  });

  btnFocusWidget.addEventListener('click', async () => {
    const widget = getSelectedWidget();
    if (!widget) return;
    await window.glassdesk.focusWidget(widget.id);
  });

  btnResetPos.addEventListener('click', async () => {
    const widget = getSelectedWidget();
    if (!widget) return;
    await window.glassdesk.resetWidgetPosition(widget.id);
  });

  btnRemoveWidget.addEventListener('click', async () => {
    const widget = getSelectedWidget();
    if (!widget) return;
    await window.glassdesk.removeWidget(widget.id);
  });

  btnApplyAll.addEventListener('click', async () => {
    const widget = getSelectedWidget();
    if (!widget) return;
    await window.glassdesk.applyThemeToAll(widget.appearance);
    const orig = btnApplyAll.textContent;
    btnApplyAll.textContent = 'Applied!';
    setTimeout(() => {
      btnApplyAll.textContent = orig;
    }, 1200);
  });

  toggleAutoStart.addEventListener('change', async () => {
    await window.glassdesk.setAutoStart(toggleAutoStart.checked);
  });

  btnToggleAll.addEventListener('click', async () => {
    if (!appState) return;
    const anyVisible = appState.widgets.some((w) => w.enabled);
    await window.glassdesk.toggleAllWidgets(!anyVisible);
  });

  btnLockAll.addEventListener('click', async () => {
    if (!appState) return;
    const allLocked = appState.widgets.length > 0 && appState.widgets.every((w) => w.locked);
    await window.glassdesk.lockAllWidgets(!allLocked);
  });

  // Titlebar controls
  document.getElementById('btn-minimize').addEventListener('click', () => {
    window.glassdesk.minimizeAppWindow();
  });

  document.getElementById('btn-hide').addEventListener('click', () => {
    window.glassdesk.hideAppWindow();
  });

  document.getElementById('btn-quit').addEventListener('click', () => {
    window.glassdesk.quitApp();
  });

  async function init() {
    appState = await window.glassdesk.getState();
    renderAll();

    window.glassdesk.onStateChanged((nextState) => {
      appState = nextState;
      renderAll();
    });
  }

  init();
})();
