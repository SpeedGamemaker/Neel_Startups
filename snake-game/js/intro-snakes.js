/**
 * Animated background snakes for the intro screen — uses in-game SVG rendering.
 * Each snake follows a closed loop so it always moves head-first (no reversing).
 */

const INTRO_SNAKE_FRAME_MS = 1000 / 24;

class IntroSnakes {
  constructor(game) {
    this.game = game;
    this.container = document.getElementById("intro-snakes");
    this.rafId = null;
    this.startTime = performance.now();
    this.lastRenderTime = 0;
    this.isRunning = false;

    this.snakes = [
      {
        skinId: "matrix",
        length: 15,
        cellSize: 15,
        speed: 0.034,
        phase: 0,
        opacity: 0.26,
        bbox: { width: 480, height: 140 },
        placement: { top: "7%", left: "0%", width: "52%" },
        waypoints: [
          [0.12, 0.55], [0.28, 0.32], [0.5, 0.24], [0.72, 0.34],
          [0.88, 0.52], [0.76, 0.72], [0.52, 0.78], [0.28, 0.68],
        ],
      },
      {
        skinId: "cyberpunk",
        length: 14,
        cellSize: 14,
        speed: 0.03,
        phase: 0.17,
        opacity: 0.24,
        bbox: { width: 320, height: 200 },
        placement: { top: "30%", left: "0%", width: "34%" },
        waypoints: [
          [0.2, 0.72], [0.38, 0.52], [0.55, 0.38], [0.72, 0.48],
          [0.82, 0.68], [0.68, 0.82], [0.42, 0.86], [0.22, 0.78],
        ],
      },
      {
        skinId: "blue-serpent",
        length: 15,
        cellSize: 14,
        speed: 0.032,
        phase: 0.34,
        opacity: 0.25,
        bbox: { width: 500, height: 130 },
        placement: { top: "62%", left: "4%", width: "54%" },
        waypoints: [
          [0.1, 0.52], [0.26, 0.3], [0.48, 0.22], [0.7, 0.32],
          [0.88, 0.5], [0.74, 0.72], [0.48, 0.78], [0.24, 0.66],
        ],
      },
      {
        skinId: "toxic",
        length: 14,
        cellSize: 13,
        speed: 0.033,
        phase: 0.51,
        opacity: 0.22,
        bbox: { width: 300, height: 180 },
        placement: { top: "8%", left: "62%", width: "34%" },
        waypoints: [
          [0.22, 0.28], [0.48, 0.18], [0.74, 0.3], [0.82, 0.52],
          [0.68, 0.76], [0.42, 0.84], [0.2, 0.68], [0.18, 0.44],
        ],
      },
      {
        skinId: "sunset",
        length: 14,
        cellSize: 14,
        speed: 0.031,
        phase: 0.68,
        opacity: 0.23,
        bbox: { width: 420, height: 120 },
        placement: { top: "74%", left: "48%", width: "48%" },
        waypoints: [
          [0.12, 0.55], [0.3, 0.32], [0.52, 0.24], [0.74, 0.36],
          [0.86, 0.56], [0.7, 0.74], [0.44, 0.78], [0.2, 0.64],
        ],
      },
      {
        skinId: "lavender",
        length: 14,
        cellSize: 13,
        speed: 0.029,
        phase: 0.85,
        opacity: 0.21,
        bbox: { width: 280, height: 170 },
        placement: { top: "38%", left: "68%", width: "30%" },
        waypoints: [
          [0.24, 0.68], [0.42, 0.48], [0.58, 0.34], [0.76, 0.46],
          [0.84, 0.66], [0.66, 0.82], [0.4, 0.86], [0.22, 0.76],
        ],
      },
      {
        skinId: "aurora",
        length: 14,
        cellSize: 13,
        speed: 0.032,
        phase: 0.42,
        opacity: 0.22,
        bbox: { width: 340, height: 150 },
        placement: { top: "22%", left: "36%", width: "36%" },
        waypoints: [
          [0.18, 0.62], [0.36, 0.4], [0.58, 0.32], [0.78, 0.44],
          [0.84, 0.64], [0.64, 0.8], [0.38, 0.82], [0.2, 0.7],
        ],
      },
    ];
  }

  init() {
    if (!this.container) return;

    this.container.innerHTML = "";
    this.pathCache = new Map();

    this.snakes.forEach((snake, index) => {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("snake-layer", "intro-snake-layer");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

      Object.assign(svg.style, {
        top: snake.placement.top,
        left: snake.placement.left,
        width: snake.placement.width,
        aspectRatio: `${snake.bbox.width} / ${snake.bbox.height}`,
        height: "auto",
        opacity: String(snake.opacity),
      });

      snake.el = svg;
      snake.skin = getSkin(snake.skinId);
      snake.segmentSpacing = snake.cellSize * 0.52;
      this.game.applySkinToElement(svg, snake.skin);
      this.container.appendChild(svg);
      this.pathCache.set(index, this.buildPathData(snake));
    });

    this.isRunning = true;
    this.startTime = performance.now();
    this.lastRenderTime = 0;
    this.animate(this.startTime);
  }

  stop() {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  animate(now = performance.now()) {
    if (!this.isRunning) return;

    const introHidden = document.getElementById("intro-overlay")?.classList.contains("is-hidden");
    if (introHidden) {
      this.stop();
      return;
    }

    this.rafId = requestAnimationFrame((t) => this.animate(t));

    if (now - this.lastRenderTime < INTRO_SNAKE_FRAME_MS) return;
    this.lastRenderTime = now;

    const elapsed = now - this.startTime;

    this.snakes.forEach((snake, index) => {
      const pathData = this.pathCache.get(index);
      if (!pathData?.totalLength) return;

      const headDistance = this.getHeadDistance(snake, pathData, elapsed);
      const points = this.buildSnakePoints(snake, pathData, headDistance);

      this.game.drawSnakeSvg(points, {
        cellSize: snake.cellSize,
        gap: 1,
        width: snake.bbox.width,
        height: snake.bbox.height,
      }, {
        targetEl: snake.el,
        skin: snake.skin,
        introMode: true,
      });
    });
  }

  getHeadDistance(snake, pathData, elapsed) {
    const { totalLength } = pathData;
    const travel = elapsed * snake.speed + snake.phase * totalLength;
    return ((travel % totalLength) + totalLength) % totalLength;
  }

  buildSnakePoints(snake, pathData, headDistance) {
    const points = [];

    for (let i = snake.length - 1; i >= 0; i--) {
      points.push(this.samplePathAt(pathData, headDistance - i * snake.segmentSpacing));
    }

    return points;
  }

  buildPathData(snake) {
    const samples = this.buildPathSamples(snake);
    const distances = [0];

    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1];
      const curr = samples[i];
      distances.push(distances[i - 1] + Math.hypot(curr.x - prev.x, curr.y - prev.y));
    }

    const closingGap = Math.hypot(
      samples[0].x - samples[samples.length - 1].x,
      samples[0].y - samples[samples.length - 1].y
    );
    const totalLength = distances[distances.length - 1] + closingGap;

    return {
      samples,
      distances,
      totalLength: totalLength || 1,
      closingGap,
    };
  }

  samplePathAt(pathData, distance) {
    const { samples, distances, totalLength, closingGap } = pathData;
    const wrapped = ((distance % totalLength) + totalLength) % totalLength;

    const pathEnd = distances[distances.length - 1];

    if (wrapped >= pathEnd && closingGap > 0) {
      const t = (wrapped - pathEnd) / closingGap;
      const last = samples[samples.length - 1];
      const first = samples[0];
      return {
        x: last.x + (first.x - last.x) * t,
        y: last.y + (first.y - last.y) * t,
      };
    }

    let segment = 0;
    while (segment < distances.length - 2 && distances[segment + 1] < wrapped) {
      segment++;
    }

    const start = distances[segment];
    const end = distances[segment + 1] ?? start;
    const span = end - start || 1;
    const t = (wrapped - start) / span;
    const p0 = samples[segment];
    const p1 = samples[segment + 1] ?? p0;

    return {
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
    };
  }

  buildPathSamples(snake) {
    const { width, height } = snake.bbox;
    const anchors = snake.waypoints.map(([nx, ny]) => ({
      x: nx * width,
      y: ny * height,
    }));

    anchors.push({ ...anchors[0] });

    return this.game.buildSmoothRenderPath(anchors, snake.cellSize * 0.45);
  }
}
