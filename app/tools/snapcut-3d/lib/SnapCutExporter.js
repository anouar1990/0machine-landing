/**
 * SnapCut 3D — Isomorphic 2D Sheet Packer, SVG/DXF Export & Free Fit-Test Engine
 * Runs identically in browser (for watermarked 2D preview + free fit test)
 * and on the server (for Pro-gated 1:1 LightBurn SVG & AutoCAD R12 DXF).
 */

import {
  DEFAULT_SETTINGS,
  SNAPCUT_PARTS_MAP,
  clampSnapCutSettings,
  getEffectiveSlotWidth,
  resolvePartGeometry,
  roundPt,
} from "./SnapCutParts.js";
import { generateDxfString } from "../../../lib/cad-export.js";

function polygonPerimeter(pts) {
  if (!pts || pts.length < 2) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return sum;
}

function polygonArea(pts) {
  if (!pts || pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function transformPolygon(pts, { minX, minY, width, height }, destX, destY, rotated) {
  return pts.map((pt) => {
    const lx = pt.x - minX;
    const ly = pt.y - minY;
    if (rotated) {
      // Rotate 90° CCW then shift into positive (0..height, 0..width) box
      return roundPt(destX + (height - ly), destY + lx);
    }
    return roundPt(destX + lx, destY + ly);
  });
}

function escapeXml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/**
 * Packs placed 3D items onto one or more 2D laser sheets using a deterministic
 * shelf packer with automatic 0°/90° orientation optimization.
 */
export function packSnapCutSheets(items = [], rawSettings = DEFAULT_SETTINGS) {
  const settings = clampSnapCutSettings(rawSettings);
  const { sheetWidth, sheetHeight, partSpacing, sheetMargin } = settings;

  const resolved = [];
  const uniqueIds = new Set();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item?.partId) continue;
    const geo = resolvePartGeometry(item.partId, settings);
    if (!geo) continue;
    uniqueIds.add(item.partId);

    const outerArea = polygonArea(geo.outer);
    const holesArea = geo.holes.reduce((acc, h) => acc + polygonArea(h), 0);
    const cutLen =
      polygonPerimeter(geo.outer) +
      geo.holes.reduce((acc, h) => acc + polygonPerimeter(h), 0);

    resolved.push({
      index: i + 1,
      itemId: item.id || `item-${i + 1}`,
      partId: item.partId,
      name: geo.name,
      geo,
      netArea: Math.max(0, outerArea - holesArea),
      cutLen,
      maxDim: Math.max(geo.width, geo.height),
    });
  }

  // Sort tallest / largest dimension first for tight shelf efficiency
  resolved.sort((a, b) => b.maxDim - a.maxDim || b.geo.height - a.geo.height || a.index - b.index);

  const usableW = Math.max(50, sheetWidth - sheetMargin * 2);
  const usableH = Math.max(50, sheetHeight - sheetMargin * 2);

  const sheets = [];
  let currentSheet = null;
  let cursorX = sheetMargin;
  let cursorY = sheetMargin;
  let shelfHeight = 0;

  const startNewSheet = (minW = sheetWidth, minH = sheetHeight) => {
    const s = {
      sheetIndex: sheets.length + 1,
      width: Math.max(sheetWidth, Math.ceil(minW)),
      height: Math.max(sheetHeight, Math.ceil(minH)),
      placements: [],
    };
    sheets.push(s);
    currentSheet = s;
    cursorX = sheetMargin;
    cursorY = sheetMargin;
    shelfHeight = 0;
  };

  for (const entry of resolved) {
    const w0 = entry.geo.width;
    const h0 = entry.geo.height;

    // Choose orientation minimizing shelf height while fitting usable bed width
    const fitsNormal = w0 <= usableW && h0 <= usableH;
    const fitsRot = h0 <= usableW && w0 <= usableH;

    let rotated = false;
    if (fitsNormal && fitsRot) {
      rotated = w0 < h0; // prefer shorter vertical height for compact shelves
    } else if (fitsRot && !fitsNormal) {
      rotated = true;
    }

    let pw = rotated ? h0 : w0;
    let ph = rotated ? w0 : h0;

    if (!currentSheet) {
      startNewSheet(pw + sheetMargin * 2, ph + sheetMargin * 2);
    }

    // Move to next shelf row if current row overflows right edge
    if (cursorX > sheetMargin && cursorX + pw > currentSheet.width - sheetMargin) {
      cursorX = sheetMargin;
      cursorY += shelfHeight + partSpacing;
      shelfHeight = 0;
    }

    // Spill to next sheet if bottom edge exceeded
    if (cursorY > sheetMargin && cursorY + ph > currentSheet.height - sheetMargin) {
      startNewSheet(pw + sheetMargin * 2, ph + sheetMargin * 2);
    }

    // Expand sheet safely if an oversized single part exceeds default bed
    if (pw + sheetMargin * 2 > currentSheet.width) {
      currentSheet.width = Math.ceil(pw + sheetMargin * 2);
    }
    if (ph + sheetMargin * 2 > currentSheet.height) {
      currentSheet.height = Math.ceil(ph + sheetMargin * 2);
    }

    const placedOuter = transformPolygon(entry.geo.outer, entry.geo, cursorX, cursorY, rotated);
    const placedHoles = entry.geo.holes.map((h) =>
      transformPolygon(h, entry.geo, cursorX, cursorY, rotated)
    );

    currentSheet.placements.push({
      index: entry.index,
      itemId: entry.itemId,
      partId: entry.partId,
      name: entry.name,
      x: Number(cursorX.toFixed(3)),
      y: Number(cursorY.toFixed(3)),
      width: Number(pw.toFixed(3)),
      height: Number(ph.toFixed(3)),
      rotated,
      outer: placedOuter,
      holes: placedHoles,
      netArea: entry.netArea,
      cutLen: entry.cutLen,
    });

    cursorX += pw + partSpacing;
    shelfHeight = Math.max(shelfHeight, ph);
  }

  const totalPartAreaMm2 = resolved.reduce((acc, r) => acc + r.netArea, 0);
  const sheetAreaMm2 = sheets.reduce((acc, s) => acc + s.width * s.height, 0);
  const totalCutLengthMm = resolved.reduce((acc, r) => acc + r.cutLen, 0);
  // Practical CO2/Diode average cutting estimate (~12 mm/s for 3mm birch, scaled by thickness)
  const effectiveSpeedMmPerSec = Math.max(3, 18 / (settings.thickness / 2));
  const estimatedCutMinutes =
    totalCutLengthMm > 0 ? Math.max(0.5, totalCutLengthMm / effectiveSpeedMmPerSec / 60) : 0;

  return {
    settings,
    sheets,
    stats: {
      totalParts: resolved.length,
      uniqueParts: uniqueIds.size,
      sheetCount: sheets.length,
      totalPartAreaMm2: Math.round(totalPartAreaMm2),
      sheetAreaMm2: Math.round(sheetAreaMm2),
      yieldPct: sheetAreaMm2 > 0 ? Number(((totalPartAreaMm2 / sheetAreaMm2) * 100).toFixed(1)) : 0,
      totalCutLengthMm: Math.round(totalCutLengthMm),
      estimatedCutMinutes: Number(estimatedCutMinutes.toFixed(1)),
      slotWidthMm: getEffectiveSlotWidth(settings.thickness, settings.kerf),
    },
  };
}

function pointsToSvgPath(pts) {
  if (!pts || pts.length < 2) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i].x} ${pts[i].y}`;
  }
  return `${d} Z`;
}

/**
 * Smart label placement for laser-cut parts:
 * - Suppresses labels on tiny clips/narrow axles (< 20mm wide or < 14mm tall)
 *   so engrave text never collides with outer cut contours.
 * - Scales and centers labels inside standard parts.
 */
export function computePartLabelPlacement(p) {
  if (!p || p.width < 20 || p.height < 14) return null;
  const cx = p.x + p.width / 2;
  const topOffset = Math.max(4.5, Math.min(p.height * 0.24, 9));
  const fontSize = Math.max(2.2, Math.min(3.6, Math.min(p.width, p.height) * 0.12));
  return {
    x: Number(cx.toFixed(2)),
    y: Number((p.y + topOffset).toFixed(2)),
    fontSize: Number(fontSize.toFixed(2)),
    text: `P${p.index}`,
  };
}

/**
 * Generates exact 1:1 millimeter LightBurn-ready SVG stacking sheets vertically.
 */
export function buildSnapCutSvg(packed, { includeLabels = true, watermarkText = null } = {}) {
  const sheets = packed?.sheets || [];
  const gapY = 14;
  const maxW = sheets.length > 0 ? Math.max(...sheets.map((s) => s.width)) : 600;
  const totalH =
    sheets.length > 0
      ? sheets.reduce((acc, s) => acc + s.height, 0) + gapY * (sheets.length - 1)
      : 400;

  const cutPaths = [];
  const engraveItems = [];

  let offsetY = 0;
  for (const sheet of sheets) {
    // Sheet boundary box on engrave/guide layer
    engraveItems.push(
      `<rect x="0" y="${offsetY}" width="${sheet.width}" height="${sheet.height}" fill="none" stroke="#2563EB" stroke-width="0.2" stroke-dasharray="3 2" />`
    );
    if (includeLabels) {
      engraveItems.push(
        `<text x="3" y="${(offsetY + 5).toFixed(2)}" font-family="sans-serif" font-size="3.6" fill="#2563EB">Sheet ${sheet.sheetIndex} (${sheet.width}×${sheet.height}mm · T=${packed.settings.thickness}mm · Kerf=${packed.settings.kerf}mm)</text>`
      );
    }

    for (const p of sheet.placements) {
      const shiftedOuter = p.outer.map((pt) => ({ x: pt.x, y: Number((pt.y + offsetY).toFixed(3)) }));
      cutPaths.push(`<path d="${pointsToSvgPath(shiftedOuter)}" />`);
      for (const h of p.holes) {
        const shiftedHole = h.map((pt) => ({ x: pt.x, y: Number((pt.y + offsetY).toFixed(3)) }));
        cutPaths.push(`<path d="${pointsToSvgPath(shiftedHole)}" />`);
      }
      if (includeLabels) {
        const label = computePartLabelPlacement(p);
        if (label) {
          engraveItems.push(
            `<text x="${label.x}" y="${(label.y + offsetY).toFixed(2)}" text-anchor="middle" font-family="sans-serif" font-size="${label.fontSize}" fill="#2563EB">${label.text}</text>`
          );
        }
      }
    }
    offsetY += sheet.height + gapY;
  }

  const wmLayer = watermarkText
    ? `<g id="PREVIEW-WATERMARK" opacity="0.2"><text x="${maxW / 2}" y="${totalH / 2}" text-anchor="middle" font-family="sans-serif" font-size="${Math.max(16, Math.round(maxW * 0.055))}" font-weight="700" fill="#FE7733" transform="rotate(-18 ${maxW / 2} ${totalH / 2})">${escapeXml(watermarkText)}</text></g>`
    : "";

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${maxW}mm" height="${totalH}mm" viewBox="0 0 ${maxW} ${totalH}">`,
    `  <!-- Generated by 0Machine SnapCut 3D · 1:1 mm LightBurn C00 Cut / C01 Engrave -->`,
    `  <g id="C01-ENGRAVE" stroke="#2563EB" stroke-width="0.15" fill="none">`,
    `    ${engraveItems.join("\n    ")}`,
    `  </g>`,
    `  <g id="C00-CUT" stroke="#EF4444" stroke-width="0.15" fill="none">`,
    `    ${cutPaths.join("\n    ")}`,
    `  </g>`,
    wmLayer ? `  ${wmLayer}` : "",
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Generates AutoCAD R12 DXF with Y-flipped bottom-up millimeter coordinates.
 */
export function buildSnapCutDxf(packed, { includeLabels = true } = {}) {
  const sheets = packed?.sheets || [];
  const gapY = 14;
  const totalH =
    sheets.length > 0
      ? sheets.reduce((acc, s) => acc + s.height, 0) + gapY * (sheets.length - 1)
      : 400;

  const polylines = [];
  const texts = [];
  let offsetY = 0;

  for (const sheet of sheets) {
    // Sheet perimeter guide on ENGRAVE layer
    polylines.push({
      layer: "ENGRAVE",
      closed: true,
      points: [
        { x: 0, y: totalH - offsetY },
        { x: sheet.width, y: totalH - offsetY },
        { x: sheet.width, y: totalH - (offsetY + sheet.height) },
        { x: 0, y: totalH - (offsetY + sheet.height) },
      ],
    });

    if (includeLabels) {
      texts.push({
        layer: "ENGRAVE",
        x: 3,
        y: totalH - (offsetY + 5),
        height: 3.2,
        text: `SHEET ${sheet.sheetIndex} T=${packed.settings.thickness}mm K=${packed.settings.kerf}mm`,
      });
    }

    for (const p of sheet.placements) {
      polylines.push({
        layer: "CUT",
        closed: true,
        points: p.outer.map((pt) => ({ x: pt.x, y: totalH - (pt.y + offsetY) })),
      });
      for (const h of p.holes) {
        polylines.push({
          layer: "CUT",
          closed: true,
          points: h.map((pt) => ({ x: pt.x, y: totalH - (pt.y + offsetY) })),
        });
      }
      if (includeLabels) {
        const label = computePartLabelPlacement(p);
        if (label) {
          texts.push({
            layer: "ENGRAVE",
            x: label.x,
            y: totalH - (label.y + offsetY),
            height: label.fontSize,
            text: label.text,
          });
        }
      }
    }

    offsetY += sheet.height + gapY;
  }

  return generateDxfString({ polylines, texts });
}

/**
 * Free 2-piece interlocking kerf calibration gauge SVG (always unlocked).
 * Tests T - K - 0.05, T - K, and T - K + 0.05 slots so makers can verify fit before buying Pro.
 */
export function buildFitTestSvg(rawThickness = 3, rawKerf = 0.15) {
  const thickness = clampSnapCutSettings({ thickness: rawThickness }).thickness;
  const kerf = clampSnapCutSettings({ kerf: rawKerf }).kerf;
  const baseSlot = getEffectiveSlotWidth(thickness, kerf);
  const s1 = Math.max(0.5, Number((baseSlot - 0.05).toFixed(2)));
  const s2 = Number(baseSlot.toFixed(2));
  const s3 = Number((baseSlot + 0.05).toFixed(2));

  const w = 110;
  const h = 44;
  const buildCombPath = (ox, oy) => {
    const cw = 48;
    const ch = 26;
    const nd = 10;
    const pts = [
      roundPt(ox, oy),
      roundPt(ox + cw, oy),
      roundPt(ox + cw, oy + ch),
      // Notch 3 (right)
      roundPt(ox + 38 + s3 / 2, oy + ch),
      roundPt(ox + 38 + s3 / 2, oy + ch - nd),
      roundPt(ox + 38 - s3 / 2, oy + ch - nd),
      roundPt(ox + 38 - s3 / 2, oy + ch),
      // Notch 2 (center)
      roundPt(ox + 24 + s2 / 2, oy + ch),
      roundPt(ox + 24 + s2 / 2, oy + ch - nd),
      roundPt(ox + 24 - s2 / 2, oy + ch - nd),
      roundPt(ox + 24 - s2 / 2, oy + ch),
      // Notch 1 (left)
      roundPt(ox + 10 + s1 / 2, oy + ch),
      roundPt(ox + 10 + s1 / 2, oy + ch - nd),
      roundPt(ox + 10 - s1 / 2, oy + ch - nd),
      roundPt(ox + 10 - s1 / 2, oy + ch),
      roundPt(ox, oy + ch),
    ];
    return pointsToSvgPath(pts);
  };

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">`,
    `  <!-- 0Machine SnapCut 3D · FREE Kerf Fit-Test Gauge (2 Interlocking Pieces) -->`,
    `  <g id="C01-ENGRAVE" font-family="sans-serif" fill="#2563EB" font-size="2.6">`,
    `    <text x="4" y="6">0Machine SnapCut 3D · Free Kerf Fit-Test (T=${thickness}mm · K=${kerf}mm)</text>`,
    `    <text x="14" y="16" text-anchor="middle">${s1}</text>`,
    `    <text x="28" y="16" text-anchor="middle">${s2}</text>`,
    `    <text x="42" y="16" text-anchor="middle">${s3}</text>`,
    `    <text x="68" y="16" text-anchor="middle">${s1}</text>`,
    `    <text x="82" y="16" text-anchor="middle">${s2}</text>`,
    `    <text x="96" y="16" text-anchor="middle">${s3}</text>`,
    `  </g>`,
    `  <g id="C00-CUT" stroke="#EF4444" stroke-width="0.15" fill="none">`,
    `    <path d="${buildCombPath(4, 11)}" />`,
    `    <path d="${buildCombPath(58, 11)}" />`,
    `  </g>`,
    `</svg>`,
  ].join("\n");
}

/**
 * Strict server/client payload validator for Pro export requests.
 */
export function validateExportPayload(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid export request payload." };
  }

  const format = String(body.format || "").toLowerCase().trim();
  if (format !== "svg" && format !== "dxf") {
    return { ok: false, error: 'Format must be "svg" or "dxf".' };
  }

  const rawItems = body.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: "Add at least one part to your build before exporting." };
  }
  if (rawItems.length > 250) {
    return { ok: false, error: "Maximum 250 parts per single export batch." };
  }

  const cleanItems = [];
  for (let i = 0; i < rawItems.length; i++) {
    const it = rawItems[i];
    const partId = typeof it?.partId === "string" ? it.partId.trim() : "";
    if (!partId || !SNAPCUT_PARTS_MAP.has(partId)) {
      return { ok: false, error: `Unknown part identifier at index ${i}.` };
    }
    cleanItems.push({
      id: typeof it?.id === "string" ? it.id.slice(0, 48) : `part-${i + 1}`,
      partId,
    });
  }

  const rawName = typeof body.projectName === "string" ? body.projectName.trim() : "snapcut-build";
  const safeName =
    rawName
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "snapcut-build";

  return {
    ok: true,
    format,
    projectName: safeName,
    items: cleanItems,
    settings: clampSnapCutSettings(body.settings || {}),
  };
}
