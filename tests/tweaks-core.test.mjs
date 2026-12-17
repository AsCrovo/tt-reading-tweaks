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
  assert.equal(defaults.avatarSize, 44);
  assert.equal(defaults.avatarPadX, 12);
  assert.equal(SLIDER_SPECS.avatarPadX.min, 4);
  assert.equal(SLIDER_SPECS.avatarPadX.max, 32);
  assert.equal(SLIDER_SPECS.avatarPadX.step, 2);
  assert.equal(SLIDER_SPECS.padX.label, '正文左右留白');

  const clampedLow = sanitizeSettings({
    padX: -10,
    avatarPadX: -5,
    desktopMaxWidth: 200,
    lineHeight: 0.4,
    paraGap: 0,
    textScale: 20,
    avatarSize: 10,
    letterSpacing: -2,
    paperPreset: 'invalid-preset',
  });
  assert.equal(clampedLow.padX, 6);
  assert.equal(clampedLow.avatarPadX, 4);
  assert.equal(clampedLow.desktopMaxWidth, 560);
  assert.equal(clampedLow.lineHeight, 1.35);
  assert.equal(clampedLow.paraGap, 0.25);
  assert.equal(clampedLow.textScale, 85);
  assert.equal(clampedLow.avatarSize, 28);
  assert.equal(clampedLow.letterSpacing, 0);
  assert.equal(clampedLow.paperPreset, 'theme');

  const clampedHigh = sanitizeSettings({
    padX: 120,
    avatarPadX: 99,
    desktopMaxWidth: 2000,
    lineHeight: 4,
    paraGap: 3,
    textScale: 300,
    avatarSize: 100,
    letterSpacing: 10,
    paperPreset: 'bamboo',
  });
  assert.equal(clampedHigh.padX, 36);
  assert.equal(clampedHigh.avatarPadX, 32);
  assert.equal(clampedHigh.desktopMaxWidth, 1000);
  assert.equal(clampedHigh.lineHeight, 2.2);
  assert.equal(clampedHigh.paraGap, 1.2);
  assert.equal(clampedHigh.textScale, 135);
  assert.equal(clampedHigh.avatarSize, 68);
  assert.equal(clampedHigh.letterSpacing, 1.5);
  assert.equal(clampedHigh.paperPreset, 'bamboo');

  const nonFiniteAvatarPadX = sanitizeSettings({ avatarPadX: 'invalid' });
  assert.equal(nonFiniteAvatarPadX.avatarPadX, 12);
});

test('stepSettingValue snaps 1.68 cleanly to 1.65 / 1.70 and steps monotonically', () => {
  const spec = SLIDER_SPECS.lineHeight;
  assert.equal(stepSettingValue(1.68, -1, spec), 1.65);
  assert.equal(stepSettingValue(1.68, 1, spec), 1.7);
  assert.equal(stepSettingValue(1.7, 1, spec), 1.75);
  assert.equal(stepSettingValue(1.7, -1, spec), 1.65);
  assert.equal(stepSettingValue(1.35, -1, spec), 1.35);
  assert.equal(stepSettingValue(2.2, 1, spec), 2.2);

  const avatarSpec = SLIDER_SPECS.avatarSize;
  assert.equal(stepSettingValue(44, 1, avatarSpec), 48);
  assert.equal(stepSettingValue(44, -1, avatarSpec), 40);
  assert.equal(stepSettingValue(28, -1, avatarSpec), 28);
  assert.equal(stepSettingValue(68, 1, avatarSpec), 68);
});

test('formatSliderValue formats units accurately', () => {
  assert.equal(formatSliderValue('avatarSize', 44), '44px');
  assert.equal(formatSliderValue('avatarPadX', 12), '12px');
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

test('buildOverrideCss preserves native avatar shapes, removes for_checkbox gap, and splits avatarPadX/padX across full-width and float-wrap modes', () => {
  const fullWidthCss = buildOverrideCss({
    ...createDefaultSettings(),
    avatarSize: 52,
    avatarPadX: 8,
    padX: 18,
    fullWidthProse: true,
    hideAvatars: false,
  });
  assert.match(fullWidthCss, /--paper-avatar-size:\s*52px;/);
  assert.match(fullWidthCss, /--paper-avatar-pad-x:\s*8px;/);
  assert.match(fullWidthCss, /--paper-pad-x:\s*18px;/);
  assert.match(fullWidthCss, /--paper-avatar-w:\s*var\(--paper-avatar-size,\s*44px\);/);
  assert.match(fullWidthCss, /--paper-avatar-h:\s*var\(--paper-avatar-size,\s*44px\);/);
  assert.match(
    fullWidthCss,
    /body\.big-avatars\s*\{[\s\S]*?--paper-avatar-h:\s*calc\(var\(--paper-avatar-size,\s*44px\)\s*\*\s*1\.5\);/,
  );
  assert.match(fullWidthCss, /#chat > \.mes > \.for_checkbox:empty\s*\{\s*display:\s*none\s*!important;\s*\}/);
  assert.doesNotMatch(fullWidthCss, /border-radius:\s*(10|8)px/);
  assert.match(fullWidthCss, /width:\s*var\(--paper-avatar-w,\s*var\(--paper-avatar-size,\s*44px\)\)\s*!important;/);
  assert.match(fullWidthCss, /height:\s*var\(--paper-avatar-h,\s*var\(--paper-avatar-size,\s*44px\)\)\s*!important;/);
  assert.match(
    fullWidthCss,
    /#chat > \.mes \.avatar[\s\S]*?height:\s*var\(--paper-avatar-h,\s*var\(--paper-avatar-size,\s*44px\)\)\s*!important;\s*box-sizing:\s*border-box;/,
  );
  assert.match(fullWidthCss, /object-fit:\s*cover;\s*object-position:\s*center 20%;/);
  assert.match(fullWidthCss, /body:not\(\.hideChatAvatars\):not\(\.hide_chat_avatars\):not\(\.documentstyle\)/);
  assert.match(fullWidthCss, /\.mesAvatarWrapper[\s\S]*?position:\s*absolute\s*!important[\s\S]*?left:\s*var\(--paper-avatar-pad-x,\s*12px\)\s*!important/);
  assert.match(
    fullWidthCss,
    />\s*\.ch_name[\s\S]*?padding-left:\s*calc\(var\(--paper-avatar-pad-x,\s*12px\)\s*\+\s*var\(--paper-avatar-w,\s*var\(--paper-avatar-size,\s*44px\)\)\s*\+\s*12px\)\s*!important/,
  );
  assert.match(
    fullWidthCss,
    />\s*\.ch_name[\s\S]*?min-height:\s*calc\(var\(--paper-avatar-h,\s*var\(--paper-avatar-size,\s*44px\)\)\s*\+\s*2px\)\s*!important/,
  );
  assert.match(
    fullWidthCss,
    />\s*\.mes_text[\s\S]*?padding-left:\s*var\(--paper-pad-x,\s*14px\)\s*!important[\s\S]*?padding-right:\s*var\(--paper-pad-x,\s*14px\)\s*!important/,
  );
  assert.match(
    fullWidthCss,
    />\s*\.mes_reasoning_details[\s\S]*?margin-left:\s*var\(--paper-pad-x,\s*14px\);\s*margin-right:\s*var\(--paper-pad-x,\s*14px\);/,
  );
  assert.match(fullWidthCss, />\s*\.mes_block[\s\S]*?width:\s*100%\s*!important/);

  const floatWrapCss = buildOverrideCss({
    ...createDefaultSettings(),
    avatarSize: 56,
    avatarPadX: 8,
    padX: 16,
    fullWidthProse: false,
    hideAvatars: false,
  });
  assert.doesNotMatch(floatWrapCss, /border-radius:\s*(10|8)px/);
  assert.match(floatWrapCss, /#chat > \.mes:not\(\.smallSysMes\)\s*\{[\s\S]*?display:\s*flow-root\s*!important;/);
  assert.match(
    floatWrapCss,
    /\.mesAvatarWrapper[\s\S]*?position:\s*static\s*!important[\s\S]*?float:\s*left\s*!important[\s\S]*?margin-left:\s*calc\(var\(--paper-avatar-pad-x,\s*12px\)\s*-\s*var\(--paper-pad-x,\s*14px\)\)\s*!important/,
  );
  assert.match(
    floatWrapCss,
    />\s*\.mes_block\s*\{[\s\S]*?display:\s*block\s*!important[\s\S]*?overflow:\s*visible\s*!important/,
  );
  assert.match(floatWrapCss, />\s*\.ch_name[\s\S]*?padding-left:\s*0\s*!important/);
  assert.match(
    floatWrapCss,
    />\s*\.mes_text\s*\{[\s\S]*?display:\s*block\s*!important[\s\S]*?overflow:\s*visible\s*!important/,
  );
  assert.match(floatWrapCss, /\.mes_reasoning[\s\S]*?display:\s*flow-root;/);

  const hideCss = buildOverrideCss({
    ...createDefaultSettings(),
    hideAvatars: true,
  });
  assert.match(hideCss, /#chat > \.mes \.mesAvatarWrapper[\s\S]*?display:\s*none\s*!important/);
  assert.match(
    hideCss,
    /body:not\(\.hideChatAvatars\):not\(\.hide_chat_avatars\):not\(\.documentstyle\) #chat > \.mes:not\(\.smallSysMes\)/,
  );
  assert.match(hideCss, />\s*\.mes_block[\s\S]*?width:\s*100%\s*!important/);
  assert.match(hideCss, />\s*\.ch_name[\s\S]*?padding-left:\s*0\s*!important/);
  assert.match(hideCss, />\s*\.mes_reasoning_details[\s\S]*?margin-left:\s*0\s*!important;\s*margin-right:\s*0\s*!important;/);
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
