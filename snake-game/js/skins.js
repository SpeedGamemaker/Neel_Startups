/**
 * Snake skin registry — 300+ color & texture themes.
 * Colors are applied as CSS variables on #snake-layer at runtime.
 */

const SKIN_COLOR_KEYS = [
  "plateShadow",
  "plate",
  "plateKeel",
  "plateHighlight",
  "scaleShadow",
  "scale",
  "scaleBright",
  "scaleKeel",
  "neck",
  "head",
  "headMarking",
  "headPlate",
  "brow",
  "snout",
  "stroke",
  "eye",
  "eyeStroke",
  "spot",
];

const HUE_NAMES = [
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

const TEXTURE_PRESETS = [
  { id: "classic", label: "Classic", pattern: "solid", sat: 68, light: 42, spot: "#0a0a0a" },
  { id: "neon", label: "Neon", pattern: "solid", sat: 95, light: 52, spot: "#000000" },
  { id: "pastel", label: "Pastel", pattern: "solid", sat: 42, light: 68, spot: "#374151" },
  { id: "dark", label: "Dark", pattern: "solid", sat: 55, light: 28, spot: "#000000" },
  { id: "metallic", label: "Metallic", pattern: "solid", sat: 25, light: 48, spot: "#1f2937" },
  { id: "spotted", label: "Spotted", pattern: "spots", sat: 72, light: 46, spot: "#111111" },
  { id: "striped", label: "Striped", pattern: "stripes", sat: 70, light: 44, spot: "#0f0f0f" },
];

let SNAKE_SKINS = {};
let SKIN_ORDER = [];
let SKIN_CATEGORIES = ["All"];

/** Convert HSL (0-360, 0-100, 0-100) to hex */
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

function hueName(h) {
  const entry = HUE_NAMES.find(([max]) => h <= max);
  return entry ? entry[1] : "Color";
}

function buildColorPalette(h, sat, light, spotColor) {
  return {
    plateShadow: hslToHex(h, sat, clamp(light * 0.35, 8, 95)),
    plate: hslToHex(h, sat, clamp(light * 0.85, 10, 95)),
    plateKeel: hslToHex(h, sat - 8, clamp(light * 0.65, 8, 90)),
    plateHighlight: hslToHex(h, sat - 15, clamp(light * 1.35, 15, 95)),
    scaleShadow: hslToHex(h, sat, clamp(light * 0.3, 8, 90)),
    scale: hslToHex(h, sat, clamp(light * 0.95, 10, 95)),
    scaleBright: hslToHex(h, sat - 10, clamp(light * 1.2, 12, 95)),
    scaleKeel: hslToHex(h, sat - 5, clamp(light * 0.55, 8, 90)),
    neck: hslToHex(h, sat - 5, clamp(light * 0.7, 8, 90)),
    head: hslToHex(h, sat, clamp(light * 0.9, 10, 95)),
    headMarking: hslToHex(h, clamp(sat + 10, 0, 100), clamp(light * 0.22, 5, 40)),
    headPlate: hslToHex(h, sat - 8, clamp(light * 1.05, 10, 95)),
    brow: hslToHex(h, clamp(sat + 5, 0, 100), clamp(light * 0.18, 4, 35)),
    snout: hslToHex(h, sat - 10, clamp(light * 0.75, 8, 90)),
    stroke: hslToHex(h, clamp(sat + 8, 0, 100), clamp(light * 0.2, 4, 30)),
    eye: hslToHex((h + 40) % 360, 85, 55),
    eyeStroke: hslToHex((h + 40) % 360, 70, 30),
    spot: spotColor,
  };
}

function createSkin({ id, name, category, description, hue, texture, colors, pattern, preview }) {
  const tex = texture ?? "solid";
  return {
    id,
    name,
    category,
    description,
    preview:
      preview ??
      `linear-gradient(135deg, ${colors.scaleBright}, ${colors.plateShadow})`,
    pattern: pattern ?? tex,
    hue,
    texture: tex,
    hasSpots: (pattern ?? tex) === "spots",
    hasStripes: (pattern ?? tex) === "stripes",
    colors,
  };
}

/** Hand-crafted iconic & popular skins */
function buildNamedSkins() {
  const named = [
    { id: "viper", name: "Viper", cat: "Classic", h: 130, s: 70, l: 38, tex: "classic", desc: "Classic dark green predator" },
    { id: "jaguar", name: "Jaguar", cat: "Spotted", h: 42, s: 78, l: 48, tex: "spotted", desc: "Golden rosette hunter" },
    { id: "blue-serpent", name: "Blue Serpent", cat: "Ocean", h: 220, s: 80, l: 45, tex: "classic", desc: "Deep ocean blue scales" },
    { id: "leopard", name: "Leopard", cat: "Spotted", h: 35, s: 65, l: 52, tex: "spotted", desc: "Savanna spotted coat" },
    { id: "tiger", name: "Tiger", cat: "Striped", h: 32, s: 85, l: 50, tex: "striped", desc: "Orange black stripes" },
    { id: "zebra", name: "Zebra", cat: "Striped", h: 0, s: 0, l: 88, tex: "striped", desc: "Monochrome stripe pattern" },
    { id: "cobra", name: "Cobra", cat: "Classic", h: 115, s: 75, l: 35, tex: "classic", desc: "Olive hooded serpent" },
    { id: "python", name: "Python", cat: "Earth", h: 28, s: 45, l: 40, tex: "spotted", desc: "Brown earth python" },
    { id: "coral", name: "Coral Reef", cat: "Ocean", h: 8, s: 88, l: 58, tex: "neon", desc: "Tropical coral pink" },
    { id: "lavender", name: "Lavender", cat: "Pastel", h: 275, s: 45, l: 72, tex: "pastel", desc: "Soft purple dream" },
    { id: "midnight", name: "Midnight", cat: "Dark", h: 240, s: 50, l: 18, tex: "dark", desc: "Near-black night snake" },
    { id: "sunset", name: "Sunset", cat: "Fire", h: 18, s: 92, l: 55, tex: "neon", desc: "Blazing horizon orange" },
    { id: "gold", name: "Gold", cat: "Metallic", h: 48, s: 78, l: 52, tex: "metallic", desc: "Royal golden scales" },
    { id: "silver", name: "Silver", cat: "Metallic", h: 210, s: 8, l: 72, tex: "metallic", desc: "Chrome silver shine" },
    { id: "ruby", name: "Ruby", cat: "Gem", h: 350, s: 78, l: 42, tex: "classic", desc: "Deep red gemstone" },
    { id: "emerald", name: "Emerald", cat: "Gem", h: 145, s: 75, l: 40, tex: "classic", desc: "Jewel green shine" },
    { id: "sapphire", name: "Sapphire", cat: "Gem", h: 225, s: 72, l: 42, tex: "classic", desc: "Royal blue gem" },
    { id: "amethyst", name: "Amethyst", cat: "Gem", h: 285, s: 60, l: 48, tex: "classic", desc: "Purple crystal glow" },
    { id: "toxic", name: "Toxic", cat: "Neon", h: 95, s: 100, l: 55, tex: "neon", desc: "Radioactive lime venom" },
    { id: "radioactive", name: "Radioactive", cat: "Neon", h: 75, s: 100, l: 58, tex: "neon", desc: "Glowing nuclear green" },
    { id: "cherry", name: "Cherry", cat: "Candy", h: 350, s: 85, l: 50, tex: "classic", desc: "Sweet cherry red" },
    { id: "bubblegum", name: "Bubblegum", cat: "Candy", h: 330, s: 80, l: 65, tex: "pastel", desc: "Pink candy coat" },
    { id: "mint", name: "Mint", cat: "Pastel", h: 155, s: 50, l: 70, tex: "pastel", desc: "Cool mint fresh" },
    { id: "peach", name: "Peach", cat: "Pastel", h: 22, s: 55, l: 72, tex: "pastel", desc: "Soft peach blush" },
    { id: "rose", name: "Rose", cat: "Pastel", h: 340, s: 60, l: 62, tex: "pastel", desc: "Elegant rose pink" },
    { id: "cyberpunk", name: "Cyberpunk", cat: "Neon", h: 300, s: 100, l: 55, tex: "neon", desc: "Neon city magenta" },
    { id: "matrix", name: "Matrix", cat: "Neon", h: 120, s: 100, l: 45, tex: "neon", desc: "Digital green code" },
    { id: "lava", name: "Lava", cat: "Fire", h: 12, s: 95, l: 48, tex: "classic", desc: "Molten magma flow" },
    { id: "magma", name: "Magma", cat: "Fire", h: 5, s: 90, l: 38, tex: "dark", desc: "Dark volcanic rock" },
    { id: "glacier", name: "Glacier", cat: "Ice", h: 195, s: 55, l: 75, tex: "pastel", desc: "Frozen ice blue" },
    { id: "arctic", name: "Arctic", cat: "Ice", h: 205, s: 35, l: 82, tex: "pastel", desc: "Snow white frost" },
    { id: "desert", name: "Desert", cat: "Earth", h: 38, s: 55, l: 55, tex: "classic", desc: "Sandy dune tan" },
    { id: "camo", name: "Camo", cat: "Earth", h: 95, s: 35, l: 35, tex: "spotted", desc: "Military camouflage" },
    { id: "rainbow", name: "Rainbow", cat: "Cosmic", h: 280, s: 90, l: 58, tex: "neon", desc: "Prismatic spectrum" },
    { id: "galaxy", name: "Galaxy", cat: "Cosmic", h: 265, s: 65, l: 32, tex: "spotted", desc: "Deep space purple" },
    { id: "nebula", name: "Nebula", cat: "Cosmic", h: 310, s: 80, l: 45, tex: "neon", desc: "Cosmic cloud pink" },
    { id: "void", name: "Void", cat: "Dark", h: 270, s: 40, l: 12, tex: "dark", desc: "Abyssal black purple" },
    { id: "shadow", name: "Shadow", cat: "Dark", h: 220, s: 15, l: 15, tex: "dark", desc: "Stealth black grey" },
    { id: "phantom", name: "Phantom", cat: "Dark", h: 260, s: 20, l: 22, tex: "dark", desc: "Ghostly dark violet" },
    { id: "copper", name: "Copper", cat: "Metallic", h: 22, s: 70, l: 42, tex: "metallic", desc: "Burnished copper metal" },
    { id: "bronze", name: "Bronze", cat: "Metallic", h: 30, s: 55, l: 38, tex: "metallic", desc: "Ancient bronze armor" },
    { id: "platinum", name: "Platinum", cat: "Metallic", h: 220, s: 5, l: 78, tex: "metallic", desc: "Platinum white metal" },
    { id: "steel", name: "Steel", cat: "Metallic", h: 215, s: 12, l: 55, tex: "metallic", desc: "Industrial steel grey" },
    { id: "moss", name: "Moss", cat: "Forest", h: 100, s: 40, l: 38, tex: "classic", desc: "Forest floor moss" },
    { id: "pine", name: "Pine", cat: "Forest", h: 140, s: 55, l: 32, tex: "dark", desc: "Deep pine green" },
    { id: "bamboo", name: "Bamboo", cat: "Forest", h: 85, s: 60, l: 48, tex: "striped", desc: "Green bamboo stripe" },
    { id: "ocean", name: "Ocean", cat: "Ocean", h: 200, s: 75, l: 42, tex: "classic", desc: "Deep sea blue" },
    { id: "lagoon", name: "Lagoon", cat: "Ocean", h: 175, s: 70, l: 48, tex: "classic", desc: "Turquoise lagoon" },
    { id: "kraken", name: "Kraken", cat: "Ocean", h: 230, s: 60, l: 25, tex: "spotted", desc: "Abyssal sea monster" },
    { id: "sandstorm", name: "Sandstorm", cat: "Earth", h: 45, s: 50, l: 62, tex: "striped", desc: "Wind-swept desert" },
    { id: "clay", name: "Clay", cat: "Earth", h: 18, s: 40, l: 45, tex: "classic", desc: "Terracotta clay" },
    { id: "slate", name: "Slate", cat: "Earth", h: 215, s: 18, l: 38, tex: "dark", desc: "Grey slate stone" },
    { id: "infrared", name: "Infrared", cat: "Neon", h: 0, s: 100, l: 50, tex: "neon", desc: "Heat vision red" },
    { id: "ultraviolet", name: "Ultraviolet", cat: "Neon", h: 290, s: 100, l: 48, tex: "neon", desc: "UV blacklight purple" },
    { id: "electric", name: "Electric", cat: "Neon", h: 200, s: 100, l: 58, tex: "neon", desc: "Lightning bolt blue" },
    { id: "volt", name: "Volt", cat: "Neon", h: 65, s: 100, l: 55, tex: "neon", desc: "High voltage yellow" },
    { id: "dalmatian", name: "Dalmatian", cat: "Spotted", h: 0, s: 0, l: 90, tex: "spotted", desc: "White with black spots" },
    { id: "cheetah", name: "Cheetah", cat: "Spotted", h: 48, s: 75, l: 58, tex: "spotted", desc: "Fast golden spots" },
    { id: "anaconda", name: "Anaconda", cat: "Classic", h: 155, s: 50, l: 28, tex: "dark", desc: "Amazon river giant" },
    { id: "rattlesnake", name: "Rattlesnake", cat: "Striped", h: 55, s: 45, l: 42, tex: "striped", desc: "Desert diamondback" },
    { id: "mamba", name: "Black Mamba", cat: "Dark", h: 140, s: 25, l: 18, tex: "dark", desc: "Lethal black scales" },
    { id: "king-cobra", name: "King Cobra", cat: "Classic", h: 55, s: 70, l: 40, tex: "classic", desc: "Regal olive gold" },
    { id: "sea-serpent", name: "Sea Serpent", cat: "Ocean", h: 185, s: 80, l: 38, tex: "striped", desc: "Legendary sea beast" },
    { id: "frostbite", name: "Frostbite", cat: "Ice", h: 200, s: 65, l: 68, tex: "neon", desc: "Icy cold burn" },
    { id: "bloodmoon", name: "Blood Moon", cat: "Fire", h: 0, s: 85, l: 32, tex: "dark", desc: "Crimson eclipse red" },
    { id: "honey", name: "Honey", cat: "Candy", h: 42, s: 80, l: 55, tex: "classic", desc: "Golden honey drip" },
    { id: "grape", name: "Grape", cat: "Candy", h: 280, s: 55, l: 42, tex: "classic", desc: "Rich grape purple" },
    { id: "watermelon", name: "Watermelon", cat: "Candy", h: 350, s: 75, l: 52, tex: "striped", desc: "Summer fruit stripe" },
    { id: "cotton-candy", name: "Cotton Candy", cat: "Candy", h: 310, s: 70, l: 75, tex: "pastel", desc: "Fairground pink blue" },
    { id: "aurora", name: "Aurora", cat: "Cosmic", h: 165, s: 85, l: 52, tex: "neon", desc: "Northern lights teal" },
    { id: "supernova", name: "Supernova", cat: "Cosmic", h: 45, s: 100, l: 60, tex: "neon", desc: "Explosive star gold" },
    { id: "eclipse", name: "Eclipse", cat: "Cosmic", h: 260, s: 30, l: 15, tex: "dark", desc: "Solar eclipse dark" },
    { id: "mocha", name: "Mocha", cat: "Earth", h: 25, s: 35, l: 32, tex: "classic", desc: "Coffee brown rich" },
    { id: "ivory", name: "Ivory", cat: "Pastel", h: 45, s: 15, l: 88, tex: "pastel", desc: "Cream ivory white" },
    { id: "charcoal", name: "Charcoal", cat: "Dark", h: 220, s: 8, l: 22, tex: "dark", desc: "Smoky charcoal grey" },
  ];

  return named.map((item) => {
    const preset = TEXTURE_PRESETS.find((t) => t.id === item.tex) ?? TEXTURE_PRESETS[0];
    const colors = buildColorPalette(item.h, item.s, item.l, preset.spot);
    if (item.id === "zebra" || item.id === "dalmatian") {
      colors.scale = colors.scaleBright = "#f5f5f4";
      colors.plate = "#e7e5e4";
      colors.head = "#d6d3d1";
      colors.spot = "#1c1917";
    }
    return createSkin({
      id: item.id,
      name: item.name,
      category: item.cat,
      description: item.desc,
      hue: item.h,
      texture: preset.id,
      pattern: preset.pattern,
      colors,
    });
  });
}

/** Generate hundreds of procedural hue × texture combinations */
function buildProceduralSkins() {
  const skins = [];
  const usedIds = new Set();

  for (let h = 0; h < 360; h += 10) {
    for (const preset of TEXTURE_PRESETS) {
      const id = `${preset.id}-${h}`;
      if (usedIds.has(id)) continue;
      usedIds.add(id);

      const name = `${hueName(h)} ${preset.label}`;
      const category =
        preset.id === "spotted"
          ? "Spotted"
          : preset.id === "striped"
            ? "Striped"
            : preset.id === "neon"
              ? "Neon"
              : preset.id === "pastel"
                ? "Pastel"
                : preset.id === "dark"
                  ? "Dark"
                  : preset.id === "metallic"
                    ? "Metallic"
                    : "Spectrum";

      const colors = buildColorPalette(h, preset.sat, preset.light, preset.spot);

      skins.push(
        createSkin({
          id,
          name,
          category,
          description: `${preset.label} ${hueName(h).toLowerCase()} texture`,
          hue: h,
          texture: preset.id,
          pattern: preset.pattern,
          colors,
        })
      );
    }
  }

  return skins;
}

function buildSkinRegistry() {
  const named = buildNamedSkins();
  const namedIds = new Set(named.map((s) => s.id));
  const procedural = buildProceduralSkins().filter((s) => !namedIds.has(s.id));
  const all = [...named, ...procedural];

  SNAKE_SKINS = Object.fromEntries(all.map((skin) => [skin.id, skin]));
  SKIN_ORDER = all.map((skin) => skin.id);
  SKIN_CATEGORIES = [
    "All",
    ...new Set(all.map((skin) => skin.category)).values(),
  ].sort((a, b) => (a === "All" ? -1 : a.localeCompare(b)));
}

function getSkin(skinId) {
  return SNAKE_SKINS[skinId] ?? SNAKE_SKINS.viper ?? SNAKE_SKINS[SKIN_ORDER[0]];
}

function getAllSkins() {
  return SKIN_ORDER.map((id) => SNAKE_SKINS[id]);
}

function getSkinCount() {
  return SKIN_ORDER.length;
}

function searchSkins(query, category = "All") {
  const q = query.trim().toLowerCase();
  return getAllSkins().filter((skin) => {
    const matchesCategory = category === "All" || skin.category === category;
    const matchesQuery =
      !q ||
      skin.name.toLowerCase().includes(q) ||
      skin.description.toLowerCase().includes(q) ||
      skin.category.toLowerCase().includes(q) ||
      skin.texture.includes(q);
    return matchesCategory && matchesQuery;
  });
}

buildSkinRegistry();
