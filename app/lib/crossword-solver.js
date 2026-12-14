/**
 * 0Machine Family Crossword (Scrabble Tile Wall Art) Solver & CAD Exporter
 * Computes valid intersecting crossword grids with strict Scrabble adjacency rules
 * and generates 1:1 mm LightBurn SVG + AutoCAD R12 DXF cut/score/engrave outputs.
 */

export const SCRABBLE_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8,
  K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1,
  U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

function mulberry32(seed) {
  let t = (Math.floor(seed) >>> 0) || 1;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function parseFamilyNames(rawText) {
  const tokens = String(rawText || "")
    .split(/[\n,;]+/)
    .map((s) => s.toUpperCase().replace(/[^A-Z]/g, ""))
    .filter((s) => s.length >= 2 && s.length <= 18);

  const unique = [];
  const seen = new Set();
  for (const w of tokens) {
    if (!seen.has(w)) {
      seen.add(w);
      unique.push(w);
      if (unique.length >= 20) break;
    }
  }
  return unique;
}

function key(r, c) {
  return `${r},${c}`;
}

function canPlaceWord(grid, word, startR, startC, dir) {
  const dr = dir === "V" ? 1 : 0;
  const dc = dir === "H" ? 1 : 0;

  // Cell before start and after end must be empty
  if (grid.has(key(startR - dr, startC - dc))) return -1;
  if (grid.has(key(startR + word.length * dr, startC + word.length * dc))) return -1;

  let intersections = 0;

  for (let i = 0; i < word.length; i++) {
    const r = startR + i * dr;
    const c = startC + i * dc;
    const k = key(r, c);
    const existing = grid.get(k);

    if (existing !== undefined) {
      if (existing !== word[i]) return -1;
      // Also prevent colocated parallel overlap: make sure perpendicular axis isn't occupied in same orientation
      const prevSameAxis = grid.get(key(r - dr, c - dc));
      const nextSameAxis = grid.get(key(r + dr, c + dc));
      if (prevSameAxis !== undefined || nextSameAxis !== undefined) return -1;
      intersections++;
    } else {
      // Perpendicular neighbors must be empty so words never illegally touch side-by-side
      const p1 = grid.get(key(r - dc, c - dr));
      const p2 = grid.get(key(r + dc, c + dr));
      if (p1 !== undefined || p2 !== undefined) return -1;
    }
  }

  return intersections > 0 ? intersections : -1;
}

function placeWordIntoGrid(grid, word, startR, startC, dir) {
  const dr = dir === "V" ? 1 : 0;
  const dc = dir === "H" ? 1 : 0;
  for (let i = 0; i < word.length; i++) {
    grid.set(key(startR + i * dr, startC + i * dc), word[i]);
  }
}

function measureGridBounds(grid) {
  let minR = Infinity;
  let maxR = -Infinity;
  let minC = Infinity;
  let maxC = -Infinity;
  for (const k of grid.keys()) {
    const [r, c] = k.split(",").map(Number);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (c < minC) minC = c;
    if (c > maxC) maxC = c;
  }
  return {
    minR,
    maxR,
    minC,
    maxC,
    rows: maxR - minR + 1,
    cols: maxC - minC + 1,
  };
}

function runSingleAttempt(wordsOrder, firstDir, rng) {
  const grid = new Map();
  const placements = [];
  const unplaced = [];
  let totalIntersections = 0;

  if (wordsOrder.length === 0) {
    return { grid, placements, unplaced, totalIntersections };
  }

  const first = wordsOrder[0];
  placeWordIntoGrid(grid, first, 0, 0, firstDir);
  placements.push({ word: first, r: 0, c: 0, dir: firstDir });

  // Attempt remaining words; keep trying unplaced ones for up to 2 passes if newly placed words open intersections
  let remaining = wordsOrder.slice(1);
  let madeProgress = true;
  while (remaining.length > 0 && madeProgress) {
    madeProgress = false;
    const nextRemaining = [];

    for (const word of remaining) {
      const candidates = [];
      for (const [k, letter] of grid.entries()) {
        const [gr, gc] = k.split(",").map(Number);
        for (let i = 0; i < word.length; i++) {
          if (word[i] !== letter) continue;
          for (const dir of ["H", "V"]) {
            const startR = dir === "V" ? gr - i : gr;
            const startC = dir === "H" ? gc - i : gc;
            const crosses = canPlaceWord(grid, word, startR, startC, dir);
            if (crosses > 0) {
              // Estimate compactness of placing this candidate
              let minR = startR;
              let maxR = startR + (dir === "V" ? word.length - 1 : 0);
              let minC = startC;
              let maxC = startC + (dir === "H" ? word.length - 1 : 0);
              for (const gk of grid.keys()) {
                const [r, c] = gk.split(",").map(Number);
                if (r < minR) minR = r;
                if (r > maxR) maxR = r;
                if (c < minC) minC = c;
                if (c > maxC) maxC = c;
              }
              const wSpan = maxC - minC + 1;
              const hSpan = maxR - minR + 1;
              const area = wSpan * hSpan;
              const aspect = Math.abs(wSpan - hSpan);
              const score = crosses * 120 - area * 1.5 - aspect * 6 + rng() * 14;
              candidates.push({ startR, startC, dir, crosses, score });
            }
          }
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => b.score - a.score);
        const best = candidates[0];
        placeWordIntoGrid(grid, word, best.startR, best.startC, best.dir);
        placements.push({ word, r: best.startR, c: best.startC, dir: best.dir });
        totalIntersections += best.crosses;
        madeProgress = true;
      } else {
        nextRemaining.push(word);
      }
    }
    remaining = nextRemaining;
  }

  unplaced.push(...remaining);
  return { grid, placements, unplaced, totalIntersections };
}

export function solveFamilyCrossword(rawNames, seed = 1) {
  const words = parseFamilyNames(rawNames);
  if (words.length === 0) {
    return {
      cells: [],
      cols: 0,
      rows: 0,
      placedNames: [],
      unplacedNames: [],
      intersections: 0,
      placements: [],
    };
  }

  const rng = mulberry32(seed);
  const byLengthDesc = [...words].sort((a, b) => b.length - a.length);

  // Build several deterministic search permutations driven by seed
  const trialOrders = [];
  trialOrders.push({ order: byLengthDesc, dir: seed % 2 === 0 ? "H" : "V" });
  if (byLengthDesc.length > 1) {
    // Rotate starting anchor word based on seed
    const pivotIdx = (Math.max(1, seed) - 1) % byLengthDesc.length;
    const rotated = [
      byLengthDesc[pivotIdx],
      ...byLengthDesc.filter((_, i) => i !== pivotIdx),
    ];
    trialOrders.push({ order: rotated, dir: seed % 2 === 1 ? "H" : "V" });
  }
  for (let t = 0; t < 10; t++) {
    const shuffled = [...byLengthDesc];
    // Keep one long word among top 2 on early tries for reliable connectivity
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    trialOrders.push({ order: shuffled, dir: rng() < 0.5 ? "H" : "V" });
  }

  let bestSolution = null;
  let bestScore = -Infinity;

  for (const trial of trialOrders) {
    const attempt = runSingleAttempt(trial.order, trial.dir, rng);
    const bounds = measureGridBounds(attempt.grid);
    const area = bounds.cols * bounds.rows;
    const aspectDiff = Math.abs(bounds.cols - bounds.rows);
    const rankScore =
      attempt.placements.length * 100000 +
      attempt.totalIntersections * 500 -
      area * 8 -
      aspectDiff * 25;

    if (rankScore > bestScore) {
      bestScore = rankScore;
      bestSolution = { ...attempt, bounds };
    }
  }

  const { grid, bounds, placements, unplaced, totalIntersections } = bestSolution;
  const cells = [];
  for (const [k, letter] of grid.entries()) {
    const [r, c] = k.split(",").map(Number);
    cells.push({
      row: r - bounds.minR,
      col: c - bounds.minC,
      letter,
      points: SCRABBLE_POINTS[letter] ?? 1,
    });
  }
  cells.sort((a, b) => a.row - b.row || a.col - b.col);

  return {
    cells,
    cols: bounds.cols,
    rows: bounds.rows,
    placedNames: placements.map((p) => p.word),
    unplacedNames: unplaced,
    intersections: totalIntersections,
    placements: placements.map((p) => ({
      ...p,
      r: p.r - bounds.minR,
      c: p.c - bounds.minC,
    })),
  };
}

function roundedRectPoints(x, y, w, h, radius, steps = 5) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  if (r <= 0.05) {
    return [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ];
  }
  const pts = [];
  const corners = [
    { cx: x + w - r, cy: y + r, start: -Math.PI / 2, end: 0 },
    { cx: x + w - r, cy: y + h - r, start: 0, end: Math.PI / 2 },
    { cx: x + r, cy: y + h - r, start: Math.PI / 2, end: Math.PI },
    { cx: x + r, cy: y + r, start: Math.PI, end: (3 * Math.PI) / 2 },
  ];
  for (const corner of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = corner.start + ((corner.end - corner.start) * i) / steps;
      pts.push({
        x: corner.cx + Math.cos(a) * r,
        y: corner.cy + Math.sin(a) * r,
      });
    }
  }
  return pts;
}

export function computeCrosswordDimensions(layout, opts = {}) {
  const tileSizeMm = Math.max(20, Math.min(60, Number(opts.tileSizeMm) || 35));
  const gapMm = Math.max(0, Math.min(4, Number(opts.gapMm) ?? 1));
  const showBackingPlate = Boolean(opts.showBackingPlate);
  const backingMarginMm = showBackingPlate
    ? Math.max(3, Math.min(15, Number(opts.backingMarginMm) || 6))
    : 0;

  if (!layout || layout.cols === 0 || layout.rows === 0) {
    return {
      tileSizeMm,
      gapMm,
      backingMarginMm,
      gridWidthMm: 0,
      gridHeightMm: 0,
      totalWidthMm: 0,
      totalHeightMm: 0,
    };
  }

  const pitch = tileSizeMm + gapMm;
  const gridWidthMm = layout.cols * tileSizeMm + Math.max(0, layout.cols - 1) * gapMm;
  const gridHeightMm = layout.rows * tileSizeMm + Math.max(0, layout.rows - 1) * gapMm;

  return {
    tileSizeMm,
    gapMm,
    pitch,
    backingMarginMm,
    gridWidthMm,
    gridHeightMm,
    totalWidthMm: Number((gridWidthMm + backingMarginMm * 2).toFixed(2)),
    totalHeightMm: Number((gridHeightMm + backingMarginMm * 2).toFixed(2)),
  };
}

export function buildCrosswordSvg(layout, opts = {}) {
  const {
    cornerRadiusMm = 3,
    showPoints = true,
    showInnerScore = true,
    showBackingPlate = false,
  } = opts;

  const dims = computeCrosswordDimensions(layout, opts);
  const { tileSizeMm, pitch, backingMarginMm, totalWidthMm, totalHeightMm } = dims;
  if (totalWidthMm === 0 || totalHeightMm === 0) {
    return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>`;
  }

  const r = Math.max(0, Math.min(8, Number(cornerRadiusMm) || 0, tileSizeMm * 0.28));
  const bevelInset = 2.0;
  const bevelRadius = Math.max(0, r - 0.8);
  const fontSize = (tileSizeMm * 0.56).toFixed(2);
  const scoreSize = (tileSizeMm * 0.21).toFixed(2);

  const cutTiles = [];
  const scoreBevels = [];
  const engraveLetters = [];

  for (const cell of layout.cells) {
    const x = backingMarginMm + cell.col * pitch;
    const y = backingMarginMm + cell.row * pitch;
    cutTiles.push(
      `    <rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${tileSizeMm}" height="${tileSizeMm}" rx="${r}" ry="${r}" />`
    );

    if (showInnerScore) {
      const ix = x + bevelInset;
      const iy = y + bevelInset;
      const iw = tileSizeMm - bevelInset * 2;
      scoreBevels.push(
        `    <rect x="${ix.toFixed(2)}" y="${iy.toFixed(2)}" width="${iw.toFixed(2)}" height="${iw.toFixed(2)}" rx="${bevelRadius.toFixed(2)}" ry="${bevelRadius.toFixed(2)}" />`
      );
    }

    const cx = x + tileSizeMm * 0.48;
    const cy = y + tileSizeMm * 0.67;
    engraveLetters.push(
      `    <text x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${fontSize}" text-anchor="middle" fill="#000000">${cell.letter}</text>`
    );

    if (showPoints) {
      const px = x + tileSizeMm * 0.84;
      const py = y + tileSizeMm * 0.86;
      engraveLetters.push(
        `    <text x="${px.toFixed(2)}" y="${py.toFixed(2)}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${scoreSize}" text-anchor="end" fill="#000000">${cell.points}</text>`
      );
    }
  }

  const parts = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidthMm} ${totalHeightMm}" width="${totalWidthMm}mm" height="${totalHeightMm}mm">`,
  ];

  if (showBackingPlate) {
    const br = Math.min(10, r + backingMarginMm * 0.4);
    parts.push(
      `  <g id="CUT_BACKING_PLATE" stroke="#EF4444" stroke-width="0.2" fill="none">`,
      `    <rect x="0" y="0" width="${totalWidthMm}" height="${totalHeightMm}" rx="${br.toFixed(2)}" ry="${br.toFixed(2)}" />`,
      `  </g>`
    );
  }

  parts.push(
    `  <g id="CUT_TILES" stroke="#EF4444" stroke-width="0.2" fill="none">`,
    ...cutTiles,
    `  </g>`
  );

  if (showInnerScore) {
    parts.push(
      `  <g id="SCORE_BEVEL" stroke="#3B82F6" stroke-width="0.2" fill="none">`,
      ...scoreBevels,
      `  </g>`
    );
  }

  parts.push(
    `  <g id="ENGRAVE_LETTERS">`,
    ...engraveLetters,
    `  </g>`,
    `</svg>`
  );

  return parts.join("\n");
}

export function buildCrosswordDxfData(layout, opts = {}) {
  const {
    cornerRadiusMm = 3,
    showPoints = true,
    showInnerScore = true,
    showBackingPlate = false,
  } = opts;

  const dims = computeCrosswordDimensions(layout, opts);
  const { tileSizeMm, pitch, backingMarginMm, totalWidthMm, totalHeightMm } = dims;
  if (totalWidthMm === 0 || totalHeightMm === 0) {
    return { lines: [], polylines: [], texts: [] };
  }

  const r = Math.max(0, Math.min(8, Number(cornerRadiusMm) || 0, tileSizeMm * 0.28));
  const bevelInset = 2.0;
  const bevelRadius = Math.max(0, r - 0.8);
  const polylines = [];
  const texts = [];

  if (showBackingPlate) {
    const br = Math.min(10, r + backingMarginMm * 0.4);
    polylines.push({
      points: roundedRectPoints(0, 0, totalWidthMm, totalHeightMm, br, 6),
      closed: true,
      layer: "CUT",
    });
  }

  for (const cell of layout.cells) {
    // Flip Y for CAD/DXF bottom-up coordinates
    const x = backingMarginMm + cell.col * pitch;
    const ySvgTop = backingMarginMm + cell.row * pitch;
    const yDxfBottom = totalHeightMm - ySvgTop - tileSizeMm;

    polylines.push({
      points: roundedRectPoints(x, yDxfBottom, tileSizeMm, tileSizeMm, r, 5),
      closed: true,
      layer: "CUT",
    });

    if (showInnerScore) {
      polylines.push({
        points: roundedRectPoints(
          x + bevelInset,
          yDxfBottom + bevelInset,
          tileSizeMm - bevelInset * 2,
          tileSizeMm - bevelInset * 2,
          bevelRadius,
          4
        ),
        closed: true,
        layer: "ENGRAVE",
      });
    }

    const letterHeight = tileSizeMm * 0.48;
    texts.push({
      x: x + tileSizeMm * 0.34,
      y: yDxfBottom + tileSizeMm * 0.28,
      height: letterHeight,
      text: cell.letter,
      layer: "ENGRAVE",
    });

    if (showPoints) {
      texts.push({
        x: x + tileSizeMm * 0.72,
        y: yDxfBottom + tileSizeMm * 0.12,
        height: tileSizeMm * 0.16,
        text: String(cell.points),
        layer: "ENGRAVE",
      });
    }
  }

  return { lines: [], polylines, texts };
}
