/**
 * Client-Side Laser & CNC Multi-Layer Vector Tracer (v2)
 * Pure JavaScript - 0 external dependencies
 * Implements:
 *  - 3x3 Gaussian Pre-Blur for clean real-photo tracing (removes sensor noise & JPEG speckles)
 *  - Automatic Corner Background-Polarity Detection (handles dark & light studio backgrounds)
 *  - Otsu Automatic Thresholding
 *  - Clean 3-Layer CAD Separation:
 *      CUT     (#FF0000 / LightBurn C00): Closed subject silhouettes & major cutouts (noise filtered)
 *      SCORE   (#3B82F6 / LightBurn C01): Crisp internal tonal contour lines (single-stroke, no double Sobel blobs)
 *      ENGRAVE (#111111 / LightBurn C02): Deep internal shadow regions masked inside subject
 *  - Endpoint Gap-Closure Repair + RDP Node Reduction + Chaikin Curve Smoothing
 *  - Preview-Mode SVG (1:1 aligned, non-scaling visible strokes) + Production LightBurn SVG (mm) + AutoCAD LWPOLYLINE DXF
 */

export function ramerDouglasPeucker(points, epsilon = 1.0) {
  if (!points || points.length <= 2) return points || [];
  let dmax = 0;
  let index = 0;
  const a = points[0];
  const b = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const num = Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x);
    const den = Math.hypot(b.y - a.y, b.x - a.x);
    const d = den === 0 ? Math.hypot(p.x - a.x, p.y - a.y) : num / den;
    if (d > dmax) {
      index = i;
      dmax = d;
    }
  }

  if (dmax > epsilon) {
    const rec1 = ramerDouglasPeucker(points.slice(0, index + 1), epsilon);
    const rec2 = ramerDouglasPeucker(points.slice(index), epsilon);
    return rec1.slice(0, rec1.length - 1).concat(rec2);
  }
  return [a, b];
}

/**
 * Chaikin corner-cutting curve smoothing for fluid physical laser-head motion.
 */
function chaikinSmooth(points, isClosed = true) {
  if (!points || points.length < 4) return points || [];
  const pts = isClosed &&
    Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y) < 0.1
    ? points.slice(0, -1)
    : points;
  if (pts.length < 3) return points;

  const out = [];
  const count = isClosed ? pts.length : pts.length - 1;
  if (!isClosed) out.push(pts[0]);

  for (let i = 0; i < count; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % pts.length];
    out.push({ x: 0.75 * p0.x + 0.25 * p1.x, y: 0.75 * p0.y + 0.25 * p1.y });
    out.push({ x: 0.25 * p0.x + 0.75 * p1.x, y: 0.25 * p0.y + 0.75 * p1.y });
  }

  if (!isClosed) {
    out.push(pts[pts.length - 1]);
  } else if (out.length > 0) {
    out.push({ x: out[0].x, y: out[0].y });
  }
  return out;
}

/**
 * 3x3 separable Gaussian blur pass on a Uint8Array luminance grid.
 */
function gaussianBlurGrid(src, w, h) {
  const tmp = new Uint8Array(w * h);
  const dst = new Uint8Array(w * h);

  // Horizontal pass [1, 2, 1] / 4
  for (let y = 0; y < h; y++) {
    const row = y * w;
    tmp[row] = src[row];
    tmp[row + w - 1] = src[row + w - 1];
    for (let x = 1; x < w - 1; x++) {
      tmp[row + x] = (src[row + x - 1] + (src[row + x] << 1) + src[row + x + 1]) >> 2;
    }
  }

  // Vertical pass [1, 2, 1] / 4
  for (let x = 0; x < w; x++) {
    dst[x] = tmp[x];
    dst[(h - 1) * w + x] = tmp[(h - 1) * w + x];
  }
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    const prev = (y - 1) * w;
    const next = (y + 1) * w;
    for (let x = 0; x < w; x++) {
      dst[row + x] = (tmp[prev + x] + (tmp[row + x] << 1) + tmp[next + x]) >> 2;
    }
  }
  return dst;
}

/**
 * Detect whether image edges/corners are predominantly dark (< 85 luminance).
 */
export function detectDarkBackground(lumGrid, w, h) {
  let sum = 0;
  let count = 0;
  const pad = Math.max(2, Math.min(8, Math.floor(Math.min(w, h) * 0.06)));
  for (let y = 0; y < pad; y++) {
    for (let x = 0; x < pad; x++) {
      sum += lumGrid[y * w + x];
      sum += lumGrid[y * w + (w - 1 - x)];
      sum += lumGrid[(h - 1 - y) * w + x];
      sum += lumGrid[(h - 1 - y) * w + (w - 1 - x)];
      count += 4;
    }
  }
  return count > 0 ? sum / count < 95 : false;
}

/**
 * Compute optimal Otsu luminance threshold (0..255) from RGBA ImageData.
 */
export function computeOtsuThreshold(data, pixelCount) {
  const hist = new Uint32Array(256);
  let counted = 0;
  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    if (data[idx + 3] < 50) continue;
    const lum = Math.min(
      255,
      Math.max(0, Math.round(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]))
    );
    hist[lum]++;
    counted++;
  }
  if (counted === 0) return 128;

  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = 0;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = counted - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);
    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      threshold = t;
    }
  }
  return threshold;
}

function getPathSpan(path) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of path) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return Math.max(maxX - minX, maxY - minY);
}

function traceBinaryGrid(
  grid,
  gridW,
  gridH,
  step,
  minPathLength,
  simplifyEpsilon,
  { closeGaps = true, minSpanPx = 8, applyChaikin = false } = {}
) {
  // Enforce a 1-cell zero border so edge-touching artwork closes cleanly along the canvas
  // boundary instead of shooting diagonal chords across the design when closed.
  const padded = new Uint8Array(grid);
  for (let x = 0; x < gridW; x++) {
    padded[x] = 0;
    padded[(gridH - 1) * gridW + x] = 0;
  }
  for (let y = 0; y < gridH; y++) {
    padded[y * gridW] = 0;
    padded[y * gridW + (gridW - 1)] = 0;
  }

  const segments = [];

  for (let gy = 0; gy < gridH - 1; gy++) {
    for (let gx = 0; gx < gridW - 1; gx++) {
      const tl = padded[gy * gridW + gx];
      const tr = padded[gy * gridW + (gx + 1)];
      const br = padded[(gy + 1) * gridW + (gx + 1)];
      const bl = padded[(gy + 1) * gridW + gx];

      const mask = (tl << 3) | (tr << 2) | (br << 1) | bl;
      if (mask === 0 || mask === 15) continue;

      const top = { x: (gx + 0.5) * step, y: gy * step };
      const right = { x: (gx + 1) * step, y: (gy + 0.5) * step };
      const bottom = { x: (gx + 0.5) * step, y: (gy + 1) * step };
      const left = { x: gx * step, y: (gy + 0.5) * step };

      switch (mask) {
        case 1: segments.push([left, bottom]); break;
        case 2: segments.push([bottom, right]); break;
        case 3: segments.push([left, right]); break;
        case 4: segments.push([top, right]); break;
        case 5:
          segments.push([left, top]);
          segments.push([bottom, right]);
          break;
        case 6: segments.push([top, bottom]); break;
        case 7: segments.push([left, top]); break;
        case 8: segments.push([left, top]); break;
        case 9: segments.push([top, bottom]); break;
        case 10:
          segments.push([top, right]);
          segments.push([left, bottom]);
          break;
        case 11: segments.push([top, right]); break;
        case 12: segments.push([left, right]); break;
        case 13: segments.push([bottom, right]); break;
        case 14: segments.push([left, bottom]); break;
      }
    }
  }

  const map = new Map();
  const key = (p) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)}`;

  segments.forEach((s, idx) => {
    const k1 = key(s[0]);
    const k2 = key(s[1]);
    if (!map.has(k1)) map.set(k1, []);
    if (!map.has(k2)) map.set(k2, []);
    map.get(k1).push({ seg: s, to: s[1], from: s[0], idx });
    map.get(k2).push({ seg: s, to: s[0], from: s[1], idx });
  });

  const visited = new Set();
  const rawPaths = [];

  for (let i = 0; i < segments.length; i++) {
    if (visited.has(i)) continue;
    visited.add(i);

    const path = [segments[i][0], segments[i][1]];
    let curr = segments[i][1];
    let extended = true;

    while (extended) {
      extended = false;
      const candidates = map.get(key(curr)) || [];
      for (const cand of candidates) {
        if (!visited.has(cand.idx)) {
          visited.add(cand.idx);
          path.push(cand.to);
          curr = cand.to;
          extended = true;
          break;
        }
      }
    }

    if (path.length >= minPathLength && getPathSpan(path) >= minSpanPx) {
      rawPaths.push(path);
    }
  }

  let rawNodeCount = 0;
  let optimizedNodeCount = 0;
  let repairedCount = 0;
  let closedLoops = 0;

  const paths = rawPaths.map((p) => {
    rawNodeCount += p.length;
    let cleaned = simplifyEpsilon > 0 ? ramerDouglasPeucker(p, simplifyEpsilon) : p;
    let isClosed = false;

    if (closeGaps && cleaned.length >= 3) {
      const first = cleaned[0];
      const last = cleaned[cleaned.length - 1];
      const gap = Math.hypot(last.x - first.x, last.y - first.y);
      if (gap <= step * 3.5) {
        if (gap > 0.05) {
          cleaned = [...cleaned.slice(0, -1), { x: first.x, y: first.y }];
          repairedCount++;
        }
        closedLoops++;
        isClosed = true;
      }
    }

    if (applyChaikin && cleaned.length >= 4 && cleaned.length <= 220) {
      cleaned = chaikinSmooth(cleaned, isClosed);
      if (simplifyEpsilon > 0) {
        cleaned = ramerDouglasPeucker(cleaned, simplifyEpsilon * 0.55);
      }
    }

    optimizedNodeCount += cleaned.length;
    return cleaned;
  });

  return {
    paths,
    rawNodeCount,
    optimizedNodeCount,
    repairedCount,
    closedLoops,
  };
}

/**
 * Backward-compatible single-layer tracer (used by ImageToDxfClient & existing callers).
 */
export function traceImageCanvas(canvas, options = {}) {
  const {
    threshold = 128,
    invert = false,
    simplifyEpsilon = 1.2,
    minPathLength = 4,
    step = 2,
  } = options;

  if (!canvas) return { paths: [], width: 0, height: 0 };

  const ctx = canvas.getContext("2d");
  const origW = canvas.width;
  const origH = canvas.height;
  if (!origW || !origH) return { paths: [], width: origW, height: origH };

  let data;
  try {
    data = ctx.getImageData(0, 0, origW, origH).data;
  } catch (err) {
    console.warn("traceImageCanvas: unable to read canvas pixels", err);
    return { paths: [], width: origW, height: origH };
  }

  const gridW = Math.floor(origW / step);
  const gridH = Math.floor(origH / step);
  const grid = new Uint8Array(gridW * gridH);

  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      const idx = (gy * step * origW + gx * step) * 4;
      const a = data[idx + 3];
      if (a < 50) {
        grid[gy * gridW + gx] = invert ? 1 : 0;
      } else {
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        const isDark = lum < threshold;
        grid[gy * gridW + gx] = invert ? (isDark ? 0 : 1) : isDark ? 1 : 0;
      }
    }
  }

  const traced = traceBinaryGrid(grid, gridW, gridH, step, minPathLength, simplifyEpsilon, {
    closeGaps: true,
    minSpanPx: 6,
  });
  return {
    paths: traced.paths,
    width: origW,
    height: origH,
    stats: {
      rawNodeCount: traced.rawNodeCount,
      optimizedNodeCount: traced.optimizedNodeCount,
      repairedCount: traced.repairedCount,
      closedLoops: traced.closedLoops,
    },
  };
}

/**
 * Multi-Layer CAD/CAM Laser Vectorizer (v2 — Photo-Safe & Clean):
 *  - CUT (#FF0000 / C00): Clean outer foreground silhouette & major cutouts (Gaussian pre-blurred + speckle filtered)
 *  - SCORE (#3B82F6 / C01): Mid-tone internal feature iso-contours (clean single lines inside subject)
 *  - ENGRAVE (#111111 / C02): Deep internal shadow regions masked strictly inside the foreground subject
 */
export function traceLaserLayers(canvas, options = {}) {
  const {
    threshold = 140,
    autoThreshold = false,
    invert = false,
    autoDetectBg = false,
    simplifyEpsilon = 1.4,
    scoreSensitivity = 55,
    engraveOffset = 45,
    minPathLength = 5,
    step = 2,
    blurPasses = 1,
  } = options;

  const emptyResult = {
    cutPaths: [],
    scorePaths: [],
    engravePaths: [],
    width: 0,
    height: 0,
    effectiveThreshold: threshold,
    detectedDarkBg: false,
    stats: { rawNodes: 0, optimizedNodes: 0, reductionPct: 0, closedLoops: 0, repairedGaps: 0 },
  };

  if (!canvas) return emptyResult;
  const ctx = canvas.getContext("2d");
  const origW = canvas.width;
  const origH = canvas.height;
  if (!origW || !origH) return { ...emptyResult, width: origW, height: origH };

  let data;
  try {
    data = ctx.getImageData(0, 0, origW, origH).data;
  } catch (err) {
    console.warn("traceLaserLayers: unable to read canvas pixels", err);
    return { ...emptyResult, width: origW, height: origH };
  }

  const effectiveThreshold = autoThreshold
    ? computeOtsuThreshold(data, origW * origH)
    : threshold;

  const gridW = Math.floor(origW / step);
  const gridH = Math.floor(origH / step);
  let lumGrid = new Uint8Array(gridW * gridH);

  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      const idx = (gy * step * origW + gx * step) * 4;
      const a = data[idx + 3];
      lumGrid[gy * gridW + gx] =
        a < 50 ? 255 : Math.round(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]);
    }
  }

  // Smooth raw pixels to eliminate camera noise & jagged micro-speckles
  for (let b = 0; b < blurPasses; b++) {
    lumGrid = gaussianBlurGrid(lumGrid, gridW, gridH);
  }

  const detectedDarkBg = detectDarkBackground(lumGrid, gridW, gridH);
  const darkSubjectMode = autoDetectBg ? !detectedDarkBg : !invert;

  // Build clean 1px border padded grids so contours touching canvas edges always close cleanly
  const cutGrid = new Uint8Array(gridW * gridH);
  const scoreGrid = new Uint8Array(gridW * gridH);
  const engraveGrid = new Uint8Array(gridW * gridH);

  const scoreDelta = Math.round(14 + (100 - Math.min(95, Math.max(10, scoreSensitivity))) * 0.45);
  const scoreThresh = darkSubjectMode
    ? Math.max(20, effectiveThreshold - scoreDelta)
    : Math.min(235, effectiveThreshold + scoreDelta);
  const engraveThresh = darkSubjectMode
    ? Math.max(15, effectiveThreshold - engraveOffset)
    : Math.min(242, effectiveThreshold + engraveOffset);

  for (let gy = 1; gy < gridH - 1; gy++) {
    for (let gx = 1; gx < gridW - 1; gx++) {
      const pIdx = gy * gridW + gx;
      const lum = lumGrid[pIdx];

      const isSubject = darkSubjectMode ? lum < effectiveThreshold : lum > effectiveThreshold;
      cutGrid[pIdx] = isSubject ? 1 : 0;

      if (isSubject) {
        // Internal detail contours & deep tonal engraving stay strictly INSIDE the subject silhouette
        const isScoreBand = darkSubjectMode ? lum < scoreThresh : lum > scoreThresh;
        scoreGrid[pIdx] = isScoreBand ? 1 : 0;

        const isEngraveCore = darkSubjectMode ? lum < engraveThresh : lum > engraveThresh;
        engraveGrid[pIdx] = isEngraveCore ? 1 : 0;
      }
    }
  }

  const minCutSpan = Math.max(10, Math.round(Math.min(origW, origH) * 0.035));
  const minDetailSpan = Math.max(8, Math.round(Math.min(origW, origH) * 0.025));

  const cutRes = traceBinaryGrid(cutGrid, gridW, gridH, step, minPathLength, simplifyEpsilon, {
    closeGaps: true,
    minSpanPx: minCutSpan,
    applyChaikin: true,
  });

  const scoreRes = traceBinaryGrid(
    scoreGrid,
    gridW,
    gridH,
    step,
    minPathLength,
    Math.max(1.1, simplifyEpsilon * 1.1),
    {
      closeGaps: true,
      minSpanPx: minDetailSpan,
      applyChaikin: true,
    }
  );

  const engraveRes = traceBinaryGrid(
    engraveGrid,
    gridW,
    gridH,
    step,
    minPathLength,
    Math.max(1.2, simplifyEpsilon * 1.25),
    {
      closeGaps: true,
      minSpanPx: minDetailSpan,
      applyChaikin: false,
    }
  );

  const rawNodes = cutRes.rawNodeCount + scoreRes.rawNodeCount + engraveRes.rawNodeCount;
  const optimizedNodes =
    cutRes.optimizedNodeCount + scoreRes.optimizedNodeCount + engraveRes.optimizedNodeCount;
  const reductionPct =
    rawNodes > 0 ? Math.max(0, Math.round(((rawNodes - optimizedNodes) / rawNodes) * 100)) : 0;

  return {
    cutPaths: cutRes.paths,
    scorePaths: scoreRes.paths,
    engravePaths: engraveRes.paths,
    width: origW,
    height: origH,
    effectiveThreshold,
    detectedDarkBg,
    stats: {
      rawNodes,
      optimizedNodes,
      reductionPct,
      closedLoops: cutRes.closedLoops,
      repairedGaps: cutRes.repairedCount,
    },
  };
}

function buildSvgPathD(paths, scale, closePaths = true) {
  let pathData = "";
  for (const path of paths) {
    if (!path || path.length < 2) continue;
    const pts = path.map((pt) => `${(pt.x * scale).toFixed(2)},${(pt.y * scale).toFixed(2)}`);
    pathData += `M ${pts[0]} L ${pts.slice(1).join(" ")}${closePaths ? " Z" : ""}\n`;
  }
  return pathData.trim();
}

/**
 * Generate standard single-layer SVG string from paths (backward compatible).
 */
export function generateSvgString(paths, width, height, options = {}) {
  const {
    strokeColor = "#EF4444",
    strokeWidth = 1.5,
    fill = "none",
    unit = "mm",
    targetWidthMm = 150,
  } = options;

  const scale = width > 0 ? targetWidthMm / width : 1;
  const targetHeightMm = Math.round(height * scale * 10) / 10;
  const d = buildSvgPathD(paths, scale, true);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     viewBox="0 0 ${targetWidthMm} ${targetHeightMm}"
     width="${targetWidthMm}${unit}"
     height="${targetHeightMm}${unit}">
  <!-- Generated by 0Machine Laser CAD Vector Engine (LightBurn C00 Ready) -->
  <g id="CUT_LAYER_C00" stroke="${strokeColor}" stroke-width="${strokeWidth}" fill="${fill}">
    <path d="${d}" />
  </g>
</svg>`;
}

/**
 * Generate LightBurn / xTool / RDWorks Multi-Layer SVG (CUT C00 + SCORE C01 + ENGRAVE C02).
 * Set `previewMode: true` for crisp 1:1 browser display (non-scaling visible strokes, 100% fit).
 */
export function generateMultiLayerSvgString(layers, width, height, options = {}) {
  const { cutPaths = [], scorePaths = [], engravePaths = [] } = layers || {};
  const {
    targetWidthMm = 150,
    includeCut = true,
    includeScore = true,
    includeEngrave = true,
    previewMode = false,
    unit = "mm",
  } = options;

  const scale = width > 0 ? targetWidthMm / width : 1;
  const targetHeightMm = Math.round(height * scale * 10) / 10;

  const cutD = includeCut ? buildSvgPathD(cutPaths, scale, true) : "";
  const scoreD = includeScore ? buildSvgPathD(scorePaths, scale, true) : "";
  const engraveD = includeEngrave ? buildSvgPathD(engravePaths, scale, true) : "";

  if (previewMode) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${targetWidthMm} ${targetHeightMm}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
${engraveD ? `  <g id="ENGRAVE_C02" fill="#18181b" fill-opacity="0.22" fill-rule="evenodd" stroke="none">\n    <path d="${engraveD}" />\n  </g>` : ""}
${scoreD ? `  <g id="SCORE_C01" fill="none" stroke="#2563EB" stroke-width="1.25" stroke-linejoin="round" stroke-linecap="round">\n    <path vector-effect="non-scaling-stroke" d="${scoreD}" />\n  </g>` : ""}
${cutD ? `  <g id="CUT_C00" fill="none" stroke="#EF4444" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">\n    <path vector-effect="non-scaling-stroke" d="${cutD}" />\n  </g>` : ""}
</svg>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     viewBox="0 0 ${targetWidthMm} ${targetHeightMm}"
     width="${targetWidthMm}${unit}"
     height="${targetHeightMm}${unit}">
  <!-- Generated by 0Machine Multi-Layer CAD Vectorizer (LightBurn C00/C01/C02 Ready) -->
${engraveD ? `  <g id="ENGRAVE_C02" fill="#111111" fill-rule="evenodd" stroke="none">\n    <path d="${engraveD}" />\n  </g>` : ""}
${scoreD ? `  <g id="SCORE_C01" fill="none" stroke="#3B82F6" stroke-width="0.2" stroke-linejoin="round">\n    <path d="${scoreD}" />\n  </g>` : ""}
${cutD ? `  <g id="CUT_C00" fill="none" stroke="#FF0000" stroke-width="0.2" stroke-linejoin="round">\n    <path d="${cutD}" />\n  </g>` : ""}
</svg>`;
}

/**
 * Generate AutoCAD R2000 (AC1015) LWPOLYLINE DXF string (supports single or multi-layer, 1:1 mm).
 */
export function generateDxfString(pathsOrLayers, width, height, options = {}) {
  const {
    targetWidthMm = 150,
    includeCut = true,
    includeScore = true,
    includeEngrave = true,
  } = options;
  const scale = width > 0 ? targetWidthMm / width : 1;
  const targetHeightMm = height * scale;

  const isMultiLayer =
    pathsOrLayers &&
    !Array.isArray(pathsOrLayers) &&
    (pathsOrLayers.cutPaths || pathsOrLayers.scorePaths);

  const cutPaths = isMultiLayer ? (includeCut ? pathsOrLayers.cutPaths || [] : []) : pathsOrLayers || [];
  const scorePaths = isMultiLayer && includeScore ? pathsOrLayers.scorePaths || [] : [];
  const engravePaths = isMultiLayer && includeEngrave ? pathsOrLayers.engravePaths || [] : [];

  let dxf = "";
  dxf += "0\nSECTION\n2\nHEADER\n";
  dxf += "9\n$ACADVER\n1\nAC1015\n";
  dxf += "9\n$INSUNITS\n70\n4\n"; // 4 = Millimeters
  dxf += "0\nENDSEC\n";

  dxf += "0\nSECTION\n2\nTABLES\n";
  dxf += "0\nTABLE\n2\nLAYER\n70\n4\n";
  dxf += "0\nLAYER\n2\n0\n70\n0\n62\n7\n6\nCONTINUOUS\n";
  dxf += "0\nLAYER\n2\nCUT\n70\n0\n62\n1\n6\nCONTINUOUS\n"; // 1 = Red (LightBurn C00)
  dxf += "0\nLAYER\n2\nSCORE\n70\n0\n62\n5\n6\nCONTINUOUS\n"; // 5 = Blue (LightBurn C01)
  dxf += "0\nLAYER\n2\nENGRAVE\n70\n0\n62\n8\n6\nCONTINUOUS\n"; // 8 = Gray (LightBurn C02)
  dxf += "0\nENDTAB\n0\nENDSEC\n";

  dxf += "0\nSECTION\n2\nENTITIES\n";

  const appendPolylines = (list, layerName, closedFlag) => {
    for (const path of list) {
      if (!path || path.length < 2) continue;
      dxf += `0\nLWPOLYLINE\n8\n${layerName}\n90\n${path.length}\n70\n${closedFlag}\n`;
      for (const pt of path) {
        const x = (pt.x * scale).toFixed(3);
        const y = (targetHeightMm - pt.y * scale).toFixed(3);
        dxf += `10\n${x}\n20\n${y}\n`;
      }
    }
  };

  appendPolylines(engravePaths, "ENGRAVE", 1);
  appendPolylines(scorePaths, "SCORE", 1);
  appendPolylines(cutPaths, "CUT", 1);

  dxf += "0\nENDSEC\n0\nEOF\n";
  return dxf;
}
