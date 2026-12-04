const fs = require('fs');
const path = require('path');
const {
  DEFAULT_APPEARANCE,
  getWidgetDefinition,
  createWidgetInstance,
  computeDefaultBounds
} = require('../widgets/registry');

const CONFIG_VERSION = 1;

class ConfigStore {
  constructor(userDataPath, workArea) {
    this.configPath = path.join(userDataPath, 'config.json');
    this.workArea = workArea || { x: 0, y: 0, width: 1440, height: 900 };
    this.state = null;
  }

  createDefaultState() {
    const defaultClock = createWidgetInstance(
      'clock-calendar',
      this.workArea,
      0,
      'clock-calendar-default'
    );
    return {
      version: CONFIG_VERSION,
      autoStart: false,
      globalTheme: { ...DEFAULT_APPEARANCE },
      widgets: [defaultClock]
    };
  }

  load() {
    try {
      if (!fs.existsSync(this.configPath)) {
        this.state = this.createDefaultState();
        this.save();
        return this.state;
      }
      const raw = fs.readFileSync(this.configPath, 'utf8');
      const parsed = JSON.parse(raw);
      this.state = this.normalizeState(parsed);
      return this.state;
    } catch (err) {
      console.error('[Store] Failed to load config, resetting to defaults:', err);
      this.state = this.createDefaultState();
      this.save();
      return this.state;
    }
  }

  normalizeState(parsed) {
    const base = this.createDefaultState();
    if (!parsed || typeof parsed !== 'object') {
      return base;
    }

    const globalTheme = {
      ...DEFAULT_APPEARANCE,
      ...(parsed.globalTheme && typeof parsed.globalTheme === 'object' ? parsed.globalTheme : {})
    };

    let widgets = Array.isArray(parsed.widgets) ? parsed.widgets : base.widgets;
    widgets = widgets
      .filter((w) => w && typeof w === 'object' && getWidgetDefinition(w.type))
      .map((w, idx) => {
        const def = getWidgetDefinition(w.type);
        const fallbackBounds = computeDefaultBounds(w.type, this.workArea, idx);
        return {
          id: typeof w.id === 'string' && w.id.trim() ? w.id : `${w.type}-${idx + 1}`,
          type: w.type,
          label: typeof w.label === 'string' && w.label.trim() ? w.label : def.name,
          enabled: typeof w.enabled === 'boolean' ? w.enabled : true,
          locked: Boolean(w.locked),
          alwaysOnTop: Boolean(w.alwaysOnTop),
          bounds: {
            x: Number.isFinite(w.bounds?.x) ? Math.round(w.bounds.x) : fallbackBounds.x,
            y: Number.isFinite(w.bounds?.y) ? Math.round(w.bounds.y) : fallbackBounds.y,
            width: Number.isFinite(w.bounds?.width) ? Math.max(def.minWidth, Math.round(w.bounds.width)) : fallbackBounds.width,
            height: Number.isFinite(w.bounds?.height) ? Math.max(def.minHeight, Math.round(w.bounds.height)) : fallbackBounds.height
          },
          appearance: {
            ...DEFAULT_APPEARANCE,
            ...(w.appearance && typeof w.appearance === 'object' ? w.appearance : {})
          },
          options: {
            ...def.defaultOptions,
            ...(w.options && typeof w.options === 'object' ? w.options : {})
          },
          data: {
            ...def.defaultData,
            ...(w.data && typeof w.data === 'object' ? w.data : {})
          }
        };
      });

    if (widgets.length === 0) {
      widgets = base.widgets;
    }

    return {
      version: CONFIG_VERSION,
      autoStart: Boolean(parsed.autoStart),
      globalTheme,
      widgets
    };
  }

  save() {
    if (!this.state) return;
    try {
      const dir = path.dirname(this.configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpPath = `${this.configPath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.configPath);
    } catch (err) {
      console.error('[Store] Failed to save config:', err);
    }
  }

  getState() {
    if (!this.state) {
      return this.load();
    }
    return this.state;
  }

  getWidget(id) {
    return this.getState().widgets.find((w) => w.id === id) || null;
  }

  addWidget(type, workArea) {
    const state = this.getState();
    const instance = createWidgetInstance(type, workArea || this.workArea, state.widgets.length);
    instance.appearance = { ...state.globalTheme };
    state.widgets.push(instance);
    this.save();
    return instance;
  }

  removeWidget(id) {
    const state = this.getState();
    const prevLen = state.widgets.length;
    state.widgets = state.widgets.filter((w) => w.id !== id);
    if (state.widgets.length !== prevLen) {
      this.save();
      return true;
    }
    return false;
  }

  updateWidget(id, patch) {
    const widget = this.getWidget(id);
    if (!widget || !patch || typeof patch !== 'object') return null;

    if (typeof patch.label === 'string') widget.label = patch.label;
    if (typeof patch.enabled === 'boolean') widget.enabled = patch.enabled;
    if (typeof patch.locked === 'boolean') widget.locked = patch.locked;
    if (typeof patch.alwaysOnTop === 'boolean') widget.alwaysOnTop = patch.alwaysOnTop;

    if (patch.bounds && typeof patch.bounds === 'object') {
      const def = getWidgetDefinition(widget.type);
      const minW = def ? def.minWidth : 200;
      const minH = def ? def.minHeight : 140;
      widget.bounds = {
        x: Number.isFinite(patch.bounds.x) ? Math.round(patch.bounds.x) : widget.bounds.x,
        y: Number.isFinite(patch.bounds.y) ? Math.round(patch.bounds.y) : widget.bounds.y,
        width: Number.isFinite(patch.bounds.width) ? Math.max(minW, Math.round(patch.bounds.width)) : widget.bounds.width,
        height: Number.isFinite(patch.bounds.height) ? Math.max(minH, Math.round(patch.bounds.height)) : widget.bounds.height
      };
    }

    if (patch.appearance && typeof patch.appearance === 'object') {
      widget.appearance = {
        ...widget.appearance,
        ...patch.appearance
      };
    }

    if (patch.options && typeof patch.options === 'object') {
      widget.options = {
        ...widget.options,
        ...patch.options
      };
    }

    if (patch.data && typeof patch.data === 'object') {
      widget.data = {
        ...widget.data,
        ...patch.data
      };
    }

    this.save();
    return widget;
  }

  updateGlobalTheme(themePatch, applyToAll = false) {
    const state = this.getState();
    state.globalTheme = {
      ...state.globalTheme,
      ...themePatch
    };
    if (applyToAll) {
      for (const widget of state.widgets) {
        widget.appearance = { ...state.globalTheme };
      }
    }
    this.save();
    return state;
  }

  applyThemeToAll(appearance) {
    const state = this.getState();
    state.globalTheme = { ...state.globalTheme, ...appearance };
    for (const widget of state.widgets) {
      widget.appearance = { ...state.globalTheme };
    }
    this.save();
    return state;
  }

  setAutoStart(enabled) {
    const state = this.getState();
    state.autoStart = Boolean(enabled);
    this.save();
    return state.autoStart;
  }

  resetWidgetPosition(id, workArea) {
    const widget = this.getWidget(id);
    if (!widget) return null;
    const def = getWidgetDefinition(widget.type);
    const sizeMode = widget.options?.sizeMode || 'normal';
    const preset = def?.sizePresets?.[sizeMode] || def?.sizePresets?.normal || { width: 340, height: 470 };
    const area = workArea || this.workArea;
    const defaultBounds = computeDefaultBounds(widget.type, area, 0);
    widget.bounds = {
      x: defaultBounds.x,
      y: defaultBounds.y,
      width: preset.width,
      height: preset.height
    };
    this.save();
    return widget;
  }
}

module.exports = { ConfigStore };
