/**
 * Background theme registry — 400+ color palettes applied as CSS variables at runtime.
 */

const THEME_CSS_VAR_KEYS = [
  "bgPrimary",
  "bgSecondary",
  "bgBoard",
  "borderColor",
  "textPrimary",
  "textMuted",
  "snakeColor",
  "snakeMid",
  "snakeDark",
  "snakeHead",
  "snakeGlow",
  "snakeScale",
  "foodColor",
  "foodGlow",
  "accent",
  "accentSoft",
  "uiHoverBorder",
  "uiHoverBg",
  "uiActiveBg",
  "uiAccentBg",
  "uiAccentHoverBg",
  "overlayBg",
  "titleColor",
  "titleShadow",
  "pageBg",
  "boardFrameBg",
  "boardFrameBorder",
  "boardFrameShadow",
  "boardGridBg",
  "boardGridInsetShadow",
  "cellBg",
  "cellBgAlt",
  "obstacleBg",
  "obstacleBorder",
  "panelHoverBg",
  "btnRestartHover",
  "speedActiveColor",
  "speedActiveBg",
  "categoryActiveBg",
  "categoryActiveColor",
  "levelCurrentColor",
  "levelCurrentBg",
  "levelCurrentBorder",
];

const THEME_HUE_NAMES = [
  [10, "Red"],
  [25, "Vermillion"],
  [38, "Orange"],
  [50, "Amber"],
  [62, "Gold"],
  [75, "Yellow"],
  [90, "Chartreuse"],
  [105, "Lime"],
  [130, "Green"],
  [155, "Emerald"],
  [175, "Teal"],
  [195, "Cyan"],
  [215, "Sky"],
  [235, "Blue"],
  [255, "Indigo"],
  [275, "Violet"],
  [295, "Purple"],
  [315, "Magenta"],
  [335, "Rose"],
  [360, "Crimson"],
];

const MOOD_PRESETS = [
  { id: "dark", label: "Dark", category: "Dark", sat: 44, light: 13, mood: "flat", accentLight: 54 },
  { id: "neon", label: "Neon", category: "Neon", sat: 98, light: 15, mood: "neon", accentLight: 62 },
  { id: "pastel", label: "Pastel", category: "Pastel", sat: 36, light: 25, mood: "flat", accentLight: 74 },
  { id: "muted", label: "Muted", category: "Muted", sat: 20, light: 19, mood: "flat", accentLight: 58 },
  { id: "deep", label: "Deep", category: "Dark", sat: 74, light: 10, mood: "flat", accentLight: 50 },
  { id: "vivid", label: "Vivid", category: "Vivid", sat: 86, light: 19, mood: "flat", accentLight: 56 },
  { id: "earth", label: "Earth", category: "Earth", sat: 30, light: 17, mood: "nature", accentLight: 46 },
  { id: "cosmic", label: "Cosmic", category: "Cosmic", sat: 52, light: 12, mood: "cosmic", accentLight: 64 },
];

let UI_THEMES = {};
let THEME_ORDER = [];
let THEME_CATEGORIES = ["All"];

function hslToHex(h, s, l) {
  const sat = s / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = light - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

function rgbaHex(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function cssKey(camelKey) {
  return `--${camelKey.replace(/([A-Z])/g, "-$1").toLowerCase()}`;
}

function themeHueName(h) {
  const entry = THEME_HUE_NAMES.find(([max]) => h <= max);
  return entry ? entry[1] : "Color";
}

function createTheme({ id, name, category, description, mood, preview, vars }) {
  return { id, name, category, description, mood: mood || "flat", preview, vars };
}

function varsToCss(vars) {
  const css = {};
  THEME_CSS_VAR_KEYS.forEach((key) => {
    css[cssKey(key)] = vars[key];
  });
  return css;
}

function buildThemePalette(hue, preset) {
  const h = hue;
  const s = preset.sat;
  const base = preset.light;
  const accentLight = preset.accentLight;

  const bgPrimary = hslToHex(h, clamp(s * 0.35, 8, 80), clamp(base * 0.55, 4, 22));
  const bgSecondary = hslToHex(h, clamp(s * 0.45, 10, 85), clamp(base * 0.85, 8, 32));
  const bgBoard = hslToHex(h, clamp(s * 0.4, 8, 80), clamp(base * 0.72, 6, 28));
  const borderColor = hslToHex(h, clamp(s * 0.38, 8, 75), clamp(base * 1.15, 10, 38));
  const textPrimary = hslToHex(h, clamp(s * 0.12, 4, 30), 92);
  const textMuted = hslToHex(h, clamp(s * 0.22, 6, 40), 68);
  const accent = hslToHex(h, clamp(s + 12, 20, 100), accentLight);
  const accentSoft = hslToHex(h, clamp(s * 0.55, 10, 70), clamp(accentLight + 22, 55, 88));

  const snakeColor = hslToHex((h + 95) % 360, 72, 52);
  const snakeMid = hslToHex((h + 95) % 360, 68, 62);
  const snakeDark = hslToHex((h + 95) % 360, 70, 34);
  const snakeHead = hslToHex((h + 95) % 360, 74, 46);
  const snakeScale = hslToHex((h + 95) % 360, 65, 26);

  const foodColor = hslToHex((h + 200) % 360, 82, 56);
  const uiHoverBorder = hslToHex(h, clamp(s * 0.42, 8, 75), clamp(base * 1.25, 12, 42));
  const uiHoverBg = hslToHex(h, clamp(s * 0.38, 8, 70), clamp(base * 0.95, 8, 34));
  const uiActiveBg = hslToHex(h, clamp(s * 0.4, 8, 72), clamp(base * 1.05, 10, 36));
  const uiAccentBg = hslToHex(h, clamp(s * 0.65, 15, 90), clamp(accentLight * 0.55, 12, 38));
  const uiAccentHoverBg = hslToHex(h, clamp(s * 0.75, 18, 95), clamp(accentLight * 0.65, 14, 44));

  const cellBase = hslToHex(h, clamp(s * 0.42, 8, 75), clamp(base * 0.78, 6, 30));
  const cellAlt = hslToHex(h, clamp(s * 0.46, 10, 78), clamp(base * 0.88, 8, 34));
  const obstacleMid = hslToHex(h, clamp(s * 0.18, 4, 35), clamp(base * 1.35, 14, 48));
  const obstacleDark = hslToHex(h, clamp(s * 0.15, 4, 30), clamp(base * 1.05, 10, 38));

  let pageBg = `radial-gradient(ellipse at top, ${bgSecondary} 0%, ${bgPrimary} 60%)`;
  let boardFrameBg = bgSecondary;
  let boardFrameBorder = borderColor;
  let boardFrameShadow = `0 8px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.04)`;
  let boardGridInsetShadow = "none";
  let titleShadow = "none";

  if (preset.mood === "nature") {
    pageBg = [
      `radial-gradient(ellipse 90% 55% at 50% -15%, ${rgbaHex(accent, 0.35)} 0%, transparent 58%)`,
      `radial-gradient(ellipse 55% 45% at 8% 88%, ${rgbaHex(bgSecondary, 0.65)} 0%, transparent 52%)`,
      `radial-gradient(ellipse 50% 40% at 92% 78%, ${rgbaHex(bgPrimary, 0.55)} 0%, transparent 48%)`,
      `linear-gradient(168deg, ${bgPrimary} 0%, ${bgSecondary} 45%, ${bgBoard} 100%)`,
    ].join(", ");
    boardFrameBg = `linear-gradient(165deg, ${obstacleMid} 0%, ${obstacleDark} 100%)`;
    boardFrameBorder = hslToHex(h, clamp(s * 0.25, 6, 40), clamp(base * 1.5, 16, 42));
    boardFrameShadow = `0 8px 32px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06), inset 0 0 24px ${rgbaHex(bgPrimary, 0.35)}`;
    boardGridInsetShadow = "inset 0 0 20px rgba(0, 0, 0, 0.25)";
    titleShadow = `0 2px 12px ${rgbaHex(snakeColor, 0.25)}`;
  } else if (preset.mood === "cosmic") {
    pageBg = [
      `radial-gradient(ellipse 70% 50% at 20% 10%, ${rgbaHex(accent, 0.28)} 0%, transparent 55%)`,
      `radial-gradient(ellipse 60% 45% at 85% 75%, ${rgbaHex(hslToHex((h + 60) % 360, 70, 45), 0.22)} 0%, transparent 50%)`,
      `linear-gradient(165deg, ${bgPrimary} 0%, ${bgSecondary} 55%, ${bgPrimary} 100%)`,
    ].join(", ");
    titleShadow = `0 2px 16px ${rgbaHex(accent, 0.35)}`;
  } else if (preset.mood === "neon") {
    pageBg = [
      `radial-gradient(ellipse 80% 45% at 50% 0%, ${rgbaHex(accent, 0.32)} 0%, transparent 60%)`,
      `linear-gradient(180deg, ${bgPrimary} 0%, ${bgSecondary} 100%)`,
    ].join(", ");
    titleShadow = `0 0 18px ${rgbaHex(accent, 0.45)}`;
    boardGridInsetShadow = `inset 0 0 24px ${rgbaHex(accent, 0.12)}`;
  }

  return {
    bgPrimary,
    bgSecondary,
    bgBoard,
    borderColor,
    textPrimary,
    textMuted,
    snakeColor,
    snakeMid,
    snakeDark,
    snakeHead,
    snakeGlow: rgbaHex(snakeMid, 0.55),
    snakeScale,
    foodColor,
    foodGlow: rgbaHex(foodColor, 0.45),
    accent,
    accentSoft,
    uiHoverBorder,
    uiHoverBg,
    uiActiveBg,
    uiAccentBg,
    uiAccentHoverBg,
    overlayBg: rgbaHex(bgPrimary, 0.82),
    titleColor: preset.mood === "nature" ? accentSoft : textPrimary,
    titleShadow,
    pageBg,
    boardFrameBg,
    boardFrameBorder,
    boardFrameShadow,
    boardGridBg: hslToHex(h, clamp(s * 0.35, 8, 70), clamp(base * 0.65, 6, 26)),
    boardGridInsetShadow,
    cellBg:
      preset.mood === "nature"
        ? `linear-gradient(145deg, ${cellAlt} 0%, ${cellBase} 45%, ${bgBoard} 100%)`
        : cellBase,
    cellBgAlt:
      preset.mood === "nature"
        ? `linear-gradient(145deg, ${cellAlt} 0%, ${cellBase} 45%, ${bgBoard} 100%)`
        : cellAlt,
    obstacleBg: `linear-gradient(145deg, ${obstacleMid} 0%, ${obstacleDark} 50%, ${borderColor} 100%)`,
    obstacleBorder: hslToHex(h, clamp(s * 0.15, 4, 30), clamp(base * 0.95, 8, 32)),
    panelHoverBg: uiHoverBg,
    btnRestartHover: hslToHex(h, clamp(s + 8, 20, 100), clamp(accentLight + 4, 40, 70)),
    speedActiveColor: snakeMid,
    speedActiveBg: rgbaHex(snakeColor, 0.12),
    categoryActiveBg: uiAccentBg,
    categoryActiveColor: accentSoft,
    levelCurrentColor: accentSoft,
    levelCurrentBg: rgbaHex(accent, 0.15),
    levelCurrentBorder: rgbaHex(accent, 0.35),
  };
}

function buildNamedThemes() {
  const defaultVars = {
    bgPrimary: "#0f1419",
    bgSecondary: "#1a2332",
    bgBoard: "#121a24",
    borderColor: "#2d3a4f",
    textPrimary: "#e8edf4",
    textMuted: "#8b9cb3",
    snakeColor: "#22c55e",
    snakeMid: "#4ade80",
    snakeDark: "#15803d",
    snakeHead: "#16a34a",
    snakeGlow: "rgba(74, 222, 128, 0.55)",
    snakeScale: "#14532d",
    foodColor: "#3b82f6",
    foodGlow: "rgba(59, 130, 246, 0.45)",
    accent: "#3b82f6",
    accentSoft: "#93c5fd",
    uiHoverBorder: "#3d4f6a",
    uiHoverBg: "#243044",
    uiActiveBg: "#334155",
    uiAccentBg: "#1e3a5f",
    uiAccentHoverBg: "#1e40af",
    overlayBg: "rgba(15, 20, 25, 0.82)",
    titleColor: "#e8edf4",
    titleShadow: "none",
    pageBg: "radial-gradient(ellipse at top, #1a2332 0%, #0f1419 60%)",
    boardFrameBg: "#1a2332",
    boardFrameBorder: "#2d3a4f",
    boardFrameShadow: "0 8px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.04)",
    boardGridBg: "#2d3a4f",
    boardGridInsetShadow: "none",
    cellBg: "#121a24",
    cellBgAlt: "#121a24",
    obstacleBg: "linear-gradient(145deg, #94a3b8 0%, #64748b 50%, #475569 100%)",
    obstacleBorder: "#334155",
    panelHoverBg: "#1a2332",
    btnRestartHover: "#2563eb",
    speedActiveColor: "#22c55e",
    speedActiveBg: "rgba(34, 197, 94, 0.12)",
    categoryActiveBg: "#1e3a5f",
    categoryActiveColor: "#93c5fd",
    levelCurrentColor: "#93c5fd",
    levelCurrentBg: "rgba(59, 130, 246, 0.15)",
    levelCurrentBorder: "rgba(59, 130, 246, 0.35)",
  };

  const forestVars = {
    bgPrimary: "#0a1410",
    bgSecondary: "#1a2e22",
    bgBoard: "#2a4530",
    borderColor: "#3f5c42",
    textPrimary: "#e8f2e6",
    textMuted: "#9db89a",
    snakeColor: "#4ade80",
    snakeMid: "#86efac",
    snakeDark: "#166534",
    snakeHead: "#22c55e",
    snakeGlow: "rgba(74, 222, 128, 0.55)",
    snakeScale: "#14532d",
    foodColor: "#3b82f6",
    foodGlow: "rgba(59, 130, 246, 0.45)",
    accent: "#84cc16",
    accentSoft: "#bef264",
    uiHoverBorder: "#3d5c40",
    uiHoverBg: "#243d2c",
    uiActiveBg: "#2d4a35",
    uiAccentBg: "#2d4a1f",
    uiAccentHoverBg: "#3f6212",
    overlayBg: "rgba(10, 22, 14, 0.82)",
    titleColor: "#d9f99d",
    titleShadow: "0 2px 12px rgba(34, 197, 94, 0.25)",
    pageBg:
      "radial-gradient(ellipse 90% 55% at 50% -15%, rgba(74, 124, 89, 0.55) 0%, transparent 58%), radial-gradient(ellipse 55% 45% at 8% 88%, rgba(45, 80, 52, 0.45) 0%, transparent 52%), radial-gradient(ellipse 50% 40% at 92% 78%, rgba(38, 68, 48, 0.4) 0%, transparent 48%), linear-gradient(168deg, #071009 0%, #0f1f16 38%, #1a2e22 72%, #0a1410 100%)",
    boardFrameBg: "linear-gradient(165deg, #3d2b1a 0%, #261a10 100%)",
    boardFrameBorder: "#5c4030",
    boardFrameShadow:
      "0 8px 32px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06), inset 0 0 24px rgba(20, 40, 25, 0.35)",
    boardGridBg: "#1e3324",
    boardGridInsetShadow: "inset 0 0 20px rgba(0, 0, 0, 0.25)",
    cellBg: "linear-gradient(145deg, #355a3c 0%, #2a4530 45%, #243d28 100%)",
    cellBgAlt: "linear-gradient(145deg, #3a6040 0%, #2d4a32 45%, #27412c 100%)",
    obstacleBg: "linear-gradient(145deg, #6b6358 0%, #524a42 50%, #3d3832 100%)",
    obstacleBorder: "#3f3a34",
    panelHoverBg: "#243d2c",
    btnRestartHover: "#65a30d",
    speedActiveColor: "#bef264",
    speedActiveBg: "rgba(74, 222, 128, 0.15)",
    categoryActiveBg: "#2d4a1f",
    categoryActiveColor: "#bef264",
    levelCurrentColor: "#bef264",
    levelCurrentBg: "rgba(132, 204, 22, 0.18)",
    levelCurrentBorder: "rgba(132, 204, 22, 0.4)",
  };

  const iconic = [
    { id: "default", name: "Default", category: "Classic", desc: "Original dark blue UI", mood: "flat", vars: defaultVars, preview: "linear-gradient(135deg, #1a2332, #3b82f6)" },
    { id: "forest", name: "Forest", category: "Nature", desc: "Woodland greens & moss", mood: "nature", vars: forestVars, preview: "linear-gradient(135deg, #1a2e22, #84cc16)" },
    { id: "midnight", name: "Midnight", category: "Dark", desc: "Deep indigo night", mood: "cosmic", hue: 240, preset: MOOD_PRESETS[0] },
    { id: "ocean", name: "Ocean Depths", category: "Ocean", desc: "Abyssal blue waters", mood: "cosmic", hue: 205, preset: MOOD_PRESETS[4] },
    { id: "sunset", name: "Sunset", category: "Warm", desc: "Golden hour blaze", mood: "neon", hue: 18, preset: MOOD_PRESETS[5] },
    { id: "lava", name: "Lava", category: "Fire", desc: "Molten magma glow", mood: "neon", hue: 8, preset: MOOD_PRESETS[5] },
    { id: "glacier", name: "Glacier", category: "Cool", desc: "Frozen arctic ice", mood: "flat", hue: 200, preset: MOOD_PRESETS[2] },
    { id: "matrix", name: "Matrix", category: "Neon", desc: "Digital green code rain", mood: "neon", hue: 120, preset: MOOD_PRESETS[1] },
    { id: "cyberpunk", name: "Cyberpunk", category: "Neon", desc: "Neon city magenta", mood: "neon", hue: 300, preset: MOOD_PRESETS[1] },
    { id: "lavender-dream", name: "Lavender Dream", category: "Pastel", desc: "Soft purple haze", mood: "flat", hue: 275, preset: MOOD_PRESETS[2] },
    { id: "cherry-blossom", name: "Cherry Blossom", category: "Pastel", desc: "Spring pink petals", mood: "flat", hue: 340, preset: MOOD_PRESETS[2] },
    { id: "desert-dusk", name: "Desert Dusk", category: "Earth", desc: "Sand and terracotta", mood: "nature", hue: 32, preset: MOOD_PRESETS[6] },
    { id: "aurora", name: "Aurora", category: "Cosmic", desc: "Northern lights shimmer", mood: "cosmic", hue: 165, preset: MOOD_PRESETS[7] },
    { id: "nebula", name: "Nebula", category: "Cosmic", desc: "Cosmic pink cloud", mood: "cosmic", hue: 310, preset: MOOD_PRESETS[7] },
    { id: "ruby-night", name: "Ruby Night", category: "Gem", desc: "Deep red gemstone", mood: "flat", hue: 350, preset: MOOD_PRESETS[4] },
    { id: "sapphire-hall", name: "Sapphire Hall", category: "Gem", desc: "Royal blue chamber", mood: "flat", hue: 225, preset: MOOD_PRESETS[4] },
    { id: "emerald-grove", name: "Emerald Grove", category: "Gem", desc: "Jewel green sanctuary", mood: "nature", hue: 145, preset: MOOD_PRESETS[6] },
    { id: "amethyst-cave", name: "Amethyst Cave", category: "Gem", desc: "Purple crystal cavern", mood: "cosmic", hue: 285, preset: MOOD_PRESETS[7] },
    { id: "charcoal", name: "Charcoal", category: "Muted", desc: "Smoky neutral grey", mood: "flat", hue: 220, preset: MOOD_PRESETS[3] },
    { id: "copper-forge", name: "Copper Forge", category: "Warm", desc: "Burnished metal heat", mood: "flat", hue: 22, preset: MOOD_PRESETS[0] },
    { id: "mint-fresh", name: "Mint Fresh", category: "Cool", desc: "Cool mint breeze", mood: "flat", hue: 155, preset: MOOD_PRESETS[2] },
    { id: "toxic-waste", name: "Toxic Waste", category: "Neon", desc: "Radioactive lime glow", mood: "neon", hue: 95, preset: MOOD_PRESETS[1] },
    { id: "blood-moon", name: "Blood Moon", category: "Dark", desc: "Crimson eclipse sky", mood: "cosmic", hue: 0, preset: MOOD_PRESETS[4] },
    { id: "golden-hour", name: "Golden Hour", category: "Warm", desc: "Warm amber light", mood: "flat", hue: 42, preset: MOOD_PRESETS[5] },
    { id: "twilight", name: "Twilight", category: "Cool", desc: "Blue hour calm", mood: "flat", hue: 255, preset: MOOD_PRESETS[0] },
    { id: "mocha", name: "Mocha", category: "Earth", desc: "Rich coffee brown", mood: "flat", hue: 25, preset: MOOD_PRESETS[6] },
    { id: "slate-storm", name: "Slate Storm", category: "Muted", desc: "Overcast grey sky", mood: "flat", hue: 215, preset: MOOD_PRESETS[3] },
    { id: "cotton-candy", name: "Cotton Candy", category: "Pastel", desc: "Fairground pink & blue", mood: "flat", hue: 310, preset: MOOD_PRESETS[2] },
    { id: "electric-blue", name: "Electric Blue", category: "Neon", desc: "Lightning strike blue", mood: "neon", hue: 200, preset: MOOD_PRESETS[1] },
    { id: "volcanic-ash", name: "Volcanic Ash", category: "Dark", desc: "Dark volcanic rock", mood: "flat", hue: 5, preset: MOOD_PRESETS[4] },
    { id: "jade-temple", name: "Jade Temple", category: "Nature", desc: "Ancient jade stone", mood: "nature", hue: 158, preset: MOOD_PRESETS[6] },
    { id: "coral-reef", name: "Coral Reef", category: "Ocean", desc: "Tropical reef pink", mood: "flat", hue: 8, preset: MOOD_PRESETS[5] },
    { id: "deep-space", name: "Deep Space", category: "Cosmic", desc: "Void between stars", mood: "cosmic", hue: 265, preset: MOOD_PRESETS[0] },
    { id: "honeycomb", name: "Honeycomb", category: "Warm", desc: "Golden honey warmth", mood: "flat", hue: 48, preset: MOOD_PRESETS[5] },
    { id: "frozen-lake", name: "Frozen Lake", category: "Cool", desc: "Pale ice surface", mood: "flat", hue: 195, preset: MOOD_PRESETS[2] },
    { id: "grape-soda", name: "Grape Soda", category: "Vivid", desc: "Bold purple pop", mood: "neon", hue: 280, preset: MOOD_PRESETS[5] },
    { id: "military-olive", name: "Military Olive", category: "Earth", desc: "Camo field green", mood: "nature", hue: 95, preset: MOOD_PRESETS[6] },
    { id: "rose-gold", name: "Rose Gold", category: "Warm", desc: "Blush metallic rose", mood: "flat", hue: 350, preset: MOOD_PRESETS[2] },
    { id: "steel-mill", name: "Steel Mill", category: "Muted", desc: "Industrial steel grey", mood: "flat", hue: 210, preset: MOOD_PRESETS[3] },
    { id: "peacock", name: "Peacock", category: "Vivid", desc: "Iridescent teal plumage", mood: "flat", hue: 175, preset: MOOD_PRESETS[5] },
  ];

  return iconic.map((item) => {
    if (item.vars) {
      return createTheme({
        id: item.id,
        name: item.name,
        category: item.category,
        description: item.desc,
        mood: item.mood,
        preview: item.preview,
        vars: varsToCss(item.vars),
      });
    }

    const palette = buildThemePalette(item.hue, item.preset);
    return createTheme({
      id: item.id,
      name: item.name,
      category: item.category,
      description: item.desc,
      mood: item.mood || item.preset.mood,
      preview: `linear-gradient(135deg, ${palette.bgSecondary}, ${palette.accent})`,
      vars: varsToCss(palette),
    });
  });
}

function buildProceduralThemes() {
  const themes = [];
  const usedIds = new Set();

  for (let h = 0; h < 360; h += 6) {
    for (const preset of MOOD_PRESETS) {
      const id = `${preset.id}-${h}`;
      if (usedIds.has(id)) continue;
      usedIds.add(id);

      const palette = buildThemePalette(h, preset);
      themes.push(
        createTheme({
          id,
          name: `${themeHueName(h)} ${preset.label}`,
          category: preset.category,
          description: `${preset.label} ${themeHueName(h).toLowerCase()} background`,
          mood: preset.mood,
          preview: `linear-gradient(135deg, ${palette.bgSecondary}, ${palette.accent})`,
          vars: varsToCss(palette),
        })
      );
    }
  }

  return themes;
}

function buildThemeRegistry() {
  const named = buildNamedThemes();
  const namedIds = new Set(named.map((theme) => theme.id));
  const procedural = buildProceduralThemes().filter((theme) => !namedIds.has(theme.id));
  const all = [...named, ...procedural];

  UI_THEMES = Object.fromEntries(all.map((theme) => [theme.id, theme]));
  THEME_ORDER = all.map((theme) => theme.id);
  THEME_CATEGORIES = [
    "All",
    ...new Set(all.map((theme) => theme.category)).values(),
  ].sort((a, b) => (a === "All" ? -1 : a.localeCompare(b)));
}

function getTheme(themeId) {
  return UI_THEMES[themeId] ?? UI_THEMES.default ?? UI_THEMES[THEME_ORDER[0]];
}

function getAllThemes() {
  return THEME_ORDER.map((id) => UI_THEMES[id]);
}

function getThemeCount() {
  return THEME_ORDER.length;
}

function searchThemes(query, category = "All") {
  const q = query.trim().toLowerCase();
  return getAllThemes().filter((theme) => {
    const matchesCategory = category === "All" || theme.category === category;
    const matchesQuery =
      !q ||
      theme.name.toLowerCase().includes(q) ||
      theme.description.toLowerCase().includes(q) ||
      theme.category.toLowerCase().includes(q) ||
      theme.id.includes(q);
    return matchesCategory && matchesQuery;
  });
}

function applyUiThemeVars(theme) {
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.themeMood = theme.mood || "flat";

  Object.entries(theme.vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
}

function applyStoredUiTheme() {
  const stored = localStorage.getItem("snakeTheme") || "default";
  applyUiThemeVars(getTheme(stored));
}

buildThemeRegistry();
