import {
  PAPER_PRESETS,
  SLIDER_SPECS,
  buildOverrideCss,
  createDefaultSettings,
  formatSliderValue,
  sanitizeSettings,
  stepSettingValue,
} from './tweaks-core.js';

export const SETTINGS_KEY = 'tt_reading_tweaks';
export const STORAGE_BACKUP_KEY = 'tt_reading_tweaks_v1';
export const STYLE_ELEMENT_ID = 'tt-reading-tweaks-style';

const SLIDER_ORDER = [
  'avatarSize',
  'avatarPadX',
  'padX',
  'textScale',
  'lineHeight',
  'paraGap',
  'letterSpacing',
  'desktopMaxWidth',
];

function cloneSettings(settings) {
  return { ...settings };
}

/**
 * 创建阅读排版调节扩展控制器（支持依赖注入以便在 Node 环境下进行单元测试）。
 *
 * @param {object} [deps]
 * @param {() => any} [deps.getContext]
 * @param {Document} [deps.document]
 * @param {Window & typeof globalThis} [deps.window]
 * @param {Storage} [deps.localStorage]
 * @param {{ info?: (msg: string, title?: string) => void }} [deps.toastr]
 */
export function createReadingTweaksController(deps = {}) {
  const win = deps.window ?? (typeof window !== 'undefined' ? window : globalThis);
  const doc = deps.document ?? (typeof document !== 'undefined' ? document : null);
  const getContext =
    deps.getContext ??
    (() => win?.SillyTavern?.getContext?.() ?? globalThis.SillyTavern?.getContext?.() ?? null);
  const getStorage = () => {
    if (deps.localStorage !== undefined) return deps.localStorage;
    try {
      return win?.localStorage ?? null;
    } catch {
      return null;
    }
  };
  const getToastr = () => deps.toastr ?? win?.toastr ?? null;

  let settings = createDefaultSettings();
  let booted = false;
  let pollTimer = null;
  let sheetBackdrop = null;
  let escListener = null;
  const boundEventSources = new WeakSet();

  function safeGetContext() {
    try {
      return getContext() ?? null;
    } catch {
      return null;
    }
  }

  function readLocalBackup() {
    const storage = getStorage();
    if (!storage || typeof storage.getItem !== 'function') return null;
    try {
      const raw = storage.getItem(STORAGE_BACKUP_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function writeLocalBackup(nextSettings) {
    const storage = getStorage();
    if (!storage || typeof storage.setItem !== 'function') return;
    try {
      storage.setItem(STORAGE_BACKUP_KEY, JSON.stringify(nextSettings));
    } catch {
      // 忽略隐私模式或配额限制
    }
  }

  function ensureStyleElement() {
    if (!doc) return null;
    const target = doc.head ?? doc.documentElement ?? doc.body;
    let styleEl = doc.querySelector(`#${STYLE_ELEMENT_ID}`);
    if (styleEl) {
      if (target && styleEl.nextSibling) {
        target.appendChild(styleEl);
      }
      return styleEl;
    }

    styleEl = doc.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    styleEl.setAttribute('data-source', 'tt-reading-tweaks');
    target?.appendChild(styleEl);
    return styleEl;
  }

  function applyOverrideStyles() {
    const styleEl = ensureStyleElement();
    if (!styleEl) return '';
    const css = buildOverrideCss(settings);
    styleEl.textContent = css;
    return css;
  }

  /**
   * 首屏防闪烁：在 APP_READY 之前先读取 localStorage 缓存并立即注入样式。
   */
  function applyEarlyCachedStyles() {
    const fromLocal = readLocalBackup();
    if (fromLocal && typeof fromLocal === 'object') {
      settings = sanitizeSettings(fromLocal);
    }
    return applyOverrideStyles();
  }

  function loadSettings() {
    const ctx = safeGetContext();
    const fromContext = ctx?.extensionSettings?.[SETTINGS_KEY];
    const fromLocal = readLocalBackup();
    const source =
      fromContext && typeof fromContext === 'object'
        ? fromContext
        : fromLocal && typeof fromLocal === 'object'
          ? fromLocal
          : null;

    settings = sanitizeSettings(source);
    if (ctx?.extensionSettings && !ctx.extensionSettings[SETTINGS_KEY]) {
      ctx.extensionSettings[SETTINGS_KEY] = cloneSettings(settings);
    }
    writeLocalBackup(settings);
    applyOverrideStyles();
    return cloneSettings(settings);
  }

  function saveSettings() {
    const ctx = safeGetContext();
    const snapshot = cloneSettings(settings);
    if (ctx?.extensionSettings) {
      ctx.extensionSettings[SETTINGS_KEY] = snapshot;
    }
    if (typeof ctx?.saveSettingsDebounced === 'function') {
      ctx.saveSettingsDebounced();
    }
    writeLocalBackup(snapshot);
    applyOverrideStyles();
    syncToolbarVisibility();
    syncSettingsPanel();
    syncSheetUI();
  }

  function updateSettings(partial) {
    settings = sanitizeSettings({ ...settings, ...partial });
    saveSettings();
    return cloneSettings(settings);
  }

  function resetSettings(showToast = false) {
    settings = createDefaultSettings();
    saveSettings();
    if (showToast) {
      getToastr()?.info?.('已恢复默认排版设置', '阅读排版调节');
    }
    return cloneSettings(settings);
  }

  function syncToolbarVisibility() {
    if (!doc) return;
    const btn = doc.querySelector('#tt_reading_tweaks_toolbar_btn');
    if (btn) {
      btn.style.display = settings.showToolbarButton ? '' : 'none';
      btn.classList.toggle('is-active', Boolean(sheetBackdrop));
    }
  }

  function syncSettingsPanel() {
    if (!doc) return;
    const enabledEl = doc.querySelector('#tt_rt_opt_enabled');
    const toolbarEl = doc.querySelector('#tt_rt_opt_toolbar');
    const fullWidthEl = doc.querySelector('#tt_rt_opt_fullwidth');
    const hideAvatarsEl = doc.querySelector('#tt_rt_opt_hide_avatars');
    if (enabledEl) enabledEl.checked = settings.enabled;
    if (toolbarEl) toolbarEl.checked = settings.showToolbarButton;
    if (fullWidthEl) fullWidthEl.checked = settings.fullWidthProse;
    if (hideAvatarsEl) hideAvatarsEl.checked = settings.hideAvatars;
  }

  function syncSheetUI() {
    if (!sheetBackdrop) return;

    const enableBtn = sheetBackdrop.querySelector('#tt_rt_sheet_enabled_btn');
    if (enableBtn) {
      enableBtn.classList.toggle('is-active', settings.enabled);
      enableBtn.setAttribute('aria-pressed', settings.enabled ? 'true' : 'false');
      enableBtn.textContent = settings.enabled ? '已启用' : '已暂停';
    }

    const fullWidthBtn = sheetBackdrop.querySelector('#tt_rt_toggle_fullwidth');
    if (fullWidthBtn) {
      fullWidthBtn.classList.toggle('is-active', settings.fullWidthProse);
      fullWidthBtn.setAttribute('aria-pressed', settings.fullWidthProse ? 'true' : 'false');
    }

    const hideAvatarsBtn = sheetBackdrop.querySelector('#tt_rt_toggle_hide_avatars');
    if (hideAvatarsBtn) {
      hideAvatarsBtn.classList.toggle('is-active', settings.hideAvatars);
      hideAvatarsBtn.setAttribute('aria-pressed', settings.hideAvatars ? 'true' : 'false');
    }

    for (const presetBtn of sheetBackdrop.querySelectorAll('[data-rt-preset]')) {
      const id = presetBtn.getAttribute('data-rt-preset');
      const active = id === settings.paperPreset;
      presetBtn.classList.toggle('is-active', active);
      presetBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    for (const key of SLIDER_ORDER) {
      const valEl = sheetBackdrop.querySelector(`[data-rt-value="${key}"]`);
      if (valEl) {
        valEl.textContent = formatSliderValue(key, settings[key]);
      }
      const rangeEl = sheetBackdrop.querySelector(`[data-rt-range="${key}"]`);
      if (rangeEl) {
        const nextStr = String(settings[key]);
        if (rangeEl.value !== nextStr) {
          rangeEl.value = nextStr;
        }
        rangeEl.setAttribute('aria-valuenow', nextStr);
      }
    }
  }

  function createEl(tag, className, textContent) {
    const el = doc.createElement(tag);
    if (className) el.className = className;
    if (textContent !== undefined) el.textContent = textContent;
    return el;
  }

  function closeSheet() {
    if (escListener && doc) {
      doc.removeEventListener('keydown', escListener);
      escListener = null;
    }
    if (sheetBackdrop && sheetBackdrop.parentNode) {
      sheetBackdrop.parentNode.removeChild(sheetBackdrop);
    }
    sheetBackdrop = null;
    syncToolbarVisibility();
  }

  function buildSheetDOM() {
    const backdrop = createEl('div', 'tt-rt-sheet-backdrop');
    backdrop.id = 'tt_reading_tweaks_sheet_backdrop';

    const upperDismiss = createEl('div', 'tt-rt-upper-dismiss');
    upperDismiss.id = 'tt_reading_tweaks_upper_dismiss';
    upperDismiss.setAttribute('title', '点击上方空白处收起面板');
    upperDismiss.addEventListener('click', closeSheet);

    const sheet = createEl('div', 'tt-rt-sheet');
    sheet.id = 'tt_reading_tweaks_sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'false');
    sheet.setAttribute('aria-label', '阅读排版调节');

    // 顶部吸顶操作栏
    const header = createEl('div', 'tt-rt-sheet-header');
    const titleWrap = createEl('div', 'tt-rt-sheet-title-wrap');
    titleWrap.appendChild(createEl('span', 'tt-rt-sheet-badge', 'Aa'));
    titleWrap.appendChild(createEl('h3', 'tt-rt-sheet-title', '阅读排版调节'));

    const headerActions = createEl('div', 'tt-rt-sheet-actions');

    const enableBtn = createEl('button', 'tt-rt-chip-btn');
    enableBtn.id = 'tt_rt_sheet_enabled_btn';
    enableBtn.type = 'button';
    enableBtn.addEventListener('click', () => {
      updateSettings({ enabled: !settings.enabled });
    });

    const resetBtn = createEl('button', 'tt-rt-chip-btn', '恢复默认');
    resetBtn.id = 'tt_rt_sheet_reset_btn';
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      resetSettings(false);
    });

    const closeBtn = createEl('button', 'tt-rt-chip-btn tt-rt-chip-primary', '收起');
    closeBtn.id = 'tt_rt_sheet_close_btn';
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', closeSheet);

    headerActions.appendChild(enableBtn);
    headerActions.appendChild(resetBtn);
    headerActions.appendChild(closeBtn);
    header.appendChild(titleWrap);
    header.appendChild(headerActions);

    const body = createEl('div', 'tt-rt-sheet-body');

    // 1. 布局模式开关
    const modeRow = createEl('div', 'tt-rt-toggle-grid');

    const fullWidthBtn = createEl('button', 'tt-rt-toggle-pill');
    fullWidthBtn.id = 'tt_rt_toggle_fullwidth';
    fullWidthBtn.type = 'button';
    fullWidthBtn.appendChild(createEl('span', 'tt-rt-toggle-dot'));
    fullWidthBtn.appendChild(createEl('span', '', '手机全宽正文'));
    fullWidthBtn.addEventListener('click', () => {
      updateSettings({ fullWidthProse: !settings.fullWidthProse });
    });

    const hideAvatarsBtn = createEl('button', 'tt-rt-toggle-pill');
    hideAvatarsBtn.id = 'tt_rt_toggle_hide_avatars';
    hideAvatarsBtn.type = 'button';
    hideAvatarsBtn.appendChild(createEl('span', 'tt-rt-toggle-dot'));
    hideAvatarsBtn.appendChild(createEl('span', '', '隐藏头像'));
    hideAvatarsBtn.addEventListener('click', () => {
      updateSettings({ hideAvatars: !settings.hideAvatars });
    });

    modeRow.appendChild(fullWidthBtn);
    modeRow.appendChild(hideAvatarsBtn);
    body.appendChild(modeRow);

    // 2. 纸面色温预设
    const presetGroup = createEl('div', 'tt-rt-section');
    presetGroup.appendChild(createEl('div', 'tt-rt-section-label', '纸面色温'));
    const presetRow = createEl('div', 'tt-rt-preset-row');
    for (const preset of Object.values(PAPER_PRESETS)) {
      const btn = createEl('button', 'tt-rt-preset-pill');
      btn.type = 'button';
      btn.setAttribute('data-rt-preset', preset.id);
      const swatch = createEl('span', 'tt-rt-swatch');
      swatch.style.background = preset.swatch;
      btn.appendChild(swatch);
      btn.appendChild(createEl('span', '', preset.label));
      btn.addEventListener('click', () => {
        updateSettings({ paperPreset: preset.id });
      });
      presetRow.appendChild(btn);
    }
    presetGroup.appendChild(presetRow);
    body.appendChild(presetGroup);

    // 3. 排版滑块 + 拇指微调步进按钮
    const slidersWrap = createEl('div', 'tt-rt-sliders');
    for (const key of SLIDER_ORDER) {
      const spec = SLIDER_SPECS[key];
      const row = createEl('div', 'tt-rt-slider-row');

      const labelRow = createEl('div', 'tt-rt-slider-head');
      labelRow.appendChild(createEl('span', 'tt-rt-slider-label', spec.label));
      const valBadge = createEl('span', 'tt-rt-slider-val');
      valBadge.setAttribute('data-rt-value', key);
      labelRow.appendChild(valBadge);

      const controls = createEl('div', 'tt-rt-slider-controls');

      const minusBtn = createEl('button', 'tt-rt-step-btn', '−');
      minusBtn.type = 'button';
      minusBtn.setAttribute('data-rt-step', '-1');
      minusBtn.setAttribute('data-rt-key', key);
      minusBtn.setAttribute('aria-label', `减小${spec.label}`);
      minusBtn.addEventListener('click', () => {
        const nextVal = stepSettingValue(settings[key], -1, spec);
        updateSettings({ [key]: nextVal });
      });

      const range = createEl('input', 'tt-rt-range');
      range.type = 'range';
      range.min = String(spec.min);
      range.max = String(spec.max);
      range.step = String(spec.step);
      range.value = String(settings[key]);
      range.setAttribute('data-rt-range', key);
      range.setAttribute('aria-label', spec.label);
      range.addEventListener('input', () => {
        updateSettings({ [key]: Number(range.value) });
      });

      const plusBtn = createEl('button', 'tt-rt-step-btn', '+');
      plusBtn.type = 'button';
      plusBtn.setAttribute('data-rt-step', '1');
      plusBtn.setAttribute('data-rt-key', key);
      plusBtn.setAttribute('aria-label', `增大${spec.label}`);
      plusBtn.addEventListener('click', () => {
        const nextVal = stepSettingValue(settings[key], 1, spec);
        updateSettings({ [key]: nextVal });
      });

      controls.appendChild(minusBtn);
      controls.appendChild(range);
      controls.appendChild(plusBtn);

      row.appendChild(labelRow);
      row.appendChild(controls);
      slidersWrap.appendChild(row);
    }
    body.appendChild(slidersWrap);

    sheet.appendChild(header);
    sheet.appendChild(body);
    backdrop.appendChild(upperDismiss);
    backdrop.appendChild(sheet);
    return backdrop;
  }

  function openSheet() {
    if (!doc) return;
    if (sheetBackdrop) {
      syncSheetUI();
      syncToolbarVisibility();
      return;
    }

    sheetBackdrop = buildSheetDOM();
    syncSheetUI();

    escListener = (e) => {
      if (e.key === 'Escape') {
        closeSheet();
      }
    };
    doc.addEventListener('keydown', escListener);
    doc.body?.appendChild(sheetBackdrop);
    syncToolbarVisibility();
  }

  function toggleSheet() {
    if (sheetBackdrop) {
      closeSheet();
    } else {
      openSheet();
    }
  }

  function mountToolbarButton() {
    if (!doc) return false;
    if (doc.querySelector('#tt_reading_tweaks_toolbar_btn')) {
      syncToolbarVisibility();
      return true;
    }
    const leftForm = doc.querySelector('#leftSendForm');
    if (!leftForm) return false;

    const btn = doc.createElement('div');
    btn.id = 'tt_reading_tweaks_toolbar_btn';
    btn.className = 'interactable tt-rt-toolbar-btn';
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.setAttribute('title', '阅读排版调节');
    btn.setAttribute('aria-label', '阅读排版调节');
    btn.style.display = settings.showToolbarButton ? '' : 'none';

    const glyph = doc.createElement('span');
    glyph.className = 'tt-rt-toolbar-glyph';
    glyph.textContent = 'Aa';
    btn.appendChild(glyph);

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      toggleSheet();
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleSheet();
      }
    });

    const anchor =
      leftForm.querySelector('#tt_dice_toolbar_btn') ??
      leftForm.querySelector('#options_button');
    if (anchor && typeof anchor.insertAdjacentElement === 'function') {
      anchor.insertAdjacentElement('afterend', btn);
    } else {
      leftForm.appendChild(btn);
    }
    return true;
  }

  function mountWandMenuItem() {
    if (!doc) return false;
    if (doc.querySelector('#tt_reading_tweaks_wand_item')) return true;
    const menu = doc.querySelector('#extensionsMenu');
    if (!menu) return false;

    const item = doc.createElement('div');
    item.id = 'tt_reading_tweaks_wand_item';
    item.className = 'list-group-item flex-container flexGap5 interactable tt-rt-wand-item';
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');

    const icon = doc.createElement('span');
    icon.className = 'tt-rt-wand-icon';
    icon.textContent = 'Aa';
    const label = doc.createElement('span');
    label.textContent = '阅读排版调节';

    item.appendChild(icon);
    item.appendChild(label);

    const handleOpen = (e) => {
      e.preventDefault();
      menu.style.display = 'none';
      openSheet();
    };
    item.addEventListener('click', handleOpen);
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        handleOpen(e);
      }
    });

    menu.appendChild(item);
    return true;
  }

  function mountSettingsPanel() {
    if (!doc) return false;
    if (doc.querySelector('#tt_reading_tweaks_settings')) {
      syncSettingsPanel();
      return true;
    }
    const container = doc.querySelector('#extensions_settings2');
    if (!container) return false;

    const wrapper = doc.createElement('div');
    wrapper.id = 'tt_reading_tweaks_settings';
    wrapper.className = 'tt-rt-settings';

    wrapper.innerHTML = `
      <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
          <b><span class="tt-rt-settings-badge">Aa</span> 阅读排版调节</b>
          <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
          <div class="tt-rt-settings-body">
            <label class="checkbox_label tt-rt-setting-row" for="tt_rt_opt_enabled">
              <input id="tt_rt_opt_enabled" type="checkbox" />
              <span>启用阅读排版调节覆盖</span>
            </label>
            <label class="checkbox_label tt-rt-setting-row" for="tt_rt_opt_toolbar">
              <input id="tt_rt_opt_toolbar" type="checkbox" />
              <span>在输入栏左侧显示 Aa 快捷按钮</span>
            </label>
            <label class="checkbox_label tt-rt-setting-row" for="tt_rt_opt_fullwidth">
              <input id="tt_rt_opt_fullwidth" type="checkbox" />
              <span>手机端头像置顶全宽（关闭时自动切为左上角浮动环绕，大头像不挤正文）</span>
            </label>
            <label class="checkbox_label tt-rt-setting-row" for="tt_rt_opt_hide_avatars">
              <input id="tt_rt_opt_hide_avatars" type="checkbox" />
              <span>隐藏消息头像（纯文字模式）</span>
            </label>
            <div class="tt-rt-settings-actions">
              <button id="tt_rt_open_sheet_btn" type="button" class="menu_button">打开排版面板</button>
              <button id="tt_rt_reset_btn" type="button" class="menu_button">恢复默认</button>
            </div>
          </div>
        </div>
      </div>
    `;

    container.appendChild(wrapper);

    const enabledEl = wrapper.querySelector('#tt_rt_opt_enabled');
    const toolbarEl = wrapper.querySelector('#tt_rt_opt_toolbar');
    const fullWidthEl = wrapper.querySelector('#tt_rt_opt_fullwidth');
    const hideAvatarsEl = wrapper.querySelector('#tt_rt_opt_hide_avatars');
    const openBtn = wrapper.querySelector('#tt_rt_open_sheet_btn');
    const resetBtn = wrapper.querySelector('#tt_rt_reset_btn');

    enabledEl?.addEventListener('change', () => {
      updateSettings({ enabled: Boolean(enabledEl.checked) });
    });
    toolbarEl?.addEventListener('change', () => {
      updateSettings({ showToolbarButton: Boolean(toolbarEl.checked) });
    });
    fullWidthEl?.addEventListener('change', () => {
      updateSettings({ fullWidthProse: Boolean(fullWidthEl.checked) });
    });
    hideAvatarsEl?.addEventListener('change', () => {
      updateSettings({ hideAvatars: Boolean(hideAvatarsEl.checked) });
    });
    openBtn?.addEventListener('click', () => {
      openSheet();
    });
    resetBtn?.addEventListener('click', () => {
      resetSettings(true);
    });

    syncSettingsPanel();
    return true;
  }

  function mountUI() {
    const toolbarMounted = mountToolbarButton();
    mountWandMenuItem();
    mountSettingsPanel();
    return toolbarMounted;
  }

  function attachContextListeners() {
    const ctx = safeGetContext();
    if (
      !ctx?.eventSource ||
      typeof ctx.eventSource.on !== 'function' ||
      !ctx?.eventTypes
    ) {
      return false;
    }

    if (boundEventSources.has(ctx.eventSource)) {
      return true;
    }
    boundEventSources.add(ctx.eventSource);

    if (ctx.eventTypes.APP_READY) {
      ctx.eventSource.on(ctx.eventTypes.APP_READY, () => {
        loadSettings();
        mountUI();
        attachContextListeners();
      });
    }
    return true;
  }

  function stopPolling() {
    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function init() {
    loadSettings();
    attachContextListeners();
    const toolbarMounted = mountUI();

    if (!toolbarMounted && doc && pollTimer === null) {
      let attempts = 0;
      pollTimer = setInterval(() => {
        attempts += 1;
        attachContextListeners();
        const done = mountUI();
        if (done || attempts >= 40) {
          stopPolling();
        }
      }, 250);
    }
  }

  function boot() {
    if (booted) return;
    booted = true;
    if (!doc) return;

    applyEarlyCachedStyles();

    if (doc.readyState === 'loading') {
      doc.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
      init();
    }
  }

  function destroy() {
    stopPolling();
    closeSheet();
    booted = false;
  }

  return {
    boot,
    init,
    destroy,
    mountUI,
    openSheet,
    closeSheet,
    toggleSheet,
    loadSettings,
    saveSettings,
    updateSettings,
    resetSettings,
    applyEarlyCachedStyles,
    applyOverrideStyles,
    getSettings: () => cloneSettings(settings),
  };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const existing = window.__ttReadingTweaksController;
  if (existing && typeof existing.boot === 'function') {
    existing.boot();
  } else {
    const controller = createReadingTweaksController();
    window.__ttReadingTweaksController = controller;
    controller.boot();
  }
}
