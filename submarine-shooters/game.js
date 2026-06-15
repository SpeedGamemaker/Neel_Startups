const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const buildingsLeftEl = document.getElementById("buildings-left");
const playerHpEl = document.getElementById("player-hp");
const playerHpRowEl = document.getElementById("player-hp-row");
const missionTimeEl = document.getElementById("mission-time");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayMessage = document.getElementById("overlay-message");
const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const levelsBtn = document.getElementById("levels-btn");
const pausePanel = document.getElementById("pause-panel");
const levelsPanel = document.getElementById("levels-panel");
const resumeBtn = document.getElementById("resume-btn");
const pauseLevelsBtn = document.getElementById("pause-levels-btn");
const levelsCloseBtn = document.getElementById("levels-close-btn");
const levelsListEl = document.getElementById("levels-list");
const settingsBtn = document.getElementById("settings-btn");
const settingsPanel = document.getElementById("settings-panel");
const settingsCloseBtn = document.getElementById("settings-close-btn");
const pauseSettingsBtn = document.getElementById("pause-settings-btn");
const volumeSlider = document.getElementById("volume-slider");
const lightingSlider = document.getElementById("lighting-slider");
const vfxSlider = document.getElementById("vfx-slider");
const volumeValueEl = document.getElementById("volume-value");
const lightingValueEl = document.getElementById("lighting-value");
const vfxValueEl = document.getElementById("vfx-value");
const targetLabelEl = document.getElementById("target-label");

function createSoundManager() {
  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let lastSparkTime = 0;

  function ensureReady() {
    if (ctx) {
      if (ctx.state === "suspended") void ctx.resume();
      return true;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    ctx = new Ctx();
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.12;
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.58;
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    const sampleRate = ctx.sampleRate;
    const len = Math.floor(sampleRate * 2);
    noiseBuffer = ctx.createBuffer(1, len, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return true;
  }

  function envelope(gainNode, startTime, peak, attack, hold, release) {
    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0001), startTime + attack);
    if (hold > 0) gainNode.gain.setValueAtTime(peak, startTime + attack + hold);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + hold + release);
  }

  function noiseBurst({
    duration = 0.15,
    gain = 0.25,
    filterType = "bandpass",
    frequency = 800,
    frequencyEnd = frequency,
    q = 1,
    delay = 0,
    attack = 0.004,
    hold = 0,
  }) {
    if (!ensureReady()) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, t);
    if (frequencyEnd !== frequency) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(frequencyEnd, 20), t + duration);
    }
    filter.Q.value = q;
    const g = ctx.createGain();
    envelope(g, t, gain, attack, hold, duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(t);
    src.stop(t + delay + attack + hold + duration + 0.08);
  }

  function toneBurst({
    frequency = 440,
    frequencyEnd = frequency,
    duration = 0.15,
    gain = 0.2,
    type = "sine",
    delay = 0,
    attack = 0.005,
    hold = 0,
  }) {
    if (!ensureReady()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    if (frequencyEnd !== frequency) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(frequencyEnd, 20), t + duration);
    }
    const g = ctx.createGain();
    envelope(g, t, gain, attack, hold, duration);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t);
    osc.stop(t + delay + attack + hold + duration + 0.05);
  }

  return {
    unlock: ensureReady,
    setVolume(normalized) {
      ensureReady();
      if (masterGain) {
        masterGain.gain.value = Math.max(0, Math.min(1, normalized)) * 0.85;
      }
    },
    torpedoFire() {
      toneBurst({ frequency: 95, frequencyEnd: 38, duration: 0.28, gain: 0.38, type: "sine", attack: 0.002 });
      noiseBurst({
        duration: 0.07,
        gain: 0.28,
        filterType: "bandpass",
        frequency: 520,
        frequencyEnd: 90,
        q: 1.4,
        attack: 0.001,
      });
      noiseBurst({
        duration: 0.14,
        gain: 0.16,
        filterType: "lowpass",
        frequency: 280,
        frequencyEnd: 80,
        q: 0.6,
        delay: 0.03,
      });
      toneBurst({ frequency: 1100, frequencyEnd: 220, duration: 0.05, gain: 0.09, type: "triangle", delay: 0.01 });
    },
    spark() {
      const ts = performance.now();
      if (ts - lastSparkTime < 90) return;
      lastSparkTime = ts;
      for (let i = 0; i < 3; i++) {
        noiseBurst({
          duration: 0.02 + Math.random() * 0.02,
          gain: 0.05 + Math.random() * 0.05,
          filterType: "highpass",
          frequency: 1800 + Math.random() * 2400,
          q: 3,
          delay: i * 0.012,
          attack: 0.001,
        });
      }
      toneBurst({
        frequency: 2400 + Math.random() * 600,
        frequencyEnd: 900,
        duration: 0.025,
        gain: 0.05,
        type: "square",
        attack: 0.001,
      });
    },
    reactorPop() {
      noiseBurst({
        duration: 0.08,
        gain: 0.32,
        filterType: "bandpass",
        frequency: 1100,
        frequencyEnd: 180,
        q: 1.1,
        attack: 0.001,
      });
      toneBurst({ frequency: 380, frequencyEnd: 55, duration: 0.22, gain: 0.24, type: "sawtooth", attack: 0.002 });
      noiseBurst({
        duration: 0.2,
        gain: 0.14,
        filterType: "lowpass",
        frequency: 160,
        frequencyEnd: 45,
        q: 0.5,
        delay: 0.04,
      });
    },
    fireballLaunch() {
      toneBurst({ frequency: 70, frequencyEnd: 190, duration: 0.42, gain: 0.3, type: "sine", attack: 0.003 });
      noiseBurst({
        duration: 0.35,
        gain: 0.34,
        filterType: "bandpass",
        frequency: 140,
        frequencyEnd: 1100,
        q: 1.4,
        attack: 0.002,
      });
      toneBurst({
        frequency: 420,
        frequencyEnd: 1400,
        duration: 0.28,
        gain: 0.1,
        type: "triangle",
        delay: 0.05,
      });
      noiseBurst({
        duration: 0.18,
        gain: 0.16,
        filterType: "highpass",
        frequency: 700,
        q: 0.8,
        delay: 0.08,
      });
    },
    explosion(underwater, size = "medium") {
      const mul = size === "large" ? 1.45 : size === "small" ? 0.72 : 1;
      if (underwater) {
        toneBurst({
          frequency: 78,
          frequencyEnd: 22,
          duration: 0.38 * mul,
          gain: 0.38 * mul,
          type: "sine",
          attack: 0.002,
        });
        noiseBurst({
          duration: 0.22 * mul,
          gain: 0.32 * mul,
          filterType: "lowpass",
          frequency: 260,
          frequencyEnd: 70,
          q: 0.8,
          attack: 0.003,
        });
        toneBurst({
          frequency: 180,
          frequencyEnd: 60,
          duration: 0.12 * mul,
          gain: 0.1 * mul,
          type: "triangle",
          delay: 0.05,
        });
      } else {
        noiseBurst({
          duration: 0.1 * mul,
          gain: 0.42 * mul,
          filterType: "bandpass",
          frequency: 700,
          frequencyEnd: 140,
          q: 1.2,
          attack: 0.001,
        });
        toneBurst({
          frequency: 220,
          frequencyEnd: 38,
          duration: 0.24 * mul,
          gain: 0.26 * mul,
          type: "sawtooth",
          attack: 0.002,
        });
        noiseBurst({
          duration: 0.25 * mul,
          gain: 0.18 * mul,
          filterType: "lowpass",
          frequency: 120,
          frequencyEnd: 35,
          q: 0.6,
          delay: 0.03,
        });
      }
    },
    gameOver() {
      this.explosion(false, "large");
      toneBurst({ frequency: 62, frequencyEnd: 18, duration: 0.65, gain: 0.42, type: "sine", attack: 0.003 });
      noiseBurst({
        duration: 0.5,
        gain: 0.22,
        filterType: "lowpass",
        frequency: 90,
        frequencyEnd: 25,
        q: 0.4,
        delay: 0.08,
      });
    },
    missionSuccessStinger() {
      toneBurst({ frequency: 220, frequencyEnd: 260, duration: 0.35, gain: 0.07, type: "sine", attack: 0.01 });
      noiseBurst({
        duration: 0.2,
        gain: 0.04,
        filterType: "bandpass",
        frequency: 320,
        frequencyEnd: 180,
        q: 1.2,
        delay: 0.05,
      });
    },
    timeUp() {
      toneBurst({ frequency: 280, frequencyEnd: 90, duration: 0.35, gain: 0.22, type: "sawtooth" });
      toneBurst({ frequency: 180, frequencyEnd: 55, duration: 0.45, gain: 0.2, type: "sine", delay: 0.12 });
    },
    kaboom() {
      toneBurst({ frequency: 42, frequencyEnd: 10, duration: 1.35, gain: 0.62, type: "sine", attack: 0.001, hold: 0.22 });
      noiseBurst({
        duration: 0.85,
        gain: 0.58,
        filterType: "lowpass",
        frequency: 480,
        frequencyEnd: 28,
        q: 0.45,
        attack: 0.001,
        hold: 0.28,
      });
      noiseBurst({
        duration: 0.45,
        gain: 0.42,
        filterType: "bandpass",
        frequency: 180,
        frequencyEnd: 950,
        q: 1.3,
        attack: 0.002,
        delay: 0.04,
      });
      toneBurst({ frequency: 95, frequencyEnd: 28, duration: 0.95, gain: 0.38, type: "sawtooth", delay: 0.06, hold: 0.08 });
      toneBurst({ frequency: 920, frequencyEnd: 80, duration: 0.3, gain: 0.18, type: "square", attack: 0.001 });
    },
  };
}

const sound = createSoundManager();

const WIDTH = 1500;
const HEIGHT = 540;
const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 540;
const WATER_LINE = 220;
const BEACH_ANGLE = (12.5 * Math.PI) / 180;
const BEACH_SLOPE = Math.tan(BEACH_ANGLE);
const SAND_ORIGIN_Y = WATER_LINE + 155;

const SUB_SPEED = 3.2;
const TORPEDO_SPEED = 11;
const TORPEDO_GRAVITY = 0.11;
const FIRE_COOLDOWN = 180;
const TURRET_SPEED = 0.035;
const TURRET_MIN = -Math.PI * 0.92;
const TURRET_MAX = -Math.PI * 0.04;

const SUB_START_X = 420;
const SUB_X_MIN = 30;
const SUB_SHORE_MARGIN = 85;
const SUB_SAND_CLEARANCE = 4;
const SUB_SURFACE_CLEARANCE = 4;
const NUCLEAR_BALL_SPEED = 6.5;
const NUCLEAR_BALL_RADIUS = 15;
const FIREBALL_AIM_LEAD = 24;
const REACTOR_SPARK_MIN = 100;
const REACTOR_SPARK_MAX = 280;
const REACTOR_POP_MIN = 1400;
const REACTOR_POP_MAX = 3200;

const LEVELS = [
  {
    id: 1,
    mode: "facility",
    name: "Coastal Strike",
    desc: "Destroy the corrupt nuclear facility · 3:50 timer",
    hpMin: 300,
    hpMax: 400,
    missionMs: (3 * 60 + 50) * 1000,
    burstMin: 4000,
    burstMax: 5800,
    fireballSpeed: 9.2,
    fireballRadius: 17,
    fireballHoming: 0.022,
  },
  {
    id: 2,
    mode: "subbattle",
    name: "Submarine Duel",
    desc: "Sub vs sub in open ocean · Both subs 500 HP · 2:00",
    playerHp: 500,
    enemyHp: 500,
    missionMs: 2 * 60 * 1000,
  },
  {
    id: 3,
    mode: "subbattle",
    name: "Surface Ambush",
    desc: "Two hostile warships on the surface · You have 750 HP · 2:30",
    playerHp: 750,
    enemyHp: 500,
    enemyCount: 2,
    enemyKind: "warship",
    surfaceEnemies: true,
    missionMs: (2 * 60 + 30) * 1000,
    playerTorpedoDamage: 3,
    enemyTorpedoDamage: 15,
  },
];

const OCEAN_FLOOR_Y = HEIGHT - 48;
const OCEAN_CEILING_Y = WATER_LINE + 40;
const ENEMY_TORPEDO_SPEED = 10.5;
const ENEMY_FIRE_COOLDOWN = 110;
const PLAYER_TORPEDO_DAMAGE = 2;
const ENEMY_MISSILE_DAMAGE = 40;
const ENEMY_AIM_TRACK = 0.165;
const ENEMY_AIM_THRESHOLD = 0.06;
const ENEMY_AIM_LEAD = 16;
const TORPEDO_LENGTH_MUL = 2;
const TORPEDO_TRAIL_MAX = 16;

const DEFAULT_SETTINGS = { volume: 75, lighting: 70, vfx: 85 };

const VICTORY_MEGA_BOOM_AT = 380;
const VICTORY_SCREEN_FLASH_DURATION = 2400;
const VICTORY_EXPLODE_DURATION = 3600;
const VICTORY_SUCCESS_DELAY = 2800;
const VICTORY_SUCCESS_FADE = 700;
const VICTORY_SUBMERGE_DELAY = 4000;
const VICTORY_RETREAT_DELAY = 5600;
const VICTORY_RETREAT_SPEED = 2.6;

canvas.width = WIDTH;
canvas.height = HEIGHT;
canvas.style.width = `${VIEW_WIDTH}px`;
canvas.style.height = `${VIEW_HEIGHT}px`;

const keys = new Set();
let gameRunning = false;
let gamePaused = false;
let pauseStartedAt = 0;
let currentLevel = 1;
let score = 0;
let lastFireTime = 0;
let animationId = null;

const submarine = {
  x: SUB_START_X,
  y: 0,
  width: 142,
  height: 22,
  turretAngle: -Math.PI * 0.38,
  health: 500,
  maxHealth: 500,
  lastX: SUB_START_X,
  lastY: 0,
};

submarine.y = getDefaultSubY(SUB_START_X);

let buildings = [];
let torpedoes = [];
let particles = [];
let reactorProjectiles = [];
let nextReactorBurstTime = 0;
let nextReactorSparkTime = 0;
let nextReactorPopTime = 0;
let reactorGlow = 0;
let reactorCorePulse = 0;
let pipeBurstX = 0;
let pipeBurstY = 0;
let missionDeadline = 0;
let victorySequence = null;
let battleKaboom = null;
let enemySubs = [];
let enemyTorpedoes = [];
let oceanFish = [];
let oceanDecor = [];
let gameSettings = loadGameSettings();

function loadGameSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem("submarineShootersSettings"));
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveGameSettings() {
  localStorage.setItem("submarineShootersSettings", JSON.stringify(gameSettings));
}

function getLightingMul() {
  return 0.3 + (gameSettings.lighting / 100) * 0.9;
}

function getVfxMul() {
  return gameSettings.vfx / 100;
}

function applyGameSettings() {
  sound.setVolume(gameSettings.volume / 100);
  volumeValueEl.textContent = gameSettings.volume;
  lightingValueEl.textContent = gameSettings.lighting;
  vfxValueEl.textContent = gameSettings.vfx;
  volumeSlider.value = gameSettings.volume;
  lightingSlider.value = gameSettings.lighting;
  vfxSlider.value = gameSettings.vfx;
  saveGameSettings();
}

function resetGame() {
  score = 0;
  lastFireTime = 0;
  submarine.x = SUB_START_X;
  submarine.y = getDefaultSubY(SUB_START_X);
  submarine.turretAngle = -Math.PI * 0.38;
  submarine.y = clampSubYForX(submarine.x, submarine.y);
  torpedoes = [];
  particles = [];
  reactorProjectiles = [];
  if (!isSubBattleLevel()) {
    nextReactorBurstTime = performance.now() + randomReactorBurstDelay();
    nextReactorSparkTime = performance.now() + randomReactorSparkDelay();
    nextReactorPopTime = performance.now() + randomReactorPopDelay();
  }
  reactorGlow = 0;
  reactorCorePulse = 0;
  pipeBurstX = 0;
  pipeBurstY = 0;
  missionDeadline = performance.now() + getCurrentLevel().missionMs;
  victorySequence = null;
  battleKaboom = null;
  gamePaused = false;
  pauseStartedAt = 0;
  pausePanel.classList.add("hidden");
  pauseBtn.textContent = "Pause";
  buildings = isSubBattleLevel() ? [] : createBuildings();
  enemyTorpedoes = [];
  if (isSubBattleLevel()) {
    initOceanScene();
    initEnemySubs();
    const level = getCurrentLevel();
    submarine.health = level.playerHp ?? 500;
    submarine.maxHealth = level.playerHp ?? 500;
    submarine.x = 300;
    submarine.y = (OCEAN_CEILING_Y + OCEAN_FLOOR_Y) / 2;
    submarine.turretAngle = -Math.PI * 0.38;
    submarine.lastX = submarine.x;
    submarine.lastY = submarine.y;
  } else {
    enemySubs = [];
    submarine.health = submarine.maxHealth;
  }
  updateHud();
}

function getCurrentLevel() {
  return LEVELS.find((level) => level.id === currentLevel) ?? LEVELS[0];
}

function isSubBattleLevel() {
  return getCurrentLevel().mode === "subbattle";
}

function getSubBattleVictoryMessage() {
  const level = getCurrentLevel();
  if (level.enemyKind === "warship") {
    return `Hostile warships destroyed. Final score: ${score}`;
  }
  if (level.enemyCount > 1) {
    return `Hostile submarines destroyed. Final score: ${score}`;
  }
  return `Hostile submarine destroyed. Final score: ${score}`;
}

function getLivingEnemySubs() {
  return enemySubs.filter((es) => es.health > 0);
}

function hasLivingEnemies() {
  return getLivingEnemySubs().length > 0;
}

function getTotalEnemyHp() {
  let hp = 0;
  let maxHp = 0;
  for (const es of enemySubs) {
    hp += Math.max(0, es.health);
    maxHp += es.maxHealth;
  }
  return { hp, maxHp };
}

function getSurfaceWaveY(x, t = performance.now() * 0.001) {
  return WATER_LINE + Math.sin(x * 0.028 + t * 1.35) * 5.5;
}

function getSurfaceEnemyY(x, halfH = 13) {
  return getSurfaceWaveY(x) + halfH * 0.32;
}

function clampSurfaceEnemyY(x, y, halfH) {
  const targetY = getSurfaceEnemyY(x, halfH);
  const minY = WATER_LINE - halfH * 0.05;
  const maxY = WATER_LINE + halfH * 0.75;
  return Math.max(minY, Math.min(maxY, y * 0.35 + targetY * 0.65));
}

function createEnemySub(x, y, hp, surface = false) {
  return {
    x,
    y,
    width: 132,
    height: 26,
    health: hp,
    maxHealth: hp,
    turretAngle: -Math.PI * 0.72,
    moveTimer: 0,
    targetX: x,
    targetY: y,
    fireCooldown: 70 + Math.random() * 80,
    surface,
    kind: "submarine",
  };
}

function createEnemyWarship(x, y, hp) {
  return {
    x,
    y,
    width: 210,
    height: 58,
    health: hp,
    maxHealth: hp,
    turretAngle: -Math.PI * 0.78,
    moveTimer: 20 + Math.random() * 50,
    targetX: x,
    targetY: y,
    fireCooldown: 60 + Math.random() * 90,
    surface: true,
    kind: "warship",
    variant: Math.floor(Math.random() * 2),
  };
}

function initEnemySubs() {
  const level = getCurrentLevel();
  const hp = level.enemyHp ?? 500;
  const count = level.enemyCount ?? 1;
  const surface = !!level.surfaceEnemies;

  enemySubs = [];
  if (count >= 2 && level.enemyKind === "warship") {
    const positions = [WIDTH * 0.55, WIDTH * 0.78];
    for (const x of positions) {
      const halfH = 29;
      enemySubs.push(createEnemyWarship(x, getSurfaceEnemyY(x, halfH), hp));
    }
    return;
  }

  if (count >= 2 && surface) {
    const positions = [WIDTH * 0.58, WIDTH * 0.8];
    for (const x of positions) {
      enemySubs.push(createEnemySub(x, getSurfaceEnemyY(x, 13), hp, true));
    }
    return;
  }

  enemySubs.push(
    createEnemySub(
      WIDTH - 340,
      surface ? getSurfaceEnemyY(WIDTH - 340, 13) : (OCEAN_CEILING_Y + OCEAN_FLOOR_Y) / 2 - 20,
      hp,
      surface
    )
  );
}

function getPlayerTorpedoDamage() {
  return getCurrentLevel().playerTorpedoDamage ?? PLAYER_TORPEDO_DAMAGE;
}

function getEnemyTorpedoDamage() {
  return getCurrentLevel().enemyTorpedoDamage ?? ENEMY_MISSILE_DAMAGE;
}

function getOceanFloorY(x) {
  return (
    OCEAN_FLOOR_Y -
    Math.sin(x * 0.016) * 14 -
    Math.sin(x * 0.038 + 0.8) * 7 -
    Math.sin(x * 0.007 + 2.1) * 5 -
    Math.sin(x * 0.055 + 1.4) * 3
  );
}

function initOceanScene() {
  oceanDecor = [];
  for (let i = 0; i < 48; i++) {
    const x = 20 + Math.random() * (WIDTH - 40);
    const floorY = getOceanFloorY(x);
    const roll = Math.random();
    let type = "rock";
    if (roll < 0.32) type = "coral";
    else if (roll < 0.58) type = "algae";
    oceanDecor.push({
      type,
      x,
      y: floorY,
      scale: 0.65 + Math.random() * 1.1,
      variant: Math.floor(Math.random() * 4),
    });
  }

  oceanFish = [];
  const fishCount = 9;
  for (let i = 0; i < fishCount; i++) {
    oceanFish.push({
      x: 80 + Math.random() * (WIDTH - 160),
      y: WATER_LINE + 55 + Math.random() * (OCEAN_FLOOR_Y - WATER_LINE - 100),
      vx: (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.75),
      size: 3.5 + Math.random() * 5,
      color: Math.random() < 0.5 ? "#fbbf24" : Math.random() < 0.5 ? "#fb923c" : "#7dd3fc",
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.03 + Math.random() * 0.04,
    });
  }
}

function updateOceanFish() {
  if (!isSubBattleLevel()) return;
  const t = performance.now() * 0.001;
  for (const fish of oceanFish) {
    fish.x += fish.vx;
    fish.y += Math.sin(t * fish.wobbleSpeed * 60 + fish.wobble) * 0.08;
    fish.wobble += fish.wobbleSpeed;
    if (fish.x < -30) {
      fish.x = WIDTH + 20;
      fish.vx = Math.abs(fish.vx);
    } else if (fish.x > WIDTH + 30) {
      fish.x = -20;
      fish.vx = -Math.abs(fish.vx);
    }
    const floorLimit = getOceanFloorY(fish.x) - 12;
    fish.y = Math.max(WATER_LINE + 28, Math.min(floorLimit, fish.y));
  }
}

function clampOceanY(x, y, halfH = getSubHullHalfH()) {
  const minY = OCEAN_CEILING_Y + halfH;
  const maxY = getOceanFloorY(x) - halfH - 4;
  return Math.max(minY, Math.min(maxY, y));
}

function getOceanSubXMax() {
  return WIDTH - 180;
}

function getBuildingLandEnd() {
  const minSandY = 88;
  const maxX = (SAND_ORIGIN_Y - minSandY) / BEACH_SLOPE;
  return Math.min(WIDTH - 28, maxX);
}

function createBuildings() {
  const level = getCurrentLevel();
  if (level.mode !== "facility") return [];
  const landStart = getFacilityLandStart();
  const landEnd = getBuildingLandEnd();
  const width = landEnd - landStart;
  const sandY = getSandSurfaceY(landStart);
  const height = Math.min(175, sandY - 10);
  const maxHealth = level.hpMin + Math.floor(Math.random() * (level.hpMax - level.hpMin + 1));

  return [
    {
      type: "nuclear",
      x: landStart,
      y: sandY - height,
      width,
      height,
      health: maxHealth,
      maxHealth,
    },
  ];
}

function getFacilityLayout(f) {
  const baseY = f.y + f.height;
  const hallH = f.height * 0.58;
  const hallTop = baseY - hallH;
  const hallBodyH = hallH * 0.72;
  const containW = f.width * 0.24;
  const containH = hallH * 0.92;
  const containX = f.x + f.width * 0.36;
  const domeR = containW * 0.48;
  const domeY = baseY - containH + domeR * 0.35;
  const domeX = containX + containW / 2;
  const towerH = Math.min(110, f.height * 0.62);
  const towerW = Math.min(72, f.width * 0.13);
  const leftTowerX = f.x + f.width * 0.14;
  const rightTowerX = f.x + f.width * 0.86;
  const towerLipY = baseY - towerH;

  return {
    baseY,
    hallH,
    hallTop,
    hallBodyH,
    containW,
    containH,
    containX,
    domeR,
    domeY,
    domeX,
    towerH,
    towerW,
    leftTowerX,
    rightTowerX,
    towerLipY,
  };
}

function getCoolingTowerVents(f) {
  const layout = getFacilityLayout(f);
  return [
    { x: layout.leftTowerX, y: layout.towerLipY - 8 },
    { x: layout.rightTowerX, y: layout.towerLipY - 8 },
  ];
}

function getFacilityStructureBounds(f) {
  const layout = getFacilityLayout(f);
  const towerH = Math.min(110, f.height * 0.62);
  const towerW = Math.min(72, f.width * 0.13);

  return {
    baseY: layout.baseY,
    blockTop: layout.hallTop,
    blockH: layout.hallBodyH,
    towerH,
    towerW,
    domeX: layout.domeX,
    domeY: layout.domeY,
    domeR: layout.domeR * 0.92,
    rects: [
      {
        x: f.x + f.width * 0.04,
        y: layout.hallTop + layout.hallBodyH * 0.12,
        width: f.width * 0.92,
        height: layout.hallBodyH * 0.88,
      },
      {
        x: layout.containX,
        y: layout.domeY,
        width: layout.containW,
        height: layout.containH - layout.domeR * 0.35,
      },
      {
        x: f.x + f.width * 0.14 - towerW * 0.36,
        y: layout.baseY - towerH,
        width: towerW * 0.72,
        height: towerH,
      },
      {
        x: f.x + f.width * 0.86 - towerW * 0.36,
        y: layout.baseY - towerH,
        width: towerW * 0.72,
        height: towerH,
      },
    ],
  };
}

function torpedoHitsRect(t, rect) {
  const r = t.radius;
  return (
    t.x + r >= rect.x &&
    t.x - r <= rect.x + rect.width &&
    t.y + r >= rect.y &&
    t.y - r <= rect.y + rect.height
  );
}

function torpedoHitsFacility(t, f) {
  const { rects, domeX, domeY, domeR } = getFacilityStructureBounds(f);

  for (const rect of rects) {
    if (torpedoHitsRect(t, rect)) return true;
  }

  const r = t.radius;
  const dx = t.x - domeX;
  const dy = t.y - domeY;
  if (t.y <= domeY + r && dx * dx + dy * dy <= (domeR + r) * (domeR + r)) {
    return true;
  }

  return false;
}

function formatMissionTime(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function updateHud() {
  scoreEl.textContent = score;
  targetLabelEl.textContent = isSubBattleLevel() ? "Enemy HP:" : "Facility HP:";
  if (playerHpRowEl) {
    playerHpRowEl.style.display = isSubBattleLevel() ? "" : "none";
  }

  if (isSubBattleLevel()) {
    if (playerHpEl) {
      playerHpEl.textContent = `${Math.max(0, Math.ceil(submarine.health))}/${submarine.maxHealth}`;
    }
    if (enemySubs.length > 0) {
      const { hp, maxHp } = getTotalEnemyHp();
      buildingsLeftEl.textContent = `${Math.ceil(hp)}/${maxHp}`;
    } else {
      buildingsLeftEl.textContent = "0";
    }
  } else {
    const facility = buildings.find((b) => b.health > 0);
    if (facility) {
      buildingsLeftEl.textContent = `${facility.health}/${facility.maxHealth}`;
    } else {
      buildingsLeftEl.textContent = "0";
    }
  }

  if (gameRunning && missionDeadline > 0) {
    const remaining = missionDeadline - performance.now();
    missionTimeEl.textContent = formatMissionTime(remaining);
    missionTimeEl.classList.toggle("timer-low", remaining <= 30000);
  } else {
    missionTimeEl.textContent = formatMissionTime(getCurrentLevel().missionMs);
    missionTimeEl.classList.remove("timer-low");
  }
}

function updateMissionTimer() {
  if (!gameRunning || missionDeadline <= 0) return;
  const remaining = missionDeadline - performance.now();
  updateHud();
  if (remaining <= 0) {
    const targetAlive = isSubBattleLevel()
      ? hasLivingEnemies()
      : buildings.some((b) => b.health > 0);
    if (targetAlive) {
      sound.timeUp();
      endGame(false, `Time's up! Final score: ${score}`);
    }
  }
}

function getSubXMax() {
  return Math.max(SUB_X_MIN + 160, getShorelineX() - SUB_SHORE_MARGIN);
}

function getSubHullHalfW() {
  return submarine.width / 2;
}

function getSubHullHalfH() {
  return submarine.height / 2;
}

function sampleSubHullX() {
  const halfW = getSubHullHalfW();
  const { x } = submarine;
  return [x - halfW, x - halfW * 0.5, x, x + halfW * 0.5, x + halfW];
}

function getSubMaxAllowedY(x) {
  const halfW = getSubHullHalfW();
  const halfH = getSubHullHalfH();
  let maxY = Infinity;
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const sx = x - halfW + t * halfW * 2;
    maxY = Math.min(maxY, getSandSurfaceY(sx) - halfH - SUB_SAND_CLEARANCE);
  }
  return maxY;
}

function isSubmarineInSand() {
  const halfH = getSubHullHalfH();
  const hullBottom = submarine.y + halfH;
  for (const sx of sampleSubHullX()) {
    if (hullBottom > getSandSurfaceY(sx) - SUB_SAND_CLEARANCE) {
      return true;
    }
  }
  return false;
}

function getSubMinY() {
  return WATER_LINE + getSubHullHalfH() + SUB_SURFACE_CLEARANCE;
}

function clampSubYForX(x, y) {
  const maxY = Math.min(getSubMaxAllowedY(x), HEIGHT - getSubHullHalfH() - 10);
  const minY = getSubMinY();
  const lo = Math.min(minY, maxY);
  const hi = Math.max(minY, maxY);
  return Math.max(lo, Math.min(hi, y));
}

function resolveSubmarineCollision(prevX, prevY) {
  if (isSubBattleLevel()) {
    submarine.x = Math.max(SUB_X_MIN, Math.min(getOceanSubXMax(), submarine.x));
    submarine.y = clampOceanY(submarine.x, submarine.y);
    return;
  }

  submarine.x = Math.max(SUB_X_MIN, Math.min(getSubXMax(), submarine.x));
  submarine.y = clampSubYForX(submarine.x, submarine.y);

  if (isSubmarineInSand()) {
    submarine.x = prevX;
    submarine.y = clampSubYForX(submarine.x, submarine.y);
  }
}

function getDefaultSubY(x) {
  const preferred = getSandSurfaceY(x) - getSubHullHalfH() - 40;
  return clampSubYForX(x, preferred);
}

function spawnTorpedo() {
  const now = performance.now();
  if (now - lastFireTime < FIRE_COOLDOWN) return;
  lastFireTime = now;

  const angle = submarine.turretAngle;
  const hw = submarine.width / 2;
  const hh = submarine.height / 2;
  const mountX = submarine.x + hw * 0.62;
  const mountY = submarine.y - hh * 0.05;
  const barrelLen = 30;
  const muzzleX = mountX + Math.cos(angle) * barrelLen;
  const muzzleY = mountY + Math.sin(angle) * barrelLen;

  torpedoes.push({
    x: muzzleX,
    y: muzzleY,
    vx: Math.cos(angle) * TORPEDO_SPEED,
    vy: Math.sin(angle) * TORPEDO_SPEED,
    radius: 5,
    lengthMul: TORPEDO_LENGTH_MUL,
    trail: [],
  });
  sound.torpedoFire();
}

function spawnExplosion(x, y, color = "#fbbf24", underwater = false, soundSize = "medium") {
  const vfx = getVfxMul();
  const count = Math.max(0, Math.floor((underwater ? 10 : 14) * vfx));
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 1.2 + Math.random() * (underwater ? 2 : 3);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 24 + Math.random() * 22,
      maxLife: 46,
      color,
      size: 1.5 + Math.random() * 3,
      kind: underwater ? "bubble" : "ember",
    });
  }
  if (underwater && vfx > 0) {
    for (let i = 0; i < Math.floor(6 * vfx); i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -0.6 - Math.random() * 1.2,
        life: 20 + Math.random() * 16,
        maxLife: 36,
        color: "rgba(180, 220, 255, 0.55)",
        size: 2 + Math.random() * 4,
        kind: "bubble",
      });
    }
  }
  if (soundSize !== "none") {
    sound.explosion(underwater, soundSize);
  }
}

function spawnParticleBurst(x, y, options = {}) {
  const {
    count = 8,
    colors = ["#fb923c", "#ef4444", "#fef08a"],
    speed = 2,
    kind = "spark",
    spread = Math.PI * 2,
    baseAngle = -Math.PI / 2,
  } = options;

  const burstCount = Math.max(0, Math.floor(count * getVfxMul()));
  for (let i = 0; i < burstCount; i++) {
    const angle = baseAngle + (Math.random() - 0.5) * spread;
    const spd = speed * (0.4 + Math.random() * 0.8);
    particles.push({
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 4,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 8 + Math.random() * 14,
      maxLife: 22,
      color: colors[i % colors.length],
      size: 1 + Math.random() * 2.5,
      kind,
    });
  }
}

function updateSubmarine() {
  const prevX = submarine.x;
  const prevY = submarine.y;

  if (keys.has("ArrowLeft")) submarine.x -= SUB_SPEED;
  if (keys.has("ArrowRight")) submarine.x += SUB_SPEED;
  if (keys.has("ArrowUp")) submarine.y -= SUB_SPEED * 0.7;
  if (keys.has("ArrowDown")) submarine.y += SUB_SPEED * 0.7;

  resolveSubmarineCollision(prevX, prevY);

  submarine.lastX = prevX;
  submarine.lastY = prevY;

  if (keys.has("a")) {
    submarine.turretAngle = Math.max(TURRET_MIN, submarine.turretAngle - TURRET_SPEED);
  }
  if (keys.has("s")) {
    submarine.turretAngle = Math.min(TURRET_MAX, submarine.turretAngle + TURRET_SPEED);
  }
  if (keys.has("w")) spawnTorpedo();
}

function isTorpedoOutOfPlay(t) {
  if (t.x < -120 || t.x > WIDTH + 120) return true;
  if (t.y > HEIGHT + 40) return true;
  if (t.y < -280) return true;
  return false;
}

function pushTorpedoTrail(t) {
  t.trail.push({ x: t.x, y: t.y });
  const maxTrail = t.trailMax ?? TORPEDO_TRAIL_MAX;
  if (t.trail.length > maxTrail) t.trail.shift();
}

function drawTorpedoProjectile(t, hostile = false) {
  const angle = Math.atan2(t.vy, t.vx);
  const lengthMul = t.lengthMul ?? TORPEDO_LENGTH_MUL;
  const len = (t.radius + 10) * lengthMul;

  ctx.strokeStyle = hostile ? "rgba(239, 68, 68, 0.24)" : "rgba(56, 189, 248, 0.18)";
  ctx.lineWidth = hostile ? 2.5 : 2;
  ctx.beginPath();
  for (let i = 0; i < t.trail.length; i++) {
    const pt = t.trail[i];
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(angle);

  if (hostile) {
    const bodyGrad = ctx.createLinearGradient(-len, 0, len, 0);
    bodyGrad.addColorStop(0, "#450a0a");
    bodyGrad.addColorStop(0.4, "#991b1b");
    bodyGrad.addColorStop(0.75, "#ef4444");
    bodyGrad.addColorStop(1, "#7f1d1d");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(len * 0.88, 0);
    ctx.lineTo(len * 0.22, -t.radius * 0.85);
    ctx.lineTo(-len * 0.58, -t.radius * 0.72);
    ctx.lineTo(-len * 0.78, 0);
    ctx.lineTo(-len * 0.58, t.radius * 0.72);
    ctx.lineTo(len * 0.22, t.radius * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fca5a5";
    ctx.fillRect(len * 0.55, -1.5, len * 0.25, 3);
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(len * 0.82, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const bodyGrad = ctx.createLinearGradient(-len, 0, len, 0);
    bodyGrad.addColorStop(0, "#1e293b");
    bodyGrad.addColorStop(0.35, "#64748b");
    bodyGrad.addColorStop(0.7, "#94a3b8");
    bodyGrad.addColorStop(1, "#475569");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(len * 0.85, 0);
    ctx.lineTo(len * 0.2, -t.radius * 0.75);
    ctx.lineTo(-len * 0.55, -t.radius * 0.65);
    ctx.lineTo(-len * 0.75, 0);
    ctx.lineTo(-len * 0.55, t.radius * 0.65);
    ctx.lineTo(len * 0.2, t.radius * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#334155";
    ctx.fillRect(-len * 0.78, -2, 5, 4);
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(-len * 0.2, -t.radius * 0.35, len * 0.6, t.radius * 0.25);
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(-len * 0.55, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function updateTorpedoes() {
  torpedoes = torpedoes.filter((t) => {
    pushTorpedoTrail(t);

    t.vy += isSubBattleLevel() ? TORPEDO_GRAVITY * 0.15 : TORPEDO_GRAVITY;
    t.x += t.vx;
    t.y += t.vy;

    if (isTorpedoOutOfPlay(t)) {
      return false;
    }

    if (isSubBattleLevel()) {
      for (const es of enemySubs) {
        if (es.health > 0 && torpedoHitsEnemySub(t, es)) {
          es.health -= getPlayerTorpedoDamage();
          score += getPlayerTorpedoDamage();
          updateHud();
          if (es.health <= 0) {
            onEnemyUnitDestroyed(es);
          } else {
            spawnExplosion(t.x, t.y, "#fb923c", true, "small");
          }
          return false;
        }
      }
    }

    for (const building of buildings) {
      if (building.health <= 0) continue;
      if (torpedoHitsFacility(t, building)) {
        building.health -= 1;
        spawnExplosion(t.x, t.y, "#fb923c", t.y > WATER_LINE, "small");
        score += 1;
        updateHud();

        if (building.health <= 0) {
          score += 100;
          updateHud();
          beginVictorySequence(building);
        }
        return false;
      }
    }

    const sandY = getSandSurfaceY(t.x);
    if (!isSubBattleLevel() && t.y + t.radius >= sandY) {
      spawnExplosion(t.x, sandY, "#d4a843", true, "small");
      return false;
    }

    return true;
  });
}

function updateParticles() {
  particles = particles.filter((p) => {
    p.x += p.vx;
    p.y += p.vy;
    if (p.kind === "bubble") {
      p.vy -= 0.02;
      p.vx *= 0.98;
    } else if (p.kind === "smoke") {
      p.vy -= 0.04;
      p.vx *= 0.97;
    } else {
      p.vy += p.kind === "spark" ? 0.06 : 0.05;
    }
    p.life -= 1;
    if (p.kind === "bubble" && isBelowSand(p.x, p.y)) return false;
    return p.life > 0;
  });
}

function getActiveFacility() {
  return buildings.find((b) => b.health > 0);
}

function randomReactorBurstDelay() {
  const level = getCurrentLevel();
  if (level.burstMin == null) return 999999;
  return level.burstMin + Math.random() * (level.burstMax - level.burstMin);
}

function randomReactorSparkDelay() {
  return REACTOR_SPARK_MIN + Math.random() * (REACTOR_SPARK_MAX - REACTOR_SPARK_MIN);
}

function randomReactorPopDelay() {
  return REACTOR_POP_MIN + Math.random() * (REACTOR_POP_MAX - REACTOR_POP_MIN);
}

function getReactorCore(f) {
  const { domeX, domeY, domeR } = getFacilityLayout(f);
  return {
    x: domeX,
    y: domeY - domeR * 0.28,
    r: domeR * 0.38,
  };
}

function spawnReactorSparks() {
  const facility = getActiveFacility();
  if (!facility) return;
  const core = getReactorCore(facility);
  reactorCorePulse = 0.75 + Math.random() * 0.45;

  spawnParticleBurst(core.x, core.y, {
    count: 8 + Math.floor(Math.random() * 7),
    colors: ["#fef08a", "#fb923c", "#fbbf24", "#ffffff", "#fde047"],
    speed: 2.1,
    kind: "spark",
    spread: Math.PI * 1.15,
    baseAngle: -Math.PI / 2,
  });

  if (Math.random() < 0.55) {
    spawnParticleBurst(core.x + (Math.random() - 0.5) * core.r, core.y, {
      count: 3 + Math.floor(Math.random() * 4),
      colors: ["#ffffff", "#fef08a", "#fb923c"],
      speed: 1.4,
      kind: "spark",
      spread: Math.PI * 0.6,
      baseAngle: -Math.PI / 2,
    });
  }

  const smokePuffs = 1 + Math.floor(Math.random() * 2);
  for (let i = 0; i < smokePuffs; i++) {
    particles.push({
      x: core.x + (Math.random() - 0.5) * core.r * 1.2,
      y: core.y + (Math.random() - 0.5) * core.r * 0.5,
      vx: (Math.random() - 0.5) * 0.5,
      vy: -0.6 - Math.random() * 0.9,
      life: 20 + Math.random() * 20,
      maxLife: 40,
      color: "rgba(200, 210, 220, 0.45)",
      size: 3 + Math.random() * 5,
      kind: "smoke",
    });
  }
  sound.spark();
}

function spawnSmallReactorPop() {
  const facility = getActiveFacility();
  if (!facility) return;
  const core = getReactorCore(facility);
  reactorCorePulse = 1;

  spawnParticleBurst(core.x, core.y, {
    count: 10,
    colors: ["#fef08a", "#fb923c", "#ef4444", "#78716c"],
    speed: 2.8,
    kind: "spark",
    spread: Math.PI * 2,
    baseAngle: 0,
  });

  for (let i = 0; i < 5; i++) {
    particles.push({
      x: core.x,
      y: core.y,
      vx: (Math.random() - 0.5) * 1.2,
      vy: -0.8 - Math.random() * 1.5,
      life: 16 + Math.random() * 14,
      maxLife: 30,
      color: "rgba(180, 185, 195, 0.5)",
      size: 3 + Math.random() * 4,
      kind: "smoke",
    });
  }
  sound.reactorPop();
}

function updateReactorAmbient() {
  const facility = getActiveFacility();
  if (!facility) return;

  const now = performance.now();
  if (now >= nextReactorSparkTime) {
    spawnReactorSparks();
    nextReactorSparkTime = now + randomReactorSparkDelay();
  }
  if (now >= nextReactorPopTime) {
    spawnSmallReactorPop();
    nextReactorPopTime = now + randomReactorPopDelay();
  }

  if (reactorCorePulse > 0) {
    reactorCorePulse = Math.max(0, reactorCorePulse - 0.025);
  }
}

function spawnPipeBurst(x, y) {
  pipeBurstX = x;
  pipeBurstY = y;
  reactorGlow = 1;

  for (let i = 0; i < 8; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 1.5,
      vy: -1.5 - Math.random() * 2,
      life: 18 + Math.random() * 16,
      maxLife: 34,
      color: "rgba(210, 215, 220, 0.85)",
      size: 3 + Math.random() * 4,
      kind: "smoke",
    });
  }
  spawnParticleBurst(x, y, {
    count: 5,
    colors: ["#fb923c", "#ef4444", "#fef08a"],
    speed: 2,
    kind: "spark",
    spread: Math.PI * 1.2,
    baseAngle: -Math.PI / 2,
  });
  sound.fireballLaunch();
}

function getFireballStats() {
  const level = getCurrentLevel();
  return {
    speed: level.fireballSpeed ?? NUCLEAR_BALL_SPEED,
    radius: level.fireballRadius ?? NUCLEAR_BALL_RADIUS,
    homing: level.fireballHoming ?? 0,
    aimLead: level.fireballAimLead ?? FIREBALL_AIM_LEAD,
    dualBurst: !!level.fireballDualBurst,
  };
}

function spawnReactorProjectileFromVent(vent, stats) {
  const predX = submarine.x + (submarine.x - submarine.lastX) * stats.aimLead;
  const predY = submarine.y + (submarine.y - submarine.lastY) * stats.aimLead;
  const dx = predX - vent.x;
  const dy = predY - vent.y;
  const dist = Math.hypot(dx, dy) || 1;

  reactorProjectiles.push({
    x: vent.x,
    y: vent.y,
    vx: (dx / dist) * stats.speed,
    vy: (dy / dist) * stats.speed,
    radius: stats.radius,
    homing: stats.homing,
    trail: [],
    age: 0,
  });
}

function spawnReactorProjectile() {
  const facility = getActiveFacility();
  if (!facility) return;

  const vents = getCoolingTowerVents(facility);
  const stats = getFireballStats();
  const activeVents = stats.dualBurst ? vents : [vents[Math.random() < 0.5 ? 0 : 1]];

  for (const vent of activeVents) {
    spawnPipeBurst(vent.x, vent.y);
    spawnReactorProjectileFromVent(vent, stats);
  }
}

function updateReactorBurstTimer() {
  const facility = getActiveFacility();
  if (!facility) return;

  const now = performance.now();
  if (now >= nextReactorBurstTime) {
    spawnReactorProjectile();
    nextReactorBurstTime = now + randomReactorBurstDelay();
  }

  if (reactorGlow > 0) {
    reactorGlow = Math.max(0, reactorGlow - 0.04);
  }
}

function reactorProjectileHitsSubmarine(proj) {
  const hw = getSubHullHalfW();
  const hh = getSubHullHalfH();
  const closestX = Math.max(submarine.x - hw, Math.min(proj.x, submarine.x + hw));
  const closestY = Math.max(submarine.y - hh, Math.min(proj.y, submarine.y + hh));
  const dx = proj.x - closestX;
  const dy = proj.y - closestY;
  return dx * dx + dy * dy <= (proj.radius + 6) * (proj.radius + 6);
}

function updateReactorProjectiles() {
  reactorProjectiles = reactorProjectiles.filter((proj) => {
    proj.age += 1;
    proj.trail.push({ x: proj.x, y: proj.y });
    if (proj.trail.length > 18) proj.trail.shift();

    if (proj.age % 2 === 0) {
      particles.push({
        x: proj.x - proj.vx * 0.6,
        y: proj.y - proj.vy * 0.6,
        vx: -proj.vx * 0.06 + (Math.random() - 0.5) * 0.6,
        vy: -proj.vy * 0.06 + (Math.random() - 0.5) * 0.6,
        life: 10 + Math.random() * 10,
        maxLife: 20,
        color: Math.random() > 0.4 ? "#fb923c" : "#ef4444",
        size: 3 + Math.random() * 5,
        kind: "ember",
      });
    }

    if (proj.homing > 0) {
      const dx = submarine.x - proj.x;
      const dy = submarine.y - proj.y;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = Math.hypot(proj.vx, proj.vy) || getFireballStats().speed;
      proj.vx += (dx / dist) * proj.homing;
      proj.vy += (dy / dist) * proj.homing;
      const curSpd = Math.hypot(proj.vx, proj.vy) || 1;
      proj.vx = (proj.vx / curSpd) * spd;
      proj.vy = (proj.vy / curSpd) * spd;
    }

    proj.x += proj.vx;
    proj.y += proj.vy;

    if (reactorProjectileHitsSubmarine(proj)) {
      beginDefeatSequence(`Hit by a nuclear fireball! Final score: ${score}`);
      return false;
    }

    if (proj.x < -40 || proj.x > WIDTH + 40 || proj.y < -40 || proj.y > HEIGHT + 40) {
      return false;
    }

    return true;
  });
}

function drawReactorProjectiles() {
  for (const proj of reactorProjectiles) {
    if (proj.trail.length >= 2) {
      for (let i = 1; i < proj.trail.length; i++) {
        const t = i / proj.trail.length;
        const pt = proj.trail[i];
        const prev = proj.trail[i - 1];
        ctx.strokeStyle = `rgba(255, ${Math.floor(80 + t * 100)}, 0, ${0.15 + t * 0.45})`;
        ctx.lineWidth = 4 + t * 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(254, 240, 138, 0.35)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < proj.trail.length; i++) {
        const pt = proj.trail[i];
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }

    const r = proj.radius;
    const glow = ctx.createRadialGradient(proj.x, proj.y, 1, proj.x, proj.y, r * 2.8);
    glow.addColorStop(0, "rgba(254, 202, 202, 0.95)");
    glow.addColorStop(0.35, "rgba(239, 68, 68, 0.65)");
    glow.addColorStop(0.7, "rgba(220, 38, 38, 0.3)");
    glow.addColorStop(1, "rgba(127, 29, 29, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, r * 2.8, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(proj.x - r * 0.2, proj.y - r * 0.2, 1, proj.x, proj.y, r);
    core.addColorStop(0, "#fecaca");
    core.addColorStop(0.4, "#ef4444");
    core.addColorStop(1, "#991b1b");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(254, 240, 138, 0.7)";
    ctx.beginPath();
    ctx.arc(proj.x - r * 0.28, proj.y - r * 0.28, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPipeBurstGlow() {
  if (reactorGlow <= 0) return;
  ctx.fillStyle = `rgba(239, 68, 68, ${reactorGlow * 0.4})`;
  ctx.beginPath();
  ctx.arc(pipeBurstX, pipeBurstY, 18 + reactorGlow * 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(254, 240, 138, ${reactorGlow * 0.35})`;
  ctx.beginPath();
  ctx.arc(pipeBurstX, pipeBurstY, 8 + reactorGlow * 4, 0, Math.PI * 2);
  ctx.fill();
}

function snapshotFromPlayerSub() {
  return {
    x: submarine.x - submarine.width / 2,
    y: submarine.y - submarine.height / 2,
    width: submarine.width,
    height: submarine.height,
    cx: submarine.x,
    cy: submarine.y,
    domeX: submarine.x,
    domeY: submarine.y,
    leftTowerX: submarine.x - submarine.width * 0.28,
    rightTowerX: submarine.x + submarine.width * 0.28,
    towerLipY: submarine.y - submarine.height * 0.55,
    baseY: submarine.y + submarine.height / 2,
  };
}

function snapshotFromEnemySub(es) {
  return {
    x: es.x - es.width / 2,
    y: es.y - es.height / 2,
    width: es.width,
    height: es.height,
    cx: es.x,
    cy: es.y,
    domeX: es.x,
    domeY: es.y,
    leftTowerX: es.x - es.width * 0.28,
    rightTowerX: es.x + es.width * 0.28,
    towerLipY: es.y - es.height * 0.55,
    baseY: es.y + es.height / 2,
  };
}

function snapshotFacility(f) {
  const layout = getFacilityLayout(f);
  return {
    x: f.x,
    y: f.y,
    width: f.width,
    height: f.height,
    cx: f.x + f.width / 2,
    cy: f.y + f.height / 2,
    domeX: layout.domeX,
    domeY: layout.domeY,
    leftTowerX: layout.leftTowerX,
    rightTowerX: layout.rightTowerX,
    towerLipY: layout.towerLipY,
    baseY: layout.baseY,
  };
}

function buildVictoryExplosionQueue(f) {
  return [
    { at: 0, x: f.domeX, y: f.domeY, kind: "core" },
    { at: 200, x: f.cx, y: f.cy - f.height * 0.1, kind: "blast" },
    { at: 950, x: f.leftTowerX, y: f.towerLipY - 24, kind: "tower" },
    { at: 1150, x: f.rightTowerX, y: f.towerLipY - 24, kind: "tower" },
    { at: 1500, x: f.cx, y: f.cy, kind: "blast" },
  ];
}

function spawnKaboomParticles(f) {
  const colors = ["#ffffff", "#fef08a", "#fb923c", "#ef4444", "#f97316", "#fbbf24"];

  for (let i = 0; i < 140; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 7 + Math.random() * 22;
    particles.push({
      x: f.cx + (Math.random() - 0.5) * f.width * 0.55,
      y: f.cy + (Math.random() - 0.5) * f.height * 0.45,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4,
      life: 40 + Math.random() * 50,
      maxLife: 90,
      color: colors[i % colors.length],
      size: 2 + Math.random() * 10,
      kind: i % 3 === 0 ? "spark" : "ember",
    });
  }

  for (let i = 0; i < 45; i++) {
    particles.push({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT * 0.72,
      vx: (Math.random() - 0.5) * 4,
      vy: -1.5 - Math.random() * 5,
      life: 45 + Math.random() * 55,
      maxLife: 100,
      color: `rgba(${150 + Math.floor(Math.random() * 80)}, ${70 + Math.floor(Math.random() * 50)}, 35, 0.7)`,
      size: 10 + Math.random() * 24,
      kind: "smoke",
    });
  }
}

function createKaboomShockwaves(now) {
  return [
    {
      bornAt: now,
      radius: 0,
      maxRadius: Math.hypot(WIDTH, HEIGHT) * 1.08,
      width: 34,
      color: "255, 220, 120",
    },
    {
      bornAt: now + 130,
      radius: 0,
      maxRadius: Math.hypot(WIDTH, HEIGHT) * 0.88,
      width: 22,
      color: "255, 120, 60",
    },
    {
      bornAt: now + 260,
      radius: 0,
      maxRadius: Math.hypot(WIDTH, HEIGHT) * 0.68,
      width: 14,
      color: "255, 255, 255",
    },
  ];
}

function drawKaboomScreenEffects(effect) {
  if (!effect) return;

  const now = performance.now();
  const { cx, cy } = effect;

  if (effect.shockwaves?.length) {
    for (const sw of effect.shockwaves) {
      const swElapsed = now - sw.bornAt;
      if (swElapsed < 0) continue;
      const t = Math.min(1, swElapsed / 1500);
      const radius = sw.maxRadius * t;
      const alpha = (1 - t) * 0.9;
      ctx.strokeStyle = `rgba(${sw.color}, ${alpha})`;
      ctx.lineWidth = sw.width * (1 - t * 0.55);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0, radius), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (effect.screenFlash > 0) {
    const flash = effect.screenFlash * getVfxMul();
    if (flash <= 0) return;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(WIDTH, HEIGHT));
    grad.addColorStop(0, `rgba(255, 255, 255, ${flash * 0.98})`);
    grad.addColorStop(0.28, `rgba(255, 210, 90, ${flash * 0.82})`);
    grad.addColorStop(0.55, `rgba(255, 90, 35, ${flash * 0.55})`);
    grad.addColorStop(0.82, `rgba(180, 30, 10, ${flash * 0.28})`);
    grad.addColorStop(1, `rgba(40, 10, 5, ${flash * 0.12})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function triggerBattleKaboom(es) {
  const f = snapshotFromEnemySub(es);
  const now = performance.now();
  spawnKaboomParticles(f);
  spawnReactorMeltdownExplosion(f.cx, f.cy, "core");
  spawnReactorMeltdownExplosion(f.cx, f.cy - 8, "final");
  battleKaboom = {
    startedAt: now,
    screenFlash: 1,
    shockwaves: createKaboomShockwaves(now),
    cx: f.cx,
    cy: f.cy,
  };
  sound.kaboom();
}

function updateBattleKaboom() {
  if (!battleKaboom) return;
  const elapsed = performance.now() - battleKaboom.startedAt;
  battleKaboom.screenFlash = Math.max(0, 1 - elapsed / VICTORY_SCREEN_FLASH_DURATION);
  if (elapsed > VICTORY_SCREEN_FLASH_DURATION + 1500) {
    battleKaboom = null;
  }
}

function getBattleKaboomShake() {
  if (!battleKaboom) return { x: 0, y: 0 };
  const elapsed = performance.now() - battleKaboom.startedAt;
  if (elapsed > 900) return { x: 0, y: 0 };
  const intensity = 1 - elapsed / 900;
  return {
    x: (Math.random() - 0.5) * 18 * intensity,
    y: (Math.random() - 0.5) * 14 * intensity,
  };
}

function onEnemyUnitDestroyed(es) {
  score += 200;
  updateHud();

  if (!hasLivingEnemies()) {
    battleKaboom = null;
    beginVictorySequence(es);
    return;
  }

  triggerBattleKaboom(es);
}

function spawnFullScreenKaboom(f) {
  spawnKaboomParticles(f);
  victorySequence.shockwaves = createKaboomShockwaves(performance.now());
}

function spawnReactorMeltdownExplosion(x, y, kind = "blast") {
  const colors = ["#ef4444", "#f97316", "#fbbf24", "#fef08a", "#78716c"];
  const isCore = kind === "core";
  const isFinal = kind === "final";
  const isTower = kind === "tower";
  const soundSize = isFinal ? "large" : isCore ? "large" : "medium";
  const burstCount = isFinal ? 28 : isCore ? 18 : isTower ? 12 : 14;

  spawnExplosion(x, y, colors[0], false, soundSize);
  if (isFinal || isCore) {
    spawnExplosion(x, y - 8, "#f97316", false, "large");
    spawnExplosion(x + 12, y + 6, "#fbbf24", false, "medium");
  }

  spawnParticleBurst(x, y, {
    count: burstCount,
    colors,
    speed: isFinal ? 4.2 : isCore ? 3.4 : 2.6,
    kind: "spark",
    spread: Math.PI * 2,
    baseAngle: 0,
  });

  const smokeCount = isFinal ? 14 : isCore ? 9 : 5;
  for (let i = 0; i < smokeCount; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * (isFinal ? 40 : 24),
      y: y + (Math.random() - 0.5) * 12,
      vx: (Math.random() - 0.5) * (isFinal ? 2.2 : 1.4),
      vy: -1.4 - Math.random() * (isFinal ? 3 : 2),
      life: 30 + Math.random() * (isFinal ? 40 : 24),
      maxLife: isFinal ? 70 : 54,
      color: `rgba(${120 + Math.floor(Math.random() * 40)}, ${115 + Math.floor(Math.random() * 30)}, ${110 + Math.floor(Math.random() * 25)}, 0.55)`,
      size: 5 + Math.random() * (isFinal ? 10 : 6),
      kind: "smoke",
    });
  }

  if (isFinal) {
    sound.explosion(false, "large");
  }
}

function triggerVictoryMegaBoom() {
  const vs = victorySequence;
  if (!vs || vs.megaBoomFired) return;

  vs.megaBoomFired = true;
  vs.screenFlash = 1;
  vs.showFacility = false;
  if (vs.outcome === "lose") {
    vs.hidePlayerSub = true;
  }
  spawnFullScreenKaboom(vs.facility);
  sound.kaboom();
}

function beginCinematicSequence(target, outcome, endMessage) {
  if (victorySequence) return;

  const isWin = outcome === "win";

  gameRunning = false;
  gamePaused = false;
  pauseStartedAt = 0;
  pausePanel.classList.add("hidden");
  pauseBtn.textContent = "Pause";
  keys.clear();
  torpedoes = [];
  reactorProjectiles = [];
  enemyTorpedoes = [];

  let snapshot;
  if (isWin) {
    snapshot = isSubBattleLevel() ? snapshotFromEnemySub(target) : snapshotFacility(target);
  } else {
    snapshot = snapshotFromPlayerSub();
    submarine.health = 0;
    updateHud();
  }

  const defaultMessage = isWin
    ? isSubBattleLevel()
      ? getSubBattleVictoryMessage()
      : `Nuclear facility destroyed. Final score: ${score}`
    : isSubBattleLevel()
      ? `Submarine destroyed! Final score: ${score}`
      : `Hit by a nuclear fireball! Final score: ${score}`;

  victorySequence = {
    outcome,
    endMessage: endMessage ?? defaultMessage,
    startedAt: performance.now(),
    facility: snapshot,
    isSubBattle: isSubBattleLevel(),
    showFacility: isWin && !isSubBattleLevel(),
    hidePlayerSub: false,
    explosionDone: false,
    megaBoomFired: false,
    screenFlash: 0,
    shockwaves: [],
    successAlpha: 0,
    successSoundPlayed: false,
    submergeStarted: false,
    retreatStarted: false,
    diveTargetY: null,
    explosionQueue: buildVictoryExplosionQueue(snapshot),
    nextExplosionIndex: 0,
  };
}

function beginVictorySequence(target) {
  beginCinematicSequence(target, "win");
}

function beginDefeatSequence(message) {
  beginCinematicSequence(null, "lose", message);
}

function getVictoryShake() {
  if (!victorySequence || victorySequence.explosionDone) return { x: 0, y: 0 };
  const elapsed = performance.now() - victorySequence.startedAt;
  if (elapsed > VICTORY_EXPLODE_DURATION) return { x: 0, y: 0 };
  let intensity = 1 - elapsed / VICTORY_EXPLODE_DURATION;
  if (victorySequence.megaBoomFired && elapsed < VICTORY_MEGA_BOOM_AT + 900) {
    intensity = Math.max(intensity, 1 - (elapsed - VICTORY_MEGA_BOOM_AT) / 900);
  }
  return {
    x: (Math.random() - 0.5) * 18 * intensity,
    y: (Math.random() - 0.5) * 14 * intensity,
  };
}

function updateVictoryExplosions(elapsed) {
  const vs = victorySequence;
  while (
    vs.nextExplosionIndex < vs.explosionQueue.length &&
    elapsed >= vs.explosionQueue[vs.nextExplosionIndex].at
  ) {
    const blast = vs.explosionQueue[vs.nextExplosionIndex];
    spawnReactorMeltdownExplosion(blast.x, blast.y, blast.kind);
    vs.nextExplosionIndex += 1;
  }
}

function updateVictorySequence() {
  const vs = victorySequence;
  if (!vs) return;

  const elapsed = performance.now() - vs.startedAt;

  if (!vs.megaBoomFired && elapsed >= VICTORY_MEGA_BOOM_AT) {
    triggerVictoryMegaBoom();
  }

  if (vs.megaBoomFired) {
    const flashElapsed = elapsed - VICTORY_MEGA_BOOM_AT;
    vs.screenFlash = Math.max(0, 1 - flashElapsed / VICTORY_SCREEN_FLASH_DURATION);
  }

  updateVictoryExplosions(elapsed);

  if (vs.megaBoomFired) {
    vs.showFacility = false;
  }

  if (!vs.explosionDone && elapsed >= VICTORY_EXPLODE_DURATION) {
    vs.showFacility = false;
    vs.explosionDone = true;
  }

  if (elapsed >= VICTORY_SUCCESS_DELAY) {
    vs.successAlpha = Math.min(1, (elapsed - VICTORY_SUCCESS_DELAY) / VICTORY_SUCCESS_FADE);
    if (vs.successAlpha >= 1 && !vs.successSoundPlayed && vs.outcome === "win") {
      sound.missionSuccessStinger();
      vs.successSoundPlayed = true;
    }
  }

  if (vs.outcome === "win") {
    if (elapsed >= VICTORY_SUBMERGE_DELAY) {
      if (!vs.submergeStarted) {
        vs.submergeStarted = true;
        vs.diveTargetY = isSubBattleLevel()
          ? clampOceanY(submarine.x, submarine.y + 35, getSubHullHalfH())
          : clampSubYForX(
              submarine.x,
              getSandSurfaceY(submarine.x) - getSubHullHalfH() - SUB_SAND_CLEARANCE
            );
      }
      submarine.y += (vs.diveTargetY - submarine.y) * 0.042;
    }

    if (elapsed >= VICTORY_RETREAT_DELAY) {
      vs.retreatStarted = true;
      submarine.x -= VICTORY_RETREAT_SPEED;
      submarine.y = isSubBattleLevel()
        ? clampOceanY(submarine.x, submarine.y, getSubHullHalfH())
        : clampSubYForX(submarine.x, submarine.y);
      submarine.turretAngle += (-Math.PI * 0.12 - submarine.turretAngle) * 0.04;
    }

    updateParticles();

    if (vs.retreatStarted && submarine.x + getSubHullHalfW() < -60) {
      finishCinematicSequence();
    }
    return;
  }

  updateParticles();

  if (elapsed >= VICTORY_RETREAT_DELAY) {
    finishCinematicSequence();
  }
}

function finishCinematicSequence() {
  const vs = victorySequence;
  if (!vs) return;
  const won = vs.outcome === "win";
  const message = vs.endMessage;
  victorySequence = null;
  endGame(won, message, true);
}

function drawVictoryFacility() {
  const vs = victorySequence;
  if (!vs?.showFacility || vs.isSubBattle) return;

  const f = vs.facility;
  const elapsed = performance.now() - vs.startedAt;
  const flash = Math.max(0, 1 - elapsed / 1200) * 0.55;
  const shakeX = Math.sin(elapsed * 0.04) * 3 * flash;

  ctx.save();
  ctx.translate(shakeX, 0);
  drawNuclearFacility({
    type: "nuclear",
    x: f.x,
    y: f.y,
    width: f.width,
    height: f.height,
    health: 1,
    maxHealth: 1,
  });
  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 90, 30, ${flash})`;
    ctx.fillRect(f.x, f.y, f.width, f.height);
    ctx.fillStyle = `rgba(255, 220, 120, ${flash * 0.45})`;
    ctx.fillRect(f.x + f.width * 0.3, f.y + f.height * 0.1, f.width * 0.4, f.height * 0.55);
  }
  ctx.restore();
}

function drawVictoryScreenEffects() {
  const vs = victorySequence;
  if (!vs) return;
  drawKaboomScreenEffects({
    cx: vs.facility.cx,
    cy: vs.facility.cy,
    shockwaves: vs.shockwaves,
    screenFlash: vs.screenFlash,
  });
}

function drawVictoryBanner() {
  const vs = victorySequence;
  if (!vs || vs.successAlpha <= 0) return;

  const alpha = vs.successAlpha;
  const isWin = vs.outcome === "win";
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 56px Segoe UI, system-ui, sans-serif";
  ctx.shadowColor = isWin ? "rgba(56, 189, 248, 0.85)" : "rgba(248, 113, 113, 0.85)";
  ctx.shadowBlur = 28;
  ctx.fillStyle = isWin ? "#7dd3fc" : "#f87171";
  ctx.fillText(isWin ? "MISSION SUCCESS" : "MISSION FAILED", WIDTH / 2, HEIGHT * 0.36);
  ctx.shadowBlur = 0;
  ctx.font = "500 18px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "rgba(226, 240, 255, 0.9)";
  ctx.fillText(`Score: ${score}`, WIDTH / 2, HEIGHT * 0.36 + 44);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function checkWin() {
  if (isSubBattleLevel()) {
    if (!hasLivingEnemies() && enemySubs.length > 0 && gameRunning && !victorySequence) {
      beginVictorySequence(enemySubs[0]);
    }
    return;
  }

  const remaining = buildings.filter((b) => b.health > 0).length;
  if (remaining === 0 && gameRunning && !victorySequence) {
    const facility = buildings[0];
    if (facility) beginVictorySequence(facility);
  }
}

function getFacilityLandStart() {
  return getLandStart() + 20;
}

function getSandSurfaceY(x) {
  const plateauStart = getFacilityLandStart();
  if (x >= plateauStart) {
    return SAND_ORIGIN_Y - plateauStart * BEACH_SLOPE;
  }
  return SAND_ORIGIN_Y - x * BEACH_SLOPE;
}

function isBelowSand(x, y, margin = 0) {
  return y >= getSandSurfaceY(x) - margin;
}

function getShorelineX() {
  return (SAND_ORIGIN_Y - WATER_LINE) / BEACH_SLOPE;
}

function getLandStart() {
  return getShorelineX() + 35;
}

function traceSandSurface(fromX, toX, step = 6) {
  const points = [];
  for (let x = fromX; x <= toX; x += step) {
    points.push({ x, y: getSandSurfaceY(x) });
  }
  if (points[points.length - 1].x !== toX) {
    points.push({ x: toX, y: getSandSurfaceY(toX) });
  }
  return points;
}

function fillSandPolygon() {
  const top = traceSandSurface(0, WIDTH);
  ctx.beginPath();
  ctx.moveTo(top[0].x, top[0].y);
  for (let i = 1; i < top.length; i++) ctx.lineTo(top[i].x, top[i].y);
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.closePath();

  const sandGrad = ctx.createLinearGradient(0, WATER_LINE - 40, 0, HEIGHT);
  sandGrad.addColorStop(0, "#dcc088");
  sandGrad.addColorStop(0.2, "#c9a96a");
  sandGrad.addColorStop(0.45, "#a8844a");
  sandGrad.addColorStop(0.72, "#735934");
  sandGrad.addColorStop(1, "#3d3020");
  ctx.fillStyle = sandGrad;
  ctx.fill();

  const depthTint = ctx.createLinearGradient(0, 0, WIDTH, 0);
  depthTint.addColorStop(0, "rgba(40, 60, 80, 0.12)");
  depthTint.addColorStop(0.55, "rgba(0, 0, 0, 0)");
  depthTint.addColorStop(1, "rgba(255, 230, 180, 0.08)");
  ctx.fillStyle = depthTint;
  ctx.fill();
}

function getSubmergedSurfacePoints(maxX, step = 4) {
  const points = [];
  for (let x = 0; x <= maxX; x += step) {
    const sandY = getSandSurfaceY(x);
    if (sandY > WATER_LINE) points.push({ x, y: sandY });
  }
  return points;
}

function clipSubmergedWaterRegion(ctx, maxX) {
  const pts = getSubmergedSurfacePoints(maxX);
  if (pts.length < 2) return null;

  ctx.beginPath();
  ctx.moveTo(pts[0].x, WATER_LINE);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, WATER_LINE);
  for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.clip();
  return pts;
}

function drawExposedSandCap() {
  const pts = [];
  for (let x = 0; x <= WIDTH; x += 6) {
    const sy = getSandSurfaceY(x);
    if (sy < WATER_LINE) pts.push({ x, y: sy });
  }
  if (pts.length < 2) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, WATER_LINE);
  ctx.closePath();

  const capGrad = ctx.createLinearGradient(0, pts[0].y, 0, WATER_LINE + 20);
  capGrad.addColorStop(0, "#e8d4a0");
  capGrad.addColorStop(0.55, "#d4b06a");
  capGrad.addColorStop(1, "#b8945a");
  ctx.fillStyle = capGrad;
  ctx.fill();
  ctx.restore();

  drawSandSurfaceEdge();
}

function drawSandMoisture() {
  ctx.save();
  try {
    ctx.beginPath();
    ctx.moveTo(0, getSandSurfaceY(0));
    for (let x = 6; x <= WIDTH; x += 6) ctx.lineTo(x, getSandSurfaceY(x));
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.lineTo(0, HEIGHT);
    ctx.closePath();
    ctx.clip();

    for (let x = 0; x <= WIDTH; x += 12) {
      const surface = getSandSurfaceY(x);
      if (surface > WATER_LINE && surface < WATER_LINE + 22) {
        ctx.fillStyle = "rgba(180, 150, 100, 0.12)";
        ctx.fillRect(x, surface - 2, 12, 6);
      }
    }

    const shoreline = getShorelineX();
    for (let x = Math.max(0, shoreline - 90); x <= shoreline + 40; x += 3) {
      const surface = getSandSurfaceY(x);
      if (surface > WATER_LINE + 4) continue;
      const dryGrad = ctx.createLinearGradient(x, surface - 16, x, surface + 6);
      dryGrad.addColorStop(0, "rgba(255, 245, 210, 0.45)");
      dryGrad.addColorStop(1, "rgba(210, 170, 100, 0.15)");
      ctx.fillStyle = dryGrad;
      ctx.fillRect(x, surface - 16, 3, 22);
    }
  } finally {
    ctx.restore();
  }
}

function drawSandStrata() {
  ctx.save();
  try {
    ctx.beginPath();
    ctx.moveTo(0, getSandSurfaceY(0));
    for (let x = 6; x <= WIDTH; x += 6) ctx.lineTo(x, getSandSurfaceY(x));
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.lineTo(0, HEIGHT);
    ctx.closePath();
    ctx.clip();

    ctx.strokeStyle = "rgba(80, 55, 25, 0.18)";
    ctx.lineWidth = 1;
    for (let layer = 0; layer < 16; layer++) {
      const baseY = SAND_ORIGIN_Y + 50 - layer * 20;
      ctx.beginPath();
      let started = false;
      for (let x = 0; x <= WIDTH; x += 10) {
        const surface = getSandSurfaceY(x);
        const y = Math.min(baseY + Math.sin(x * 0.025 + layer * 1.3) * 4, surface - 8);
        if (y > HEIGHT - 10) continue;
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      if (started) ctx.stroke();
    }

    for (let i = 0; i < 120; i++) {
      const px = (i * 97 + 13) % WIDTH;
      const depth = (i * 53) % 140;
      const py = getSandSurfaceY(px) + depth;
      if (py > HEIGHT - 6 || py < getSandSurfaceY(px) + 4) continue;
      const grain = 0.6 + (i % 5) * 0.25;
      ctx.fillStyle = i % 3 === 0 ? `rgba(60, 40, 20, ${grain * 0.12})` : `rgba(240, 220, 170, ${grain * 0.1})`;
      ctx.beginPath();
      ctx.arc(px, py, 0.8 + (i % 3) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 24; i++) {
      const px = 30 + (i * 61) % (WIDTH - 60);
      const py = getSandSurfaceY(px) + 10 + (i % 4) * 14;
      if (py > HEIGHT - 12 || py < getSandSurfaceY(px) + 5) continue;
      ctx.fillStyle = "rgba(120, 90, 60, 0.2)";
      ctx.beginPath();
      ctx.ellipse(px, py, 2 + (i % 2), 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } finally {
    ctx.restore();
  }
}

function drawSandSurfaceEdge() {
  ctx.strokeStyle = "rgba(255, 250, 230, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x <= WIDTH; x += 8) {
    const y = getSandSurfaceY(x) - 0.5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = "rgba(50, 35, 20, 0.15)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= WIDTH; x += 8) {
    const y = getSandSurfaceY(x) + 2;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawSky() {
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_LINE);
  grad.addColorStop(0, "#2f6f96");
  grad.addColorStop(0.35, "#5a9ec4");
  grad.addColorStop(0.72, "#8ec4de");
  grad.addColorStop(1, "#b8d8ea");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, WATER_LINE);

  const sun = ctx.createRadialGradient(120, 50, 4, 120, 50, 80);
  sun.addColorStop(0, "rgba(255, 250, 220, 0.35)");
  sun.addColorStop(0.4, "rgba(255, 240, 200, 0.12)");
  sun.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, WIDTH, WATER_LINE);

  const haze = ctx.createLinearGradient(0, WATER_LINE - 80, 0, WATER_LINE);
  haze.addColorStop(0, "rgba(255, 255, 255, 0)");
  haze.addColorStop(1, "rgba(200, 220, 235, 0.5)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, WATER_LINE - 80, WIDTH, 80);

  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.beginPath();
  ctx.ellipse(220, 46, 74, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(258, 52, 56, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(820, 42, 90, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(862, 48, 62, 14, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSandCrossSection() {
  fillSandPolygon();
  drawSandMoisture();
  drawSandStrata();
  drawSandSurfaceEdge();
}

function drawGrassBackshore() {
  const landStart = getLandStart();
  const grassEnd = getFacilityLandStart() - 35;
  if (grassEnd <= landStart) return;

  ctx.beginPath();
  ctx.moveTo(landStart - 8, getSandSurfaceY(landStart - 8));
  for (let x = landStart - 8; x <= grassEnd; x += 6) {
    ctx.lineTo(x, getSandSurfaceY(x));
  }
  ctx.lineTo(grassEnd, 0);
  ctx.lineTo(landStart - 8, 0);
  ctx.closePath();

  const grassGrad = ctx.createLinearGradient(landStart, 0, grassEnd, getSandSurfaceY(grassEnd));
  grassGrad.addColorStop(0, "#6ea044");
  grassGrad.addColorStop(0.4, "#4d8a32");
  grassGrad.addColorStop(1, "#2d5a22");
  ctx.fillStyle = grassGrad;
  ctx.fill();

  for (let i = 0; i < 28; i++) {
    const gx = landStart + 10 + (i * 47) % (grassEnd - landStart - 20);
    if (gx >= grassEnd - 8) continue;
    const gy = getSandSurfaceY(gx) - 2;
    const gh = 6 + (i % 4) * 2;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(45, 80, 30, 0.55)" : "rgba(60, 100, 40, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 2, gy - gh, gx + 4, gy - 1);
    ctx.stroke();
  }
}

function drawSeawall() {
  const landStart = getLandStart();
  const wallX = landStart - 6;
  const wallTop = getSandSurfaceY(wallX) - 52;
  const wallBottom = getSandSurfaceY(wallX) + 6;
  const wallH = wallBottom - wallTop;

  const wallGrad = ctx.createLinearGradient(wallX, wallTop, wallX + 10, wallTop);
  wallGrad.addColorStop(0, "#8a8a8a");
  wallGrad.addColorStop(0.5, "#6e6e6e");
  wallGrad.addColorStop(1, "#505050");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(wallX, wallTop, 10, wallH);

  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fillRect(wallX + 1, wallTop, 2, wallH);

  ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
  for (let y = wallTop + 10; y < wallBottom - 4; y += 16) {
    ctx.fillRect(wallX, y, 10, 2);
  }

  ctx.fillStyle = "#4a4a4a";
  ctx.fillRect(wallX - 3, wallBottom - 5, 16, 7);
  ctx.fillStyle = "rgba(120, 120, 120, 0.4)";
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(wallX - 2 + i * 3, wallBottom - 4, 2, 3);
  }
}

function drawWaterColumn() {
  const shoreline = getShorelineX();
  const waterEndX = Math.min(WIDTH, shoreline + 60);
  const submerged = getSubmergedSurfacePoints(waterEndX);
  if (submerged.length < 2) {
    drawExposedSandCap();
    return;
  }

  const firstX = submerged[0].x;
  const lastX = submerged[submerged.length - 1].x;

  ctx.save();
  clipSubmergedWaterRegion(ctx, waterEndX);

  const waterGrad = ctx.createLinearGradient(0, WATER_LINE, 0, HEIGHT);
  waterGrad.addColorStop(0, "rgba(55, 130, 175, 0.42)");
  waterGrad.addColorStop(0.3, "rgba(25, 85, 130, 0.52)");
  waterGrad.addColorStop(0.65, "rgba(12, 55, 95, 0.58)");
  waterGrad.addColorStop(1, "rgba(5, 30, 55, 0.68)");
  ctx.fillStyle = waterGrad;
  ctx.fillRect(firstX, WATER_LINE, lastX - firstX + 4, HEIGHT - WATER_LINE);

  const deepLeft = ctx.createLinearGradient(0, WATER_LINE, 400, WATER_LINE);
  deepLeft.addColorStop(0, "rgba(8, 45, 75, 0.35)");
  deepLeft.addColorStop(1, "rgba(8, 45, 75, 0)");
  ctx.fillStyle = deepLeft;
  ctx.fillRect(firstX, WATER_LINE, Math.min(400, lastX) - firstX, HEIGHT - WATER_LINE);

  const sunStreak = ctx.createLinearGradient(firstX + 80, WATER_LINE, firstX + 280, WATER_LINE + 120);
  sunStreak.addColorStop(0, "rgba(255, 255, 255, 0.08)");
  sunStreak.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sunStreak;
  ctx.fillRect(firstX, WATER_LINE, Math.min(300, lastX - firstX), HEIGHT - WATER_LINE);
  ctx.restore();

  const t = performance.now() * 0.001;
  const swashStart = Math.max(firstX, shoreline - 60);
  ctx.save();
  const swashPts = submerged.filter((p) => p.x >= swashStart);
  if (swashPts.length >= 2) {
    ctx.beginPath();
    ctx.moveTo(swashPts[0].x, WATER_LINE);
    for (let i = 1; i < swashPts.length; i++) ctx.lineTo(swashPts[i].x, WATER_LINE);
    for (let i = swashPts.length - 1; i >= 0; i--) ctx.lineTo(swashPts[i].x, swashPts[i].y);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = "rgba(100, 170, 210, 0.22)";
    ctx.fillRect(swashStart, WATER_LINE, lastX - swashStart + 4, 35);
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = firstX; x <= lastX; x += 18) {
    const wy = WATER_LINE + Math.sin(x * 0.04 + t * 1.4) * 2.5;
    if (x === firstX) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = firstX; x <= lastX; x += 18) {
    const wy = WATER_LINE + 3 + Math.sin(x * 0.04 + t * 1.4 + 1) * 2;
    if (x === firstX) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(220, 240, 255, 0.12)";
  ctx.fillRect(swashStart, WATER_LINE, lastX - swashStart + 4, 8);

  drawExposedSandCap();
}

function drawBuildings() {
  if (victorySequence?.showFacility) {
    drawVictoryFacility();
    return;
  }
  for (const b of buildings) {
    if (b.health <= 0) continue;
    drawNuclearFacility(b);
  }
}

function drawCoolingTower(ctx, cx, baseY, w, h, damageRatio, t) {
  const lipY = baseY - h;
  const throatW = w * 0.22;

  ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
  ctx.beginPath();
  ctx.ellipse(cx + 4, baseY + 5, w * 0.38, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const shellGrad = ctx.createLinearGradient(cx - w * 0.5, baseY, cx + w * 0.5, baseY);
  shellGrad.addColorStop(0, "#8a8f94");
  shellGrad.addColorStop(0.18, "#b8bcc0");
  shellGrad.addColorStop(0.45, "#d2d5d8");
  shellGrad.addColorStop(0.72, "#aeb3b8");
  shellGrad.addColorStop(1, "#6e7378");
  ctx.fillStyle = shellGrad;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.36, baseY);
  ctx.quadraticCurveTo(cx - w * 0.58, baseY - h * 0.48, cx - throatW, lipY + h * 0.08);
  ctx.lineTo(cx - throatW * 0.82, lipY);
  ctx.quadraticCurveTo(cx, lipY - h * 0.04, cx + throatW * 0.82, lipY);
  ctx.lineTo(cx + throatW, lipY + h * 0.08);
  ctx.quadraticCurveTo(cx + w * 0.58, baseY - h * 0.48, cx + w * 0.36, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(55, 60, 65, 0.35)";
  ctx.beginPath();
  ctx.moveTo(cx - throatW * 0.7, lipY + 2);
  ctx.quadraticCurveTo(cx, lipY - h * 0.02, cx + throatW * 0.7, lipY + 2);
  ctx.lineTo(cx + throatW * 0.55, lipY + h * 0.07);
  ctx.quadraticCurveTo(cx, lipY + h * 0.03, cx - throatW * 0.55, lipY + h * 0.07);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(70, 75, 80, 0.35)";
  ctx.lineWidth = 0.8;
  for (let i = 1; i < 7; i++) {
    const ly = baseY - (h / 7) * i;
    const lw = w * (0.34 + (i / 7) * 0.2);
    ctx.beginPath();
    ctx.moveTo(cx - lw, ly);
    ctx.lineTo(cx + lw, ly);
    ctx.stroke();
  }

  ctx.fillStyle = "#9aa0a6";
  ctx.fillRect(cx - w * 0.38, baseY - 7, w * 0.76, 7);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(cx - w * 0.34, baseY - h * 0.42, w * 0.08, h * 0.55);

  const rimW = w * 0.28;
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(cx - rimW / 2, lipY - 4, rimW, 8);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillRect(cx - rimW * 0.35, lipY - 3, rimW * 0.25, 6);

  const plumeAlpha = 0.22 + damageRatio * 0.25;
  for (let i = 0; i < 5; i++) {
    const drift = Math.sin(t * 0.8 + i + cx) * 8;
    const sy = lipY - 6 - i * 10 - Math.sin(t * 1.2 + i) * 3;
    ctx.fillStyle = `rgba(225, 230, 235, ${plumeAlpha - i * 0.035})`;
    ctx.beginPath();
    ctx.ellipse(cx + drift, sy, w * (0.24 - i * 0.028), 8 + i * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (damageRatio > 0.25) {
    ctx.strokeStyle = `rgba(35, 30, 25, ${0.25 + damageRatio * 0.35})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.08, lipY + h * 0.2);
    ctx.lineTo(cx + w * 0.04, lipY + h * 0.45);
    ctx.lineTo(cx - w * 0.02, lipY + h * 0.32);
    ctx.stroke();
  }
}

function drawReactorCoreGlow(f) {
  const core = getReactorCore(f);
  const t = performance.now() * 0.003;
  const pulse = 0.35 + Math.sin(t) * 0.08 + reactorCorePulse * 0.45;
  const damageRatio = 1 - f.health / f.maxHealth;

  ctx.fillStyle = `rgba(251, 191, 36, ${pulse * 0.18})`;
  ctx.beginPath();
  ctx.arc(core.x, core.y, core.r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(249, 115, 22, ${pulse * (0.25 + damageRatio * 0.2)})`;
  ctx.beginPath();
  ctx.arc(core.x, core.y, core.r * 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(254, 240, 138, ${0.25 + pulse * 0.35})`;
  ctx.beginPath();
  ctx.arc(core.x - core.r * 0.15, core.y - core.r * 0.1, core.r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawContainmentBuilding(ctx, x, baseY, w, h, damageRatio, t) {
  const topY = baseY - h;
  const domeR = w * 0.48;
  const domeCy = topY + domeR * 0.35;

  const wallGrad = ctx.createLinearGradient(x, topY, x + w, baseY);
  wallGrad.addColorStop(0, "#8b939e");
  wallGrad.addColorStop(0.3, "#b8c0c9");
  wallGrad.addColorStop(0.65, "#9aa3ad");
  wallGrad.addColorStop(1, "#5c6670");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(x, domeCy, w, h - domeR * 0.35);

  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = "rgba(60, 65, 72, 0.12)";
    ctx.fillRect(x + 8 + i * (w / 5), domeCy + 10, 2, h - domeR * 0.35 - 16);
  }

  ctx.fillStyle = "#6b7280";
  ctx.beginPath();
  ctx.arc(x + w / 2, domeCy, domeR, Math.PI, 0);
  ctx.fill();

  const domeGrad = ctx.createRadialGradient(x + w * 0.38, domeCy - domeR * 0.35, 2, x + w / 2, domeCy, domeR);
  domeGrad.addColorStop(0, "#eef2f6");
  domeGrad.addColorStop(0.4, "#aeb7c4");
  domeGrad.addColorStop(0.75, "#6b7580");
  domeGrad.addColorStop(1, "#3d4650");
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(x + w / 2, domeCy, domeR * 0.94, Math.PI, 0);
  ctx.fill();

  ctx.strokeStyle = "rgba(30, 41, 59, 0.35)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const ly = domeCy - domeR * (i / 4);
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - domeR * Math.cos(Math.acos((domeCy - ly) / domeR)), ly);
    ctx.lineTo(x + w / 2 + domeR * Math.cos(Math.acos((domeCy - ly) / domeR)), ly);
    ctx.stroke();
  }

  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(x + w / 2 - 5, domeCy - domeR - 14, 10, 14);
  ctx.fillStyle = "rgba(200, 210, 220, 0.35)";
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + Math.sin(t + i) * 4, domeCy - domeR - 18 - i * 8, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(30, 41, 59, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 4, topY + h * 0.55);
  ctx.lineTo(x + w - 4, topY + h * 0.55);
  ctx.stroke();

  ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
  ctx.fillRect(x + w * 0.18, baseY - 22, w * 0.22, 22);
  ctx.fillStyle = "rgba(148, 163, 184, 0.3)";
  ctx.fillRect(x + w * 0.2, baseY - 20, w * 0.18, 5);

  if (damageRatio > 0.2) {
    ctx.fillStyle = `rgba(30, 25, 20, ${0.12 + damageRatio * 0.2})`;
    ctx.fillRect(x + w * 0.3, topY + h * 0.45, w * 0.25, h * 0.2);
    ctx.strokeStyle = `rgba(20, 15, 10, ${0.2 + damageRatio * 0.3})`;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.35, topY + h * 0.5);
    ctx.lineTo(x + w * 0.48, topY + h * 0.62);
    ctx.stroke();
  }
}

function drawTurbineHall(ctx, x, baseY, w, h) {
  const topY = baseY - h;
  const roofH = Math.min(14, h * 0.12);

  const wallGrad = ctx.createLinearGradient(x, topY, x + w, baseY);
  wallGrad.addColorStop(0, "#6b7280");
  wallGrad.addColorStop(0.5, "#4b5563");
  wallGrad.addColorStop(1, "#374151");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(x, topY + roofH, w, h - roofH);

  ctx.fillStyle = "#52525b";
  for (let i = 0; i < Math.floor(w / 18); i++) {
    ctx.fillRect(x + 6 + i * 18, topY + roofH + 8, 1, h - roofH - 14);
  }

  const roofGrad = ctx.createLinearGradient(x, topY, x, topY + roofH);
  roofGrad.addColorStop(0, "#71717a");
  roofGrad.addColorStop(1, "#3f3f46");
  ctx.fillStyle = roofGrad;
  ctx.beginPath();
  ctx.moveTo(x - 2, topY + roofH);
  for (let i = 0; i <= w + 4; i += 8) {
    ctx.lineTo(x - 2 + i, topY + (i % 16 === 0 ? 1 : roofH));
  }
  ctx.lineTo(x + w + 2, topY + roofH);
  ctx.closePath();
  ctx.fill();

  const bayCount = Math.max(3, Math.floor(w / 55));
  const bayW = (w - 20) / bayCount;
  for (let i = 0; i < bayCount; i++) {
    const dx = x + 10 + i * bayW;
    ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
    ctx.fillRect(dx, baseY - 28, bayW - 8, 28);
    ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
    ctx.fillRect(dx + 2, baseY - 26, bayW - 12, 5);
  }

  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(x + 3, topY + roofH + 4, 3, h * 0.55);
}

function drawPipeRun(x1, y1, x2, y2, radius) {
  ctx.strokeStyle = "#57534e";
  ctx.lineWidth = radius * 2 + 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = "#78716c";
  ctx.lineWidth = radius * 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - radius * 0.4);
  ctx.lineTo(x2, y2 - radius * 0.4);
  ctx.stroke();
}

function drawNuclearFacility(f) {
  const { x, y, width, height } = f;
  const baseY = y + height;
  const damageRatio = 1 - f.health / f.maxHealth;
  const t = performance.now() * 0.001;

  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x + width / 2, baseY + 6, width * 0.44, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#78716c";
  ctx.fillRect(x, baseY - 10, width, 10);
  ctx.fillStyle = "#57534e";
  ctx.fillRect(x, baseY - 3, width, 3);

  const towerH = Math.min(110, height * 0.62);
  const towerW = Math.min(72, width * 0.13);
  const hallH = height * 0.58;
  const hallTop = baseY - hallH;
  const containW = width * 0.24;
  const containH = hallH * 0.92;
  const containX = x + width * 0.36;

  for (let i = 0; i < 3; i++) {
    const px = x + width * 0.9 + i * 28;
    ctx.strokeStyle = "rgba(71, 85, 105, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, baseY - hallH - 20);
    ctx.lineTo(px, hallTop - 35 - i * 4);
    ctx.moveTo(px - 8, hallTop - 28);
    ctx.lineTo(px + 8, hallTop - 28);
    ctx.stroke();
  }

  drawCoolingTower(ctx, x + width * 0.14, baseY, towerW, towerH, damageRatio, t);
  drawCoolingTower(ctx, x + width * 0.86, baseY, towerW, towerH, damageRatio, t);

  drawTurbineHall(ctx, x + width * 0.04, baseY, width * 0.92, hallH * 0.72);
  drawContainmentBuilding(ctx, containX, baseY, containW, containH, damageRatio, t);
  drawReactorCoreGlow(f);

  drawPipeRun(x + width * 0.14, baseY - hallH * 0.55, containX, baseY - hallH * 0.62, 4);
  drawPipeRun(containX + containW, baseY - hallH * 0.58, x + width * 0.86, baseY - hallH * 0.52, 4);

  drawPipeBurstGlow();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 4, baseY - 2);
  for (let i = 0; i < 12; i++) {
    const fx = x + 4 + (i * width) / 11;
    ctx.lineTo(fx, baseY - 2 - (i % 2) * 5);
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(120, 113, 108, 0.2)";
  ctx.fillRect(x + width * 0.02, baseY - 8, width * 0.3, 5);
  ctx.fillRect(x + width * 0.58, baseY - 7, width * 0.22, 4);

  if (damageRatio > 0.12) {
    ctx.strokeStyle = `rgba(25, 20, 15, ${0.25 + damageRatio * 0.4})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(containX + containW * 0.3, hallTop + hallH * 0.2);
    ctx.lineTo(containX + containW * 0.55, hallTop + hallH * 0.45);
    ctx.lineTo(containX + containW * 0.42, hallTop + hallH * 0.32);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + width * 0.08, hallTop + hallH * 0.35);
    ctx.lineTo(x + width * 0.18, hallTop + hallH * 0.55);
    ctx.stroke();
  }

  if (damageRatio > 0.45) {
    ctx.fillStyle = `rgba(180, 60, 30, ${0.1 + (damageRatio - 0.45) * 0.35})`;
    ctx.fillRect(containX + containW * 0.25, hallTop + hallH * 0.15, containW * 0.35, hallH * 0.22);
    ctx.fillStyle = `rgba(60, 60, 60, ${0.15 + damageRatio * 0.25})`;
    ctx.beginPath();
    ctx.ellipse(x + width * 0.14, baseY - towerH - 10, towerW * 0.3, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function shadeColor(hex, amount) {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

function torpedoHitsEnemySub(t, es) {
  const dx = t.x - es.x;
  const dy = t.y - es.y;
  return Math.hypot(dx, dy) < es.width * 0.34 + t.radius;
}

function torpedoHitsPlayerSub(t) {
  const dx = t.x - submarine.x;
  const dy = t.y - submarine.y;
  return Math.hypot(dx, dy) < submarine.width * 0.32 + t.radius;
}

function getEnemyGunMount(es) {
  const ehw = es.width / 2;
  const ehh = es.height / 2;
  if (es.kind === "warship") {
    return {
      x: es.x - ehw * 0.48,
      y: es.y - ehh * 0.58,
      muzzleLen: 36,
    };
  }
  return {
    x: es.x - ehw * 0.58,
    y: es.y - ehh * 0.04,
    muzzleLen: 28,
  };
}

function spawnEnemyTorpedo(es) {
  if (!es || es.health <= 0) return;
  const angle = es.turretAngle;
  const mount = getEnemyGunMount(es);
  const muzzleX = mount.x + Math.cos(angle) * mount.muzzleLen;
  const muzzleY = mount.y + Math.sin(angle) * mount.muzzleLen;

  enemyTorpedoes.push({
    x: muzzleX,
    y: muzzleY,
    vx: Math.cos(angle) * ENEMY_TORPEDO_SPEED,
    vy: Math.sin(angle) * ENEMY_TORPEDO_SPEED,
    radius: 7,
    lengthMul: TORPEDO_LENGTH_MUL,
    trail: [],
    damage: getEnemyTorpedoDamage(),
  });
  sound.torpedoFire();
}

function updateEnemySub(es) {
  if (es.health <= 0) return;

  es.moveTimer -= 1;
  if (es.moveTimer <= 0) {
    if (es.surface) {
      es.targetX = WIDTH * 0.48 + Math.random() * (WIDTH * 0.46);
      es.targetY = getSurfaceEnemyY(es.targetX, es.height / 2);
    } else {
      es.targetX = WIDTH * 0.52 + Math.random() * (WIDTH * 0.38);
      es.targetY = OCEAN_CEILING_Y + 70 + Math.random() * (getOceanFloorY(es.x) - OCEAN_CEILING_Y - 140);
    }
    es.moveTimer = es.kind === "warship" ? 100 + Math.random() * 120 : 80 + Math.random() * 100;
  }

  es.x += (es.targetX - es.x) * (es.kind === "warship" ? 0.016 : 0.022);
  es.y += (es.targetY - es.y) * 0.022;
  es.x = Math.max(WIDTH * 0.42, Math.min(WIDTH - es.width * 0.45, es.x));

  if (es.surface) {
    es.y = clampSurfaceEnemyY(es.x, es.y, es.height / 2);
  } else {
    es.y = clampOceanY(es.x, es.y, es.height / 2);
  }

  const mount = getEnemyGunMount(es);
  const predictX = submarine.x + (submarine.x - submarine.lastX) * ENEMY_AIM_LEAD;
  const predictY = submarine.y + (submarine.y - submarine.lastY) * ENEMY_AIM_LEAD;
  const aimAngle = Math.atan2(predictY - mount.y, predictX - mount.x);
  es.turretAngle += (aimAngle - es.turretAngle) * ENEMY_AIM_TRACK;

  es.fireCooldown -= 1;
  if (es.fireCooldown <= 0 && Math.abs(aimAngle - es.turretAngle) < ENEMY_AIM_THRESHOLD) {
    spawnEnemyTorpedo(es);
    es.fireCooldown = ENEMY_FIRE_COOLDOWN + Math.random() * 70;
  }
}

function updateEnemySubs() {
  for (const es of enemySubs) {
    updateEnemySub(es);
  }
}

function updateEnemyTorpedoes() {
  enemyTorpedoes = enemyTorpedoes.filter((t) => {
    pushTorpedoTrail(t);

    t.vy += TORPEDO_GRAVITY * 0.12;
    t.x += t.vx;
    t.y += t.vy;

    if (isTorpedoOutOfPlay(t)) return false;

    if (torpedoHitsPlayerSub(t)) {
      const damage = t.damage ?? ENEMY_MISSILE_DAMAGE;
      submarine.health -= damage;
      spawnExplosion(t.x, t.y, "#ef4444", true, "small");
      updateHud();
      if (submarine.health <= 0) {
        beginDefeatSequence(`Submarine destroyed! Final score: ${score}`);
      }
      return false;
    }

    const floorY = getOceanFloorY(t.x);
    if (t.y + t.radius >= floorY - 2) {
      spawnExplosion(t.x, floorY - 2, "#d4a843", true, "small");
      return false;
    }

    return true;
  });
}

function drawOceanSurfaceWaves(light, t) {
  const layers = [
    { amp: 5.5, freq: 0.028, speed: 1.35, alpha: 0.42, width: 2.2, yOff: 0 },
    { amp: 3.2, freq: 0.048, speed: 1.8, alpha: 0.28, width: 1.5, yOff: 4 },
    { amp: 2, freq: 0.072, speed: 2.2, alpha: 0.2, width: 1, yOff: 7 },
  ];

  for (const layer of layers) {
    ctx.strokeStyle = `rgba(200, 235, 255, ${layer.alpha * light})`;
    ctx.lineWidth = layer.width;
    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 8) {
      const wy =
        WATER_LINE +
        layer.yOff +
        Math.sin(x * layer.freq + t * layer.speed) * layer.amp +
        Math.sin(x * layer.freq * 1.7 + t * layer.speed * 0.7 + 1) * (layer.amp * 0.45);
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  ctx.fillStyle = `rgba(180, 225, 245, ${0.14 * light})`;
  ctx.beginPath();
  ctx.moveTo(0, WATER_LINE - 2);
  for (let x = 0; x <= WIDTH; x += 8) {
    const wy = WATER_LINE + Math.sin(x * 0.028 + t * 1.35) * 5.5;
    ctx.lineTo(x, wy);
  }
  ctx.lineTo(WIDTH, WATER_LINE + 18);
  ctx.lineTo(0, WATER_LINE + 18);
  ctx.closePath();
  ctx.fill();
}

function drawOceanSeabed(light) {
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT);
  for (let x = 0; x <= WIDTH; x += 6) {
    ctx.lineTo(x, getOceanFloorY(x));
  }
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.closePath();

  const floorGrad = ctx.createLinearGradient(0, OCEAN_FLOOR_Y - 50, 0, HEIGHT);
  floorGrad.addColorStop(0, `rgba(${Math.floor(72 * light)}, ${Math.floor(58 * light)}, ${Math.floor(38 * light)}, 0.95)`);
  floorGrad.addColorStop(0.35, `rgba(${Math.floor(52 * light)}, ${Math.floor(42 * light)}, ${Math.floor(28 * light)}, 1)`);
  floorGrad.addColorStop(1, `rgba(${Math.floor(22 * light)}, ${Math.floor(18 * light)}, ${Math.floor(14 * light)}, 1)`);
  ctx.fillStyle = floorGrad;
  ctx.fill();

  ctx.strokeStyle = `rgba(${Math.floor(90 * light)}, ${Math.floor(75 * light)}, ${Math.floor(50 * light)}, 0.35)`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = 0; x <= WIDTH; x += 6) {
    const y = getOceanFloorY(x);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawOceanRock(x, y, scale, variant) {
  ctx.fillStyle = variant % 2 === 0 ? "#5c4a38" : "#4a3d30";
  ctx.beginPath();
  ctx.ellipse(x, y - 4 * scale, 10 * scale, 5 * scale, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6b5744";
  ctx.beginPath();
  ctx.ellipse(x - 3 * scale, y - 7 * scale, 6 * scale, 4 * scale, -0.3, 0, Math.PI * 2);
  ctx.fill();
  if (variant > 1) {
    ctx.fillStyle = "#3d3228";
    ctx.beginPath();
    ctx.ellipse(x + 5 * scale, y - 3 * scale, 5 * scale, 3 * scale, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOceanAlgae(x, y, scale, variant) {
  const strands = 3 + (variant % 3);
  for (let i = 0; i < strands; i++) {
    const ox = (i - strands / 2) * 5 * scale;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(34, ${120 + variant * 10}, 60, 0.75)` : "rgba(22, 90, 48, 0.65)";
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(x + ox, y);
    ctx.quadraticCurveTo(
      x + ox + Math.sin(variant + i) * 8 * scale,
      y - 14 * scale,
      x + ox + Math.sin(variant + i * 2) * 4 * scale,
      y - (22 + i * 4) * scale
    );
    ctx.stroke();
  }
}

function drawOceanCoral(x, y, scale, variant) {
  const colors = ["#e07a7a", "#d46a8a", "#f0a060", "#c97b5c"];
  ctx.fillStyle = colors[variant % colors.length];
  if (variant % 2 === 0) {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.35;
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(a) * 8 * scale,
        y - 8 * scale + Math.sin(a) * 6 * scale,
        4 * scale,
        10 * scale,
        a,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7 * scale, y - 16 * scale);
    ctx.lineTo(x + 7 * scale, y - 16 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 18 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOceanDecor() {
  const sorted = [...oceanDecor].sort((a, b) => a.y - b.y);
  for (const item of sorted) {
    if (item.type === "rock") drawOceanRock(item.x, item.y, item.scale, item.variant);
    else if (item.type === "algae") drawOceanAlgae(item.x, item.y, item.scale, item.variant);
    else drawOceanCoral(item.x, item.y, item.scale, item.variant);
  }
}

function drawOceanFish() {
  if (!isSubBattleLevel() || oceanFish.length === 0) return;
  const t = performance.now() * 0.001;

  for (const fish of oceanFish) {
    const facing = fish.vx >= 0 ? 1 : -1;
    const tailWag = Math.sin(t * 4 + fish.wobble) * 0.35;

    ctx.save();
    ctx.translate(fish.x, fish.y);
    ctx.scale(facing, 1);

    ctx.fillStyle = fish.color;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.ellipse(0, 0, fish.size * 1.4, fish.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-fish.size * 1.2, 0);
    ctx.lineTo(-fish.size * 2.1, -fish.size * 0.7 + tailWag * fish.size);
    ctx.lineTo(-fish.size * 2.1, fish.size * 0.7 + tailWag * fish.size);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(fish.size * 0.55, -fish.size * 0.12, fish.size * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(fish.size * 0.6, -fish.size * 0.12, fish.size * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

function drawOceanArena() {
  const light = getLightingMul();
  const t = performance.now() * 0.001;

  const surfaceGrad = ctx.createLinearGradient(0, 0, 0, WATER_LINE);
  surfaceGrad.addColorStop(0, `rgba(${Math.floor(8 * light)}, ${Math.floor(28 * light)}, ${Math.floor(52 * light)}, 1)`);
  surfaceGrad.addColorStop(1, `rgba(${Math.floor(20 * light)}, ${Math.floor(70 * light)}, ${Math.floor(105 * light)}, 1)`);
  ctx.fillStyle = surfaceGrad;
  ctx.fillRect(0, 0, WIDTH, WATER_LINE);

  const waterGrad = ctx.createLinearGradient(0, WATER_LINE, 0, HEIGHT);
  waterGrad.addColorStop(0, `rgba(${Math.floor(30 * light)}, ${Math.floor(95 * light)}, ${Math.floor(140 * light)}, 0.55)`);
  waterGrad.addColorStop(0.45, `rgba(${Math.floor(12 * light)}, ${Math.floor(55 * light)}, ${Math.floor(95 * light)}, 0.72)`);
  waterGrad.addColorStop(1, `rgba(${Math.floor(4 * light)}, ${Math.floor(22 * light)}, ${Math.floor(45 * light)}, 0.92)`);
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, WATER_LINE, WIDTH, HEIGHT - WATER_LINE);

  drawOceanSeabed(light);
  drawOceanDecor();
  drawOceanSurfaceWaves(light, t);
}

function drawOceanAmbient() {
  const vfx = getVfxMul();
  if (vfx <= 0.05) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WATER_LINE, WIDTH, OCEAN_FLOOR_Y - WATER_LINE);
  ctx.clip();

  const t = performance.now() * 0.00035;
  const beamCount = Math.max(1, Math.floor(8 * vfx));
  for (let i = 0; i < beamCount; i++) {
    const x0 = 40 + i * 180;
    const spread = 100 + i * 12;
    const grad = ctx.createLinearGradient(x0, WATER_LINE, x0 + spread * 0.25, OCEAN_FLOOR_Y);
    grad.addColorStop(0, `rgba(255, 255, 255, ${0.05 * vfx})`);
    grad.addColorStop(0.5, `rgba(180, 220, 255, ${0.02 * vfx})`);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0 + Math.sin(t + i) * 18, WATER_LINE);
    ctx.lineTo(x0 + spread + Math.sin(t + i * 1.2) * 12, WATER_LINE);
    ctx.lineTo(x0 + spread * 0.35, OCEAN_FLOOR_Y);
    ctx.lineTo(x0 - spread * 0.08, OCEAN_FLOOR_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function applyLightingGrade() {
  const light = getLightingMul();
  if (light >= 0.92 && light <= 1.02) return;
  ctx.save();
  if (light < 0.85) {
    ctx.fillStyle = `rgba(0, 8, 20, ${(0.85 - light) * 0.75})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  } else {
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(180, 220, 255, ${(light - 0.85) * 0.35})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  ctx.restore();
}

function drawEnemySubHull(ctx, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(-hw - 6, 0);
  ctx.lineTo(-hw + 8, -hh * 0.55);
  ctx.quadraticCurveTo(-hw * 0.2, -hh * 0.95, hw * 0.35, -hh * 0.72);
  ctx.lineTo(hw + 4, -hh * 0.35);
  ctx.quadraticCurveTo(hw + 8, 0, hw + 4, hh * 0.35);
  ctx.lineTo(hw * 0.35, hh * 0.72);
  ctx.quadraticCurveTo(-hw * 0.2, hh * 0.95, -hw + 8, hh * 0.55);
  ctx.closePath();
}

function drawWarshipHullPath(ctx, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(hw, hh * 0.28);
  ctx.lineTo(hw, -hh * 0.12);
  ctx.lineTo(hw * 0.9, -hh * 0.32);
  ctx.lineTo(hw * 0.55, -hh * 0.4);
  ctx.lineTo(hw * 0.18, -hh * 0.36);
  ctx.lineTo(-hw * 0.06, -hh * 0.32);
  ctx.lineTo(-hw, -hh * 0.08);
  ctx.lineTo(-hw * 0.94, hh * 0.18);
  ctx.lineTo(-hw * 0.35, hh * 0.42);
  ctx.quadraticCurveTo(hw * 0.05, hh * 0.52, hw * 0.62, hh * 0.44);
  ctx.lineTo(hw, hh * 0.28);
  ctx.closePath();
}

function drawWarshipWaterline(ctx, hw, hh) {
  const wl = hh * 0.18;
  ctx.beginPath();
  ctx.moveTo(hw, wl);
  ctx.lineTo(-hw, wl * 0.55);
  ctx.stroke();
}

function drawGunTurret(ctx, cx, cy, barrelAngle, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#6b7280";
  ctx.beginPath();
  ctx.ellipse(0, 0, 9 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.rotate(barrelAngle);
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(0, -2.5 * scale, 22 * scale, 5 * scale);
  ctx.fillStyle = "#1f2937";
  ctx.beginPath();
  ctx.arc(22 * scale, 0, 2.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemyWarship(es) {
  if (!es || es.health <= 0) return;
  const { x, y, width, height, turretAngle, variant } = es;
  const hw = width / 2;
  const hh = height / 2;
  const waveY = getSurfaceWaveY(x);
  const t = performance.now() * 0.001;
  const bob = Math.sin(t * 1.2 + x * 0.012) * 1.4;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waveY - 2, WIDTH, HEIGHT - waveY + 2);
  ctx.clip();
  ctx.fillStyle = "rgba(0, 25, 45, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x, waveY + 10, hw * 0.92, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y + bob);

  drawWarshipHullPath(ctx, hw, hh);
  const hullGrad = ctx.createLinearGradient(0, -hh, 0, hh);
  hullGrad.addColorStop(0, "#b0b8c4");
  hullGrad.addColorStop(0.38, "#8b939e");
  hullGrad.addColorStop(0.52, "#5c6672");
  hullGrad.addColorStop(1, "#3a4552");
  ctx.fillStyle = hullGrad;
  ctx.fill();

  ctx.save();
  drawWarshipHullPath(ctx, hw, hh);
  ctx.clip();
  ctx.fillStyle = "rgba(35, 50, 68, 0.72)";
  ctx.fillRect(-hw, hh * 0.18, width * 2, hh * 1.2);
  ctx.restore();

  ctx.strokeStyle = "rgba(17, 24, 39, 0.65)";
  ctx.lineWidth = 1.2;
  drawWarshipHullPath(ctx, hw, hh);
  ctx.stroke();

  ctx.strokeStyle = "rgba(210, 230, 248, 0.4)";
  ctx.lineWidth = 1.2;
  drawWarshipWaterline(ctx, hw, hh);

  ctx.fillStyle = "#c5ccd6";
  ctx.fillRect(-hw * 0.08, -hh * 0.36, hw * 0.52, hh * 0.14);
  ctx.strokeStyle = "rgba(55, 65, 81, 0.5)";
  ctx.strokeRect(-hw * 0.08, -hh * 0.36, hw * 0.52, hh * 0.14);

  ctx.fillStyle = "#9ca3af";
  ctx.fillRect(-hw * 0.22, -hh * 0.58, hw * 0.26, hh * 0.24);
  ctx.fillStyle = "#787f8a";
  ctx.fillRect(-hw * 0.06, -hh * 0.72, hw * 0.06, hh * 0.16);

  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.04, -hh * 0.88);
  ctx.lineTo(-hw * 0.04, -hh * 1.08);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-hw * 0.08, -hh * 0.96);
  ctx.lineTo(0, -hh * 0.96);
  ctx.moveTo(-hw * 0.06, -hh * 1.04);
  ctx.lineTo(-hw * 0.02, -hh * 1.04);
  ctx.stroke();

  ctx.fillStyle = "#5c6570";
  ctx.fillRect(hw * 0.08, -hh * 0.52, hw * 0.14, hh * 0.2);
  ctx.fillStyle = "#404a55";
  ctx.beginPath();
  ctx.moveTo(hw * 0.15, -hh * 0.52);
  ctx.lineTo(hw * 0.12, -hh * 0.68);
  ctx.lineTo(hw * 0.08, -hh * 0.52);
  ctx.closePath();
  ctx.fill();

  if (variant === 1) {
    ctx.fillStyle = "rgba(200, 210, 220, 0.3)";
    ctx.fillRect(hw * 0.58, -hh * 0.28, hw * 0.22, hh * 0.08);
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(hw * 0.58, -hh * 0.28, hw * 0.22, hh * 0.08);
  }

  drawGunTurret(ctx, -hw * 0.48, -hh * 0.58, turretAngle, 1.05);
  drawGunTurret(ctx, hw * 0.68, -hh * 0.34, -Math.PI * 0.82, 0.85);

  ctx.restore();

  const hpRatio = es.health / es.maxHealth;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(x - hw, y - hh - 22 + bob, width, 5);
  ctx.fillStyle = hpRatio > 0.35 ? "#ef4444" : "#991b1b";
  ctx.fillRect(x - hw, y - hh - 22 + bob, width * hpRatio, 5);
}

function drawEnemySubmarine(es) {
  if (!es || es.health <= 0) return;
  const { x, y, width, height, turretAngle } = es;
  const hw = width / 2;
  const hh = height / 2;

  ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
  ctx.beginPath();
  ctx.ellipse(x + 4, y + hh + 10, hw * 0.88, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);

  const hullGrad = ctx.createLinearGradient(0, -hh, 0, hh);
  hullGrad.addColorStop(0, "#a33a3a");
  hullGrad.addColorStop(0.35, "#6b1f1f");
  hullGrad.addColorStop(0.7, "#4a1212");
  hullGrad.addColorStop(1, "#2a0808");
  ctx.fillStyle = hullGrad;
  drawEnemySubHull(ctx, hw, hh);
  ctx.fill();

  ctx.strokeStyle = "rgba(40, 0, 0, 0.7)";
  ctx.lineWidth = 1.2;
  drawEnemySubHull(ctx, hw, hh);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 200, 60, 0.85)";
  ctx.fillRect(-hw * 0.45, -hh * 0.18, hw * 0.55, hh * 0.12);

  ctx.fillStyle = "#8b2020";
  ctx.beginPath();
  ctx.moveTo(-hw * 0.05, -hh - 2);
  ctx.lineTo(-hw * 0.02, -hh - 22);
  ctx.lineTo(hw * 0.08, -hh - 20);
  ctx.lineTo(hw * 0.1, -hh - 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#c04040";
  ctx.fillRect(hw * 0.12, -hh - 18, 2, 14);

  ctx.fillStyle = "#1a0808";
  ctx.beginPath();
  ctx.arc(hw + 2, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  const propAngle = performance.now() * 0.004;
  ctx.strokeStyle = "#4a1212";
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + propAngle;
    ctx.beginPath();
    ctx.moveTo(hw + 2, 0);
    ctx.lineTo(hw + 2 + Math.cos(a) * 4, Math.sin(a) * 4);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(-hw * 0.58, -hh * 0.04);
  ctx.rotate(turretAngle);
  ctx.fillStyle = "#5c1818";
  ctx.fillRect(0, -3, 26, 6);
  ctx.fillStyle = "#2a0808";
  ctx.beginPath();
  ctx.arc(26, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  const hpRatio = es.health / es.maxHealth;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(x - hw, y - hh - 16, width, 5);
  ctx.fillStyle = hpRatio > 0.35 ? "#ef4444" : "#991b1b";
  ctx.fillRect(x - hw, y - hh - 16, width * hpRatio, 5);
}

function drawEnemySubmarines(layer = "all") {
  for (const es of enemySubs) {
    const isSurface = !!es.surface;
    if (layer === "underwater" && isSurface) continue;
    if (layer === "surface" && !isSurface) continue;
    if (es.kind === "warship") drawEnemyWarship(es);
    else drawEnemySubmarine(es);
  }
}

function drawEnemyTorpedoes() {
  for (const t of enemyTorpedoes) {
    drawTorpedoProjectile(t, true);
  }
}

function drawSubmarineWake() {
  const moving =
    keys.has("ArrowLeft") ||
    keys.has("ArrowRight") ||
    keys.has("ArrowUp") ||
    keys.has("ArrowDown") ||
    victorySequence?.retreatStarted ||
    victorySequence?.submergeStarted;
  if (!moving) return;

  const sternX = submarine.x - submarine.width * 0.44;
  const { y } = submarine;
  if (getVfxMul() <= 0.05) return;

  ctx.save();
  if (isSubBattleLevel()) {
    ctx.beginPath();
    ctx.rect(0, WATER_LINE, WIDTH, OCEAN_FLOOR_Y - WATER_LINE);
    ctx.clip();
  } else {
    clipSubmergedWaterRegion(ctx, submarine.x + 40);
  }
  for (let i = 0; i < 5; i++) {
    const wakeY = y + i * 1.5;
    if (!isSubBattleLevel() && isBelowSand(sternX - i * 10, wakeY, 2)) continue;
    ctx.fillStyle = `rgba(180, 215, 235, ${0.07 - i * 0.012})`;
    ctx.beginPath();
    ctx.ellipse(sternX - i * 10, wakeY, 16 + i * 5, 2.5 + i * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSubmarineHull(ctx, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(-hw + 10, -hh * 0.72);
  ctx.quadraticCurveTo(-hw - 3, 0, -hw + 10, hh * 0.72);
  ctx.quadraticCurveTo(-hw * 0.35, hh * 1.08, hw * 0.55, hh * 0.62);
  ctx.lineTo(hw + 8, hh * 0.15);
  ctx.quadraticCurveTo(hw + 10, 0, hw + 8, -hh * 0.15);
  ctx.lineTo(hw * 0.55, -hh * 0.62);
  ctx.quadraticCurveTo(-hw * 0.35, -hh * 1.08, -hw + 10, -hh * 0.72);
  ctx.closePath();
}

function drawSubmarine() {
  if (victorySequence?.hidePlayerSub) return;

  const { x, y, width, height, turretAngle } = submarine;
  const hw = width / 2;
  const hh = height / 2;
  const bowX = x + hw * 0.62;
  const bowY = y - hh * 0.05;

  ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
  ctx.beginPath();
  ctx.ellipse(x + 6, y + hh + 11, hw * 0.92, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);

  const hullGrad = ctx.createLinearGradient(0, -hh, 0, hh);
  hullGrad.addColorStop(0, "#454f58");
  hullGrad.addColorStop(0.3, "#2c333b");
  hullGrad.addColorStop(0.65, "#181c22");
  hullGrad.addColorStop(1, "#0a0c0f");
  ctx.fillStyle = hullGrad;
  drawSubmarineHull(ctx, hw, hh);
  ctx.fill();

  ctx.strokeStyle = "rgba(10, 14, 18, 0.7)";
  ctx.lineWidth = 1.2;
  drawSubmarineHull(ctx, hw, hh);
  ctx.stroke();

  ctx.strokeStyle = "rgba(140, 180, 210, 0.35)";
  ctx.lineWidth = 1.4;
  drawSubmarineHull(ctx, hw, hh);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  ctx.beginPath();
  ctx.ellipse(hw * 0.1, -hh * 0.45, hw * 0.55, hh * 0.22, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
  ctx.lineWidth = 0.6;
  for (let i = -3; i <= 4; i++) {
    const lx = i * (hw * 0.22);
    ctx.beginPath();
    ctx.moveTo(lx, -hh * 0.55);
    ctx.lineTo(lx + hw * 0.08, hh * 0.55);
    ctx.stroke();
  }

  const sailX = hw * 0.18;
  const sailW = 14;
  const sailH = 26;
  const sailGrad = ctx.createLinearGradient(sailX, -hh - sailH, sailX + sailW, -hh);
  sailGrad.addColorStop(0, "#4a525a");
  sailGrad.addColorStop(0.5, "#2e343c");
  sailGrad.addColorStop(1, "#1c2128");
  ctx.fillStyle = sailGrad;
  ctx.beginPath();
  ctx.moveTo(sailX, -hh + 1);
  ctx.lineTo(sailX + sailW * 0.45, -hh - sailH);
  ctx.lineTo(sailX + sailW, -hh - sailH + 4);
  ctx.lineTo(sailX + sailW, -hh + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
  ctx.stroke();

  ctx.fillStyle = "#3a424a";
  ctx.fillRect(sailX - 10, -hh - 2, 11, 3);
  ctx.fillRect(sailX + sailW, -hh - 2, 11, 3);

  ctx.fillStyle = "#555f6a";
  ctx.fillRect(sailX + sailW * 0.35, -hh - sailH - 11, 3, 12);
  ctx.fillStyle = "#788593";
  ctx.fillRect(sailX + sailW * 0.35 - 1, -hh - sailH - 12, 5, 2);

  ctx.fillStyle = "#12161a";
  ctx.beginPath();
  ctx.arc(-hw + 6, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2a3238";
  ctx.lineWidth = 1.2;
  const propAngle = performance.now() * 0.004;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + propAngle;
    ctx.beginPath();
    ctx.moveTo(-hw + 6, 0);
    ctx.lineTo(-hw + 6 + Math.cos(a) * 4.5, Math.sin(a) * 4.5);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(15, 25, 35, 0.5)";
  ctx.fillRect(-hw + 1, -hh * 0.08, hw * 1.35, hh * 0.18);

  ctx.save();
  ctx.translate(hw * 0.62, -hh * 0.05);
  ctx.rotate(turretAngle);
  const tubeGrad = ctx.createLinearGradient(0, -3, 32, 3);
  tubeGrad.addColorStop(0, "#4a5568");
  tubeGrad.addColorStop(1, "#1a2028");
  ctx.fillStyle = tubeGrad;
  ctx.fillRect(0, -3.5, 30, 7);
  ctx.fillStyle = "#0a0c10";
  ctx.beginPath();
  ctx.arc(30, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(4, -2, 20, 1.5);
  ctx.restore();

  ctx.restore();

  if (isSubBattleLevel() && submarine.maxHealth > 0) {
    const hpRatio = Math.max(0, submarine.health / submarine.maxHealth);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(x - hw, y - hh - 18, width, 5);
    ctx.fillStyle = hpRatio > 0.35 ? "#38bdf8" : "#0284c7";
    ctx.fillRect(x - hw, y - hh - 18, width * hpRatio, 5);
  }
}

function drawTorpedoes() {
  for (const t of torpedoes) {
    drawTorpedoProjectile(t, false);
  }
}

function drawParticles() {
  for (const p of particles) {
    if (p.kind === "bubble" && isBelowSand(p.x, p.y, 1)) continue;

    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;

    if (p.kind === "spark") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 2.5, p.y - p.vy * 2.5);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "bubble") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - p.size * 0.2, p.y - p.size * 0.2, p.size * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "smoke") {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * 1.2, p.size, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawUnderwaterAmbient() {
  const maxX = getSubXMax() + 140;
  const submerged = getSubmergedSurfacePoints(maxX);
  if (submerged.length < 2) return;

  ctx.save();
  clipSubmergedWaterRegion(ctx, maxX);

  const t = performance.now() * 0.0004;
  for (let i = 0; i < 6; i++) {
    const x0 = 30 + i * 100;
    const spread = 80 + i * 18;
    const beamBottom = Math.min(
      HEIGHT,
      ...submerged.filter((p) => p.x >= x0 && p.x <= x0 + spread).map((p) => p.y)
    );
    if (!Number.isFinite(beamBottom) || beamBottom <= WATER_LINE + 8) continue;

    const grad = ctx.createLinearGradient(x0, WATER_LINE, x0 + spread * 0.3, beamBottom);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.045)");
    grad.addColorStop(0.5, "rgba(200, 230, 255, 0.018)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0 + Math.sin(t + i) * 20, WATER_LINE);
    ctx.lineTo(x0 + spread + Math.sin(t + i * 1.3) * 15, WATER_LINE);
    ctx.lineTo(x0 + spread * 0.4, beamBottom);
    ctx.lineTo(x0 - spread * 0.1, beamBottom);
    ctx.closePath();
    ctx.fill();
  }

  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 12; i++) {
    const cx = ((i * 137 + t * 120) % (getSubXMax() + 80)) + 20;
    const cy = WATER_LINE + 40 + ((i * 83) % (HEIGHT - WATER_LINE - 60));
    if (isBelowSand(cx, cy, 4)) continue;
    ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#a5d8ff";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 18 + (i % 3) * 8, 6 + (i % 2) * 3, t + i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const depthGrad = ctx.createLinearGradient(0, WATER_LINE, 0, HEIGHT);
  depthGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
  depthGrad.addColorStop(0.6, "rgba(0, 30, 55, 0.06)");
  depthGrad.addColorStop(1, "rgba(0, 20, 40, 0.14)");
  ctx.fillStyle = depthGrad;
  ctx.fillRect(submerged[0].x, WATER_LINE, submerged[submerged.length - 1].x - submerged[0].x + 4, HEIGHT - WATER_LINE);
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.save();
  if (victorySequence && !victorySequence.explosionDone) {
    const shake = getVictoryShake();
    ctx.translate(shake.x, shake.y);
  } else if (battleKaboom) {
    const shake = getBattleKaboomShake();
    ctx.translate(shake.x, shake.y);
  }

  if (isSubBattleLevel()) {
    drawOceanArena();
    drawOceanAmbient();
    drawOceanFish();
    drawSubmarineWake();
    drawTorpedoes();
    drawEnemyTorpedoes();
    drawEnemySubmarines("underwater");
    drawSubmarine();
    drawParticles();
    drawEnemySubmarines("surface");
  } else {
    drawSky();
    drawSandCrossSection();
    drawWaterColumn();
    drawGrassBackshore();
    drawSeawall();
    drawBuildings();
    drawUnderwaterAmbient();
    drawSubmarineWake();
    drawTorpedoes();
    drawReactorProjectiles();
    drawSubmarine();
    drawParticles();
  }

  ctx.restore();
  applyLightingGrade();
  drawKaboomScreenEffects(battleKaboom);
  drawVictoryScreenEffects();
  drawVictoryBanner();
}

function setPaused(paused) {
  if (victorySequence) return;
  if (!gameRunning) return;

  if (paused && !gamePaused) {
    gamePaused = true;
    pauseStartedAt = performance.now();
    keys.clear();
    pausePanel.classList.remove("hidden");
    pauseBtn.textContent = "Resume";
    return;
  }

  if (!paused && gamePaused) {
    gamePaused = false;
    if (pauseStartedAt) {
      missionDeadline += performance.now() - pauseStartedAt;
      pauseStartedAt = 0;
    }
    pausePanel.classList.add("hidden");
    pauseBtn.textContent = "Pause";
  }
}

function togglePause() {
  setPaused(!gamePaused);
}

function openLevelsPanel() {
  renderLevelsList();
  levelsPanel.classList.remove("hidden");
}

function closeLevelsPanel() {
  levelsPanel.classList.add("hidden");
}

function closePausePanel() {
  pausePanel.classList.add("hidden");
  gamePaused = false;
  pauseBtn.textContent = "Pause";
  if (pauseStartedAt) {
    missionDeadline += performance.now() - pauseStartedAt;
    pauseStartedAt = 0;
  }
}

function renderLevelsList() {
  levelsListEl.innerHTML = "";
  for (const level of LEVELS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `level-card${level.id === currentLevel ? " active" : ""}${level.locked ? " locked" : ""}`;
    btn.disabled = !!level.locked;
    const lockText = level.locked ? " 🔒 Locked" : "";
    btn.innerHTML = `<span class="level-card-title">Level ${level.id}: ${level.name}${lockText}</span><span class="level-card-desc">${level.desc}</span>`;
    if (!level.locked) {
      btn.addEventListener("click", () => selectLevel(level.id));
    }
    levelsListEl.appendChild(btn);
  }
}

function selectLevel(levelId) {
  const picked = LEVELS.find((level) => level.id === levelId);
  if (!picked || picked.locked) return;

  currentLevel = levelId;
  const level = getCurrentLevel();
  overlayMessage.textContent = `${level.name} — ${level.desc}`;
  renderLevelsList();
  closeLevelsPanel();
  gamePaused = false;
  pauseStartedAt = 0;
  pausePanel.classList.add("hidden");
  pauseBtn.textContent = "Pause";

  if (gameRunning) {
    sound.unlock();
    resetGame();
    gameRunning = true;
    overlay.classList.add("hidden");
  } else if (isSubBattleLevel()) {
    initOceanScene();
    initEnemySubs();
    submarine.health = level.playerHp ?? 500;
    submarine.maxHealth = level.playerHp ?? 500;
    updateHud();
  }
}

function gameLoop() {
  if (victorySequence) {
    updateVictorySequence();
  } else if (!gamePaused) {
    if (!isSubBattleLevel()) {
      updateReactorAmbient();
    } else {
      updateOceanFish();
    }
    if (gameRunning) {
      updateSubmarine();
      updateTorpedoes();
      updateBattleKaboom();
      if (isSubBattleLevel()) {
        updateEnemySubs();
        updateEnemyTorpedoes();
      } else {
        updateReactorBurstTimer();
        updateReactorProjectiles();
      }
      updateParticles();
      checkWin();
      updateMissionTimer();
    } else {
      updateParticles();
    }
  }
  render();
  animationId = requestAnimationFrame(gameLoop);
}

function startGame() {
  sound.unlock();
  resetGame();
  gameRunning = true;
  overlay.classList.add("hidden");
  levelsPanel.classList.add("hidden");
}

function openSettingsPanel() {
  applyGameSettings();
  settingsPanel.classList.remove("hidden");
}

function closeSettingsPanel() {
  settingsPanel.classList.add("hidden");
}

function endGame(won, message, skipWinSound = false) {
  gameRunning = false;
  gamePaused = false;
  pauseStartedAt = 0;
  pausePanel.classList.add("hidden");
  pauseBtn.textContent = "Pause";
  if (won && !skipWinSound) sound.missionSuccessStinger();

  overlay.classList.remove("hidden");
  overlayTitle.textContent = won ? "Mission Success" : "Game Over";
  overlayMessage.textContent =
    message ??
    (won
      ? isSubBattleLevel()
        ? getSubBattleVictoryMessage()
        : `Nuclear facility destroyed. Final score: ${score}`
      : `Final score: ${score}`);
  startBtn.textContent = "Play Again";
}

window.addEventListener("keydown", (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === "p") {
    e.preventDefault();
    sound.unlock();
    togglePause();
    return;
  }
  if (gamePaused || !gameRunning || victorySequence) return;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s"].includes(key)) {
    e.preventDefault();
    sound.unlock();
    keys.add(key);
  }
});

window.addEventListener("keyup", (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  keys.delete(key);
});

window.addEventListener("blur", () => keys.clear());

startBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", () => {
  sound.unlock();
  togglePause();
});
levelsBtn.addEventListener("click", () => {
  sound.unlock();
  openLevelsPanel();
});
resumeBtn.addEventListener("click", () => {
  sound.unlock();
  setPaused(false);
});
pauseLevelsBtn.addEventListener("click", () => {
  sound.unlock();
  openLevelsPanel();
});
levelsCloseBtn.addEventListener("click", closeLevelsPanel);
settingsBtn.addEventListener("click", () => {
  sound.unlock();
  openSettingsPanel();
});
pauseSettingsBtn.addEventListener("click", () => {
  sound.unlock();
  openSettingsPanel();
});
settingsCloseBtn.addEventListener("click", closeSettingsPanel);
volumeSlider.addEventListener("input", () => {
  gameSettings.volume = Number(volumeSlider.value);
  applyGameSettings();
});
lightingSlider.addEventListener("input", () => {
  gameSettings.lighting = Number(lightingSlider.value);
  applyGameSettings();
});
vfxSlider.addEventListener("input", () => {
  gameSettings.vfx = Number(vfxSlider.value);
  applyGameSettings();
});

renderLevelsList();
applyGameSettings();
updateLevelOverlayMessage();

function updateLevelOverlayMessage() {
  const level = getCurrentLevel();
  overlayMessage.textContent = `${level.name} — ${level.desc}`;
}

resetGame();
gameLoop();
