import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SETTINGS_KEY,
  STORAGE_BACKUP_KEY,
  STYLE_ELEMENT_ID,
  createReadingTweaksController,
} from '../index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function createMockEventSource() {
  const listeners = new Map();
  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(fn);
    },
    emit(event, ...args) {
      for (const fn of listeners.get(event) ?? []) {
        fn(...args);
      }
    },
    listenerCount(event) {
      return (listeners.get(event) ?? []).length;
    },
  };
}

function matchesSelector(node, sel) {
  if (sel.startsWith('#')) {
    return node.id === sel.slice(1);
  }
  if (sel.startsWith('.')) {
    return (node.className ?? '').split(/\s+/).includes(sel.slice(1));
  }
  const attrMatch = sel.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
  if (attrMatch) {
    const [, attrName, attrVal] = attrMatch;
    if (!Object.hasOwn(node.attributes, attrName)) return false;
    return attrVal === undefined ? true : node.attributes[attrName] === attrVal;
  }
  return false;
}

function createMockElement(tagName = 'div') {
  const listeners = new Map();
  const children = [];
  let innerHtmlValue = '';

  const el = {
    tagName: tagName.toUpperCase(),
    id: '',
    className: '',
    type: '',
    value: '',
    checked: false,
    min: '',
    max: '',
    step: '',
    textContent: '',
    style: {},
    attributes: {},
    children,
    parentNode: null,
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      if (idx < 0 || idx >= this.parentNode.children.length - 1) return null;
      return this.parentNode.children[idx + 1];
    },
    get innerHTML() {
      return innerHtmlValue;
    },
    set innerHTML(val) {
      innerHtmlValue = String(val);
      children.length = 0;
      // 解析设置面板内用到的关键控件 id，便于单测验证交互
      const idMatches = innerHtmlValue.matchAll(/id="([^"]+)"/g);
      for (const m of idMatches) {
        const tag = innerHtmlValue.includes(`id="${m[1]}" type="checkbox"`)
          ? 'input'
          : 'button';
        const sub = createMockElement(tag);
        sub.id = m[1];
        sub.parentNode = el;
        children.push(sub);
      }
    },
    classList: {
      toggle(cls, force) {
        const set = new Set(el.className.split(/\s+/).filter(Boolean));
        const shouldAdd = force === undefined ? !set.has(cls) : Boolean(force);
        if (shouldAdd) set.add(cls);
        else set.delete(cls);
        el.className = Array.from(set).join(' ');
        return shouldAdd;
      },
      add(cls) {
        this.toggle(cls, true);
      },
      contains(cls) {
        return el.className.split(/\s+/).includes(cls);
      },
    },
    setAttribute(k, v) {
      this.attributes[k] = String(v);
    },
    getAttribute(k) {
      return this.attributes[k] ?? null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      listeners.set(
        type,
        list.filter((item) => item !== fn),
      );
    },
    dispatchEvent(event) {
      for (const fn of listeners.get(event.type) ?? []) {
        fn(event);
      }
      return true;
    },
    appendChild(child) {
      if (child.parentNode && typeof child.parentNode.removeChild === 'function') {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx >= 0) children.splice(idx, 1);
      child.parentNode = null;
    },
    insertAdjacentElement(pos, node) {
      if (pos === 'afterend' && this.parentNode) {
        const idx = this.parentNode.children.indexOf(this);
        node.parentNode = this.parentNode;
        if (idx >= 0) {
          this.parentNode.children.splice(idx + 1, 0, node);
        } else {
          this.parentNode.children.push(node);
        }
      }
    },
    querySelector(sel) {
      const walk = (node) => {
        if (matchesSelector(node, sel)) return node;
        for (const c of node.children ?? []) {
          const hit = walk(c);
          if (hit) return hit;
        }
        return null;
      };
      return walk(this);
    },
    querySelectorAll(sel) {
      const hits = [];
      const walk = (node) => {
        if (matchesSelector(node, sel)) hits.push(node);
        for (const c of node.children ?? []) walk(c);
      };
      walk(this);
      return hits;
    },
  };
  return el;
}

function createHarness(options = {}) {
  const eventTypes = { APP_READY: 'app_ready' };
  const eventSource = createMockEventSource();

  const html = createMockElement('html');
  const head = createMockElement('head');
  const body = createMockElement('body');
  html.appendChild(head);
  html.appendChild(body);

  const leftSendForm = createMockElement('div');
  leftSendForm.id = 'leftSendForm';
  const optionsButton = createMockElement('div');
  optionsButton.id = 'options_button';
  leftSendForm.appendChild(optionsButton);

  const extensionsMenu = createMockElement('div');
  extensionsMenu.id = 'extensionsMenu';
  const settingsContainer = createMockElement('div');
  settingsContainer.id = 'extensions_settings2';

  body.appendChild(leftSendForm);
  body.appendChild(extensionsMenu);
  body.appendChild(settingsContainer);

  const docListeners = new Map();
  const mockDocument = {
    readyState: options.readyState ?? 'complete',
    documentElement: html,
    head,
    body,
    createElement: (tag) => createMockElement(tag),
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = docListeners.get(type);
      if (!list) return;
      docListeners.set(
        type,
        list.filter((item) => item !== fn),
      );
    },
    dispatchEvent(event) {
      for (const fn of docListeners.get(event.type) ?? []) {
        fn(event);
      }
    },
  };

  const storageMap = new Map(Object.entries(options.localStorageInit ?? {}));
  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
  };

  let debouncedCount = 0;
  const ctx = {
    extensionSettings: options.extensionSettings ?? {},
    eventSource,
    eventTypes,
    saveSettingsDebounced: () => {
      debouncedCount += 1;
    },
  };

  const toastrCalls = [];
  const controller = createReadingTweaksController({
    getContext: () => ctx,
    document: mockDocument,
    window: { Event: class MockEvent { constructor(type) { this.type = type; } } },
    localStorage,
    toastr: { info: (msg, title) => toastrCalls.push({ msg, title }) },
  });

  return {
    controller,
    ctx,
    doc: mockDocument,
    head,
    body,
    leftSendForm,
    extensionsMenu,
    settingsContainer,
    eventSource,
    localStorage,
    storageMap,
    toastrCalls,
    getDebouncedCount: () => debouncedCount,
  };
}

test('pre-APP_READY anti-flash injects cached style immediately on boot', () => {
  const h = createHarness({
    readyState: 'loading',
    localStorageInit: {
      [STORAGE_BACKUP_KEY]: JSON.stringify({ lineHeight: 1.9, textScale: 115 }),
    },
  });

  h.controller.boot();
  const styleEl = h.doc.querySelector(`#${STYLE_ELEMENT_ID}`);
  assert.ok(styleEl, 'Style tag should be injected before DOMContentLoaded/APP_READY');
  assert.match(styleEl.textContent, /--paper-line-height:\s*1\.9;/);
  assert.match(styleEl.textContent, /--paper-text-size-ratio:\s*1\.15;/);
});

test('idempotent mounting across repeated mountUI and APP_READY events', () => {
  const h = createHarness();
  h.controller.boot();
  h.controller.mountUI();
  h.eventSource.emit('app_ready');
  h.eventSource.emit('app_ready');

  assert.equal(h.leftSendForm.querySelectorAll('#tt_reading_tweaks_toolbar_btn').length, 1);
  assert.equal(h.extensionsMenu.querySelectorAll('#tt_reading_tweaks_wand_item').length, 1);
  assert.equal(h.settingsContainer.querySelectorAll('#tt_reading_tweaks_settings').length, 1);
  assert.equal(h.doc.querySelectorAll(`#${STYLE_ELEMENT_ID}`).length, 1);
  assert.equal(h.eventSource.listenerCount('app_ready'), 1);
});

test('live slider input, stepper buttons, presets, and reset update style and persist', () => {
  const h = createHarness();
  h.controller.boot();
  h.controller.openSheet();

  const backdrop = h.doc.querySelector('#tt_reading_tweaks_sheet_backdrop');
  assert.ok(backdrop);

  // 0. 校验首屏滑块顺序包含 avatarSize -> avatarPadX -> padX
  const rangeKeys = backdrop.querySelectorAll('.tt-rt-range').map((el) => el.getAttribute('data-rt-range'));
  assert.deepEqual(rangeKeys.slice(0, 3), ['avatarSize', 'avatarPadX', 'padX']);

  // 1. 拖动行距滑块实时更新 <style id="tt-reading-tweaks-style"> 与徽标
  const lhRange = backdrop.querySelector('[data-rt-range="lineHeight"]');
  lhRange.value = '1.85';
  lhRange.dispatchEvent({ type: 'input' });

  const lhBadge = backdrop.querySelector('[data-rt-value="lineHeight"]');
  assert.equal(lhBadge.textContent, '1.85');
  assert.match(
    h.doc.querySelector(`#${STYLE_ELEMENT_ID}`).textContent,
    /--paper-line-height:\s*1\.85;/,
  );
  assert.equal(h.ctx.extensionSettings[SETTINGS_KEY].lineHeight, 1.85);
  assert.equal(
    JSON.parse(h.storageMap.get(STORAGE_BACKUP_KEY)).lineHeight,
    1.85,
  );
  assert.ok(h.getDebouncedCount() >= 1);

  // 2. 点击 + 步进按钮
  const plusBtns = backdrop.querySelectorAll('[data-rt-step="1"]');
  const lhPlus = plusBtns.find((b) => b.getAttribute('data-rt-key') === 'lineHeight');
  lhPlus.dispatchEvent({ type: 'click' });
  assert.equal(h.controller.getSettings().lineHeight, 1.9);
  assert.equal(lhBadge.textContent, '1.90');

  // 3. 切换纸面色温预设
  const antiqueBtn = backdrop.querySelector('[data-rt-preset="antique"]');
  antiqueBtn.dispatchEvent({ type: 'click' });
  assert.equal(h.controller.getSettings().paperPreset, 'antique');
  assert.match(h.doc.querySelector(`#${STYLE_ELEMENT_ID}`).textContent, /#EFE8D8/);

  // 4. 调整头像大小、头像左边距与正文左右留白滑块及步进按钮
  const avatarRange = backdrop.querySelector('[data-rt-range="avatarSize"]');
  const avatarBadge = backdrop.querySelector('[data-rt-value="avatarSize"]');
  assert.equal(avatarBadge.textContent, '44px');
  avatarRange.value = '56';
  avatarRange.dispatchEvent({ type: 'input' });
  assert.equal(avatarBadge.textContent, '56px');
  assert.match(
    h.doc.querySelector(`#${STYLE_ELEMENT_ID}`).textContent,
    /--paper-avatar-size:\s*56px;/,
  );
  const avatarPlus = plusBtns.find((b) => b.getAttribute('data-rt-key') === 'avatarSize');
  avatarPlus.dispatchEvent({ type: 'click' });
  assert.equal(h.controller.getSettings().avatarSize, 60);
  assert.equal(avatarBadge.textContent, '60px');

  const avatarPadRange = backdrop.querySelector('[data-rt-range="avatarPadX"]');
  const avatarPadBadge = backdrop.querySelector('[data-rt-value="avatarPadX"]');
  assert.equal(avatarPadBadge.textContent, '12px');
  avatarPadRange.value = '8';
  avatarPadRange.dispatchEvent({ type: 'input' });
  assert.equal(avatarPadBadge.textContent, '8px');
  assert.match(
    h.doc.querySelector(`#${STYLE_ELEMENT_ID}`).textContent,
    /--paper-avatar-pad-x:\s*8px;/,
  );
  const avatarPadPlus = plusBtns.find((b) => b.getAttribute('data-rt-key') === 'avatarPadX');
  avatarPadPlus.dispatchEvent({ type: 'click' });
  assert.equal(h.controller.getSettings().avatarPadX, 10);
  assert.equal(avatarPadBadge.textContent, '10px');

  const padXRange = backdrop.querySelector('[data-rt-range="padX"]');
  const padXBadge = backdrop.querySelector('[data-rt-value="padX"]');
  assert.equal(padXBadge.textContent, '14px');
  padXRange.value = '18';
  padXRange.dispatchEvent({ type: 'input' });
  assert.equal(padXBadge.textContent, '18px');
  assert.match(
    h.doc.querySelector(`#${STYLE_ELEMENT_ID}`).textContent,
    /--paper-pad-x:\s*18px;/,
  );
  const padXPlus = plusBtns.find((b) => b.getAttribute('data-rt-key') === 'padX');
  padXPlus.dispatchEvent({ type: 'click' });
  assert.equal(h.controller.getSettings().padX, 20);
  assert.equal(padXBadge.textContent, '20px');

  // 5. 点击恢复默认
  const resetBtn = backdrop.querySelector('#tt_rt_sheet_reset_btn');
  resetBtn.dispatchEvent({ type: 'click' });
  assert.equal(h.controller.getSettings().lineHeight, 1.68);
  assert.equal(h.controller.getSettings().avatarSize, 44);
  assert.equal(h.controller.getSettings().avatarPadX, 12);
  assert.equal(h.controller.getSettings().padX, 14);
  assert.equal(h.controller.getSettings().paperPreset, 'theme');
  assert.equal(lhBadge.textContent, '1.68');
  assert.equal(avatarBadge.textContent, '44px');
  assert.equal(avatarPadBadge.textContent, '12px');
  assert.equal(padXBadge.textContent, '14px');
});

test('applyOverrideStyles keeps tt-reading-tweaks-style at the end of head after theme #custom-style', () => {
  const h = createHarness();
  h.controller.boot();

  const customStyle = h.doc.createElement('style');
  customStyle.id = 'custom-style';
  h.head.appendChild(customStyle);
  assert.equal(h.head.children.at(-1).id, 'custom-style');

  h.controller.updateSettings({ avatarSize: 52 });
  assert.equal(h.head.children.at(-1).id, STYLE_ELEMENT_ID);
});

test('upper transparent area click and Escape close the live sheet, toolbar toggle works', () => {
  const h = createHarness();
  h.controller.boot();

  const toolbarBtn = h.doc.querySelector('#tt_reading_tweaks_toolbar_btn');
  toolbarBtn.dispatchEvent({ type: 'click', preventDefault() {} });
  assert.ok(h.doc.querySelector('#tt_reading_tweaks_sheet_backdrop'));

  // 点击上半屏透明区收起面板
  h.doc.querySelector('#tt_reading_tweaks_upper_dismiss').dispatchEvent({ type: 'click' });
  assert.equal(h.doc.querySelector('#tt_reading_tweaks_sheet_backdrop'), null);

  // 通过魔棒菜单打开并用 Escape 关闭
  h.doc.querySelector('#tt_reading_tweaks_wand_item').dispatchEvent({
    type: 'click',
    preventDefault() {},
  });
  assert.ok(h.doc.querySelector('#tt_reading_tweaks_sheet_backdrop'));
  h.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
  assert.equal(h.doc.querySelector('#tt_reading_tweaks_sheet_backdrop'), null);

  // 隐藏工具栏按钮开关
  h.controller.updateSettings({ showToolbarButton: false });
  assert.equal(toolbarBtn.style.display, 'none');
  h.controller.updateSettings({ showToolbarButton: true });
  assert.equal(toolbarBtn.style.display, '');
});

test('manifest, index.js, and style.css conform to TT zero-dependency safety rules', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.display_name, '阅读排版调节');
  assert.equal(manifest.js, 'index.js');
  assert.equal(manifest.css, 'style.css');
  assert.deepEqual(manifest.requires, []);

  const indexSrc = fs.readFileSync(path.join(ROOT, 'index.js'), 'utf8');
  assert.doesNotMatch(indexSrc, /\.\.\/\.\.\//, 'Must not import TT internal relative paths');
  assert.match(indexSrc, /SillyTavern\?\.getContext/);

  const cssSrc = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  assert.doesNotMatch(cssSrc, /@import|https?:\/\//i);
  const backdropRule = cssSrc.match(/\.tt-rt-sheet-backdrop\s*\{([^}]*)\}/);
  assert.ok(backdropRule);
  assert.match(backdropRule[1], /background:\s*transparent;/);
  assert.match(backdropRule[1], /backdrop-filter:\s*none;/);
});
