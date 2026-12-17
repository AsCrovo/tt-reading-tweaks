/**
 * 阅读排版调节核心模块（纯 ES Module，浏览器与 Node 测试共用）
 */

export const SLIDER_SPECS = Object.freeze({
  textScale: {
    key: 'textScale',
    label: '正文字号',
    min: 85,
    max: 135,
    step: 5,
    decimals: 0,
    unit: '%',
  },
  avatarSize: {
    key: 'avatarSize',
    label: '头像大小',
    min: 28,
    max: 68,
    step: 4,
    decimals: 0,
    unit: 'px',
  },
  avatarPadX: {
    key: 'avatarPadX',
    label: '头像左边距',
    min: 4,
    max: 32,
    step: 2,
    decimals: 0,
    unit: 'px',
  },
  lineHeight: {
    key: 'lineHeight',
    label: '中文行距',
    min: 1.35,
    max: 2.2,
    step: 0.05,
    decimals: 2,
    unit: '',
  },
  paraGap: {
    key: 'paraGap',
    label: '段落间距',
    min: 0.25,
    max: 1.2,
    step: 0.05,
    decimals: 2,
    unit: 'em',
  },
  padX: {
    key: 'padX',
    label: '正文左右留白',
    min: 6,
    max: 36,
    step: 2,
    decimals: 0,
    unit: 'px',
  },
  letterSpacing: {
    key: 'letterSpacing',
    label: '字符间距',
    min: 0,
    max: 1.5,
    step: 0.1,
    decimals: 1,
    unit: 'px',
  },
  desktopMaxWidth: {
    key: 'desktopMaxWidth',
    label: '桌面栏宽',
    min: 560,
    max: 1000,
    step: 20,
    decimals: 0,
    unit: 'px',
  },
});

export const PAPER_PRESETS = Object.freeze({
  theme: {
    id: 'theme',
    label: '跟随主题',
    swatch: 'linear-gradient(135deg, #F5F1E8 50%, #3B6252 50%)',
    tokens: null,
  },
  morning: {
    id: 'morning',
    label: '晨光宣纸',
    swatch: '#F5F1E8',
    tokens: {
      canvas: '#F5F1E8',
      surface: '#FAF7F0',
      userBand: 'rgba(236, 229, 215, 0.72)',
      botBand: 'rgba(245, 241, 232, 0.94)',
      reasoningBg: '#EFE9DC',
      ink: '#2E2A26',
      muted: '#5D554C',
      quote: '#9C3D30',
      accent: '#3B6252',
      border: 'rgba(92, 75, 58, 0.16)',
    },
  },
  ivory: {
    id: 'ivory',
    label: '素雅米白',
    swatch: '#F7F6F2',
    tokens: {
      canvas: '#F7F6F2',
      surface: '#FCFBF8',
      userBand: 'rgba(235, 233, 225, 0.72)',
      botBand: 'rgba(247, 246, 242, 0.94)',
      reasoningBg: '#EEEDE6',
      ink: '#2B2B28',
      muted: '#585852',
      quote: '#993E33',
      accent: '#385E50',
      border: 'rgba(82, 82, 74, 0.16)',
    },
  },
  antique: {
    id: 'antique',
    label: '微暖古纸',
    swatch: '#EFE8D8',
    tokens: {
      canvas: '#EFE8D8',
      surface: '#F6F0E3',
      userBand: 'rgba(227, 216, 194, 0.76)',
      botBand: 'rgba(239, 232, 216, 0.94)',
      reasoningBg: '#E5DBC7',
      ink: '#2C2620',
      muted: '#5B5044',
      quote: '#963A2B',
      accent: '#3A5C4A',
      border: 'rgba(92, 75, 58, 0.2)',
    },
  },
  bamboo: {
    id: 'bamboo',
    label: '淡青竹纸',
    swatch: '#EEF3EE',
    tokens: {
      canvas: '#EEF3EE',
      surface: '#F6FAF6',
      userBand: 'rgba(221, 232, 222, 0.74)',
      botBand: 'rgba(238, 243, 238, 0.94)',
      reasoningBg: '#E2EBE2',
      ink: '#232B26',
      muted: '#4B5950',
      quote: '#944038',
      accent: '#2F5E4E',
      border: 'rgba(54, 78, 62, 0.18)',
    },
  },
});

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  showToolbarButton: true,
  fullWidthProse: true,
  hideAvatars: false,
  padX: 14,
  avatarPadX: 12,
  desktopMaxWidth: 760,
  lineHeight: 1.68,
  paraGap: 0.68,
  textScale: 100,
  avatarSize: 44,
  letterSpacing: 0.3,
  paperPreset: 'theme',
});

export function createDefaultSettings() {
  return { ...DEFAULT_SETTINGS };
}

function roundTo(num, decimals) {
  const factor = 10 ** decimals;
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

function clampNumeric(rawValue, fallback, spec) {
  const parsed = typeof rawValue === 'number' ? rawValue : Number(rawValue);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  const clamped = Math.min(spec.max, Math.max(spec.min, parsed));
  return roundTo(clamped, spec.decimals);
}

/**
 * 校验并钳制设置项到安全区间，保留精确默认值（如 1.68 / 0.68）。
 *
 * @param {unknown} raw
 * @returns {typeof DEFAULT_SETTINGS}
 */
export function sanitizeSettings(raw) {
  const defaults = createDefaultSettings();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const preset =
    typeof raw.paperPreset === 'string' && Object.hasOwn(PAPER_PRESETS, raw.paperPreset)
      ? raw.paperPreset
      : defaults.paperPreset;

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : defaults.enabled,
    showToolbarButton:
      typeof raw.showToolbarButton === 'boolean'
        ? raw.showToolbarButton
        : defaults.showToolbarButton,
    fullWidthProse:
      typeof raw.fullWidthProse === 'boolean'
        ? raw.fullWidthProse
        : defaults.fullWidthProse,
    hideAvatars:
      typeof raw.hideAvatars === 'boolean' ? raw.hideAvatars : defaults.hideAvatars,
    padX: clampNumeric(raw.padX, defaults.padX, SLIDER_SPECS.padX),
    avatarPadX: clampNumeric(raw.avatarPadX, defaults.avatarPadX, SLIDER_SPECS.avatarPadX),
    desktopMaxWidth: clampNumeric(
      raw.desktopMaxWidth,
      defaults.desktopMaxWidth,
      SLIDER_SPECS.desktopMaxWidth,
    ),
    lineHeight: clampNumeric(raw.lineHeight, defaults.lineHeight, SLIDER_SPECS.lineHeight),
    paraGap: clampNumeric(raw.paraGap, defaults.paraGap, SLIDER_SPECS.paraGap),
    textScale: clampNumeric(raw.textScale, defaults.textScale, SLIDER_SPECS.textScale),
    avatarSize: clampNumeric(raw.avatarSize, defaults.avatarSize, SLIDER_SPECS.avatarSize),
    letterSpacing: clampNumeric(
      raw.letterSpacing,
      defaults.letterSpacing,
      SLIDER_SPECS.letterSpacing,
    ),
    paperPreset: preset,
  };
}

/**
 * 拇指步进按钮（− / +）计算：从任意非整数倍值（如 1.68）点击时，先对齐到最近的 step 刻度（如 1.65 / 1.70）。
 *
 * @param {number} current
 * @param {-1 | 1} direction
 * @param {typeof SLIDER_SPECS[keyof typeof SLIDER_SPECS]} spec
 */
export function stepSettingValue(current, direction, spec) {
  const safe = clampNumeric(current, spec.min, spec);
  const stepsFromMin = (safe - spec.min) / spec.step;
  const epsilon = 1e-6;
  const isOnGrid = Math.abs(stepsFromMin - Math.round(stepsFromMin)) < epsilon;

  let nextStepIndex;
  if (isOnGrid) {
    nextStepIndex = Math.round(stepsFromMin) + (direction > 0 ? 1 : -1);
  } else {
    nextStepIndex = direction > 0 ? Math.ceil(stepsFromMin) : Math.floor(stepsFromMin);
  }

  const candidate = spec.min + nextStepIndex * spec.step;
  return clampNumeric(candidate, safe, spec);
}

/**
 * 格式化滑块数值徽标文本。
 *
 * @param {keyof typeof SLIDER_SPECS} key
 * @param {number} value
 */
export function formatSliderValue(key, value) {
  const spec = SLIDER_SPECS[key];
  if (!spec) return String(value);
  const num = clampNumeric(value, spec.min, spec);
  const text = spec.decimals > 0 ? num.toFixed(spec.decimals) : String(num);
  return `${text}${spec.unit}`;
}

/**
 * 根据设置生成实时注入 <style id="tt-reading-tweaks-style"> 的安全覆盖 CSS。
 * 同时兼容「纸墨晨光 v3」变量与 TauriTavern / SillyTavern 默认及其他主题。
 *
 * @param {unknown} rawSettings
 * @returns {string}
 */
export function buildOverrideCss(rawSettings) {
  const s = sanitizeSettings(rawSettings);
  if (!s.enabled) {
    return '';
  }

  const scaleRatio = roundTo(s.textScale / 100, 2);
  const presetObj = PAPER_PRESETS[s.paperPreset] ?? PAPER_PRESETS.theme;
  const tokens = presetObj.tokens;

  const chunks = [];

  // 1. 变量层（纸墨晨光 v3 与通用变量共用）
  const rootVars = [
    `  --paper-pad-x: ${s.padX}px;`,
    `  --paper-avatar-pad-x: ${s.avatarPadX}px;`,
    `  --paper-avatar-size: ${s.avatarSize}px;`,
    `  --paper-avatar-w: var(--paper-avatar-size, 44px);`,
    `  --paper-avatar-h: var(--paper-avatar-size, 44px);`,
    `  --paper-max-width: ${s.desktopMaxWidth}px;`,
    `  --paper-line-height: ${s.lineHeight};`,
    `  --paper-para-gap: ${s.paraGap}em;`,
    `  --paper-letter-spacing: ${s.letterSpacing}px;`,
    `  --paper-text-size-ratio: ${scaleRatio};`,
    `  --mes-right-spacing: 0px;`,
  ];

  if (tokens) {
    rootVars.push(
      `  --paper-canvas: ${tokens.canvas};`,
      `  --paper-surface: ${tokens.surface};`,
      `  --paper-user-band: ${tokens.userBand};`,
      `  --paper-bot-band: ${tokens.botBand};`,
      `  --paper-reasoning-bg: ${tokens.reasoningBg};`,
      `  --paper-ink: ${tokens.ink};`,
      `  --paper-ink-muted: ${tokens.muted};`,
      `  --paper-quote: ${tokens.quote};`,
      `  --paper-accent: ${tokens.accent};`,
      `  --paper-border: ${tokens.border};`,
      `  --SmartThemeChatTintColor: ${tokens.canvas};`,
      `  --SmartThemeBlurTintColor: ${tokens.surface};`,
      `  --SmartThemeBodyColor: ${tokens.ink};`,
      `  --SmartThemeEmColor: ${tokens.muted};`,
      `  --SmartThemeQuoteColor: ${tokens.quote};`,
      `  --SmartThemeUnderlineColor: ${tokens.accent};`,
      `  --SmartThemeUserMesBlurTintColor: ${tokens.userBand};`,
      `  --SmartThemeBotMesBlurTintColor: ${tokens.botBand};`,
      `  --SmartThemeBorderColor: ${tokens.border};`,
    );
  }

  chunks.push(`:root {\n${rootVars.join('\n')}\n}`);

  // 2. 正文排版控制（仅作用于聊天正文与思考块，绝不触碰顶底栏与工具栏图标）
  chunks.push(`
#chat .mes_text {
  font-size: calc(var(--mainFontSize, 15px) * var(--paper-text-size-ratio, 1));
  line-height: var(--paper-line-height, 1.68);
  letter-spacing: var(--paper-letter-spacing, 0.3px);
}

#chat .last_mes .mes_text {
  padding-right: 0;
}

#chat .mes_reasoning {
  font-size: calc(var(--mainFontSize, 15px) * var(--paper-text-size-ratio, 1) * 0.93);
  line-height: calc(var(--paper-line-height, 1.68) * 0.96);
  letter-spacing: var(--paper-letter-spacing, 0.3px);
}

#chat .mes_text p,
#chat .mes_reasoning p {
  margin-top: 0;
  margin-bottom: var(--paper-para-gap, 0.68em);
}

#chat .mes_text p:last-child,
#chat .mes_reasoning p:last-child {
  margin-bottom: 0;
}

@media screen and (min-width: 1001px) {
  #chat > .mes {
    max-width: var(--paper-max-width, 760px);
    margin-inline: auto;
  }
}

@media screen and (max-width: 1000px) {
  #chat > .mes {
    padding-left: var(--paper-pad-x, 14px);
    padding-right: var(--paper-pad-x, 14px);
  }
}

/* 消除 TT .mes 首子元素 .for_checkbox:empty 导致的 10px 幽灵空隙 */
#chat > .mes > .for_checkbox:empty {
  display: none !important;
}

/* 兼容 TT 原生 4 种头像形状，仅针对聊天区消息头像缩放并保留原生圆角与 2:3 矩形比例 */
body.big-avatars {
  --paper-avatar-w: var(--paper-avatar-size, 44px);
  --paper-avatar-h: calc(var(--paper-avatar-size, 44px) * 1.5);
}

#chat > .mes .avatar,
#chat > .mes .avatar img,
body.big-avatars #chat > .mes .avatar,
body.big-avatars #chat > .mes .avatar img,
body.square-avatars #chat > .mes .avatar,
body.square-avatars #chat > .mes .avatar img,
body.rounded-avatars #chat > .mes .avatar,
body.rounded-avatars #chat > .mes .avatar img {
  width: var(--paper-avatar-w, var(--paper-avatar-size, 44px)) !important;
  height: var(--paper-avatar-h, var(--paper-avatar-size, 44px)) !important;
  box-sizing: border-box;
}

#chat > .mes .avatar img {
  object-fit: cover;
  object-position: center 20%;
}`);

  // 3. 隐藏头像模式（纯文字沉浸模式）
  if (s.hideAvatars) {
    chunks.push(`
#chat > .mes .mesAvatarWrapper {
  display: none !important;
}

body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block,
#chat > .mes > .mes_block {
  padding-left: 0 !important;
  padding-right: 0 !important;
  margin-left: 0 !important;
  width: 100% !important;
}

body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .ch_name,
#chat > .mes > .mes_block > .ch_name {
  padding-left: 0 !important;
  padding-right: 0 !important;
  min-height: 0 !important;
  margin-bottom: 4px;
}

body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_text,
#chat > .mes > .mes_block > .mes_text {
  padding-left: 0 !important;
  padding-right: 0 !important;
}

body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_reasoning_details,
body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_tool_calls,
body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_media_wrapper,
body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_file_wrapper,
body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_bias,
#chat > .mes > .mes_block > .mes_reasoning_details,
#chat > .mes > .mes_block > .mes_tool_calls,
#chat > .mes > .mes_block > .mes_media_wrapper,
#chat > .mes > .mes_block > .mes_file_wrapper,
#chat > .mes > .mes_block > .mes_bias {
  margin-left: 0 !important;
  margin-right: 0 !important;
}

@media screen and (max-width: 1000px) {
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes),
  #chat > .mes:not(.smallSysMes) {
    padding: var(--paper-mes-pad-y, 14px) var(--paper-pad-x, 14px) !important;
  }
}`);
  } else if (s.fullWidthProse) {
    // 4. 手机端头像置顶全宽正文（保留 .mes_block 正常布局流，兼容 hideChatAvatars 驼峰类名）
    chunks.push(`
@media screen and (max-width: 1000px) {
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) {
    position: relative !important;
    padding: var(--paper-mes-pad-y, 14px) 0 !important;
    gap: 0 !important;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) .mesAvatarWrapper {
    position: absolute !important;
    top: var(--paper-mes-pad-y, 14px) !important;
    left: var(--paper-avatar-pad-x, 12px) !important;
    width: var(--paper-avatar-w, var(--paper-avatar-size, 44px)) !important;
    padding-bottom: 0 !important;
    margin: 0 !important;
    z-index: 2;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block {
    padding-left: 0 !important;
    padding-right: 0 !important;
    margin-left: 0 !important;
    width: 100% !important;
    flex: 1 1 100% !important;
    box-sizing: border-box;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .ch_name {
    padding-left: calc(var(--paper-avatar-pad-x, 12px) + var(--paper-avatar-w, var(--paper-avatar-size, 44px)) + 12px) !important;
    padding-right: var(--paper-pad-x, 14px) !important;
    min-height: calc(var(--paper-avatar-h, var(--paper-avatar-size, 44px)) + 2px) !important;
    margin-bottom: 8px;
    align-items: center;
    flex-wrap: wrap;
    box-sizing: border-box;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_text {
    padding-left: var(--paper-pad-x, 14px) !important;
    padding-right: var(--paper-pad-x, 14px) !important;
    margin-top: 0;
    box-sizing: border-box;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_reasoning_details,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_tool_calls,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_media_wrapper,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_file_wrapper,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_bias {
    margin-top: 0;
    margin-left: var(--paper-pad-x, 14px);
    margin-right: var(--paper-pad-x, 14px);
  }

  body.hideChatAvatars #chat > .mes:not(.smallSysMes),
  body.hide_chat_avatars #chat > .mes:not(.smallSysMes),
  body.documentstyle #chat > .mes:not(.smallSysMes) {
    padding: var(--paper-mes-pad-y, 14px) var(--paper-pad-x, 14px);
  }

  body.hideChatAvatars #chat > .mes > .mes_block,
  body.hide_chat_avatars #chat > .mes > .mes_block,
  body.documentstyle #chat > .mes > .mes_block,
  body.hideChatAvatars #chat > .mes > .mes_block > .ch_name,
  body.hide_chat_avatars #chat > .mes > .mes_block > .ch_name,
  body.documentstyle #chat > .mes > .mes_block > .ch_name,
  body.hideChatAvatars #chat > .mes > .mes_block > .mes_text,
  body.hide_chat_avatars #chat > .mes > .mes_block > .mes_text,
  body.documentstyle #chat > .mes > .mes_block > .mes_text {
    padding-left: 0 !important;
    padding-right: 0 !important;
  }

  body.hideChatAvatars #chat > .mes > .mes_block > .mes_reasoning_details,
  body.hide_chat_avatars #chat > .mes > .mes_block > .mes_reasoning_details,
  body.documentstyle #chat > .mes > .mes_block > .mes_reasoning_details,
  body.hideChatAvatars #chat > .mes > .mes_block > .mes_tool_calls,
  body.hide_chat_avatars #chat > .mes > .mes_block > .mes_tool_calls,
  body.documentstyle #chat > .mes > .mes_block > .mes_tool_calls,
  body.hideChatAvatars #chat > .mes > .mes_block > .mes_media_wrapper,
  body.hide_chat_avatars #chat > .mes > .mes_block > .mes_media_wrapper,
  body.documentstyle #chat > .mes > .mes_block > .mes_media_wrapper,
  body.hideChatAvatars #chat > .mes > .mes_block > .mes_file_wrapper,
  body.hide_chat_avatars #chat > .mes > .mes_block > .mes_file_wrapper,
  body.documentstyle #chat > .mes > .mes_block > .mes_file_wrapper,
  body.hideChatAvatars #chat > .mes > .mes_block > .mes_bias,
  body.hide_chat_avatars #chat > .mes > .mes_block > .mes_bias,
  body.documentstyle #chat > .mes > .mes_block > .mes_bias {
    margin-left: 0;
    margin-right: 0;
  }

  #chat > .mes.last_mes.swipes_visible > .mes_block,
  #chat > .mes.last_mes:has(.swipeRightBlock) > .mes_block {
    padding-bottom: 26px;
  }

  #chat > .mes.last_mes .swipe_left {
    left: var(--paper-pad-x, 14px);
    bottom: 6px;
  }

  #chat > .mes.last_mes .swipeRightBlock {
    right: var(--paper-pad-x, 14px);
    bottom: 6px;
    flex-direction: row;
    align-items: center;
    gap: 4px;
  }
}`);
  } else {
    // 5. 关闭全宽时采用方案 A：手机端左上角浮动环绕 + 独立头像左边距/正文留白
    chunks.push(`
@media screen and (max-width: 1000px) {
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) {
    display: flow-root !important;
    position: relative !important;
    padding: var(--paper-mes-pad-y, 14px) var(--paper-pad-x, 14px) !important;
    gap: 0 !important;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) .mesAvatarWrapper {
    position: static !important;
    top: auto !important;
    left: auto !important;
    float: left !important;
    width: var(--paper-avatar-w, var(--paper-avatar-size, 44px)) !important;
    margin-top: 0 !important;
    margin-left: calc(var(--paper-avatar-pad-x, 12px) - var(--paper-pad-x, 14px)) !important;
    margin-right: 12px !important;
    margin-bottom: 6px !important;
    padding-bottom: 0 !important;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block {
    display: block !important;
    width: auto !important;
    min-width: 0 !important;
    padding-left: 0 !important;
    padding-right: 0 !important;
    margin-left: 0 !important;
    overflow: visible !important;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .ch_name {
    width: auto !important;
    min-width: 0 !important;
    padding-left: 0 !important;
    padding-right: 0 !important;
    min-height: 0 !important;
    margin-bottom: 4px;
    flex-wrap: wrap;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .ch_name > .mes_header_info {
    min-width: 0;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_text {
    display: block !important;
    overflow: visible !important;
    padding-left: 0 !important;
    padding-right: 0 !important;
    margin-left: 0 !important;
    margin-right: 0 !important;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block .mes_reasoning,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block .mes_text blockquote {
    display: flow-root;
  }

  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_reasoning_details,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_tool_calls,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_media_wrapper,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_file_wrapper,
  body:not(.hideChatAvatars):not(.hide_chat_avatars):not(.documentstyle) #chat > .mes:not(.smallSysMes) > .mes_block > .mes_bias {
    margin-left: 0;
    margin-right: 0;
  }

  body.hideChatAvatars #chat > .mes > .mes_block,
  body.hide_chat_avatars #chat > .mes > .mes_block,
  body.documentstyle #chat > .mes > .mes_block,
  body.hideChatAvatars #chat > .mes > .mes_block > .ch_name,
  body.hide_chat_avatars #chat > .mes > .mes_block > .ch_name,
  body.documentstyle #chat > .mes > .mes_block > .ch_name,
  body.hideChatAvatars #chat > .mes > .mes_block > .mes_text,
  body.hide_chat_avatars #chat > .mes > .mes_block > .mes_text,
  body.documentstyle #chat > .mes > .mes_block > .mes_text {
    padding-left: 0 !important;
    padding-right: 0 !important;
  }

  #chat > .mes.last_mes.swipes_visible > .mes_block,
  #chat > .mes.last_mes:has(.swipeRightBlock) > .mes_block {
    padding-bottom: 26px;
  }

  #chat > .mes.last_mes .swipe_left {
    left: var(--paper-pad-x, 14px);
    bottom: 6px;
  }

  #chat > .mes.last_mes .swipeRightBlock {
    right: var(--paper-pad-x, 14px);
    bottom: 6px;
    flex-direction: row;
    align-items: center;
    gap: 4px;
  }
}`);
  }

  // 6. 纸面色温预设（非 theme 时提供温和暖浅纸底与墨色覆盖）
  if (tokens) {
    chunks.push(`
html,
body,
#bg1,
#sheld,
#chat {
  background-color: ${tokens.canvas} !important;
  background-image: none !important;
  color: ${tokens.ink};
  color-scheme: only light;
  text-shadow: none !important;
}

#chat > .mes {
  background-color: ${tokens.botBand};
  color: ${tokens.ink};
  border-bottom-color: ${tokens.border};
}

#chat > .mes[is_user="true"] {
  background-color: ${tokens.userBand};
}

#chat .mes_text {
  color: ${tokens.ink};
}

#chat .mes_text q {
  color: ${tokens.quote};
}

#chat .mes_text i,
#chat .mes_text em,
#chat .mes_reasoning i,
#chat .mes_reasoning em {
  color: ${tokens.muted};
}

#chat .mes_text a,
#chat .mes_text u {
  color: ${tokens.accent};
}

#chat .mes_reasoning_header,
#chat .mes_reasoning {
  background-color: ${tokens.reasoningBg};
  color: ${tokens.ink};
  border-color: ${tokens.border};
}`);
  }

  return chunks.join('\n').trim();
}
