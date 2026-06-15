/**
 * Snake Game — main engine
 * Uses LevelManager for data-driven level progression.
 */

const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const OPPOSITE = {
  ArrowUp: "ArrowDown",
  ArrowDown: "ArrowUp",
  ArrowLeft: "ArrowRight",
  ArrowRight: "ArrowLeft",
};

const HEAD_ROTATIONS = {
  ArrowRight: 0,
  ArrowDown: 90,
  ArrowLeft: 180,
  ArrowUp: -90,
};

const ENDLESS_LEVEL_ID = 1;
const ENDLESS_GRID_SIZE = 42;
const FROGS_PER_STRAWBERRY = 45;
const STRAWBERRY_FROG_REWARD = 10;
const STRAWBERRY_LIFETIME_MS = 10000;

const TRANSITION_INTRO_MS = 1400;
const COUNTDOWN_STEP_MS = 900;
const SPEED_BOOST_DURATION_MS = 2000;
const SPEED_BOOST_FACTOR = 0.5;
const MAX_APPLES_PER_LEVEL = 3;
const FROGS_PER_APPLE = 10;
const LANDMINE_EXPLOSION_MS = 850;
const SCORE_HUD_SPAWN_BLOCK = { width: 5, height: 2 };

const SPEED_PRESET_MULTIPLIERS = {
  slow: 1.45,
  medium: 1,
  fast: 0.68,
};

class SnakeGame {
  constructor(levelManager) {
    this.levelManager = levelManager;

    this.boardEl = document.getElementById("game-board");
    this.boardContainerEl = document.querySelector(".board-container");
    this.effectsLayerEl = document.getElementById("effects-layer");
    this.snakeLayerEl = document.getElementById("snake-layer");
    this.scoreEl = document.getElementById("score");
    this.levelLabelEl = document.getElementById("level-label");
    this.finalScoreEl = document.getElementById("final-score");
    this.gameOverOverlayEl = document.getElementById("game-over-overlay");
    this.transitionOverlayEl = document.getElementById("level-transition-overlay");
    this.transitionTitleEl = document.getElementById("transition-level-name");
    this.transitionDescEl = document.getElementById("transition-level-desc");
    this.transitionCountdownEl = document.getElementById("transition-countdown");
    this.restartBtn = document.getElementById("restart-btn");
    this.pauseBtn = document.getElementById("pause-btn");
    this.resumeBtn = document.getElementById("resume-btn");
    this.skinsBtn = document.getElementById("skins-btn");
    this.skinsOverlayEl = document.getElementById("skins-overlay");
    this.skinsListEl = document.getElementById("skins-list");
    this.skinsCloseBtn = document.getElementById("skins-close-btn");
    this.skinsSearchEl = document.getElementById("skins-search");
    this.skinsCategoriesEl = document.getElementById("skins-categories");
    this.skinsCountEl = document.getElementById("skins-count");
    this.pauseOverlayEl = document.getElementById("pause-overlay");
    this.endlessBtn = document.getElementById("endless-btn");
    this.levelsBtn = document.getElementById("levels-btn");
    this.levelsOverlayEl = document.getElementById("levels-overlay");
    this.levelsListEl = document.getElementById("levels-list");
    this.levelsCloseBtn = document.getElementById("levels-close-btn");
    this.speedPanelEl = document.getElementById("speed-panel");
    this.speedOptionEls = document.querySelectorAll("#speed-panel .speed-option");
    this.themesBtn = document.getElementById("themes-btn");
    this.themesCountBadgeEl = document.getElementById("themes-count-badge");
    this.themesOverlayEl = document.getElementById("themes-overlay");
    this.themesListEl = document.getElementById("themes-list");
    this.themesCloseBtn = document.getElementById("themes-close-btn");
    this.themesSearchEl = document.getElementById("themes-search");
    this.themesCategoriesEl = document.getElementById("themes-categories");
    this.themesCountEl = document.getElementById("themes-count");
    this.introOverlayEl = document.getElementById("intro-overlay");
    this.introEndlessBtn = document.getElementById("intro-endless-btn");
    this.introLevelsBtn = document.getElementById("intro-levels-btn");
    this.gameMode = "levels";
    this.boardGridSize = null;

    this.cells = [];
    this.snake = [];
    this.direction = DIRECTIONS.ArrowRight;
    this.nextDirection = this.direction;
    this.foodPositions = [];
    this.score = 0;
    this.levelScore = 0;
    this.animationFrameId = null;
    this.lastTickTime = 0;
    this.snakeBefore = [];
    this.isRunning = false;
    this.isPaused = false;
    this.awaitingIntro = true;
    this.frozenProgress = 1;
    this.activeSkinId = this.normalizeSkinId(localStorage.getItem("snakeSkin") || "viper");
    this.activeSkinCategory = "All";
    this.skinSearchQuery = "";
    this.transitionTimeoutId = null;
    this.countdownTimeoutId = null;
    this.landmineExplosionTimeoutId = null;
    this.strawberryDespawnTimeoutId = null;
    this.speedBoostUntil = 0;
    this.applesSpawnedCount = 0;
    this.nextAppleAtFrogCount = FROGS_PER_APPLE;
    this.nextStrawberryAtFrogCount = FROGS_PER_STRAWBERRY;
    this.playerSpeedPreset = this.normalizeSpeedPreset(localStorage.getItem("snakeSpeedPreset"));
    this.uiTheme = this.normalizeUiTheme(localStorage.getItem("snakeTheme"));
    this.activeThemeCategory = "All";
    this.themeSearchQuery = "";
  }

  normalizeUiTheme(value) {
    return getTheme(value).id;
  }

  applyUiTheme(themeId) {
    const theme = getTheme(themeId);
    this.uiTheme = theme.id;
    applyUiThemeVars(theme);
    localStorage.setItem("snakeTheme", this.uiTheme);
    this.updateThemeControlUi();
  }

  updateThemeControlUi() {
    if (this.themesCountBadgeEl) {
      this.themesCountBadgeEl.textContent = `(${getThemeCount()})`;
    }
    this.themesListEl?.querySelectorAll(".skin-option").forEach((option) => {
      option.classList.toggle("is-active", option.dataset.themeId === this.uiTheme);
    });
  }

  normalizeSpeedPreset(value) {
    return value && SPEED_PRESET_MULTIPLIERS[value] ? value : "medium";
  }

  isPlayerSpeedControlAvailable() {
    const levelId = this.levelManager.currentLevelId;
    return levelId === 1 || levelId === 2;
  }

  clearTransitionTimers() {
    clearTimeout(this.transitionTimeoutId);
    clearTimeout(this.countdownTimeoutId);
    this.transitionTimeoutId = null;
    this.countdownTimeoutId = null;
  }

  clearLandmineExplosion() {
    clearTimeout(this.landmineExplosionTimeoutId);
    this.landmineExplosionTimeoutId = null;
    if (this.effectsLayerEl) {
      this.effectsLayerEl.innerHTML = "";
    }
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  init() {
    this.applyUiTheme(this.uiTheme);
    this.buildBoard();
    this.applySkin();
    this.buildSkinsPanel();
    this.buildThemesPanel();
    this.buildLevelsPanel();
    this.levelManager.reset();
    this.startFreshRun({ startLoop: false });
    this.introSnakes = new IntroSnakes(this);
    this.introSnakes.init();
    this.bindEvents();
  }

  showIntro() {
    this.awaitingIntro = true;
    this.introOverlayEl?.classList.remove("is-hidden");
    this.introEndlessBtn?.focus();
  }

  hideIntro() {
    this.awaitingIntro = false;
    this.introOverlayEl?.classList.add("is-hidden");
  }

  isEndlessMode() {
    return this.gameMode === "endless";
  }

  getGridSize() {
    return this.isEndlessMode() ? ENDLESS_GRID_SIZE : this.levelManager.gridSize;
  }

  applyGameModeSetup() {
    const previousGridSize = this.boardGridSize ?? this.getGridSize();

    if (this.isEndlessMode()) {
      this.levelManager.loadLevel(ENDLESS_LEVEL_ID);
    } else {
      this.levelManager.reset();
    }

    if (this.getGridSize() !== previousGridSize) {
      this.buildBoard();
    }
  }

  switchToEndlessMode() {
    if (this.isEndlessMode() || this.awaitingIntro) return;

    this.closeLevelsPanel();
    this.gameMode = "endless";
    this.applyGameModeSetup();
    this.startFreshRun();
  }

  switchToLevelsMode() {
    if (this.awaitingIntro || this.levelManager.isTransitioning) return;

    if (!this.isEndlessMode()) {
      this.openLevelsPanel();
      return;
    }

    this.gameMode = "levels";
    this.applyGameModeSetup();
    this.startFreshRun();
    this.pause();
    this.openLevelsPanel();
  }

  startFromIntro(mode = "levels") {
    if (!this.awaitingIntro) return;

    this.gameMode = mode === "endless" ? "endless" : "levels";
    this.introSnakes?.stop();
    this.hideIntro();
    this.applyGameModeSetup();
    this.startFreshRun();
  }

  startFreshRun({ levelId, startLoop = true } = {}) {
    this.stopGameLoop();
    this.clearTransitionTimers();
    this.clearLandmineExplosion();
    this.hideTransition();
    this.hideGameOver();
    this.closeSkinsPanel();
    this.closeThemesPanel();
    this.closeLevelsPanel();

    if (levelId != null) {
      if (!this.levelManager.isUnlocked(levelId)) return;

      const previousGridSize = this.boardGridSize ?? this.getGridSize();
      this.levelManager.loadLevel(levelId);
      if (this.getGridSize() !== previousGridSize) {
        this.buildBoard();
      }
    }

    this.score = 0;
    this.levelScore = 0;
    this.speedBoostUntil = 0;
    this.resetAppleProgress();
    this.resetStrawberryProgress();
    this.isPaused = false;
    this.frozenProgress = 1;
    this.updateBoostVisual();
    this.updatePauseUi();
    this.hidePauseOverlay();

    this.direction = DIRECTIONS.ArrowRight;
    this.nextDirection = this.direction;
    this.snake = this.createInitialSnake(this.levelManager.current.initialSnakeLength);
    this.snakeBefore = this.copySnake(this.snake);
    this.foodPositions = this.spawnFrogBatch(this.getNextFoodSpawnCount());

    this.updateHud();
    this.renderBoard();
    this.renderSnake(1);

    if (startLoop) {
      this.isRunning = true;
      this.lastTickTime = performance.now();
      this.startGameLoop();
    } else {
      this.isRunning = false;
    }
  }

  /** Restart the current level after game over — does not reset to Level 1 */
  restartCurrentLevel() {
    if (this.isEndlessMode()) {
      this.applyGameModeSetup();
    }
    this.startFreshRun();
  }

  copySnake(segments) {
    return segments.map((seg) => ({ x: seg.x, y: seg.y }));
  }

  /** Smooth easing between grid cells (0 → 1) */
  easeSmoothStep(t) {
    return t * t * (3 - 2 * t);
  }

  /** Interpolate snake positions for fluid animation between ticks */
  getInterpolatedSnake(progress) {
    const t = this.easeSmoothStep(progress);
    const before = this.snakeBefore;
    const after = this.snake;

    return after.map((seg, i) => {
      let from;

      if (i === after.length - 1) {
        from = before[before.length - 1] ?? seg;
      } else if (i < before.length) {
        from = before[i];
      } else {
        from = seg;
      }

      return {
        x: from.x + (seg.x - from.x) * t,
        y: from.y + (seg.y - from.y) * t,
      };
    });
  }

  bindEvents() {
    document.addEventListener("keydown", (event) => this.handleKeyDown(event));
    this.introEndlessBtn?.addEventListener("click", () => this.startFromIntro("endless"));
    this.introLevelsBtn?.addEventListener("click", () => this.startFromIntro("levels"));
    this.restartBtn.addEventListener("click", () => this.restartCurrentLevel());
    this.pauseBtn.addEventListener("click", () => this.togglePause());
    this.resumeBtn.addEventListener("click", () => this.resume());
    this.endlessBtn?.addEventListener("click", () => this.switchToEndlessMode());
    this.levelsBtn.addEventListener("click", () => this.switchToLevelsMode());
    this.levelsCloseBtn.addEventListener("click", () => this.closeLevelsPanel());
    this.skinsBtn.addEventListener("click", () => this.openSkinsPanel());
    this.skinsCloseBtn.addEventListener("click", () => this.closeSkinsPanel());
    this.skinsSearchEl.addEventListener("input", () => {
      this.skinSearchQuery = this.skinsSearchEl.value;
      this.renderSkinsList();
    });
    this.skinsOverlayEl.addEventListener("click", (event) => {
      if (event.target === this.skinsOverlayEl) this.closeSkinsPanel();
    });
    this.levelsOverlayEl.addEventListener("click", (event) => {
      if (event.target === this.levelsOverlayEl) this.closeLevelsPanel();
    });
    this.speedOptionEls.forEach((button) => {
      button.addEventListener("click", () => {
        this.setPlayerSpeed(button.dataset.speed);
      });
    });
    this.themesBtn.addEventListener("click", () => this.openThemesPanel());
    this.themesCloseBtn.addEventListener("click", () => this.closeThemesPanel());
    this.themesSearchEl.addEventListener("input", () => {
      this.themeSearchQuery = this.themesSearchEl.value;
      this.renderThemesList();
    });
    this.themesOverlayEl.addEventListener("click", (event) => {
      if (event.target === this.themesOverlayEl) this.closeThemesPanel();
    });
  }

  // -------------------------------------------------------------------------
  // Pause
  // -------------------------------------------------------------------------

  togglePause() {
    if (this.isPaused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  pause() {
    if (!this.isRunning || this.levelManager.isTransitioning) return;

    this.isPaused = true;
    this.updatePauseUi();
    this.pauseOverlayEl.classList.remove("hidden");
  }

  resume() {
    if (!this.isRunning) return;

    this.isPaused = false;
    this.lastTickTime = performance.now();
    this.updatePauseUi();
    this.hidePauseOverlay();
    this.closeSkinsPanel();
    this.closeThemesPanel();
    this.closeLevelsPanel();
  }

  hidePauseOverlay() {
    this.pauseOverlayEl.classList.add("hidden");
  }

  updatePauseUi() {
    const paused = this.isPaused;
    this.pauseBtn.textContent = paused ? "Resume" : "Pause";
    this.pauseBtn.setAttribute("aria-pressed", String(paused));
  }

  // -------------------------------------------------------------------------
  // Skins
  // -------------------------------------------------------------------------

  normalizeSkinId(skinId) {
    const legacyMap = { blue: "blue-serpent" };
    const resolved = legacyMap[skinId] ?? skinId;
    return getSkin(resolved).id;
  }

  applySkin() {
    const skin = getSkin(this.activeSkinId);
    this.activeSkinId = skin.id;
    this.applySkinToElement(this.snakeLayerEl, skin);
    this.updateSkinsPanelActiveState();
  }

  applySkinToElement(el, skin) {
    if (!el || !skin) return;

    el.dataset.pattern = skin.pattern || "solid";

    SKIN_COLOR_KEYS.forEach((key) => {
      const cssKey = key.replace(/([A-Z])/g, "-$1").toLowerCase();
      el.style.setProperty(`--skin-${cssKey}`, skin.colors[key]);
    });
  }

  buildSkinsPanel() {
    this.skinsCountEl.textContent = `${getSkinCount()} skins`;
    this.buildSkinCategories();
    this.renderSkinsList();
  }

  buildSkinCategories() {
    this.skinsCategoriesEl.innerHTML = "";

    SKIN_CATEGORIES.forEach((category) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "skin-category-btn";
      button.textContent = category;
      button.dataset.category = category;
      button.classList.toggle("is-active", category === this.activeSkinCategory);
      button.addEventListener("click", () => {
        this.activeSkinCategory = category;
        this.buildSkinCategories();
        this.renderSkinsList();
      });
      this.skinsCategoriesEl.appendChild(button);
    });
  }

  renderSkinsList() {
    const results = searchSkins(this.skinSearchQuery, this.activeSkinCategory);
    this.skinsListEl.innerHTML = "";

    if (results.length === 0) {
      this.skinsListEl.innerHTML = `<p class="skins-empty">No skins match your search.</p>`;
      return;
    }

    results.forEach((skin) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "skin-option";
      button.dataset.skinId = skin.id;
      button.innerHTML = `
        <span class="skin-option-preview" style="background: ${skin.preview}"></span>
        <span class="skin-option-info">
          <span class="skin-option-name">${skin.name}</span>
          <span class="skin-option-desc">${skin.category} · ${skin.texture}</span>
        </span>
      `;
      button.addEventListener("click", () => this.selectSkin(skin.id));
      this.skinsListEl.appendChild(button);
    });

    this.updateSkinsPanelActiveState();
  }

  updateSkinsPanelActiveState() {
    this.skinsListEl.querySelectorAll(".skin-option").forEach((option) => {
      option.classList.toggle("is-active", option.dataset.skinId === this.activeSkinId);
    });
  }

  selectSkin(skinId) {
    if (!getSkin(skinId)) return;

    this.activeSkinId = skinId;
    localStorage.setItem("snakeSkin", skinId);
    this.applySkin();
    this.renderSnake(this.frozenProgress);
    this.closeSkinsPanel();
  }

  openSkinsPanel() {
    if (!this.isRunning) return;

    if (!this.isPaused) {
      this.pause();
    }

    this.closeLevelsPanel();
    this.closeThemesPanel();

    this.skinsSearchEl.value = this.skinSearchQuery;
    this.skinsCountEl.textContent = `${getSkinCount()} skins`;
    this.renderSkinsList();
    this.skinsOverlayEl.classList.remove("hidden");
  }

  closeSkinsPanel() {
    this.skinsOverlayEl.classList.add("hidden");
  }

  // -------------------------------------------------------------------------
  // Background themes
  // -------------------------------------------------------------------------

  buildThemesPanel() {
    this.themesCountEl.textContent = `${getThemeCount()} themes`;
    this.themesCountBadgeEl.textContent = `(${getThemeCount()})`;
    this.buildThemeCategories();
    this.renderThemesList();
  }

  buildThemeCategories() {
    this.themesCategoriesEl.innerHTML = "";

    THEME_CATEGORIES.forEach((category) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "skin-category-btn";
      button.textContent = category;
      button.dataset.category = category;
      button.classList.toggle("is-active", category === this.activeThemeCategory);
      button.addEventListener("click", () => {
        this.activeThemeCategory = category;
        this.buildThemeCategories();
        this.renderThemesList();
      });
      this.themesCategoriesEl.appendChild(button);
    });
  }

  renderThemesList() {
    const results = searchThemes(this.themeSearchQuery, this.activeThemeCategory);
    this.themesListEl.innerHTML = "";

    if (results.length === 0) {
      this.themesListEl.innerHTML = `<p class="skins-empty">No themes match your search.</p>`;
      return;
    }

    results.forEach((theme) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "skin-option";
      button.dataset.themeId = theme.id;
      button.innerHTML = `
        <span class="skin-option-preview" style="background: ${theme.preview}"></span>
        <span class="skin-option-info">
          <span class="skin-option-name">${theme.name}</span>
          <span class="skin-option-desc">${theme.category} · ${theme.mood}</span>
        </span>
      `;
      button.addEventListener("click", () => this.selectTheme(theme.id));
      this.themesListEl.appendChild(button);
    });

    this.updateThemeControlUi();
  }

  selectTheme(themeId) {
    if (!getTheme(themeId)) return;

    this.applyUiTheme(themeId);
    this.closeThemesPanel();
  }

  openThemesPanel() {
    if (!this.isRunning) return;

    if (!this.isPaused) {
      this.pause();
    }

    this.closeSkinsPanel();
    this.closeLevelsPanel();

    this.themesSearchEl.value = this.themeSearchQuery;
    this.themesCountEl.textContent = `${getThemeCount()} themes`;
    this.renderThemesList();
    this.themesOverlayEl.classList.remove("hidden");
  }

  closeThemesPanel() {
    this.themesOverlayEl.classList.add("hidden");
  }

  // -------------------------------------------------------------------------
  // Levels panel
  // -------------------------------------------------------------------------

  buildLevelsPanel() {
    this.renderLevelsList();
  }

  renderLevelsList() {
    this.levelsListEl.innerHTML = "";

    LEVEL_DEFINITIONS.forEach((level) => {
      const unlocked = this.levelManager.isUnlocked(level.id);
      const completed = this.levelManager.isCompleted(level.id);
      const isCurrent = this.levelManager.currentLevelId === level.id;

      if (unlocked) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "level-option";
        button.classList.toggle("is-current", isCurrent);
        button.dataset.levelId = String(level.id);
        button.innerHTML = `
          <span class="level-option-main">
            <span class="level-option-name">${level.name}</span>
            <span class="level-option-desc">${level.description}</span>
          </span>
          <span class="level-option-status">
            ${completed ? '<span class="level-badge level-badge--done">Completed</span>' : ""}
            ${isCurrent ? '<span class="level-badge level-badge--current">Playing</span>' : ""}
          </span>
        `;
        button.addEventListener("click", () => this.selectLevel(level.id));
        this.levelsListEl.appendChild(button);
        return;
      }

      const locked = document.createElement("div");
      locked.className = "level-option level-option--locked";
      locked.setAttribute("aria-disabled", "true");
      locked.innerHTML = `
        <span class="level-option-main">
          <span class="level-option-name">${level.name}</span>
          <span class="level-option-desc">${level.description}</span>
        </span>
        <span class="level-option-status">
          <span class="level-badge level-badge--locked" aria-label="Locked">&#128274; Locked</span>
        </span>
      `;
      this.levelsListEl.appendChild(locked);
    });
  }

  openLevelsPanel() {
    if (this.levelManager.isTransitioning) return;

    if (this.isRunning && !this.isPaused) {
      this.pause();
    }

    this.closeSkinsPanel();
    this.closeThemesPanel();
    this.renderLevelsList();
    this.levelsOverlayEl.classList.remove("hidden");
  }

  closeLevelsPanel() {
    this.levelsOverlayEl.classList.add("hidden");
  }

  selectLevel(levelId) {
    if (!this.levelManager.isUnlocked(levelId)) return;

    this.closeLevelsPanel();
    this.startFreshRun({ levelId });
  }

  getActiveSkin() {
    return getSkin(this.activeSkinId);
  }

  // -------------------------------------------------------------------------
  // Board
  // -------------------------------------------------------------------------

  buildBoard() {
    const gridSize = this.getGridSize();

    document.documentElement.style.setProperty("--grid-size", gridSize);

    this.boardEl.innerHTML = "";
    this.boardEl.style.gridTemplateColumns = `repeat(${gridSize}, var(--cell-size))`;
    this.boardEl.style.gridTemplateRows = `repeat(${gridSize}, var(--cell-size))`;

    this.cells = [];

    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.x = x;
        cell.dataset.y = y;
        this.boardEl.appendChild(cell);
        this.cells.push(cell);
      }
    }

    this.boardGridSize = gridSize;
  }

  createInitialSnake(length) {
    const gridSize = this.getGridSize();
    const startX = Math.floor(gridSize / 2) - Math.floor(length / 2);
    const startY = Math.floor(gridSize / 2);
    const segments = [];

    for (let i = 0; i < length; i++) {
      segments.push({ x: startX + i, y: startY });
    }

    return segments;
  }

  getCellElement(x, y) {
    const gridSize = this.getGridSize();
    return this.cells[y * gridSize + x];
  }

  cellKey(x, y) {
    return `${x},${y}`;
  }

  // -------------------------------------------------------------------------
  // Food
  // -------------------------------------------------------------------------

  getNextFoodSpawnCount() {
    const level = this.levelManager.current;

    if (level.foodSpawnVariable) {
      return 1 + Math.floor(Math.random() * 3);
    }

    const min = level.foodSpawnMin ?? level.foodCount ?? 1;
    const max = level.foodSpawnMax ?? min;
    if (max <= min) return min;

    return min + Math.floor(Math.random() * (max - min + 1));
  }

  spawnFrogBatch(count, occupied = this.getFoodSpawnOccupied()) {
    const positions = [];

    for (let i = 0; i < count; i++) {
      const pos = this.getRandomEmptyCell(occupied);
      if (pos) {
        positions.push({ x: pos.x, y: pos.y, type: "frog" });
        occupied.add(this.cellKey(pos.x, pos.y));
      }
    }

    return positions;
  }

  resetStrawberryProgress() {
    this.clearStrawberryDespawn();
    this.nextStrawberryAtFrogCount = FROGS_PER_STRAWBERRY;
    this.foodPositions = this.foodPositions.filter((food) => food.type !== "strawberry");
  }

  clearStrawberryDespawn() {
    clearTimeout(this.strawberryDespawnTimeoutId);
    this.strawberryDespawnTimeoutId = null;
  }

  hasStrawberryOnBoard() {
    return this.foodPositions.some((food) => food.type === "strawberry");
  }

  maybeSpawnStrawberryOnFrogMilestone() {
    if (!this.isEndlessMode()) return;
    if (this.levelScore < this.nextStrawberryAtFrogCount) return;
    if (this.hasStrawberryOnBoard()) return;

    const occupied = this.getFoodSpawnOccupied();
    const pos = this.getRandomEmptyCell(occupied);
    if (!pos) return;

    this.foodPositions.push({ x: pos.x, y: pos.y, type: "strawberry" });
    this.nextStrawberryAtFrogCount += FROGS_PER_STRAWBERRY;
    this.scheduleStrawberryDespawn();
    this.renderBoard();
  }

  scheduleStrawberryDespawn() {
    this.clearStrawberryDespawn();
    this.strawberryDespawnTimeoutId = setTimeout(() => {
      this.strawberryDespawnTimeoutId = null;
      const hadStrawberry = this.hasStrawberryOnBoard();
      this.foodPositions = this.foodPositions.filter((food) => food.type !== "strawberry");
      if (hadStrawberry) {
        this.renderBoard();
      }
    }, STRAWBERRY_LIFETIME_MS);
  }

  consumeStrawberryReward(x, y) {
    this.clearStrawberryDespawn();
    this.showConfettiBurst(x, y);

    const occupied = this.getFoodSpawnOccupied();
    const rewardFrogs = this.spawnFrogBatch(STRAWBERRY_FROG_REWARD, occupied);
    this.foodPositions.push(...rewardFrogs);
    this.renderBoard();
  }

  showConfettiBurst(cellX, cellY) {
    if (!this.effectsLayerEl) return;

    const metrics = this.getBoardMetrics();
    const origin = this.cellToPixel(cellX, cellY, metrics);
    const burst = document.createElement("div");
    burst.className = "confetti-burst";
    burst.style.left = `${origin.x}px`;
    burst.style.top = `${origin.y}px`;

    const colors = ["#f472b6", "#fb7185", "#fbbf24", "#4ade80", "#22d3ee", "#a78bfa", "#f97316"];

    for (let i = 0; i < 54; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.setProperty("--confetti-x", `${(Math.random() - 0.5) * (metrics.width * 0.85)}px`);
      piece.style.setProperty("--confetti-y", `${-90 - Math.random() * (metrics.height * 0.55)}px`);
      piece.style.setProperty("--confetti-spin", `${180 + Math.random() * 540}deg`);
      piece.style.animationDelay = `${Math.random() * 0.12}s`;
      piece.style.animationDuration = `${0.95 + Math.random() * 0.55}s`;
      if (Math.random() > 0.55) {
        piece.classList.add("confetti-piece--rect");
      }
      burst.appendChild(piece);
    }

    this.effectsLayerEl.appendChild(burst);
    setTimeout(() => burst.remove(), 1800);
  }

  resetAppleProgress() {
    this.applesSpawnedCount = 0;
    this.nextAppleAtFrogCount = FROGS_PER_APPLE;
  }

  maybeSpawnAppleOnFrogMilestone() {
    const level = this.levelManager.current;
    if (!level.appleBoosts) return;
    if (this.applesSpawnedCount >= MAX_APPLES_PER_LEVEL) return;
    if (this.levelScore < this.nextAppleAtFrogCount) return;

    const occupied = this.getFoodSpawnOccupied();
    const pos = this.getRandomEmptyCell(occupied);
    if (!pos) return;

    this.foodPositions.push({ x: pos.x, y: pos.y, type: "apple" });
    this.applesSpawnedCount += 1;
    this.nextAppleAtFrogCount += FROGS_PER_APPLE;
  }

  getTickInterval(now = performance.now()) {
    let base = this.levelManager.current.speedMs;

    if (this.isPlayerSpeedControlAvailable()) {
      base = Math.round(base * SPEED_PRESET_MULTIPLIERS[this.playerSpeedPreset]);
    }

    if (now < this.speedBoostUntil) {
      return Math.max(55, Math.round(base * SPEED_BOOST_FACTOR));
    }

    return base;
  }

  setPlayerSpeed(preset) {
    const normalized = this.normalizeSpeedPreset(preset);
    if (!this.isPlayerSpeedControlAvailable()) return;

    this.playerSpeedPreset = normalized;
    localStorage.setItem("snakeSpeedPreset", normalized);
    this.lastTickTime = performance.now();
    this.updateSpeedControlUi();
  }

  updateSpeedControlUi() {
    if (!this.speedPanelEl) return;

    const available = this.isPlayerSpeedControlAvailable();
    this.speedPanelEl.classList.toggle("hidden", !available);

    this.speedOptionEls.forEach((button) => {
      const isActive = button.dataset.speed === this.playerSpeedPreset;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  isSpeedBoostActive(now = performance.now()) {
    return now < this.speedBoostUntil;
  }

  activateSpeedBoost(now = performance.now()) {
    this.speedBoostUntil = now + SPEED_BOOST_DURATION_MS;
    this.updateBoostVisual(now);
  }

  updateBoostVisual(now = performance.now()) {
    if (this.boardContainerEl) {
      this.boardContainerEl.classList.toggle("is-speed-boost", this.isSpeedBoostActive(now));
    }
  }

  getOccupiedCells() {
    const occupied = new Set();

    this.snake.forEach((seg) => occupied.add(this.cellKey(seg.x, seg.y)));
    this.foodPositions.forEach((food) => occupied.add(this.cellKey(food.x, food.y)));
    this.levelManager.obstacles.forEach((block) =>
      occupied.add(this.cellKey(block.x, block.y))
    );
    this.levelManager.landmines.forEach((mine) =>
      occupied.add(this.cellKey(mine.x, mine.y))
    );

    return occupied;
  }

  getFoodSpawnOccupied() {
    const occupied = this.getOccupiedCells();
    this.addScoreHudSpawnBlock(occupied);
    return occupied;
  }

  addScoreHudSpawnBlock(occupied) {
    const gridSize = this.getGridSize();

    for (let y = 0; y < SCORE_HUD_SPAWN_BLOCK.height; y++) {
      for (let x = 0; x < SCORE_HUD_SPAWN_BLOCK.width; x++) {
        if (x < gridSize && y < gridSize) {
          occupied.add(this.cellKey(x, y));
        }
      }
    }
  }

  getRandomEmptyCell(occupied) {
    const gridSize = this.getGridSize();
    const maxAttempts = gridSize * gridSize;
    let attempts = 0;

    while (attempts < maxAttempts) {
      const x = Math.floor(Math.random() * gridSize);
      const y = Math.floor(Math.random() * gridSize);
      const key = this.cellKey(x, y);

      if (!occupied.has(key)) {
        return { x, y };
      }

      attempts++;
    }

    return null;
  }

  // -------------------------------------------------------------------------
  // Game loop
  // -------------------------------------------------------------------------

  startGameLoop() {
    this.stopGameLoop();
    this.lastTickTime = performance.now();
    this.snakeBefore = this.copySnake(this.snake);

    const loop = (now) => {
      this.animationFrameId = requestAnimationFrame(loop);

      if (!this.isRunning || this.levelManager.isTransitioning) {
        this.renderSnake(1);
        return;
      }

      const tickInterval = this.getTickInterval(now);
      this.updateBoostVisual(now);

      if (this.isPaused) {
        this.renderSnake(this.frozenProgress);
        return;
      }

      while (now - this.lastTickTime >= tickInterval && this.isRunning && !this.isPaused) {
        this.snakeBefore = this.copySnake(this.snake);
        const continueGame = this.tickLogic();
        this.lastTickTime += tickInterval;
        this.renderBoard();

        if (!continueGame) {
          this.renderSnake(1);
          this.frozenProgress = 1;
          return;
        }
      }

      const elapsed = now - this.lastTickTime;
      this.frozenProgress = Math.min(1, elapsed / tickInterval);
      this.renderSnake(this.frozenProgress);
    };

    this.animationFrameId = requestAnimationFrame(loop);
  }

  stopGameLoop() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * Logic update — runs on a fixed interval.
   * Returns false when the game should stop (game over or level transition).
   */
  tickLogic() {
    if (!this.isRunning || this.levelManager.isTransitioning) return false;

    this.direction = this.nextDirection;

    const head = this.snake[this.snake.length - 1];
    const newHead = {
      x: head.x + this.direction.x,
      y: head.y + this.direction.y,
    };

    if (this.checkWallCollision(newHead)) {
      this.endGame();
      return false;
    }

    const foodHit = this.foodPositions.find(
      (food) => food.x === newHead.x && food.y === newHead.y
    );
    const willEatFrog = foodHit?.type === "frog";
    const willGrow = willEatFrog || foodHit?.type === "apple";

    if (this.checkSelfCollision(newHead, willGrow)) {
      this.endGame();
      return false;
    }

    if (this.levelManager.isObstacle(newHead.x, newHead.y)) {
      this.endGame();
      return false;
    }

    if (this.levelManager.isLandmine(newHead.x, newHead.y)) {
      this.snake.push(newHead);
      this.renderBoard();
      this.renderSnake(1);
      this.triggerLandmineDeath(newHead.x, newHead.y);
      return false;
    }

    this.snake.push(newHead);

    if (foodHit) {
      this.consumeFood(newHead);

      if (willEatFrog) {
        this.score += 1;
        this.levelScore += 1;
        this.updateHud();

        this.maybeSpawnAppleOnFrogMilestone();
        this.maybeSpawnStrawberryOnFrogMilestone();

        if (!this.isEndlessMode() && this.levelManager.canAdvance(this.levelScore)) {
          this.beginLevelTransition();
          return false;
        }

        const frogsLeft = this.foodPositions.some((food) => food.type === "frog");
        if (!frogsLeft) {
          const newFrogs = this.spawnFrogBatch(this.getNextFoodSpawnCount());
          this.foodPositions.push(...newFrogs);

          if (newFrogs.length === 0 && !this.foodPositions.some((food) => food.type === "frog")) {
            this.endGame();
            return false;
          }
        }
      }

      if (foodHit.type === "apple") {
        this.activateSpeedBoost();
      }

      if (foodHit.type === "strawberry") {
        this.consumeStrawberryReward(newHead.x, newHead.y);
      }

      if (!willGrow) {
        this.snake.shift();
      }
    } else {
      this.snake.shift();
    }

    return true;
  }

  consumeFood({ x, y }) {
    const index = this.foodPositions.findIndex((food) => food.x === x && food.y === y);
    if (index === -1) return false;
    this.foodPositions.splice(index, 1);
    return true;
  }

  // -------------------------------------------------------------------------
  // Collisions
  // -------------------------------------------------------------------------

  checkWallCollision({ x, y }) {
    if (!this.levelManager.current.wallCollision) return false;
    const gridSize = this.getGridSize();
    return x < 0 || x >= gridSize || y < 0 || y >= gridSize;
  }

  checkSelfCollision({ x, y }, willGrow) {
    const segmentsToCheck = willGrow ? this.snake : this.snake.slice(1);
    return segmentsToCheck.some((seg) => seg.x === x && seg.y === y);
  }

  triggerLandmineDeath(x, y) {
    this.isRunning = false;
    this.clearLandmineExplosion();
    this.showLandmineExplosion(x, y);

    this.landmineExplosionTimeoutId = setTimeout(() => {
      this.endGame();
    }, LANDMINE_EXPLOSION_MS);
  }

  showLandmineExplosion(x, y) {
    if (!this.effectsLayerEl) return;

    const metrics = this.getBoardMetrics();
    const center = this.cellToPixel(x, y, metrics);
    const cellSize = metrics.cellSize;
    const blastSize = cellSize * 3.2;

    const blast = document.createElement("div");
    blast.className = "landmine-blast";
    blast.style.width = `${blastSize}px`;
    blast.style.height = `${blastSize}px`;
    blast.style.left = `${center.x}px`;
    blast.style.top = `${center.y}px`;

    for (let i = 0; i < 10; i++) {
      const spark = document.createElement("span");
      spark.className = "landmine-spark";
      const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.35;
      const distance = cellSize * (1.1 + Math.random() * 1.4);
      spark.style.setProperty("--spark-x", `${Math.cos(angle) * distance}px`);
      spark.style.setProperty("--spark-y", `${Math.sin(angle) * distance}px`);
      spark.style.animationDelay = `${Math.random() * 0.08}s`;
      blast.appendChild(spark);
    }

    this.effectsLayerEl.appendChild(blast);

    const cell = this.getCellElement(x, y);
    if (cell) {
      cell.classList.add("landmine", "landmine-triggered");
    }

    if (this.boardContainerEl) {
      this.boardContainerEl.classList.add("is-landmine-blast");
      setTimeout(() => {
        this.boardContainerEl?.classList.remove("is-landmine-blast");
      }, LANDMINE_EXPLOSION_MS);
    }
  }

  // -------------------------------------------------------------------------
  // Level progression
  // -------------------------------------------------------------------------

  beginLevelTransition() {
    const nextLevel = this.levelManager.getNextLevel();
    if (!nextLevel) return;

    this.isRunning = false;
    this.levelManager.isTransitioning = true;
    this.stopGameLoop();
    this.clearTransitionTimers();
    this.renderBoard();
    this.renderSnake(1);

    this.transitionTitleEl.textContent = nextLevel.name;
    this.transitionDescEl.textContent = nextLevel.description;
    this.transitionCountdownEl.textContent = "";
    this.transitionCountdownEl.classList.remove("is-popping");
    this.showTransition();

    this.transitionTimeoutId = setTimeout(() => {
      this.runLevelCountdown(() => this.completeLevelTransition());
    }, TRANSITION_INTRO_MS);
  }

  runLevelCountdown(onComplete) {
    const steps = ["3", "2", "1"];
    let index = 0;

    const showStep = () => {
      if (index >= steps.length) {
        this.transitionCountdownEl.textContent = "Go!";
        this.pulseCountdown();
        this.countdownTimeoutId = setTimeout(onComplete, COUNTDOWN_STEP_MS);
        return;
      }

      this.transitionCountdownEl.textContent = steps[index];
      this.pulseCountdown();
      index += 1;
      this.countdownTimeoutId = setTimeout(showStep, COUNTDOWN_STEP_MS);
    };

    showStep();
  }

  pulseCountdown() {
    const el = this.transitionCountdownEl;
    el.classList.remove("is-popping");
    void el.offsetWidth;
    el.classList.add("is-popping");
  }

  completeLevelTransition() {
    this.clearTransitionTimers();
    this.levelManager.markLevelCompleted(this.levelManager.currentLevelId);
    this.levelManager.advance();
    this.levelManager.isTransitioning = false;
    this.hideTransition();
    this.transitionCountdownEl.textContent = "";
    this.transitionCountdownEl.classList.remove("is-popping");

    // Reset snake to starting size when entering Level 2 or 3
    if (this.levelManager.current.id >= 2) {
      this.snake = this.createInitialSnake(this.levelManager.current.initialSnakeLength);
      this.direction = DIRECTIONS.ArrowRight;
      this.nextDirection = this.direction;
    }

    this.levelScore = 0;
    this.speedBoostUntil = 0;
    this.resetAppleProgress();
    this.updateBoostVisual();
    this.foodPositions = this.spawnFrogBatch(this.getNextFoodSpawnCount());
    this.snakeBefore = this.copySnake(this.snake);
    this.updateHud();
    this.renderBoard();
    this.renderSnake(1);

    this.isRunning = true;
    this.lastTickTime = performance.now();
    this.startGameLoop();
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  renderBoard() {
    this.cells.forEach((cell) => {
      cell.className = "cell";
      cell.removeAttribute("aria-label");
    });

    this.levelManager.obstacles.forEach(({ x, y }) => {
      const cell = this.getCellElement(x, y);
      if (cell) cell.classList.add("obstacle");
    });

    this.levelManager.landmines.forEach(({ x, y }) => {
      const cell = this.getCellElement(x, y);
      if (cell) cell.classList.add("landmine");
    });

    this.foodPositions.forEach((food) => {
      const cell = this.getCellElement(food.x, food.y);
      if (!cell) return;

      if (food.type === "apple") {
        cell.classList.add("food", "food-apple");
        cell.setAttribute("aria-label", "Speed boost apple");
      } else if (food.type === "strawberry") {
        cell.classList.add("food", "food-strawberry");
        cell.setAttribute("aria-label", "Strawberry bonus — spawns 10 frogs");
      } else {
        cell.classList.add("food", "food-frog");
        cell.setAttribute("aria-label", "Frog food");
      }
    });
  }

  renderSnake(progress = 1) {
    if (!this.snakeLayerEl || this.snake.length === 0) return;

    const displaySnake = this.getInterpolatedSnake(progress);
    const metrics = this.getBoardMetrics();
    const points = displaySnake.map((seg) => this.cellToPixel(seg.x, seg.y, metrics));
    this.drawSnakeSvg(points, metrics);
  }

  getBoardMetrics() {
    const cellRect = this.cells[0].getBoundingClientRect();
    const cellSize = cellRect.width;
    const gap = parseFloat(getComputedStyle(this.boardEl).gap) || 1;
    const gridSize = this.getGridSize();
    const width = gridSize * cellSize + (gridSize - 1) * gap;
    return { cellSize, gap, width, height: width };
  }

  cellToPixel(x, y, metrics) {
    const { cellSize, gap } = metrics;
    return {
      x: x * (cellSize + gap) + cellSize / 2,
      y: y * (cellSize + gap) + cellSize / 2,
    };
  }

  /** Catmull-Rom point — smooth curve through control points */
  catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x:
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y:
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    };
  }

  /**
   * Convert grid anchor points into a dense smooth path (visual only).
   * Corners are rounded via Catmull-Rom splines.
   */
  buildSmoothRenderPath(points, cellSize) {
    if (points.length <= 2) return points.map((p) => ({ ...p }));

    const samplesPerSegment = 7;
    const smooth = [];
    const padded = [points[0], ...points, points[points.length - 1]];

    for (let i = 1; i < padded.length - 2; i++) {
      const p0 = padded[i - 1];
      const p1 = padded[i];
      const p2 = padded[i + 1];
      const p3 = padded[i + 2];
      const steps = i === padded.length - 3 ? samplesPerSegment : samplesPerSegment;

      for (let s = 0; s < steps; s++) {
        smooth.push(this.catmullRom(p0, p1, p2, p3, s / steps));
      }
    }

    smooth.push({ ...points[points.length - 1] });
    return smooth;
  }

  /** Tangent angle (degrees) at a point on a polyline path */
  getPathTangentDegrees(pathPoints, index) {
    const prev = pathPoints[Math.max(0, index - 1)];
    const next = pathPoints[Math.min(pathPoints.length - 1, index + 1)];
    return (Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI;
  }

  /**
   * Angular body plates — each segment is a sharp hex scale, not a smooth tube.
   */
  buildAngularBodyPlates(points, cellSize, introMode = false) {
    if (points.length === 0) return "";

    const plateLen = cellSize * 0.72;
    const plateW = cellSize * 0.52;
    const spacing = cellSize * 0.48;
    const filter = introMode ? "" : ' filter="url(#scalePop)"';
    const markup = [];
    let lastX = null;
    let lastY = null;

    // Skip tail tip (index 0) — rendered separately as a pointy caudal tip
    for (let i = 1; i < points.length - 1; i++) {
      const curr = points[i];

      if (lastX !== null) {
        const dist = Math.hypot(curr.x - lastX, curr.y - lastY);
        if (dist < spacing * 0.8) continue;
      }

      const angle = this.getPathTangentDegrees(points, i);
      const platePath = `
        M ${-plateLen * 0.35} ${-plateW}
        L ${plateLen * 0.75} ${-plateW * 0.85}
        L ${plateLen * 0.95} 0
        L ${plateLen * 0.75} ${plateW * 0.85}
        L ${-plateLen * 0.35} ${plateW}
        L ${-plateLen * 0.55} 0
        Z
      `;

      markup.push(`
        <g transform="translate(${curr.x}, ${curr.y}) rotate(${angle})"${filter}>
          ${introMode ? "" : `<path class="snake-plate-shadow" d="${platePath}" transform="translate(1.5, 2)" />`}
          <path class="snake-plate" d="${platePath}" />
          <path class="snake-plate-keel" d="M ${-plateLen * 0.2} 0 L ${plateLen * 0.55} 0" />
          ${introMode ? "" : `<path class="snake-plate-highlight" d="M ${-plateLen * 0.15} ${-plateW * 0.55} L ${plateLen * 0.45} ${-plateW * 0.35} L ${plateLen * 0.2} ${-plateW * 0.1} Z" />`}
        </g>
      `);

      lastX = curr.x;
      lastY = curr.y;
    }

    return markup.join("");
  }

  /**
   * Raised diamond scales along the body — sharp edges, staggered rows.
   */
  buildRaisedScales(points, cellSize, skin = this.getActiveSkin()) {
    if (points.length < 2) return "";

    const scaleW = cellSize * 0.3;
    const scaleH = cellSize * 0.22;
    const spacing = cellSize * 0.18;
    const markup = [];
    let row = 0;

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const length = Math.hypot(dx, dy) || 1;
      const segmentAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const perpX = -dy / length;
      const perpY = dx / length;
      const steps = Math.max(1, Math.ceil(length / spacing));

      for (let step = 0; step < steps; step++) {
        const t = step / steps;
        const cx = p0.x + dx * t;
        const cy = p0.y + dy * t;
        const side = row % 2 === 0 ? 1 : -1;
        const offset = scaleH * 0.65 * side;
        const sx = cx + perpX * offset;
        const sy = cy + perpY * offset;
        const diamond = `
          M 0 ${-scaleH}
          L ${scaleW * 0.75} 0
          L 0 ${scaleH}
          L ${-scaleW * 0.75} 0
          Z
        `;

        markup.push(`
          <g transform="translate(${sx}, ${sy}) rotate(${segmentAngle + 90})" filter="url(#scalePop)">
            <path class="snake-scale-shadow" d="${diamond}" transform="translate(1, 1.5)" />
            <path class="snake-scale ${row % 3 === 0 ? "snake-scale--bright" : ""}" d="${diamond}" />
            <path class="snake-scale-keel" d="M 0 ${-scaleH * 0.55} L 0 ${scaleH * 0.35}" />
            ${this.buildScalePatternMarkup(scaleW, scaleH, row, skin)}
          </g>
        `);
        row++;
      }
    }

    return markup.join("");
  }

  /** Spots or stripes based on active skin pattern */
  buildScalePatternMarkup(scaleW, scaleH, row, skin = this.getActiveSkin()) {
    if (skin.pattern === "spots" && row % 2 !== 0) {
      return row % 4 === 1
        ? `<ellipse class="snake-jaguar-spot" cx="0" cy="0" rx="${scaleW * 0.42}" ry="${scaleH * 0.36}" />
           <ellipse class="snake-jaguar-spot" cx="${scaleW * 0.2}" cy="${scaleH * 0.15}" rx="${scaleW * 0.18}" ry="${scaleH * 0.14}" opacity="0.7" />`
        : `<ellipse class="snake-jaguar-spot" cx="${-scaleW * 0.1}" cy="${-scaleH * 0.1}" rx="${scaleW * 0.35}" ry="${scaleH * 0.28}" />`;
    }

    if (skin.pattern === "stripes" && row % 2 === 0) {
      return `<rect
        class="snake-stripe-mark"
        x="${-scaleW * 0.55}"
        y="${-scaleH * 0.22}"
        width="${scaleW * 1.1}"
        height="${scaleH * 0.38}"
        rx="1"
      />`;
    }

    return "";
  }

  /** Build labial (lip) scales along the jaw — anatomical detail */
  buildLabialScales(side) {
    const ySign = side === "top" ? -1 : 1;
    const scales = [
      [-9, 7.6], [-3, 9.2], [3, 9.8], [9, 9.4], [15, 8.2], [20, 6.2], [24, 3.8],
    ];

    return scales
      .map(([x, y]) => {
        const cy = y * ySign;
        return `<ellipse cx="${x}" cy="${cy}" rx="1.65" ry="1.08" class="snake-labial-scale" transform="rotate(${ySign * -12} ${x} ${cy})" />`;
      })
      .join("");
  }

  /** Tapering caudal scales ending in a sharp tip */
  buildPointyTailMarkup(tailRotation, tailScale, introMode = false) {
    const filter = introMode ? "" : ' filter="url(#scalePop)"';
    return `
      <g class="snake-tail-group" transform="rotate(${tailRotation}) scale(${tailScale})"${filter}>
        <path
          class="snake-tail-segment"
          d="M 3.5,5.4 L 11,3.8 L 12.8,0 L 11,-3.8 L 3.5,-5.4 L 0.5,0 Z"
        />
        <path
          class="snake-tail-segment snake-tail-segment--mid"
          d="M 0.5,4 L -6.5,2.8 L -8.2,0 L -6.5,-2.8 L 0.5,-4 L -1.5,0 Z"
        />
        <path
          class="snake-tail-segment snake-tail-segment--small"
          d="M -1.5,2.6 L -8.5,1.5 L -9.8,0 L -8.5,-1.5 L -1.5,-2.6 L -3.2,0 Z"
        />
        <path class="snake-tail-tip" d="M -3.2,2 L -14,0 L -3.2,-2 Z" />
        <path class="snake-tail-tip-keel" d="M -3.5,0 L -13.2,0" />
      </g>
    `;
  }

  /** Dorsal-view viper skull — organic silhouette, lateral eyes, closed mouth */
  buildRealisticHeadMarkup(headRotation, headScale, introMode = false) {
    const filter = introMode ? "" : ' filter="url(#headPop)"';
    return `
      <g class="snake-head-group" transform="rotate(${headRotation}) scale(${headScale})"${filter}>
        <ellipse cx="-19.5" cy="0" rx="8.8" ry="5.4" class="snake-neck" />

        <path
          class="snake-cheek-flank"
          d="M -8,-9.6 C 5,-11.2 16,-9.4 20.5,-5.8 L 20.5,5.8 C 16,9.4 5,11.2 -8,9.6 Z"
        />

        <path
          class="snake-skull-base"
          d="M -18.5,0
             C -16,-6.2 -9.5,-10 -1.5,-10.6
             C 6.5,-11 13,-9.6 17,-6.8
             C 20,-4.6 23,-2.2 25.5,-0.8
             L 26.8,0
             C 25.5,0.8 23,2.2 17,6.8
             C 13,9.6 6.5,11 -1.5,10.6
             C -9.5,10 -16,6.2 -18.5,0 Z"
        />

        <path class="snake-head-shade" d="M -10,-7.8 C 4,-9 14,-7 18,-3.8 L 18,3.8 C 14,7 4,9 -10,7.8 Z" />

        <path class="snake-snout-bridge" d="M -5,-2.4 C 5,-2.8 14,-2 22,-1 L 14,-1.6 4,-1.8 -5,-2.4 Z" opacity="0.55" />
        <path class="snake-snout-bridge" d="M -5,2.4 C 5,2.8 14,2 22,1 L 14,1.6 4,1.8 -5,2.4 Z" opacity="0.55" />

        <path class="snake-occipital-scale" d="M -15.5,-3.6 L -10,-5 L -8.2,-2 L -13.2,-0.8 Z" />
        <path class="snake-occipital-scale" d="M -15.5,3.6 L -10,5 L -8.2,2 L -13.2,0.8 Z" />
        <ellipse cx="-6" cy="0" rx="4.6" ry="2.9" class="snake-parietal-scale" />
        <ellipse cx="1.5" cy="0" rx="4.1" ry="2.5" class="snake-frontal-scale" />
        <path class="snake-internasal" d="M 17.5,-2.6 L 21.5,-3 L 23,-1 L 21.5,1.2 L 17.5,0.8 Z" />
        <path class="snake-internasal" d="M 17.5,2.6 L 21.5,3 L 23,1 L 21.5,-1.2 L 17.5,-0.8 Z" opacity="0.88" />
        <path class="snake-rostral-scale" d="M 23,-3.2 L 26.8,0 L 23,3.2 L 20.8,0 Z" />

        <path class="snake-head-plate" d="M -3,-5.6 L 2,-6.2 L 2.8,-3.8 L -1.5,-3.2 Z" />
        <path class="snake-head-plate" d="M -3,5.6 L 2,6.2 L 2.8,3.8 L -1.5,3.2 Z" />
        <path class="snake-head-plate" d="M 4.5,-6.8 L 9.5,-7.2 L 10.2,-5 L 5.5,-4.6 Z" />
        <path class="snake-head-plate" d="M 4.5,6.8 L 9.5,7.2 L 10.2,5 L 5.5,4.6 Z" />
        <path class="snake-head-plate" d="M 11,-6.2 L 15,-6.5 L 15.5,-4.4 L 11.5,-4.1 Z" opacity="0.88" />
        <path class="snake-head-plate" d="M 11,6.2 L 15,6.5 L 15.5,4.4 L 11.5,4.1 Z" opacity="0.88" />
        <path class="snake-head-plate" d="M 16.5,-4.8 L 19.5,-5 L 20,-3.2 L 17,-3 Z" opacity="0.78" />
        <path class="snake-head-plate" d="M 16.5,4.8 L 19.5,5 L 20,3.2 L 17,3 Z" opacity="0.78" />

        ${this.buildLabialScales("top")}
        ${this.buildLabialScales("bottom")}

        <path class="snake-supraocular" d="M 5.8,-8.8 L 11.2,-9.6 L 12.8,-7.4 L 7.2,-6.6 Z" />
        <path class="snake-supraocular" d="M 5.8,8.8 L 11.2,9.6 L 12.8,7.4 L 7.2,6.6 Z" />
        <path class="snake-loreal-scale" d="M 14.5,-5.8 L 17.5,-6.2 L 18,-4.5 L 15,-4.1 Z" />
        <path class="snake-loreal-scale" d="M 14.5,5.8 L 17.5,6.2 L 18,4.5 L 15,4.1 Z" />

        <g transform="translate(8.5,-7.8) rotate(-16)">
          <ellipse cx="0" cy="0" rx="3.8" ry="2.7" class="snake-eye-orbit" />
          <ellipse cx="0" cy="0" rx="2.85" ry="2.05" class="snake-eye-socket" />
          <ellipse cx="0.35" cy="0" rx="2.05" ry="1.55" class="snake-eye-amber" />
          <ellipse cx="0.75" cy="0" rx="0.58" ry="1.35" class="snake-pupil-slit" />
          <circle cx="0.95" cy="-0.45" r="0.34" class="snake-eye-glint" />
        </g>
        <g transform="translate(8.5,7.8) rotate(16)">
          <ellipse cx="0" cy="0" rx="3.8" ry="2.7" class="snake-eye-orbit" />
          <ellipse cx="0" cy="0" rx="2.85" ry="2.05" class="snake-eye-socket" />
          <ellipse cx="0.35" cy="0" rx="2.05" ry="1.55" class="snake-eye-amber" />
          <ellipse cx="0.75" cy="0" rx="0.58" ry="1.35" class="snake-pupil-slit" />
          <circle cx="0.95" cy="0.45" r="0.34" class="snake-eye-glint" />
        </g>

        <path class="snake-subocular" d="M 6.2,-5.2 L 11,-5.8 L 11.4,-4.2 L 6.8,-3.7 Z" />
        <path class="snake-subocular" d="M 6.2,5.2 L 11,5.8 L 11.4,4.2 L 6.8,3.7 Z" />

        <ellipse cx="20.5" cy="-4.2" rx="1.15" ry="0.78" class="snake-heat-pit" />
        <ellipse cx="20.5" cy="4.2" rx="1.15" ry="0.78" class="snake-heat-pit" />

        <ellipse cx="25.2" cy="-1.35" rx="0.72" ry="0.48" class="snake-nostril" />
        <ellipse cx="25.2" cy="1.35" rx="0.72" ry="0.48" class="snake-nostril" />

        <path class="snake-jaw-line" d="M -8,-9.2 C 2,-10.2 12,-9 18,-6.5" />
        <path class="snake-jaw-line" d="M -8,9.2 C 2,10.2 12,9 18,6.5" />
        <path class="snake-mouth-seam" d="M -1,0 C 8,0.35 17,0.25 25,0" />
      </g>
    `;
  }

  buildHeadGradientDefs(skin) {
    const c = skin.colors;
    return `
      <linearGradient id="headDorsalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${c.neck}" />
        <stop offset="45%" stop-color="${c.head}" />
        <stop offset="100%" stop-color="${c.plateHighlight}" />
      </linearGradient>
      <radialGradient id="headFlankGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${c.head}" stop-opacity="0" />
        <stop offset="100%" stop-color="${c.headMarking}" stop-opacity="0.45" />
      </radialGradient>
      <linearGradient id="tailTipGrad" x1="100%" y1="0%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="${c.scale}" />
        <stop offset="100%" stop-color="${c.plateHighlight}" />
      </linearGradient>
    `;
  }

  drawSnakeSvg(points, metrics, options = {}) {
    const targetEl = options.targetEl ?? this.snakeLayerEl;
    if (!targetEl || points.length === 0) return;

    const introMode = options.introMode ?? false;
    const { cellSize, width, height } = metrics;
    const smoothPath = introMode ? points : this.buildSmoothRenderPath(points, cellSize);
    const head = smoothPath[smoothPath.length - 1];
    const tail = smoothPath[0];
    const headRotation = this.getPathTangentDegrees(smoothPath, smoothPath.length - 1);
    const tailRotation = this.getPathTangentDegrees(smoothPath, 0);
    const headScale = cellSize / 21;
    const tailScale = cellSize / 14;
    const skin = options.skin ?? this.getActiveSkin();

    const filterDefs = introMode
      ? ""
      : `
        <filter id="scalePop" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.2" flood-color="#000000" flood-opacity="0.65" />
        </filter>
        <filter id="headPop" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.75" />
        </filter>
      `;

    targetEl.setAttribute("viewBox", `0 0 ${width} ${height}`);
    targetEl.innerHTML = `
      <defs>
        ${this.buildHeadGradientDefs(skin)}
        ${filterDefs}
      </defs>

      <g class="snake-body-layer">
        ${this.buildAngularBodyPlates(smoothPath, cellSize, introMode)}
        ${introMode ? "" : this.buildRaisedScales(smoothPath, cellSize, skin)}
      </g>
      <g transform="translate(${tail.x}, ${tail.y})">
        ${this.buildPointyTailMarkup(tailRotation, tailScale, introMode)}
      </g>
      <g transform="translate(${head.x}, ${head.y})">
        ${this.buildRealisticHeadMarkup(headRotation, headScale, introMode)}
      </g>
    `;
  }

  // -------------------------------------------------------------------------
  // UI
  // -------------------------------------------------------------------------

  updateModeUi() {
    document.body.classList.toggle("mode-endless", this.isEndlessMode());
    this.endlessBtn?.classList.toggle("hidden", this.isEndlessMode());
  }

  updateHud() {
    this.scoreEl.textContent = this.score;
    const modeLabel = this.isEndlessMode() ? "Endless" : this.levelManager.current.name;
    this.levelLabelEl.textContent = modeLabel;
    document.title = `Cyber Snake — ${modeLabel}`;
    this.updateModeUi();
    this.updateSpeedControlUi();
  }

  showTransition() {
    this.transitionOverlayEl.classList.remove("hidden");
    this.transitionOverlayEl.classList.add("is-active");
  }

  hideTransition() {
    this.transitionOverlayEl.classList.add("hidden");
    this.transitionOverlayEl.classList.remove("is-active");
  }

  endGame() {
    this.isRunning = false;
    this.isPaused = false;
    this.speedBoostUntil = 0;
    this.clearStrawberryDespawn();
    this.updateBoostVisual();
    this.updatePauseUi();
    this.hidePauseOverlay();
    this.closeSkinsPanel();
    this.closeThemesPanel();
    this.closeLevelsPanel();
    this.stopGameLoop();
    this.renderSnake(1);
    this.showGameOver();
  }

  showGameOver() {
    this.finalScoreEl.textContent = this.score;
    this.gameOverOverlayEl.classList.remove("hidden");
    this.restartBtn.focus();
  }

  hideGameOver() {
    this.gameOverOverlayEl.classList.add("hidden");
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  handleKeyDown(event) {
    if (this.awaitingIntro) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const focused = document.activeElement;
        if (focused === this.introEndlessBtn) {
          this.startFromIntro("endless");
        } else {
          this.startFromIntro("levels");
        }
      }
      return;
    }

    if (event.key === "p" || event.key === "P") {
      if (
        this.skinsOverlayEl.classList.contains("hidden") &&
        this.themesOverlayEl.classList.contains("hidden") &&
        this.levelsOverlayEl.classList.contains("hidden")
      ) {
        this.togglePause();
      }
      return;
    }

    if (event.key === "Escape") {
      if (!this.levelsOverlayEl.classList.contains("hidden")) {
        this.closeLevelsPanel();
        return;
      }
      if (!this.themesOverlayEl.classList.contains("hidden")) {
        this.closeThemesPanel();
        return;
      }
      if (!this.skinsOverlayEl.classList.contains("hidden")) {
        this.closeSkinsPanel();
      }
      return;
    }

    if (!this.isRunning || this.levelManager.isTransitioning || this.isPaused) return;

    const key = event.key;
    if (!DIRECTIONS[key]) return;

    event.preventDefault();

    const currentKey = this.getDirectionKey(this.direction);
    if (OPPOSITE[currentKey] === key) return;

    this.nextDirection = DIRECTIONS[key];
  }

  getDirectionKey(dir) {
    return Object.keys(DIRECTIONS).find(
      (key) => DIRECTIONS[key].x === dir.x && DIRECTIONS[key].y === dir.y
    );
  }
}

// Bootstrap
const levelManager = new LevelManager(LEVEL_DEFINITIONS);
const game = new SnakeGame(levelManager);
game.init();
