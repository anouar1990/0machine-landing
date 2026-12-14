/**
 * 0Machine Single-Line Jigsaw Puzzle Geometry Engine
 * Generates non-overlapping shared interior cut paths (zero double-burns)
 * with smooth symmetric cubic Bezier interlocking tabs and optional tray frame.
 */

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function mulberry32(seed) {
  let t = (Math.floor(seed) >>> 0) || 1;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function buildEdgeSegments(ax, ay, bx, by, count, tabRatio, jitterRatio, minCellDim, rng) {
  const dx = bx - ax;
  const dy = by - ay;
  const totalLen = Math.hypot(dx, dy);
  const ux = dx / totalLen;
  const uy = dy / totalLen;
  // Unit normal perpendicular to edge direction
  const nx = -uy;
  const ny = ux;

  const segLen = totalLen / count;
  const toWorld = (startDist, uNorm, perpMm) => {
    const along = startDist + uNorm * segLen;
    return {
      x: ax + ux * along + nx * perpMm,
      y: ay + uy * along + ny * perpMm,
    };
  };

  const curves = [];
  for (let i = 0; i < count; i++) {
    const s = i * segLen;
    const flip = rng() < 0.5 ? 1 : -1;
    const centerJitter = (rng() - 0.5) * 2 * (jitterRatio * 0.65);
    const depthJitter = 1 + (rng() - 0.5) * 2 * jitterRatio;
    const widthJitter = 1 + (rng() - 0.5) * 2 * (jitterRatio * 0.5);

    const mid = 0.5 + centerJitter;
    const neckHalf = 0.08 * widthJitter;
    const shoulderHalf = 0.15 * widthJitter;
    const bulbHalf = 0.16 * widthJitter;
    const d = flip * minCellDim * tabRatio * depthJitter;
    const shoulderWobbleL = (rng() - 0.5) * 2 * d * 0.12;
    const shoulderWobbleR = (rng() - 0.5) * 2 * d * 0.12;

    // Segment 1: start -> left shoulder
    curves.push({
      c1: toWorld(s, mid * 0.4, shoulderWobbleL),
      c2: toWorld(s, mid - shoulderHalf * 1.45, -0.08 * d),
      end: toWorld(s, mid - shoulderHalf, 0.02 * d),
    });
    // Segment 2: left shoulder -> left neck pinch
    curves.push({
      c1: toWorld(s, mid - neckHalf * 0.65, 0.08 * d),
      c2: toWorld(s, mid - neckHalf * 1.35, 0.22 * d),
      end: toWorld(s, mid - neckHalf, 0.36 * d),
    });
    // Segment 3: left neck -> crown apex
    curves.push({
      c1: toWorld(s, mid - neckHalf * 0.45, 0.5 * d),
      c2: toWorld(s, mid - bulbHalf, 1.0 * d),
      end: toWorld(s, mid, 1.0 * d),
    });
    // Segment 4: crown apex -> right neck pinch
    curves.push({
      c1: toWorld(s, mid + bulbHalf, 1.0 * d),
      c2: toWorld(s, mid + neckHalf * 0.45, 0.5 * d),
      end: toWorld(s, mid + neckHalf, 0.36 * d),
    });
    // Segment 5: right neck -> right shoulder
    curves.push({
      c1: toWorld(s, mid + neckHalf * 1.35, 0.22 * d),
      c2: toWorld(s, mid + neckHalf * 0.65, 0.08 * d),
      end: toWorld(s, mid + shoulderHalf, 0.02 * d),
    });
    // Segment 6: right shoulder -> segment end
    curves.push({
      c1: toWorld(s, mid + shoulderHalf * 1.45, -0.08 * d),
      c2: toWorld(s, 1 - (1 - mid) * 0.4, shoulderWobbleR),
      end: toWorld(s, 1, 0),
    });
  }

  return {
    start: { x: ax, y: ay },
    curves,
  };
}

function sampleCubic(p0, c1, c2, p3, steps = 10) {
  const pts = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    const x = mt2 * mt * p0.x + 3 * mt2 * t * c1.x + 3 * mt * t2 * c2.x + t2 * t * p3.x;
    const y = mt2 * mt * p0.y + 3 * mt2 * t * c1.y + 3 * mt * t2 * c2.y + t2 * t * p3.y;
    pts.push({ x, y });
  }
  return pts;
}

function buildRoundedRectPoints(x, y, w, h, radius, arcSteps = 8) {
  const r = clamp(radius, 0, Math.min(w, h) / 2);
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
    for (let i = 0; i <= arcSteps; i++) {
      const a = corner.start + ((corner.end - corner.start) * i) / arcSteps;
      pts.push({
        x: corner.cx + Math.cos(a) * r,
        y: corner.cy + Math.sin(a) * r,
      });
    }
  }
  return pts;
}

function buildRoundedRectSvgPath(x, y, w, h, radius) {
  const r = clamp(radius, 0, Math.min(w, h) / 2);
  if (r <= 0.05) {
    return `M ${x.toFixed(2)} ${y.toFixed(2)} H ${(x + w).toFixed(2)} V ${(y + h).toFixed(2)} H ${x.toFixed(2)} Z`;
  }
  return [
    `M ${(x + r).toFixed(2)} ${y.toFixed(2)}`,
    `H ${(x + w - r).toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(x + w).toFixed(2)} ${(y + r).toFixed(2)}`,
    `V ${(y + h - r).toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(x + w - r).toFixed(2)} ${(y + h).toFixed(2)}`,
    `H ${(x + r).toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${x.toFixed(2)} ${(y + h - r).toFixed(2)}`,
    `V ${(y + r).toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(x + r).toFixed(2)} ${y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function curvePathToSvgD(pathObj) {
  const parts = [`M ${pathObj.start.x.toFixed(2)} ${pathObj.start.y.toFixed(2)}`];
  for (const seg of pathObj.curves) {
    parts.push(
      `C ${seg.c1.x.toFixed(2)} ${seg.c1.y.toFixed(2)}, ${seg.c2.x.toFixed(2)} ${seg.c2.y.toFixed(2)}, ${seg.end.x.toFixed(2)} ${seg.end.y.toFixed(2)}`
    );
  }
  return parts.join(" ");
}

function curvePathToPolylinePoints(pathObj, stepsPerCurve = 10) {
  const pts = [pathObj.start];
  let curr = pathObj.start;
  for (const seg of pathObj.curves) {
    const sampled = sampleCubic(curr, seg.c1, seg.c2, seg.end, stepsPerCurve);
    pts.push(...sampled);
    curr = seg.end;
  }
  return pts;
}

export function generatePuzzleGeometry({
  widthMm = 240,
  heightMm = 180,
  cols = 6,
  rows = 5,
  cornerRadiusMm = 6,
  tabSizePct = 22,
  jitterPct = 6,
  seed = 101,
  frameMarginMm = 0,
} = {}) {
  const w = clamp(Number(widthMm) || 240, 50, 600);
  const h = clamp(Number(heightMm) || 180, 50, 600);
  const c = Math.round(clamp(Number(cols) || 6, 2, 30));
  const r = Math.round(clamp(Number(rows) || 5, 2, 30));
  const cr = clamp(Number(cornerRadiusMm) || 0, 0, Math.min(w, h) * 0.25);
  const tabRatio = clamp(Number(tabSizePct) || 22, 15, 30) / 100;
  const jitterRatio = clamp(Number(jitterPct) || 0, 0, 12) / 100;
  const margin = clamp(Number(frameMarginMm) || 0, 0, 25);

  const rng = mulberry32(Number(seed) || 101);
  const cellW = w / c;
  const cellH = h / r;
  const minCellDim = Math.min(cellW, cellH);

  // Offset coordinates by tray margin so viewBox cleanly starts at (0, 0)
  const ox = margin;
  const oy = margin;
  const totalW = w + margin * 2;
  const totalH = h + margin * 2;

  const horizontalPaths = [];
  for (let row = 1; row < r; row++) {
    const y = oy + row * cellH;
    horizontalPaths.push(
      buildEdgeSegments(ox, y, ox + w, y, c, tabRatio, jitterRatio, minCellDim, rng)
    );
  }

  const verticalPaths = [];
  for (let col = 1; col < c; col++) {
    const x = ox + col * cellW;
    verticalPaths.push(
      buildEdgeSegments(x, oy, x, oy + h, r, tabRatio, jitterRatio, minCellDim, rng)
    );
  }

  const innerBorderPath = buildRoundedRectSvgPath(ox, oy, w, h, cr);
  const innerBorderPoints = buildRoundedRectPoints(ox, oy, w, h, cr, 8);

  const outerFramePath =
    margin > 0
      ? buildRoundedRectSvgPath(0, 0, totalW, totalH, cr > 0 ? cr + margin * 0.5 : 4)
      : null;
  const outerFramePoints =
    margin > 0
      ? buildRoundedRectPoints(0, 0, totalW, totalH, cr > 0 ? cr + margin * 0.5 : 4, 8)
      : null;

  // Estimate cut length using sampled polylines
  const stepsForMeasure = c * r > 300 ? 6 : 10;
  const sampledPolylines = [
    ...horizontalPaths.map((p) => curvePathToPolylinePoints(p, stepsForMeasure)),
    ...verticalPaths.map((p) => curvePathToPolylinePoints(p, stepsForMeasure)),
  ];

  let interiorCutMm = 0;
  for (const poly of sampledPolylines) {
    for (let i = 1; i < poly.length; i++) {
      interiorCutMm += Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y);
    }
  }
  const perimeterCutMm = 2 * (w + h) + (margin > 0 ? 2 * (totalW + totalH) : 0);

  return {
    puzzleWidthMm: w,
    puzzleHeightMm: h,
    totalWidthMm: totalW,
    totalHeightMm: totalH,
    marginMm: margin,
    cols: c,
    rows: r,
    pieceCount: c * r,
    cellWidthMm: Number(cellW.toFixed(1)),
    cellHeightMm: Number(cellH.toFixed(1)),
    cornerRadiusMm: cr,
    horizontalPaths,
    verticalPaths,
    horizontalSvgPaths: horizontalPaths.map(curvePathToSvgD),
    verticalSvgPaths: verticalPaths.map(curvePathToSvgD),
    innerBorderPath,
    innerBorderPoints,
    outerFramePath,
    outerFramePoints,
    totalCutLengthMm: Math.round(interiorCutMm + perimeterCutMm),
  };
}

export function buildPuzzleSvg(geom) {
  const { totalWidthMm, totalHeightMm, horizontalSvgPaths, verticalSvgPaths, innerBorderPath, outerFramePath } = geom;
  const lines = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidthMm} ${totalHeightMm}" width="${totalWidthMm}mm" height="${totalHeightMm}mm">`,
    `  <g id="CUT_PUZZLE_BORDER" stroke="#EF4444" stroke-width="0.2" fill="none">`,
    `    <path d="${innerBorderPath}" />`,
    `  </g>`,
    `  <g id="CUT_PUZZLE_INTERIOR_SINGLE_PASS" stroke="#EF4444" stroke-width="0.2" fill="none">`,
    ...horizontalSvgPaths.map((d) => `    <path d="${d}" />`),
    ...verticalSvgPaths.map((d) => `    <path d="${d}" />`),
    `  </g>`,
  ];
  if (outerFramePath) {
    lines.push(
      `  <g id="CUT_TRAY_FRAME" stroke="#3B82F6" stroke-width="0.2" fill="none">`,
      `    <path d="${outerFramePath}" />`,
      `  </g>`
    );
  }
  lines.push(`</svg>`);
  return lines.join("\n");
}

export function buildPuzzleDxfData(geom) {
  const stepsPerCurve = geom.pieceCount > 400 ? 7 : 11;
  const polylines = [
    {
      points: geom.innerBorderPoints,
      closed: true,
      layer: "CUT",
    },
    ...geom.horizontalPaths.map((p) => ({
      points: curvePathToPolylinePoints(p, stepsPerCurve),
      closed: false,
      layer: "CUT",
    })),
    ...geom.verticalPaths.map((p) => ({
      points: curvePathToPolylinePoints(p, stepsPerCurve),
      closed: false,
      layer: "CUT",
    })),
  ];

  if (geom.outerFramePoints) {
    polylines.push({
      points: geom.outerFramePoints,
      closed: true,
      layer: "ENGRAVE",
    });
  }

  return { lines: [], polylines, texts: [] };
}
