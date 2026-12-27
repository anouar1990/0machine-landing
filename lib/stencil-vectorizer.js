import {
  ramerDouglasPeucker,
  generateMultiLayerSvgString,
} from "../app/lib/vectorTracer.js";

let sharpModule = null;
async function getSharp() {
  if (!sharpModule) {
    const mod = await import("sharp");
    sharpModule = mod.default || mod;
  }
  return sharpModule;
}

function chaikinSmooth(points, isClosed = true) {
  if (!points || points.length < 4) return points || [];
  const pts =
    isClosed &&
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

function polygonArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y;
    area -= pts[j].x * pts[i].y;
  }
  return Math.abs(area / 2);
}

function getBounds(pts) {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    w: maxX - minX,
    h: maxY - minY,
    span: Math.max(maxX - minX, maxY - minY),
  };
}

function traceStencilBinaryGrid(grid, w, h, { simplifyEpsilon = 1.0, minSpanPx = 6 } = {}) {
  const segments = [];
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const tl = grid[y * w + x];
      const tr = grid[y * w + (x + 1)];
      const br = grid[(y + 1) * w + (x + 1)];
      const bl = grid[(y + 1) * w + x];
      const mask = (tl << 3) | (tr << 2) | (br << 1) | bl;
      if (mask === 0 || mask === 15) continue;

      const top = { x: x + 0.5, y };
      const right = { x: x + 1, y: y + 0.5 };
      const bottom = { x: x + 0.5, y: y + 1 };
      const left = { x, y: y + 0.5 };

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

  const adj = new Map();
  const key = (p) => `${Math.round(p.x * 2)},${Math.round(p.y * 2)}`;
  segments.forEach((s, idx) => {
    const k1 = key(s[0]);
    const k2 = key(s[1]);
    if (!adj.has(k1)) adj.set(k1, []);
    if (!adj.has(k2)) adj.set(k2, []);
    adj.get(k1).push({ to: s[1], idx });
    adj.get(k2).push({ to: s[0], idx });
  });

  const visited = new Set();
  const rawLoops = [];

  for (let i = 0; i < segments.length; i++) {
    if (visited.has(i)) continue;
    visited.add(i);
    const loop = [segments[i][0], segments[i][1]];
    let curr = segments[i][1];
    let extended = true;
    while (extended) {
      extended = false;
      const list = adj.get(key(curr)) || [];
      for (const cand of list) {
        if (!visited.has(cand.idx)) {
          visited.add(cand.idx);
          loop.push(cand.to);
          curr = cand.to;
          extended = true;
          break;
        }
      }
    }
    if (loop.length >= 6) {
      const b = getBounds(loop);
      if (b.span >= minSpanPx) {
        // Reject full-canvas outer bounding border artifacts
        const isBorderFrame =
          b.minX <= 2 && b.minY <= 2 && b.maxX >= w - 3 && b.maxY >= h - 3;
        if (!isBorderFrame) {
          rawLoops.push({ loop, bounds: b, area: polygonArea(loop) });
        }
      }
    }
  }

  let rawNodes = 0;
  let optimizedNodes = 0;
  let repairedGaps = 0;
  let closedLoops = 0;

  const processed = rawLoops.map((item) => {
    rawNodes += item.loop.length;
    let pts = ramerDouglasPeucker(item.loop, simplifyEpsilon);
    let isClosed = false;
    if (pts.length >= 3) {
      const gap = Math.hypot(
        pts[pts.length - 1].x - pts[0].x,
        pts[pts.length - 1].y - pts[0].y
      );
      if (gap <= 3.5) {
        if (gap > 0.05) {
          pts = [...pts.slice(0, -1), { x: pts[0].x, y: pts[0].y }];
          repairedGaps++;
        }
        closedLoops++;
        isClosed = true;
      }
    }
    if (pts.length >= 4 && pts.length <= 300) {
      pts = chaikinSmooth(pts, isClosed);
      pts = ramerDouglasPeucker(pts, simplifyEpsilon * 0.55);
    }
    optimizedNodes += pts.length;
    return {
      points: pts,
      area: item.area,
      span: item.bounds.span,
    };
  });

  return { processed, rawNodes, optimizedNodes, repairedGaps, closedLoops };
}

/**
 * Compute Otsu adaptive threshold (clamped safely to [105, 210]) so subtle off-white
 * backgrounds or anti-aliased gray fringes never turn artwork into solid black blobs.
 */
export function computeOtsuThreshold(gray, w, h, invertedBg = false) {
  const hist = new Uint32Array(256);
  let total = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const val = invertedBg ? 255 - gray[i] : gray[i];
      hist[val]++;
      total++;
    }
  }
  if (total === 0) return 155;

  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 155;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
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

  return Math.max(105, Math.min(210, threshold));
}

/**
 * Vectorize a crisp pure B&W AI laser stencil / line-art image buffer into a clean
 * LightBurn-ready 3-layer CAD SVG (CUT_C00, SCORE_C01, ENGRAVE_C02) + optimized preview WebP.
 */
export async function vectorizeAiStencilBuffer(imgBuffer, options = {}) {
  const {
    targetWidthMm = 180,
    threshold: explicitThreshold = null,
    style = "stencil",
  } = options;
  const isIntricate = style === "intricate";
  const maxDim = options.maxDim ?? (isIntricate ? 1024 : 768);
  const simplifyEpsilon = options.simplifyEpsilon ?? (isIntricate ? 0.65 : 0.85);

  const sharp = await getSharp();
  let pipeline = sharp(imgBuffer)
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .resize(maxDim, maxDim, { fit: "inside", withoutEnlargement: true })
    .grayscale();
  if (!isIntricate) {
    pipeline = pipeline.blur(0.35);
  }
  const { data: gray, info } = await pipeline
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;

  // Detect if AI accidentally produced white artwork on a dark background and normalize
  let cornerSum = 0;
  let cornerCount = 0;
  const pad = Math.max(2, Math.min(8, Math.floor(Math.min(w, h) * 0.05)));
  for (let y = 0; y < pad; y++) {
    for (let x = 0; x < pad; x++) {
      cornerSum +=
        gray[y * w + x] +
        gray[y * w + (w - 1 - x)] +
        gray[(h - 1 - y) * w + x] +
        gray[(h - 1 - y) * w + (w - 1 - x)];
      cornerCount += 4;
    }
  }
  const invertedBg = cornerCount > 0 && cornerSum / cornerCount < 100;
  const effectiveThreshold =
    explicitThreshold ?? computeOtsuThreshold(gray, w, h, invertedBg);

  const grid = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const val = invertedBg ? 255 - gray[i] : gray[i];
      grid[i] = val < effectiveThreshold ? 1 : 0;
    }
  }

  const traced = traceStencilBinaryGrid(grid, w, h, {
    simplifyEpsilon,
    minSpanPx: isIntricate
      ? Math.max(4, Math.round(Math.min(w, h) * 0.006))
      : Math.max(5, Math.round(Math.min(w, h) * 0.012)),
  });

  // Drop microscopic noise specks so random dots never burn onto wood/acrylic
  const minNoiseArea = w * h * 0.00015;
  traced.processed = traced.processed.filter((item) => item.area >= minNoiseArea);

  if (traced.processed.length === 0) {
    throw new Error("No clean closed laser paths were extracted from the AI artwork.");
  }

  // Sort by area descending:
  // - Major structural shapes & silhouette cutouts -> CUT_C00 (#FF0000)
  // - Fine crisp internal accent strokes -> SCORE_C01 (#3B82F6)
  // - ALL closed contours -> ENGRAVE_C02 (#111111, fill-rule="evenodd" for exact nesting parity)
  const sorted = [...traced.processed].sort((a, b) => b.area - a.area);
  const maxArea = sorted[0]?.area || 1;

  const cutPaths = [];
  const scorePaths = [];
  const engravePaths = [];

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    engravePaths.push(item.points);
    const isMajor = isIntricate
      ? i < 120 || item.area >= maxArea * 0.004 || item.span >= Math.min(w, h) * 0.05
      : style === "line-art"
      ? i < 4 || item.span >= Math.min(w, h) * 0.22
      : i < 14 || item.area >= maxArea * 0.025 || item.span >= Math.min(w, h) * 0.16;

    if (isMajor) {
      cutPaths.push(item.points);
    } else {
      scorePaths.push(item.points);
    }
  }

  // Guarantee non-empty CUT layer
  if (cutPaths.length === 0 && sorted.length > 0) {
    cutPaths.push(sorted[0].points);
  }

  const reductionPct =
    traced.rawNodes > 0
      ? Math.max(0, Math.round((1 - traced.optimizedNodes / traced.rawNodes) * 100))
      : 0;

  const layerResult = {
    cutPaths,
    scorePaths,
    engravePaths,
    width: w,
    height: h,
    stats: {
      rawNodes: traced.rawNodes,
      optimizedNodes: traced.optimizedNodes,
      reductionPct,
      closedLoops: traced.closedLoops,
      repairedGaps: traced.repairedGaps,
      cutCount: cutPaths.length,
      scoreCount: scorePaths.length,
      engraveCount: engravePaths.length,
    },
  };

  const svg = generateMultiLayerSvgString(layerResult, w, h, {
    targetWidthMm,
    includeCut: true,
    includeScore: true,
    includeEngrave: style !== "line-art",
    previewMode: false,
  });

  const previewSvg = generateMultiLayerSvgString(layerResult, w, h, {
    targetWidthMm,
    includeCut: true,
    includeScore: true,
    includeEngrave: style !== "line-art",
    previewMode: true,
  });

  // Compact WebP data URL of the clean AI B&W stencil for client-side live tuning & DXF export
  let normalizedSharp = sharp(imgBuffer)
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .resize(640, 640, { fit: "inside", withoutEnlargement: true })
    .grayscale();
  if (invertedBg) {
    normalizedSharp = normalizedSharp.negate({ alpha: false });
  }
  const stencilWebp = await normalizedSharp.webp({ quality: 82 }).toBuffer();
  const stencilDataUrl = `data:image/webp;base64,${stencilWebp.toString("base64")}`;

  return {
    svg,
    previewSvg,
    stencilDataUrl,
    width: w,
    height: h,
    stats: layerResult.stats,
  };
}
