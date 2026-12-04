/**
 * Quick Note Widget Logic
 * Syncs title & fontSize options and debounces text persistence to config.json.
 */
(function () {
  const titleEl = document.getElementById('note-title');
  const textareaEl = document.getElementById('note-textarea');
  const clearBtn = document.getElementById('note-clear-btn');
  const savedBadge = document.getElementById('note-saved-badge');

  let saveTimer = null;
  let badgeTimer = null;
  let initialized = false;

  function showSavedIndicator() {
    savedBadge.classList.add('is-visible');
    if (badgeTimer) clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => {
      savedBadge.classList.remove('is-visible');
    }, 1300);
  }

  function scheduleSave() {
    const widgetId = window.GlassDeskWidgetBridge?.getWidgetId();
    if (!widgetId || !window.glassdesk) return;

    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      await window.glassdesk.saveWidgetData(widgetId, {
        content: textareaEl.value
      });
      showSavedIndicator();
    }, 280);
  }

  textareaEl.addEventListener('input', scheduleSave);

  clearBtn.addEventListener('click', async () => {
    textareaEl.value = '';
    textareaEl.focus();
    const widgetId = window.GlassDeskWidgetBridge?.getWidgetId();
    if (widgetId && window.glassdesk) {
      await window.glassdesk.saveWidgetData(widgetId, { content: '' });
      showSavedIndicator();
    }
  });

  window.onGlassDeskConfig = (widget) => {
    if (!widget) return;
    const opts = widget.options || {};
    titleEl.textContent = (opts.title || 'Quick Note').trim() || 'Quick Note';
    const fontSize = Math.max(11, Math.min(20, Number(opts.fontSize || 14)));
    textareaEl.style.fontSize = `${fontSize}px`;

    // Only hydrate textarea on first load or when not actively focused
    if (!initialized || document.activeElement !== textareaEl) {
      const content = widget.data?.content ?? '';
      if (textareaEl.value !== content) {
        textareaEl.value = content;
      }
      initialized = true;
    }
  };
})();
