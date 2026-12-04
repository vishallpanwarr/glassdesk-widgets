/**
 * Central extensible registry of all GlassDesk widget types and their schemas.
 * Add new widgets here to automatically surface them in the Control Center UI
 * and enable lifecycle management in the main process.
 */

const DEFAULT_APPEARANCE = {
  bgColor: '#0f172a',
  bgOpacity: 0.30,
  blurIntensity: 18,
  textColor: '#ffffff',
  accentColor: '#38bdf8',
  borderOpacity: 0.24
};

const WIDGET_REGISTRY = {
  'clock-calendar': {
    type: 'clock-calendar',
    name: 'Clock & Calendar',
    shortDesc: 'Analog clock, 12h/24h digital clock, and monthly calendar grid.',
    icon: 'clock',
    entry: 'src/widgets/clock-calendar/index.html',
    allowMultiple: true,
    sizePresets: {
      compact: { width: 290, height: 380 },
      normal: { width: 340, height: 470 },
      expanded: { width: 410, height: 540 }
    },
    minWidth: 250,
    minHeight: 150,
    defaultOptions: {
      showAnalog: true,
      showDigital: true,
      showCalendar: true,
      use24Hour: false,
      showSeconds: true,
      weekStartsOnMonday: false,
      sizeMode: 'normal'
    },
    defaultData: {},
    schema: [
      { key: 'showAnalog', label: 'Analog Clock', type: 'boolean', group: 'layout' },
      { key: 'showDigital', label: 'Digital Clock', type: 'boolean', group: 'layout' },
      { key: 'showCalendar', label: 'Monthly Calendar', type: 'boolean', group: 'layout' },
      { key: 'use24Hour', label: '24-Hour Time Format', type: 'boolean', group: 'behavior' },
      { key: 'showSeconds', label: 'Show Seconds Hand & Digits', type: 'boolean', group: 'behavior' },
      { key: 'weekStartsOnMonday', label: 'Start Week on Monday', type: 'boolean', group: 'behavior' }
    ]
  },

  'quick-note': {
    type: 'quick-note',
    name: 'Quick Note',
    shortDesc: 'Minimalist glassmorphic sticky note with auto-saved text.',
    icon: 'note',
    entry: 'src/widgets/quick-note/index.html',
    allowMultiple: true,
    sizePresets: {
      compact: { width: 250, height: 220 },
      normal: { width: 300, height: 280 },
      expanded: { width: 380, height: 370 }
    },
    minWidth: 210,
    minHeight: 160,
    defaultOptions: {
      title: 'Quick Note',
      fontSize: 14,
      sizeMode: 'normal'
    },
    defaultData: {
      content:
        'Welcome to GlassDesk!\n' +
        '• Drag anywhere when unlocked\n' +
        '• Tune glass blur & colors in Control Center\n' +
        '• Lock position to prevent accidental moves'
    },
    schema: [
      { key: 'title', label: 'Note Title', type: 'text', maxLength: 32, group: 'layout' },
      { key: 'fontSize', label: 'Text Size', type: 'range', min: 11, max: 20, step: 1, unit: 'px', group: 'layout' }
    ]
  }
};

function getWidgetDefinition(type) {
  return WIDGET_REGISTRY[type] || null;
}

function listWidgetDefinitions() {
  return Object.values(WIDGET_REGISTRY);
}

function computeDefaultBounds(type, workArea, indexOffset = 0) {
  const def = getWidgetDefinition(type);
  if (!def) {
    return { x: 100, y: 100, width: 320, height: 320 };
  }
  const preset = def.sizePresets.normal;
  const area = workArea || { x: 0, y: 0, width: 1440, height: 900 };
  const margin = 36;
  const stagger = (indexOffset % 5) * 28;
  const x = Math.max(area.x + margin, area.x + area.width - preset.width - margin - stagger);
  const y = Math.max(area.y + margin, area.y + margin + stagger);
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: preset.width,
    height: preset.height
  };
}

function createWidgetInstance(type, workArea, existingCount = 0, customId = null) {
  const def = getWidgetDefinition(type);
  if (!def) {
    throw new Error(`Unknown widget type: ${type}`);
  }
  const suffix = Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 5);
  const id = customId || `${type}-${suffix}`;
  return {
    id,
    type: def.type,
    label: def.name,
    enabled: true,
    locked: false,
    alwaysOnTop: false,
    bounds: computeDefaultBounds(type, workArea, existingCount),
    appearance: { ...DEFAULT_APPEARANCE },
    options: { ...def.defaultOptions },
    data: { ...def.defaultData }
  };
}

module.exports = {
  DEFAULT_APPEARANCE,
  WIDGET_REGISTRY,
  getWidgetDefinition,
  listWidgetDefinitions,
  computeDefaultBounds,
  createWidgetInstance
};
