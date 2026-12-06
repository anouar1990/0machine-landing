/**
 * BirdhouseGeometryEngine.js
 * Precision Parametric CAD Engine for 9-Part Laser-Cut Birdhouse Ornaments.
 *
 * Features:
 * - 9 interlocking press-fit parts (Base, Front Wall, Back Wall, Entrance Frame,
 *   Left Roof, Right Roof, Left Side Wall, Right Side Wall, Upper Ridge Hanger Spine)
 * - 36 decorative profiles (6 Upper Hangers, 8 Roof Edges, 14 Entrances, 8 Bases)
 * - Automatic minimum model size guardrail for thick materials (0.5mm - 40mm)
 * - Optional semicircular Press-Fit Friction Bumps on all male finger-tab flanks
 * - Signed normal Kerf Compensation on exported 2D outer & hole contours
 * - 1:1 millimeter SVG (inner holes red #FF0000, outer perimeters #000000) & AutoCAD R12 DXF
 */

export const UPPER_STYLES = [
  { id: "classic_bevel", label: "Classic circle & bevel" },
  { id: "floral_scroll", label: "Floral scroll" },
  { id: "winged", label: "Winged" },
  { id: "ribbon", label: "Ribbon" },
  { id: "baroque_scroll", label: "Baroque scroll" },
  { id: "swept_wing", label: "Swept wing" },
];

export const ROOF_EDGE_STYLES = [
  { id: "classic", label: "Classic" },
  { id: "semicircles", label: "Semicircles" },
  { id: "sharp_points", label: "Sharp points" },
  { id: "faceted_teeth", label: "Faceted teeth" },
  { id: "petals", label: "Petals" },
  { id: "small_waves", label: "Small waves" },
  { id: "ribbon_wave", label: "Ribbon wave" },
  { id: "perforated_scallops", label: "Perforated scallops" },
];

export const ENTRANCE_STYLES = [
  { id: "circle", label: "Circle" },
  { id: "arch", label: "Arch" },
  { id: "heart", label: "Heart" },
  { id: "star", label: "Star" },
  { id: "pentagon", label: "Pentagon" },
  { id: "triangle", label: "Triangle" },
  { id: "diamond", label: "Diamond" },
  { id: "spade", label: "Spade" },
  { id: "club", label: "Club" },
  { id: "sunburst", label: "Sunburst" },
  { id: "eight_flower", label: "Eight-petal flower" },
  { id: "tree", label: "Tree" },
  { id: "leaf", label: "Leaf" },
  { id: "lotus", label: "Lotus" },
];

export const BASE_STYLES = [
  { id: "classic", label: "Classic" },
  { id: "small_scallops", label: "Small scallops" },
  { id: "flower", label: "Flower" },
  { id: "rosette", label: "Rosette" },
  { id: "petal", label: "Petal" },
  { id: "notched_square", label: "Notched square" },
  { id: "concave_square", label: "Concave square" },
  { id: "round", label: "Round" },
];

export function getMinModelSizeMm(thicknessMm) {
  const t = Math.max(0.5, Number(thicknessMm) || 3);
  return Number(Math.max(25, t * 8.24).toFixed(1));
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function signedPolygonArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    a += p1.x * p2.y - p2.x * p1.y;
  }
  return a * 0.5;
}

function ensureCCW(pts) {
  return signedPolygonArea(pts) < 0 ? [...pts].reverse() : pts;
}

function ensureCW(pts) {
  return signedPolygonArea(pts) > 0 ? [...pts].reverse() : pts;
}

function dedupeClosePoints(pts, eps = 1e-4) {
  if (!pts.length) return [];
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > eps) {
      out.push(pts[i]);
    }
  }
  if (
    out.length > 2 &&
    Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= eps
  ) {
    out.pop();
  }
  return out;
}

/**
 * Offsets a simple closed polygon outward (dist > 0 for CCW) or inward (dist < 0 for CCW)
 * with miter clamping so sharp corners never spike.
 */
export function offsetPolygon(rawPts, offsetDist) {
  if (!offsetDist || Math.abs(offsetDist) < 1e-5) return rawPts;
  const pts = dedupeClosePoints(rawPts);
  const n = pts.length;
  if (n < 3) return pts;

  const isCCW = signedPolygonArea(pts) > 0;
  const d = isCCW ? offsetDist : -offsetDist;
  const result = [];

  for (let i = 0; i < n; i++) {
    const pPrev = pts[(i - 1 + n) % n];
    const pCurr = pts[i];
    const pNext = pts[(i + 1) % n];

    const v1x = pCurr.x - pPrev.x;
    const v1y = pCurr.y - pPrev.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    // Outward right-hand normal for CCW polygon is (vy, -vx) / len
    const n1x = (v1y / l1);
    const n1y = (-v1x / l1);

    const v2x = pNext.x - pCurr.x;
    const v2y = pNext.y - pCurr.y;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const n2x = (v2y / l2);
    const n2y = (-v2x / l2);

    let bx = n1x + n2x;
    let by = n1y + n2y;
    const bLen = Math.hypot(bx, by);
    if (bLen < 1e-4) {
      result.push({ x: pCurr.x + n1x * d, y: pCurr.y + n1y * d });
    } else {
      bx /= bLen;
      by /= bLen;
      const dot = bx * n1x + by * n1y;
      const miter = clamp(d / Math.max(0.35, dot), -Math.abs(d) * 2.4, Math.abs(d) * 2.4);
      result.push({ x: pCurr.x + bx * miter, y: pCurr.y + by * miter });
    }
  }
  return result;
}

/**
 * Generates an edge from A to B with a centered male tab (+1) or female notch (-1).
 * Outward direction is to the RIGHT of vector A -> B (so a CCW polygon protrudes outward).
 */
function buildTabbedEdge(A, B, tabWidth, depth, mode, addBumps = false, bumpRadius = 0) {
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4 || tabWidth <= 0 || depth <= 0 || mode === 0) {
    return [A];
  }
  const ux = dx / len;
  const uy = dy / len;
  // Right-hand outward normal for CCW loop
  const nx = uy * mode;
  const ny = -ux * mode;

  const w = Math.min(tabWidth, len * 0.72);
  const s1 = (len - w) * 0.5;
  const s2 = s1 + w;

  const p1 = { x: A.x + ux * s1, y: A.y + uy * s1 };
  const p2 = { x: p1.x + nx * depth, y: p1.y + ny * depth };
  const p3 = { x: A.x + ux * s2 + nx * depth, y: A.y + uy * s2 + ny * depth };
  const p4 = { x: A.x + ux * s2, y: A.y + uy * s2 };

  const pts = [A, p1];

  // Press-fit bump on first flank (p1 -> p2): outward from the tab is -u
  if (mode === 1 && addBumps && bumpRadius > 0.01 && depth > bumpRadius * 2.1) {
    const mid = depth * 0.5;
    const steps = 8;
    for (let k = 0; k <= steps; k++) {
      const ang = -Math.PI / 2 + (Math.PI * k) / steps; // -90deg to +90deg
      const along = mid + Math.sin(ang) * bumpRadius;
      const out = Math.cos(ang) * bumpRadius;
      pts.push({
        x: p1.x + nx * along - ux * out,
        y: p1.y + ny * along - uy * out,
      });
    }
  }

  pts.push(p2, p3);

  // Press-fit bump on second flank (p3 -> p4): outward from the tab is +u
  if (mode === 1 && addBumps && bumpRadius > 0.01 && depth > bumpRadius * 2.1) {
    const mid = depth * 0.5;
    const steps = 8;
    for (let k = 0; k <= steps; k++) {
      const ang = Math.PI / 2 - (Math.PI * k) / steps; // +90deg down to -90deg
      const along = mid + Math.sin(ang) * bumpRadius;
      const out = Math.cos(ang) * bumpRadius;
      pts.push({
        x: p4.x + nx * along + ux * out,
        y: p4.y + ny * along + uy * out,
      });
    }
  }

  pts.push(p4);
  return pts;
}

function rectHole(cx, cy, w, h, angleRad = 0) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const corners = [
    { x: -hw, y: -hh },
    { x: -hw, y: hh },
    { x: hw, y: hh },
    { x: hw, y: -hh },
  ]; // CW order for interior hole
  return corners.map((p) => ({
    x: cx + p.x * c - p.y * s,
    y: cy + p.x * s + p.y * c,
  }));
}

function circlePoints(cx, cy, r, segments = 48, clockwise = true) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const ang = clockwise ? -t : t;
    pts.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
  }
  return pts;
}

/**
 * Generates any of the 14 decorative Entrance cutout shapes (centered at cx, cy with diameter dia).
 */
export function buildEntranceShape(styleId, cx, cy, dia, isHole = true) {
  const R = dia * 0.5;
  let pts = [];

  switch (styleId) {
    case "triangle": {
      const r = R * 1.08;
      pts = [
        { x: 0, y: r },
        { x: -r * 0.92, y: -r * 0.72 },
        { x: r * 0.92, y: -r * 0.72 },
      ];
      break;
    }
    case "pentagon": {
      for (let i = 0; i < 5; i++) {
        const a = Math.PI / 2 + (i * 2 * Math.PI) / 5;
        pts.push({ x: Math.cos(a) * R * 1.04, y: Math.sin(a) * R * 1.04 });
      }
      break;
    }
    case "star": {
      const outer = R * 1.08;
      const inner = R * 0.48;
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? outer : inner;
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      break;
    }
    case "heart": {
      const steps = 56;
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y =
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t);
        pts.push({ x: (x / 17) * R * 1.06, y: ((y + 2.2) / 17) * R * 1.06 });
      }
      break;
    }
    case "diamond": {
      pts = [
        { x: 0, y: R * 1.1 },
        { x: -R * 0.85, y: 0 },
        { x: 0, y: -R * 1.1 },
        { x: R * 0.85, y: 0 },
      ];
      break;
    }
    case "arch": {
      const w = R * 0.92;
      const bot = -R * 0.95;
      const springY = R * 0.1;
      pts.push({ x: w, y: bot });
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI;
        pts.push({ x: Math.cos(a) * w, y: springY + Math.sin(a) * w });
      }
      pts.push({ x: -w, y: bot });
      break;
    }
    case "sunburst": {
      const rays = 12;
      const steps = rays * 4;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const wave = 0.84 + 0.18 * Math.abs(Math.cos((rays * a) / 2));
        pts.push({ x: Math.cos(a) * R * wave, y: Math.sin(a) * R * wave });
      }
      break;
    }
    case "eight_flower": {
      const lobes = 8;
      const steps = 64;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rad = R * (0.76 + 0.24 * Math.abs(Math.cos((lobes * a) / 2)));
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      break;
    }
    case "leaf": {
      const steps = 48;
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const x = Math.sin(t) * (0.78 - 0.22 * Math.sin(t * 0.5));
        const y = -Math.cos(t);
        pts.push({ x: x * R * 0.92, y: y * R * 1.06 });
      }
      break;
    }
    case "lotus": {
      const steps = 60;
      for (let i = 0; i < steps; i++) {
        const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
        const petal =
          a > -0.25 && a < Math.PI + 0.25
            ? 0.78 + 0.28 * Math.abs(Math.sin(3 * (a + 0.25) * 0.85))
            : 0.72;
        pts.push({ x: Math.cos(a) * R * petal, y: Math.sin(a) * R * petal });
      }
      break;
    }
    case "tree": {
      const tw = R * 0.26;
      const bot = -R * 0.98;
      const crownY = R * 0.16;
      const cr = R * 0.82;
      pts.push({ x: tw, y: bot }, { x: tw, y: -R * 0.42 });
      const steps = 30;
      for (let i = 0; i <= steps; i++) {
        const a = -Math.PI * 0.32 + (i / steps) * (Math.PI * 1.64);
        const lobe = 1 + 0.1 * Math.cos(5 * a);
        pts.push({
          x: Math.cos(a) * cr * lobe,
          y: crownY + Math.sin(a) * cr * lobe,
        });
      }
      pts.push({ x: -tw, y: -R * 0.42 }, { x: -tw, y: bot });
      break;
    }
    case "spade": {
      const sw = R * 0.24;
      pts.push({ x: sw, y: -R * 0.98 }, { x: sw * 0.7, y: -R * 0.42 });
      const steps = 36;
      for (let i = 0; i <= steps; i++) {
        const t = -Math.PI * 0.75 + (i / steps) * (Math.PI * 1.5);
        const rad = R * (0.72 + 0.28 * Math.cos(t));
        pts.push({ x: Math.sin(t) * rad * 1.05, y: Math.cos(t) * R * 0.98 });
      }
      pts.push({ x: -sw * 0.7, y: -R * 0.42 }, { x: -sw, y: -R * 0.98 });
      break;
    }
    case "club": {
      const cw = R * 0.22;
      pts.push({ x: cw, y: -R * 0.98 }, { x: cw * 0.8, y: -R * 0.42 });
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const a = -Math.PI * 0.33 + (i / steps) * (Math.PI * 1.66);
        const lobe = 0.68 + 0.32 * Math.max(0, Math.cos(3 * (a - Math.PI / 2)));
        pts.push({ x: Math.cos(a) * R * lobe, y: R * 0.1 + Math.sin(a) * R * lobe });
      }
      pts.push({ x: -cw * 0.8, y: -R * 0.42 }, { x: -cw, y: -R * 0.98 });
      break;
    }
    case "circle":
    default: {
      pts = circlePoints(0, 0, R, 52, false);
      break;
    }
  }

  const shifted = pts.map((p) => ({ x: cx + p.x, y: cy + p.y }));
  return isHole ? ensureCW(shifted) : ensureCCW(shifted);
}

/**
 * Generates decorative Base outer perimeter (CCW) centered at (0,0) with half-extents (hw, hd).
 */
function buildBasePerimeter(styleId, baseW, baseD) {
  const hw = baseW * 0.5;
  const hd = baseD * 0.5;
  const pts = [];

  switch (styleId) {
    case "round": {
      const steps = 64;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push({ x: Math.cos(a) * hw * 1.04, y: Math.sin(a) * hd * 1.04 });
      }
      return ensureCCW(pts);
    }
    case "flower":
    case "rosette": {
      const lobes = styleId === "flower" ? 8 : 12;
      const amp = styleId === "flower" ? 0.1 : 0.065;
      const steps = 96;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const rMod = 1 + amp * Math.abs(Math.cos((lobes * a) / 2));
        // Superellipse blend so rectangular proportions hold nicely
        const sx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.78);
        const sy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.78);
        pts.push({ x: sx * hw * rMod, y: sy * hd * rMod });
      }
      return ensureCCW(pts);
    }
    case "petal": {
      const steps = 88;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const cornerBoost = 1 + 0.08 * Math.pow(Math.sin(2 * a), 2);
        const sx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.72);
        const sy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.72);
        pts.push({ x: sx * hw * cornerBoost, y: sy * hd * cornerBoost });
      }
      return ensureCCW(pts);
    }
    case "concave_square": {
      const steps = 16;
      const bowX = hw * 0.08;
      const bowY = hd * 0.08;
      // Bottom (-hw..+hw) bowed inward (+y)
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        pts.push({
          x: -hw + 2 * hw * u,
          y: -hd + Math.sin(u * Math.PI) * bowY,
        });
      }
      // Right (+hw, -hd..+hd) bowed inward (-x)
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        pts.push({
          x: hw - Math.sin(u * Math.PI) * bowX,
          y: -hd + 2 * hd * u,
        });
      }
      // Top (+hw..-hw) bowed inward (-y)
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        pts.push({
          x: hw - 2 * hw * u,
          y: hd - Math.sin(u * Math.PI) * bowY,
        });
      }
      // Left (-hw, +hd..-hd) bowed inward (+x)
      for (let i = 1; i < steps; i++) {
        const u = i / steps;
        pts.push({
          x: -hw + Math.sin(u * Math.PI) * bowX,
          y: hd - 2 * hd * u,
        });
      }
      return ensureCCW(pts);
    }
    case "notched_square": {
      const c = Math.min(hw, hd) * 0.18;
      return ensureCCW([
        { x: -hw + c, y: -hd },
        { x: hw - c, y: -hd },
        { x: hw - c, y: -hd + c },
        { x: hw, y: -hd + c },
        { x: hw, y: hd - c },
        { x: hw - c, y: hd - c },
        { x: hw - c, y: hd },
        { x: -hw + c, y: hd },
        { x: -hw + c, y: hd - c },
        { x: -hw, y: hd - c },
        { x: -hw, y: -hd + c },
        { x: -hw + c, y: -hd + c },
      ]);
    }
    case "small_scallops": {
      const amp = Math.min(hw, hd) * 0.055;
      const addScallopEdge = (x1, y1, x2, y2, lobes) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        const nx = dy / len;
        const ny = -dx / len;
        const samples = lobes * 8;
        for (let i = 0; i < samples; i++) {
          const u = i / samples;
          const off = Math.abs(Math.sin(u * lobes * Math.PI)) * amp;
          pts.push({ x: x1 + dx * u + nx * off, y: y1 + dy * u + ny * off });
        }
      };
      addScallopEdge(-hw, -hd, hw, -hd, 7);
      addScallopEdge(hw, -hd, hw, hd, 6);
      addScallopEdge(hw, hd, -hw, hd, 7);
      addScallopEdge(-hw, hd, -hw, -hd, 6);
      return ensureCCW(pts);
    }
    case "classic":
    default: {
      const ch = Math.min(hw, hd) * 0.14;
      return ensureCCW([
        { x: -hw + ch, y: -hd },
        { x: hw - ch, y: -hd },
        { x: hw, y: -hd + ch },
        { x: hw, y: hd - ch },
        { x: hw - ch, y: hd },
        { x: -hw + ch, y: hd },
        { x: -hw, y: hd - ch },
        { x: -hw, y: -hd + ch },
      ]);
    }
  }
}

/**
 * Generates a Roof Panel (local X = along roof depth [-D/2..+D/2], local Y = [0..slopeLen],
 * where Y = 0 is the top ridge edge and Y = slopeLen is the decorative lower eave edge!).
 * Wait: let's keep Y = 0 at ridge and Y = -slopeLen at eave so +Y points up toward the peak!
 */
function buildRoofPanelContours(roofStyleId, depthD, slopeLen, slotSpanZ, slotY, tabW_roof, T) {
  const hx = depthD * 0.5;
  const eaveY = -slopeLen;
  const amp = Math.min(depthD * 0.075, slopeLen * 0.14, 3.8);
  const outer = [];
  const extraHoles = [];

  // Top ridge edge: right (+hx, 0) -> left (-hx, 0), then left side down to (-hx, eaveY)
  outer.push({ x: hx, y: 0 }, { x: -hx, y: 0 }, { x: -hx, y: eaveY });

  // Lower eave edge from (-hx, eaveY) to (+hx, eaveY), protruding downward (-Y)
  const count = Math.max(4, Math.round(depthD / 6.5));
  if (roofStyleId === "classic") {
    outer.push({ x: hx, y: eaveY });
  } else if (roofStyleId === "sharp_points") {
    for (let i = 0; i < count; i++) {
      const xMid = -hx + ((i + 0.5) / count) * depthD;
      const xEnd = -hx + ((i + 1) / count) * depthD;
      outer.push({ x: xMid, y: eaveY - amp }, { x: xEnd, y: eaveY });
    }
  } else if (roofStyleId === "faceted_teeth") {
    for (let i = 0; i < count; i++) {
      const x0 = -hx + (i / count) * depthD;
      const w = depthD / count;
      outer.push(
        { x: x0 + w * 0.2, y: eaveY - amp * 0.85 },
        { x: x0 + w * 0.8, y: eaveY - amp * 0.85 },
        { x: x0 + w, y: eaveY }
      );
    }
  } else if (roofStyleId === "semicircles" || roofStyleId === "perforated_scallops") {
    const r = depthD / (count * 2);
    for (let i = 0; i < count; i++) {
      const cx = -hx + (i + 0.5) * (depthD / count);
      const steps = 10;
      for (let s = 1; s <= steps; s++) {
        const a = Math.PI + (s / steps) * Math.PI; // PI..2PI (downward semicircle)
        outer.push({ x: cx + Math.cos(a) * r, y: eaveY + Math.sin(a) * r });
      }
      if (roofStyleId === "perforated_scallops" && r > 1.3) {
        extraHoles.push(circlePoints(cx, eaveY - r * 0.35, Math.min(r * 0.32, 1.1), 18, true));
      }
    }
  } else if (roofStyleId === "petals") {
    const pCount = Math.max(4, count - 1);
    for (let i = 0; i < pCount; i++) {
      const x0 = -hx + (i / pCount) * depthD;
      const w = depthD / pCount;
      const steps = 10;
      for (let s = 1; s <= steps; s++) {
        const u = s / steps;
        outer.push({
          x: x0 + u * w,
          y: eaveY - Math.pow(Math.sin(u * Math.PI), 0.75) * amp * 1.05,
        });
      }
    }
  } else {
    // small_waves or ribbon_wave
    const waves = roofStyleId === "ribbon_wave" ? Math.max(3, Math.round(count * 0.6)) : count + 2;
    const samples = waves * 12;
    for (let i = 1; i <= samples; i++) {
      const u = i / samples;
      const wOff = (0.5 - 0.5 * Math.cos(u * waves * Math.PI * 2)) * amp * 0.85;
      outer.push({ x: -hx + u * depthD, y: eaveY - wOff });
    }
  }

  // Close back up right side to (+hx, 0) implicitly
  const holes = [
    rectHole(-slotSpanZ * 0.5, slotY, T, tabW_roof, 0),
    rectHole(slotSpanZ * 0.5, slotY, T, tabW_roof, 0),
    ...extraHoles,
  ];

  return { outer: ensureCCW(outer), holes };
}

/**
 * Generates the Upper Part / Ornament Hanger Ridge Spine (local X = [-D/2..+D/2], local Y = [yBot..yTop]).
 * Bottom edge has 2 upward saddle slots of width T at X = ±slotSpanZ/2.
 */
function buildUpperHangerContours(upperStyleId, depthD, crestHeight, apexHalfSlot, slotSpanZ, T, holeRadius) {
  const hx = depthD * 0.5;
  const yBot = -apexHalfSlot * 2;
  const ySlotTop = -apexHalfSlot;
  const spineTop = crestHeight * 0.42;
  const lugRadius = Math.max(holeRadius + Math.max(1.8, T * 0.65), crestHeight * 0.48);
  const lugCenterY = spineTop + lugRadius * 0.38;

  const s1L = -slotSpanZ * 0.5 - T * 0.5;
  const s1R = -slotSpanZ * 0.5 + T * 0.5;
  const s2L = slotSpanZ * 0.5 - T * 0.5;
  const s2R = slotSpanZ * 0.5 + T * 0.5;

  const pts = [
    { x: -hx, y: yBot },
    { x: s1L, y: yBot },
    { x: s1L, y: ySlotTop },
    { x: s1R, y: ySlotTop },
    { x: s1R, y: yBot },
    { x: s2L, y: yBot },
    { x: s2L, y: ySlotTop },
    { x: s2R, y: ySlotTop },
    { x: s2R, y: yBot },
    { x: hx, y: yBot },
  ];

  // Top decorative profile from +hx to -hx
  const topSteps = 56;
  for (let i = 0; i <= topSteps; i++) {
    const u = i / topSteps; // 0 (+hx) -> 1 (-hx)
    const x = hx - u * depthD;
    const ax = Math.abs(x);
    let y = spineTop;

    if (ax <= lugRadius) {
      const lugY = lugCenterY + Math.sqrt(Math.max(0, lugRadius * lugRadius - x * x));
      y = Math.max(y, lugY);
    }

    const wingT = clamp((ax - lugRadius * 0.7) / Math.max(1, hx - lugRadius * 0.7), 0, 1);
    if (upperStyleId === "winged") {
      y = Math.max(y, spineTop + wingT * lugRadius * 0.65);
    } else if (upperStyleId === "swept_wing") {
      y = Math.max(y, spineTop + Math.sin(wingT * Math.PI) * lugRadius * 0.55);
    } else if (upperStyleId === "floral_scroll" || upperStyleId === "baroque_scroll") {
      const freq = upperStyleId === "baroque_scroll" ? 2.5 : 3.5;
      const scroll = Math.abs(Math.sin(wingT * Math.PI * freq)) * lugRadius * 0.42 * (1 - wingT * 0.35);
      y = Math.max(y, spineTop + scroll);
    } else if (upperStyleId === "ribbon") {
      y = Math.max(y, spineTop + (0.5 + 0.5 * Math.cos(wingT * Math.PI * 2)) * lugRadius * 0.38);
    } else {
      // classic_bevel: chamfer outer corners
      const bevel = Math.min(hx * 0.16, spineTop * 0.65);
      if (ax > hx - bevel && ax > lugRadius) {
        y = spineTop - ((ax - (hx - bevel)) / Math.max(0.1, bevel)) * bevel * 0.65;
      }
    }

    pts.push({ x, y });
  }

  const hole = circlePoints(0, lugCenterY + lugRadius * 0.12, holeRadius, 36, true);
  return {
    outer: ensureCCW(pts),
    holes: [hole],
  };
}

/**
 * Master Parametric Calculation: computes all 9 parts (2D contours + 3D assembly & exploded/flat transforms).
 */
export function calculateBirdhouse(rawConfig = {}) {
  const unit = rawConfig.unit === "in" ? "in" : "mm";
  const T = clamp(Number(rawConfig.thicknessMm) || 3, 0.5, 40);
  const minSizeMm = getMinModelSizeMm(T);
  const modelSize = clamp(Number(rawConfig.modelSizeMm) || 42.5, minSizeMm, 120);

  // Scale ratios matching 42.5mm baseline (H=42.5, W=43.7, D=36.0)
  const scale = modelSize / 42.5;

  const bodyWidth = clamp(
    rawConfig.bodyWidthMm != null ? Number(rawConfig.bodyWidthMm) : 43.7 * scale,
    Math.max(T * 6.5, 24 * scale),
    150
  );
  const modelDepth = clamp(
    rawConfig.modelDepthMm != null ? Number(rawConfig.modelDepthMm) : 36.0 * scale,
    Math.max(T * 5.8, 22 * scale),
    140
  );
  const upperSlotHeight = clamp(
    rawConfig.upperSlotHeightMm != null ? Number(rawConfig.upperSlotHeightMm) : modelSize,
    Math.max(minSizeMm * 0.78, T * 7.2),
    165
  );
  const bodyHeight = upperSlotHeight;

  const roofExtension = clamp(
    rawConfig.roofExtensionMm != null ? Number(rawConfig.roofExtensionMm) : 3.5 * scale,
    0,
    Math.max(25, 28 * scale)
  );
  const sideFlareRatio = clamp(
    rawConfig.sideFlareRatio != null ? Number(rawConfig.sideFlareRatio) : 1.0,
    0.68,
    1.42
  );
  const bottomWidth = Math.max(T * 4.5, bodyWidth * 0.84);
  const shoulderHalfW = clamp(
    rawConfig.sideHorizontalMm != null
      ? Number(rawConfig.sideHorizontalMm)
      : bodyWidth * 0.5 * sideFlareRatio,
    Math.max(T * 3.1, bottomWidth * 0.36),
    Math.max(bottomWidth * 0.98, bodyWidth * 0.88)
  );
  const wallShoulderY = clamp(
    rawConfig.wallShoulderYMm != null ? Number(rawConfig.wallShoulderYMm) : bodyHeight * 0.393,
    Math.max(T * 2.6, bodyHeight * 0.24),
    Math.max(T * 3.2, bodyHeight - T * 3.4)
  );

  const crestHeight = clamp(
    rawConfig.crestHeightMm != null ? Number(rawConfig.crestHeightMm) : Math.max(T * 2.6, 8.8 * scale),
    T * 2.0,
    26 * scale
  );

  const addBumps = Boolean(rawConfig.addPressFitBumps);
  const bumpDiameter = clamp(Number(rawConfig.bumpDiameterMm) || 0.6, 0.05, T * 0.5);
  const bumpRadius = bumpDiameter * 0.5;

  const addKerf = Boolean(rawConfig.addKerfCompensation);
  const kerfMm = clamp(
    rawConfig.kerfMm != null ? Number(rawConfig.kerfMm) : 0.1,
    -(T * 0.5 - 0.01),
    T * 0.5 - 0.01
  );

  const upperStyle = rawConfig.upperStyle || "classic_bevel";
  const roofStyle = rawConfig.roofStyle || "classic";
  const entranceStyle = rawConfig.entranceStyle || "circle";
  const baseStyle = rawConfig.baseStyle || "classic";

  // Z-depth layout
  const roofFrontOverhang = Math.max(T * 0.9, modelDepth * 0.11);
  const innerDepth = Math.max(T * 2.4, modelDepth - 2 * roofFrontOverhang - 2 * T);
  const wallSpanZ = innerDepth + T; // center-to-center Z distance between Front & Back walls

  // Entrance clamped safely inside Front Wall
  const minHorizWallSpan = Math.min(bottomWidth, shoulderHalfW * 2);
  const maxSafeEntranceDia = Math.max(
    T * 1.8,
    Math.min(minHorizWallSpan * 0.62, (bodyHeight - T * 2.5) * 0.5) - 2 * T
  );
  const entranceDia = clamp(
    rawConfig.entranceDiaMm != null ? Number(rawConfig.entranceDiaMm) : 16.0 * scale,
    Math.max(4, T * 1.4),
    maxSafeEntranceDia
  );
  const minEntranceY = entranceDia * 0.5 + T * 1.25;
  const maxEntranceY = Math.max(minEntranceY, bodyHeight * 0.68 - entranceDia * 0.5 - T);
  const entranceY = clamp(
    rawConfig.entranceYMm != null ? Number(rawConfig.entranceYMm) : 18.1 * scale,
    minEntranceY,
    maxEntranceY
  );

  // Tab & Slot dimensions
  const tabW_base = bottomWidth * 0.42;
  const lowerLeftBot = { x: -bottomWidth * 0.5, y: 0 };
  const lowerRightBot = { x: bottomWidth * 0.5, y: 0 };
  const shoulderRight = { x: shoulderHalfW, y: wallShoulderY };
  const shoulderLeft = { x: -shoulderHalfW, y: wallShoulderY };

  const sideWallLen = Math.hypot(
    shoulderRight.x - lowerRightBot.x,
    shoulderRight.y - lowerRightBot.y
  );
  const sideAngleRad = Math.atan2(
    shoulderRight.x - lowerRightBot.x,
    shoulderRight.y - lowerRightBot.y
  ); // 0 = vertical, >0 = flares outward
  const tabW_side = sideWallLen * 0.44;

  // Gable apex & saddle slot
  const halfW = shoulderHalfW;
  const gableRise = bodyHeight - wallShoulderY;
  const roofPitchRad = Math.atan2(gableRise, halfW); // angle from horizontal
  // Where x = ±T/2 meets the roof slope:
  const yAtSpineSide = bodyHeight - (T * 0.5) * Math.tan(roofPitchRad);
  const apexHalfSlot = Math.max(T * 1.05, gableRise * 0.22);
  const yApexSlotBot = yAtSpineSide - apexHalfSlot;

  const apexRight = { x: T * 0.5, y: yAtSpineSide };
  const apexLeft = { x: -T * 0.5, y: yAtSpineSide };

  const roofSlopeEdgeLen = Math.hypot(
    apexRight.x - shoulderRight.x,
    apexRight.y - shoulderRight.y
  );
  const tabW_roof = roofSlopeEdgeLen * 0.38;

  // Build Front/Back Wall outer contour (CCW)
  const buildGableWallOuter = () => {
    const eBottom = buildTabbedEdge(
      lowerLeftBot,
      lowerRightBot,
      tabW_base,
      T,
      +1, // male tab downward
      addBumps,
      bumpRadius
    );
    const eRightLow = buildTabbedEdge(
      lowerRightBot,
      shoulderRight,
      tabW_side,
      T,
      -1, // female notch inward
      false,
      0
    );
    const eRightRoof = buildTabbedEdge(
      shoulderRight,
      apexRight,
      tabW_roof,
      T,
      +1, // male tab outward
      addBumps,
      bumpRadius
    );
    const eApexSlot = [
      apexRight,
      { x: T * 0.5, y: yApexSlotBot },
      { x: -T * 0.5, y: yApexSlotBot },
    ];
    const eLeftRoof = buildTabbedEdge(
      apexLeft,
      shoulderLeft,
      tabW_roof,
      T,
      +1,
      addBumps,
      bumpRadius
    );
    const eLeftLow = buildTabbedEdge(
      shoulderLeft,
      lowerLeftBot,
      tabW_side,
      T,
      -1,
      false,
      0
    );

    return ensureCCW(
      dedupeClosePoints([
        ...eBottom,
        ...eRightLow,
        ...eRightRoof,
        ...eApexSlot,
        ...eLeftRoof,
        ...eLeftLow,
      ])
    );
  };

  const wallOuter = buildGableWallOuter();
  const frontHole = buildEntranceShape(entranceStyle, 0, entranceY, entranceDia, true);

  // Entrance Frame (ring around entrance shape — radially scaled so concave shapes like heart/star never self-intersect)
  const frameInner = buildEntranceShape(entranceStyle, 0, 0, entranceDia, true);
  const frameOuter = buildEntranceShape(entranceStyle, 0, 0, entranceDia + T * 2.0, false);

  // Base Plate
  const baseMargin = Math.max(T * 1.35, bodyWidth * 0.09);
  const baseW = bottomWidth + 2 * baseMargin;
  const baseD = innerDepth + 2 * T + 2 * baseMargin;
  const baseOuter = buildBasePerimeter(baseStyle, baseW, baseD);
  const baseHoles = [
    rectHole(0, -wallSpanZ * 0.5, tabW_base, T, 0),
    rectHole(0, wallSpanZ * 0.5, tabW_base, T, 0),
  ];

  // Side Walls (x = [-innerDepth/2..+innerDepth/2], y = [-sideWallLen/2..+sideWallLen/2])
  const buildSideWall = () => {
    const hw = innerDepth * 0.5;
    const hh = sideWallLen * 0.5;
    const bl = { x: -hw, y: -hh };
    const br = { x: hw, y: -hh };
    const tr = { x: hw, y: hh };
    const tl = { x: -hw, y: hh };
    const rightEdge = buildTabbedEdge(br, tr, tabW_side, T, +1, addBumps, bumpRadius);
    const leftEdge = buildTabbedEdge(tl, bl, tabW_side, T, +1, addBumps, bumpRadius);
    return ensureCCW(dedupeClosePoints([bl, ...rightEdge, tr, ...leftEdge]));
  };
  const sideWallOuter = buildSideWall();

  // Roof Panels
  const eaveOverhang = roofExtension;
  const roofSlopeTotal = roofSlopeEdgeLen + eaveOverhang;
  const roofSlotY = -roofSlopeEdgeLen * 0.5;
  const rightRoofGeo = buildRoofPanelContours(
    roofStyle,
    modelDepth,
    roofSlopeTotal,
    wallSpanZ,
    roofSlotY,
    tabW_roof,
    T
  );
  const leftRoofGeo = buildRoofPanelContours(
    roofStyle,
    modelDepth,
    roofSlopeTotal,
    wallSpanZ,
    roofSlotY,
    tabW_roof,
    T
  );

  // Upper Ridge Hanger Spine
  const hangerHoleRadius = clamp(1.9 * scale, 1.4, Math.max(2.0, crestHeight * 0.32));
  const upperGeo = buildUpperHangerContours(
    upperStyle,
    modelDepth,
    crestHeight,
    apexHalfSlot,
    wallSpanZ,
    T,
    hangerHoleRadius
  );

  // Compute bounding boxes for 2D flat layout packing
  const getBBox = (pts) => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    });
    return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 };
  };

  // Orthonormal 3D basis vectors (xAxis, yAxis, zAxis with det = +1) for zero-error assembly
  const sinS = Math.sin(sideAngleRad);
  const cosS = Math.cos(sideAngleRad);
  const sinR = Math.sin(roofPitchRad);
  const cosR = Math.cos(roofPitchRad);

  const rightOuterMid = [(bottomWidth * 0.5 + shoulderHalfW) * 0.5, wallShoulderY * 0.5, 0];
  const rightSideZ = [cosS, -sinS, 0];
  const rightInnerOrigin = [
    rightOuterMid[0] - T * rightSideZ[0],
    rightOuterMid[1] - T * rightSideZ[1],
    0,
  ];

  const leftOuterMid = [-(bottomWidth * 0.5 + shoulderHalfW) * 0.5, wallShoulderY * 0.5, 0];
  const leftSideZ = [-cosS, -sinS, 0];
  const leftInnerOrigin = [
    leftOuterMid[0] - T * leftSideZ[0],
    leftOuterMid[1] - T * leftSideZ[1],
    0,
  ];

  const rawParts = [
    {
      id: "base",
      name: "Base Plate",
      outer: baseOuter,
      holes: baseHoles,
      assembled: {
        pos: [0, 0, 0],
        basis: [
          [1, 0, 0],
          [0, 0, 1],
          [0, -1, 0],
        ],
        explodeDir: [0, -1.1, 0],
      },
    },
    {
      id: "front_wall",
      name: "Front Wall",
      outer: wallOuter,
      holes: [frontHole],
      assembled: {
        pos: [0, 0, wallSpanZ * 0.5 - T * 0.5],
        basis: [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ],
        explodeDir: [0, 0, 1.25],
      },
    },
    {
      id: "back_wall",
      name: "Back Wall",
      outer: wallOuter,
      holes: [],
      assembled: {
        pos: [0, 0, -wallSpanZ * 0.5 - T * 0.5],
        basis: [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ],
        explodeDir: [0, 0, -1.25],
      },
    },
    {
      id: "entrance_frame",
      name: "Entrance Trim Ring",
      outer: frameOuter,
      holes: [frameInner],
      assembled: {
        pos: [0, entranceY, wallSpanZ * 0.5 + T * 0.5 + 0.04],
        basis: [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ],
        explodeDir: [0, 0, 2.05],
      },
    },
    {
      id: "right_side",
      name: "Right Side Wall",
      outer: sideWallOuter,
      holes: [],
      assembled: {
        pos: rightInnerOrigin,
        basis: [
          [0, 0, -1],
          [sinS, cosS, 0],
          rightSideZ,
        ],
        explodeDir: [1.15, 0, 0],
      },
    },
    {
      id: "left_side",
      name: "Left Side Wall",
      outer: sideWallOuter,
      holes: [],
      assembled: {
        pos: leftInnerOrigin,
        basis: [
          [0, 0, 1],
          [-sinS, cosS, 0],
          leftSideZ,
        ],
        explodeDir: [-1.15, 0, 0],
      },
    },
    {
      id: "right_roof",
      name: "Right Roof Panel",
      outer: rightRoofGeo.outer,
      holes: rightRoofGeo.holes,
      assembled: {
        pos: [apexRight.x, apexRight.y, 0],
        basis: [
          [0, 0, -1],
          [-cosR, sinR, 0],
          [sinR, cosR, 0],
        ],
        explodeDir: [0.95, 0.95, 0],
      },
    },
    {
      id: "left_roof",
      name: "Left Roof Panel",
      outer: leftRoofGeo.outer,
      holes: leftRoofGeo.holes,
      assembled: {
        pos: [apexLeft.x, apexLeft.y, 0],
        basis: [
          [0, 0, 1],
          [cosR, sinR, 0],
          [-sinR, cosR, 0],
        ],
        explodeDir: [-0.95, 0.95, 0],
      },
    },
    {
      id: "upper_hanger",
      name: "Upper Ridge Hanger",
      outer: upperGeo.outer,
      holes: upperGeo.holes,
      assembled: {
        pos: [-T * 0.5, yAtSpineSide, 0],
        basis: [
          [0, 0, -1],
          [0, 1, 0],
          [1, 0, 0],
        ],
        explodeDir: [0, 1.45, 0],
      },
    },
  ];

  // Unfolded Birdhouse Cross-Net 1:1 Layout (matches assembled geometry & immediately recognizable as a birdhouse!)
  const flatRotById = {
    base: 0,
    front_wall: 0,
    back_wall: Math.PI,
    entrance_frame: 0,
    left_side: Math.PI * 0.5,
    right_side: -Math.PI * 0.5,
    left_roof: -Math.PI * 0.5,
    right_roof: Math.PI * 0.5,
    upper_hanger: 0,
  };

  const rot2D = (pt, ang) => {
    if (!ang) return { x: pt.x, y: pt.y };
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return { x: pt.x * c - pt.y * s, y: pt.x * s + pt.y * c };
  };

  const gap = Math.max(4.5, T * 1.5);
  const rawById = Object.fromEntries(rawParts.map((p) => [p.id, p]));
  const rbb = Object.fromEntries(
    rawParts.map((p) => {
      const ang = flatRotById[p.id] || 0;
      return [p.id, getBBox(p.outer.map((pt) => rot2D(pt, ang)))];
    })
  );

  // Place Base Plate centered at (0,0), unfold Front/Back walls above/below, Side walls & Roofs left/right
  const netOrigins = {};
  netOrigins.base = { x: -rbb.base.cx, y: -rbb.base.cy };

  const baseHalfW = rbb.base.w * 0.5;
  const baseHalfH = rbb.base.h * 0.5;

  // Front Wall upright directly above Base Plate
  netOrigins.front_wall = {
    x: -rbb.front_wall.cx,
    y: baseHalfH + gap - rbb.front_wall.minY,
  };
  const fwCenterY = netOrigins.front_wall.y + rbb.front_wall.cy;

  // Back Wall mirrored upside-down directly below Base Plate
  netOrigins.back_wall = {
    x: -rbb.back_wall.cx,
    y: -baseHalfH - gap - rbb.back_wall.maxY,
  };

  // Left Side Wall & Left Roof Panel unfolding to the left
  netOrigins.left_side = {
    x: -baseHalfW - gap - rbb.left_side.maxX,
    y: -rbb.left_side.cy,
  };
  const lsMinX = netOrigins.left_side.x + rbb.left_side.minX;
  netOrigins.left_roof = {
    x: lsMinX - gap - rbb.left_roof.maxX,
    y: -rbb.left_roof.cy,
  };

  // Right Side Wall & Right Roof Panel unfolding to the right
  netOrigins.right_side = {
    x: baseHalfW + gap - rbb.right_side.minX,
    y: -rbb.right_side.cy,
  };
  const rsMaxX = netOrigins.right_side.x + rbb.right_side.maxX;
  netOrigins.right_roof = {
    x: rsMaxX + gap - rbb.right_roof.minX,
    y: -rbb.right_roof.cy,
  };

  // Entrance Trim Ring nestled upper-left of Front Wall (above Left Wing)
  const leftWingTopY = Math.max(baseHalfH, rbb.left_side.h * 0.5, rbb.left_roof.h * 0.5);
  netOrigins.entrance_frame = {
    x: -rbb.front_wall.w * 0.5 - gap - rbb.entrance_frame.maxX,
    y: Math.max(leftWingTopY + gap - rbb.entrance_frame.minY, fwCenterY - rbb.entrance_frame.cy),
  };

  // Upper Ridge Hanger nestled upper-right of Front Wall (above Right Wing)
  const rightWingTopY = Math.max(baseHalfH, rbb.right_side.h * 0.5, rbb.right_roof.h * 0.5);
  netOrigins.upper_hanger = {
    x: rbb.front_wall.w * 0.5 + gap - rbb.upper_hanger.minX,
    y: Math.max(rightWingTopY + gap - rbb.upper_hanger.minY, fwCenterY - rbb.upper_hanger.cy),
  };

  let netMinX = Infinity,
    netMinY = Infinity,
    netMaxX = -Infinity,
    netMaxY = -Infinity;
  rawParts.forEach((p) => {
    const b = rbb[p.id];
    const o = netOrigins[p.id];
    netMinX = Math.min(netMinX, o.x + b.minX);
    netMinY = Math.min(netMinY, o.y + b.minY);
    netMaxX = Math.max(netMaxX, o.x + b.maxX);
    netMaxY = Math.max(netMaxY, o.y + b.maxY);
  });

  const sheetPad = Math.max(6, T * 2.0);
  const shiftX = -netMinX + sheetPad;
  const shiftY = -netMinY + sheetPad;
  const sheetWidth = netMaxX - netMinX + sheetPad * 2;
  const sheetHeight = netMaxY - netMinY + sheetPad * 2;

  const parts = rawParts.map((part) => {
    const rotRad = flatRotById[part.id] || 0;
    const bb = rbb[part.id];
    const offsetX = netOrigins[part.id].x + shiftX;
    const offsetY = netOrigins[part.id].y + shiftY;
    return {
      ...part,
      flatRotRad: rotRad,
      bbox: bb,
      sheetOffset: { x: offsetX, y: offsetY },
      flatCenter: { x: offsetX + bb.cx, y: offsetY + bb.cy },
    };
  });
  const totalHeightMm = Number((yAtSpineSide + apexHalfSlot + crestHeight + T).toFixed(1));
  const totalWidthMm = Number(
    Math.max(
      baseW,
      shoulderHalfW * 2 + 2 * Math.cos(roofPitchRad) * eaveOverhang + 2 * Math.sin(roofPitchRad) * T
    ).toFixed(1)
  );
  const totalDepthMm = Number(Math.max(modelDepth, baseD).toFixed(1));

  // Compute exact 3D world-space anchor points for the 6 interactive on-model gizmos
  const partById = Object.fromEntries(rawParts.map((p) => [p.id, p]));
  const toWorldPt = (partId, lx, ly, lz) => {
    const p = partById[partId];
    const [ox, oy, oz] = p.assembled.pos;
    const [bx, by, bz] = p.assembled.basis;
    return [
      Number((ox + lx * bx[0] + ly * by[0] + lz * bz[0]).toFixed(3)),
      Number((oy + lx * bx[1] + ly * by[1] + lz * bz[1]).toFixed(3)),
      Number((oz + lx * bx[2] + ly * by[2] + lz * bz[2]).toFixed(3)),
    ];
  };

  const handles3D = [
    {
      id: "upper_slot_height",
      icon: "vertical",
      worldPos: toWorldPt(
        "left_roof",
        wallSpanZ * 0.24,
        -roofSlopeEdgeLen * 0.16,
        T + 0.4
      ),
    },
    {
      id: "model_depth",
      icon: "horizontal",
      worldPos: toWorldPt("left_roof", 0, roofSlotY * 1.04, T + 0.4),
    },
    {
      id: "body_width",
      icon: "horizontal",
      worldPos: toWorldPt(
        "front_wall",
        -(bottomWidth * 0.5 + shoulderHalfW) * 0.5 + T + Math.max(3.2, bottomWidth * 0.09),
        wallShoulderY * 0.45,
        T + 0.4
      ),
    },
    {
      id: "entrance",
      icon: "target",
      worldPos: toWorldPt("entrance_frame", 0, 0, T + 0.4),
    },
    {
      id: "side_angle",
      icon: "move",
      worldPos: toWorldPt(
        "front_wall",
        shoulderHalfW * 0.6,
        wallShoulderY * 0.96,
        T + 0.4
      ),
    },
    {
      id: "roof_extension",
      icon: "vertical",
      worldPos: toWorldPt(
        "right_roof",
        -wallSpanZ * 0.46,
        -roofSlopeTotal + Math.min(2.0, roofSlopeTotal * 0.08),
        T * 0.6
      ),
    },
  ];

  return {
    params: {
      unit,
      T,
      minSizeMm,
      modelSize,
      bodyWidth: Number(bodyWidth.toFixed(1)),
      bodyHeight: Number(bodyHeight.toFixed(1)),
      upperSlotHeight: Number(upperSlotHeight.toFixed(1)),
      modelDepth: Number(modelDepth.toFixed(1)),
      roofExtension: Number(roofExtension.toFixed(1)),
      crestHeight: Number(crestHeight.toFixed(1)),
      sideFlareRatio: Number((shoulderHalfW / (bodyWidth * 0.5)).toFixed(3)),
      sideHorizontal: Number(shoulderHalfW.toFixed(1)),
      wallShoulderY: Number(wallShoulderY.toFixed(1)),
      entranceDia: Number(entranceDia.toFixed(1)),
      entranceY: Number(entranceY.toFixed(1)),
      addBumps,
      bumpDiameter: Number(bumpDiameter.toFixed(2)),
      addKerf,
      kerfMm: Number(kerfMm.toFixed(3)),
      upperStyle,
      roofStyle,
      entranceStyle,
      baseStyle,
      totalHeightMm,
      totalWidthMm,
      totalDepthMm,
    },
    handles3D,
    parts,
    sheet: {
      width: Number(sheetWidth.toFixed(2)),
      height: Number(sheetHeight.toFixed(2)),
    },
  };
}

function rotateSheetPts(pts, rotRad) {
  if (!rotRad) return pts;
  const c = Math.cos(rotRad);
  const s = Math.sin(rotRad);
  return pts.map((p) => ({
    x: p.x * c - p.y * s,
    y: p.x * s + p.y * c,
  }));
}

function getExportedPartContours(part, addKerf, kerfMm) {
  const k = addKerf ? kerfMm : 0;
  const rot = part.flatRotRad || 0;
  // Outer contour is CCW (+k shifts outward); hole contours are CW (ensureCCW + (-k) then ensureCW shifts inward)
  const rawOuter = k ? ensureCCW(offsetPolygon(ensureCCW(part.outer), k)) : part.outer;
  const rawHoles = part.holes.map((h) => {
    if (!k) return h;
    return ensureCW(offsetPolygon(ensureCCW(h), -k));
  });
  return {
    outer: rotateSheetPts(rawOuter, rot),
    holes: rawHoles.map((h) => rotateSheetPts(h, rot)),
  };
}

function ptsToSvgPath(pts, ox, oy, sheetH) {
  if (!pts.length) return "";
  // Flip Y into top-down SVG coordinates so orientation matches 2D view cleanly
  return (
    pts
      .map((p, idx) => {
        const sx = (p.x + ox).toFixed(4);
        const sy = (sheetH - (p.y + oy)).toFixed(4);
        return `${idx === 0 ? "M" : "L"}${sx} ${sy}`;
      })
      .join(" ") + " Z"
  );
}

/**
 * Generates 1:1 millimeter SVG cutting plan in unfolded Birdhouse Cross-Net layout.
 * Uses explicit inline stroke/fill attributes (zero CSS <style> dependency) and high-contrast
 * LightBurn layer colors visible on both dark browser tabs and white CAD workspaces:
 * - C01 (#0066FF Blue): Interior slots & entrance holes (cut first)
 * - C02 (#FF0000 Red): Outer part perimeters (cut second)
 */
export function generateBirdhouseSvg(calcResult) {
  const { params, parts, sheet } = calcResult;
  const w = sheet.width.toFixed(3);
  const h = sheet.height.toFixed(3);

  const innerHolePaths = [];
  const outerCutPaths = [];

  parts.forEach((part) => {
    const { outer, holes } = getExportedPartContours(part, params.addKerf, params.kerfMm);
    const ox = part.sheetOffset.x;
    const oy = part.sheetOffset.y;

    holes.forEach((hole) => {
      innerHolePaths.push(
        `    <!-- ${part.name} (Inner Cut) -->\n    <path fill="none" stroke="#0066FF" stroke-width="0.2" d="${ptsToSvgPath(
          hole,
          ox,
          oy,
          sheet.height
        )}" />`
      );
    });

    outerCutPaths.push(
      `    <!-- ${part.name} (Outer Perimeter) -->\n    <path fill="none" stroke="#FF0000" stroke-width="0.22" d="${ptsToSvgPath(
        outer,
        ox,
        oy,
        sheet.height
      )}" />`
    );
  });

  const bumpNote = params.addBumps ? `${params.bumpDiameter.toFixed(3)} mm` : "off";
  const kerfNote = params.addKerf ? `${params.kerfMm.toFixed(3)} mm` : "off";

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" shape-rendering="geometricPrecision">
  <!-- 0Machine Parametric 3D Birdhouse Ornament Cutting Plan -->
  <!-- Material: ${params.T.toFixed(2)} mm | Size: ${params.totalHeightMm}x${params.totalWidthMm}x${params.totalDepthMm} mm | Bumps: ${bumpNote} | Kerf: ${kerfNote} -->
  <metadata>
    <generator>0Machine Laser OS (https://0machine.com/tools/birdhouse-generator)</generator>
  </metadata>
  <g id="INNER_CUTS_01" inkscape:label="C01 - Inner Slots and Holes" fill="none" stroke="#0066FF" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round">
${innerHolePaths.join("\n")}
  </g>
  <g id="OUTER_CUTS_02" inkscape:label="C02 - Outer Cut Perimeters" fill="none" stroke="#FF0000" stroke-width="0.22" stroke-linecap="round" stroke-linejoin="round">
${outerCutPaths.join("\n")}
  </g>
</svg>`;
}

/**
 * Generates Universal AutoCAD R12 (AC1009) ASCII DXF ($INSUNITS = 4 mm).
 * Layer HOLES (ACI 1 Red) + Layer OUTER_CUT (ACI 7 Black/White) with closed POLYLINEs.
 */
export function generateBirdhouseDxf(calcResult) {
  const { params, parts } = calcResult;
  const lines = [
    "0", "SECTION",
    "2", "HEADER",
    "9", "$ACADVER", "1", "AC1009",
    "9", "$INSUNITS", "70", "4",
    "0", "ENDSEC",
    "0", "SECTION",
    "2", "TABLES",
    "0", "TABLE",
    "2", "LAYER",
    "70", "2",
    "0", "LAYER", "2", "HOLES", "70", "0", "62", "1", "6", "CONTINUOUS",
    "0", "LAYER", "2", "OUTER_CUT", "70", "0", "62", "7", "6", "CONTINUOUS",
    "0", "ENDTAB",
    "0", "ENDSEC",
    "0", "SECTION",
    "2", "ENTITIES",
  ];

  const emitClosedPolyline = (pts, ox, oy, layer, colorCode) => {
    if (!pts || pts.length < 3) return;
    lines.push("0", "POLYLINE", "8", layer, "62", String(colorCode), "66", "1", "70", "1");
    pts.forEach((p) => {
      lines.push(
        "0", "VERTEX",
        "8", layer,
        "10", (p.x + ox).toFixed(4),
        "20", (p.y + oy).toFixed(4),
        "30", "0.0"
      );
    });
    lines.push("0", "SEQEND", "8", layer);
  };

  parts.forEach((part) => {
    const { outer, holes } = getExportedPartContours(part, params.addKerf, params.kerfMm);
    const ox = part.sheetOffset.x;
    const oy = part.sheetOffset.y;
    holes.forEach((hole) => emitClosedPolyline(hole, ox, oy, "HOLES", 1));
    emitClosedPolyline(outer, ox, oy, "OUTER_CUT", 7);
  });

  lines.push("0", "ENDSEC", "0", "EOF");
  return lines.join("\n");
}
