import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  PAPER_PRESETS,
  SLIDER_SPECS,
  buildOverrideCss,
  createDefaultSettings,
  formatSliderValue,
  sanitizeSettings,
  stepSettingValue,
} from '../tweaks-core.js';

test('sanitizeSettings preserves defaults and clamps out-of-range values', () => {
  const defaults = sanitizeSettings(null);
  assert.deepEqual(defaults, DEFAULT_SETTINGS);
  assert.equal(defaults.lineHeight, 1.68);
  assert.equal(defaults.paraGap, 0.68);

  const clampedLow = sanitizeSettings({
    padX: -10,
    desktopMaxWidth: 200,
    lineHeight: 0.4,
    paraGap: 0,
    textScale: 20,
    letterSpacing: -2,
    paperPreset: 'invalid-preset',
  });
  assert.equal(clampedLow.padX, 6);
  assert.equal(clampedLow.desktopMaxWidth, 560);
  assert.equal(clampedLow.lineHeight, 1.35);
  assert.equal(clampedLow.paraGap, 0.25);
  assert.equal(clampedLow.textScale, 85);
  assert.equal(clampedLow.letterSpacing, 0);
  assert.equal(clampedLow.paperPreset, 'theme');

  const clampedHigh = sanitizeSettings({
    padX: 120,
    desktopMaxWidth: 2000,
    lineHeight: 4,
    paraGap: 3,
    textScale: 300,
    letterSpacing: 10,
    paperPreset: 'bamboo',
  });
  assert.equal(clampedHigh.padX, 36);
  assert.equal(clampedHigh.desktopMaxWidth, 1000);
  assert.equal(clampedHigh.lineHeight, 2.2);
  assert.equal(clampedHigh.paraGap, 1.2);
  assert.equal(clampedHigh.textScale, 135);
  assert.equal(clampedHigh.letterSpacing, 1.5);
  assert.equal(clampedHigh.paperPreset, 'bamboo');
});

test('stepSettingValue snaps 1.68 cleanly to 1.65 / 1.70 and steps monotonically', () => {
  const spec = SLIDER_SPECS.lineHeight;
  assert.equal(stepSettingValue(1.68, -1, spec), 1.65);
  assert.equal(stepSettingValue(1.68, 1, spec), 1.7);
  assert.equal(stepSettingValue(1.7, 1, spec), 1.75);
  assert.equal(stepSettingValue(1.7, -1, spec), 1.65);
  assert.equal(stepSettingValue(1.35, -1, spec), 1.35);
  assert.equal(stepSettingValue(2.2, 1, spec), 2.2);
});

test('formatSliderValue formats units accurately', () => {
  assert.equal(formatSliderValue('textScale', 100), '100%');
  assert.equal(formatSliderValue('lineHeight', 1.68), '1.68');
  assert.equal(formatSliderValue('paraGap', 0.68), '0.68em');
  assert.equal(formatSliderValue('padX', 14), '14px');
  assert.equal(formatSliderValue('letterSpacing', 0.3), '0.3px');
  assert.equal(formatSliderValue('desktopMaxWidth', 760), '760px');
});

test('buildOverrideCss returns empty string when disabled', () => {
  const css = buildOverrideCss({ ...createDefaultSettings(), enabled: false });
  assert.equal(css, '');
});

test('buildOverrideCss handles fullWidthProse on/off and hideAvatars cleanly', () => {
  const fullWidthCss = buildOverrideCss({
    ...createDefaultSettings(),
    fullWidthProse: true,
    hideAvatars: false,
  });
  assert.match(fullWidthCss, /\.mesAvatarWrapper[\s\S]*?position:\s*absolute/);
  assert.match(fullWidthCss, />\s*\.ch_name[\s\S]*?padding-left:\s*38px/);
  assert.match(fullWidthCss, />\s*\.mes_block[\s\S]*?width:\s*100%/);

  const twoColCss = buildOverrideCss({
    ...createDefaultSettings(),
    fullWidthProse: false,
    hideAvatars: false,
  });
  assert.match(twoColCss, /\.mesAvatarWrapper[\s\S]*?position:\s*static/);
  assert.match(twoColCss, />\s*\.ch_name[\s\S]*?padding-left:\s*0/);

  const hideCss = buildOverrideCss({
    ...createDefaultSettings(),
    hideAvatars: true,
  });
  assert.match(hideCss, /#chat > \.mes \.mesAvatarWrapper[\s\S]*?display:\s*none\s*!important/);
  assert.match(hideCss, />\s*\.ch_name[\s\S]*?padding-left:\s*0\s*!important/);
});

test('textScale only scales chat prose and reasoning without touching top/bottom bars', () => {
  const css = buildOverrideCss({ ...createDefaultSettings(), textScale: 125 });
  assert.match(css, /--paper-text-size-ratio:\s*1\.25;/);
  assert.match(css, /#chat \.mes_text\s*\{[\s\S]*?--paper-text-size-ratio/);
  assert.match(css, /#chat \.mes_reasoning\s*\{[\s\S]*?--paper-text-size-ratio/);
  assert.doesNotMatch(css, /#top-bar|#top-settings-holder|#leftSendForm|#rightSendForm|#send_form|\.drawer-icon/);
});

test('paperPreset emits warm light overrides only when preset !== theme', () => {
  const themeCss = buildOverrideCss({ ...createDefaultSettings(), paperPreset: 'theme' });
  assert.doesNotMatch(themeCss, /--paper-canvas:/);
  assert.doesNotMatch(themeCss, /background-color:/);

  for (const presetId of ['morning', 'ivory', 'antique', 'bamboo']) {
    const preset = PAPER_PRESETS[presetId];
    const css = buildOverrideCss({ ...createDefaultSettings(), paperPreset: presetId });
    assert.ok(css.includes(preset.tokens.canvas), `Expected ${presetId} canvas ${preset.tokens.canvas}`);
    assert.ok(css.includes(preset.tokens.ink), `Expected ${presetId} ink ${preset.tokens.ink}`);
    assert.doesNotMatch(css, /#000000|#ffffff|@import|https?:\/\//i);
  }
});
