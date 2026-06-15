/**
 * Level definitions — data-driven configuration for every level.
 * Add new levels by pushing another object into LEVEL_DEFINITIONS.
 */

/** Corner clusters + short side pillars — open lanes with lighter coverage on 28×28 */
function buildLevel2Obstacles() {
  const cells = new Set();
  const add = (x, y) => cells.add(`${x},${y}`);

  [
    [3, 3],
    [24, 3],
    [3, 24],
    [24, 24],
  ].forEach(([x, y]) => add(x, y));

  add(8, 8);
  add(19, 8);
  add(8, 19);
  add(19, 19);

  return [...cells].map((key) => {
    const [x, y] = key.split(",").map(Number);
    return { x, y };
  });
}

/** Full Level 3 stone layout before reduction */
function buildLevel3ObstaclesFull() {
  const cells = new Set(buildLevel2Obstacles().map(({ x, y }) => `${x},${y}`));
  const add = (x, y) => cells.add(`${x},${y}`);

  [
    [11, 11], [12, 11], [11, 12],
    [16, 11], [15, 11], [16, 12],
    [11, 16], [12, 16], [11, 17],
    [16, 16], [15, 16], [16, 17],
  ].forEach(([x, y]) => add(x, y));

  add(8, 14);
  add(19, 14);

  return [...cells].map((key) => {
    const [x, y] = key.split(",").map(Number);
    return { x, y };
  });
}

/** Level 3 — lighter than full layout, but a bit denser than half */
function buildLevel3Obstacles() {
  return buildLevel3ObstaclesFull()
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .filter((_, index) => index % 3 !== 1);
}

/** Ten landmines spread across Level 3 — fixed lanes, far apart */
function buildLevel3Landmines(obstacles) {
  const blocked = new Set(obstacles.map(({ x, y }) => `${x},${y}`));

  for (let x = 11; x <= 16; x++) {
    for (let y = 13; y <= 15; y++) {
      blocked.add(`${x},${y}`);
    }
  }

  const spreadPositions = [
    [6, 6],
    [21, 6],
    [6, 21],
    [21, 21],
    [14, 5],
    [14, 22],
    [5, 14],
    [22, 14],
    [17, 9],
    [10, 18],
  ];

  return spreadPositions
    .filter(([x, y]) => !blocked.has(`${x},${y}`))
    .slice(0, 10)
    .map(([x, y]) => ({ x, y }));
}

const LEVEL_3_OBSTACLES = buildLevel3Obstacles();

const LEVEL_DEFINITIONS = [
  {
    id: 1,
    name: "Level 1",
    description: "Eat frogs and grow — sometimes 2–3 frogs spawn at once!",
    gridSize: 28,
    initialSnakeLength: 3,
    speedMs: 130,
    foodCount: 1,
    foodSpawnVariable: true,
    foodType: "frog",
    appleBoosts: true,
    obstacles: [],
    landmines: [],
    wallCollision: true,
    scoreToAdvance: 20,
    nextLevel: 2,
  },
  {
    id: 2,
    name: "Level 2",
    description: "Eat 30 frogs — sometimes 2–3 frogs spawn at once!",
    gridSize: 28,
    initialSnakeLength: 3,
    speedMs: 165,
    foodCount: 1,
    foodSpawnVariable: true,
    foodType: "frog",
    appleBoosts: true,
    obstacles: buildLevel2Obstacles(),
    landmines: [],
    wallCollision: true,
    scoreToAdvance: 30,
    nextLevel: 3,
  },
  {
    id: 3,
    name: "Level 3",
    description: "Stones, landmines, and random frog swarms of 2–3!",
    gridSize: 28,
    initialSnakeLength: 3,
    speedMs: 135,
    foodCount: 1,
    foodSpawnVariable: true,
    foodType: "frog",
    appleBoosts: true,
    obstacles: LEVEL_3_OBSTACLES,
    landmines: buildLevel3Landmines(LEVEL_3_OBSTACLES),
    wallCollision: true,
    scoreToAdvance: null,
    nextLevel: null,
  },
];

/** Lookup helper — returns level config by id or null */
function getLevelDefinition(levelId) {
  return LEVEL_DEFINITIONS.find((level) => level.id === levelId) ?? null;
}

/** Highest defined level id */
function getMaxLevelId() {
  return LEVEL_DEFINITIONS.reduce((max, level) => Math.max(max, level.id), 1);
}
