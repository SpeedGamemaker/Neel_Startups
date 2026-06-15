/**
 * LevelManager — owns level state, progression rules, and obstacle queries.
 * Game logic reads config through this class instead of touching raw data.
 */
const LEVEL_PROGRESS_STORAGE_KEY = "snakeLevelProgress";

class LevelManager {
  constructor(definitions) {
    this.definitions = definitions;
    this.currentLevelId = definitions[0]?.id ?? 1;
    this.isTransitioning = false;
    this.unlockedLevelIds = new Set();
    this.completedLevelIds = new Set();
    this.loadProgress();
  }

  /** Active level configuration object */
  get current() {
    const level = getLevelDefinition(this.currentLevelId);
    if (!level) {
      throw new Error(`Level ${this.currentLevelId} is not defined.`);
    }
    return level;
  }

  get gridSize() {
    return this.current.gridSize;
  }

  get obstacles() {
    return this.current.obstacles;
  }

  get landmines() {
    return this.current.landmines ?? [];
  }

  loadProgress() {
    const firstLevelId = this.definitions[0]?.id ?? 1;
    this.unlockedLevelIds = new Set([firstLevelId]);
    this.completedLevelIds = new Set();

    try {
      const raw = localStorage.getItem(LEVEL_PROGRESS_STORAGE_KEY);
      if (!raw) return;

      const data = JSON.parse(raw);
      if (Array.isArray(data.unlocked)) {
        data.unlocked.forEach((id) => {
          if (getLevelDefinition(id)) this.unlockedLevelIds.add(id);
        });
      }
      if (Array.isArray(data.completed)) {
        data.completed.forEach((id) => {
          if (getLevelDefinition(id)) this.completedLevelIds.add(id);
        });
      }
    } catch {
      // Ignore corrupt saved progress — defaults keep Level 1 unlocked.
    }

    this.unlockedLevelIds.add(firstLevelId);
  }

  saveProgress() {
    localStorage.setItem(
      LEVEL_PROGRESS_STORAGE_KEY,
      JSON.stringify({
        unlocked: [...this.unlockedLevelIds].sort((a, b) => a - b),
        completed: [...this.completedLevelIds].sort((a, b) => a - b),
      })
    );
  }

  isUnlocked(levelId) {
    return this.unlockedLevelIds.has(levelId);
  }

  isCompleted(levelId) {
    return this.completedLevelIds.has(levelId);
  }

  /** Mark a level beaten and unlock the next one in the chain */
  markLevelCompleted(levelId) {
    if (!getLevelDefinition(levelId)) return;

    this.completedLevelIds.add(levelId);
    this.unlockedLevelIds.add(levelId);

    const level = getLevelDefinition(levelId);
    if (level.nextLevel != null && getLevelDefinition(level.nextLevel)) {
      this.unlockedLevelIds.add(level.nextLevel);
    }

    this.saveProgress();
  }

  /** Whether the player has met the score threshold for the next level */
  canAdvance(levelScore) {
    if (this.isTransitioning) return false;

    const { scoreToAdvance, nextLevel } = this.current;
    if (scoreToAdvance == null || nextLevel == null) return false;

    return levelScore >= scoreToAdvance && getLevelDefinition(nextLevel) !== null;
  }

  /** Id of the next level, or null if none */
  getNextLevelId() {
    return this.current.nextLevel;
  }

  /** Preview config for the upcoming level (used in transition UI) */
  getNextLevel() {
    const nextId = this.getNextLevelId();
    return nextId ? getLevelDefinition(nextId) : null;
  }

  /** Switch to the next level in the sequence */
  advance() {
    const nextId = this.getNextLevelId();
    if (!nextId || !getLevelDefinition(nextId)) return false;

    this.currentLevelId = nextId;
    return true;
  }

  /** Back to the first level (new session default only) */
  reset() {
    this.currentLevelId = this.definitions[0]?.id ?? 1;
    this.isTransitioning = false;
  }

  isObstacle(x, y) {
    return this.current.obstacles.some((block) => block.x === x && block.y === y);
  }

  isLandmine(x, y) {
    return this.landmines.some((mine) => mine.x === x && mine.y === y);
  }

  hasObstacles() {
    return this.current.obstacles.length > 0;
  }

  /** Apply a specific level (level select or debug) */
  loadLevel(levelId) {
    if (!getLevelDefinition(levelId)) {
      throw new Error(`Level ${levelId} is not defined.`);
    }
    this.currentLevelId = levelId;
  }
}
