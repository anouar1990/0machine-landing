/**
 * SnapCut 3D — Universal 10mm Parametric Modular Laser-Cut Parts Engine
 * Pure isomorphic ES module (runs in both browser and Node server).
 *
 * Every polygon guarantees:
 * - Closed non-self-intersecting `outer` contour (CCW order)
 * - Every `hole` lies strictly inside `outer` with safe margin across T=1.5..12mm
 * - Edge notches are indented monotonically into `outer`
 */

export const SNAPCUT_GRID_PITCH = 10; // mm standard modular grid

export const DEFAULT_SETTINGS = Object.freeze({
  thickness: 3,
  kerf: 0.15,
  sheetWidth: 600,
  sheetHeight: 400,
  partSpacing: 4,
  sheetMargin: 8,
  includeLabels: true,
});

export function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function clampSnapCutSettings(raw = {}) {
  return {
    thickness: Number(clampNum(raw.thickness, 1.5, 12, DEFAULT_SETTINGS.thickness).toFixed(2)),
    kerf: Number(clampNum(raw.kerf, 0, 0.6, DEFAULT_SETTINGS.kerf).toFixed(3)),
    sheetWidth: Math.round(clampNum(raw.sheetWidth, 150, 2500, DEFAULT_SETTINGS.sheetWidth)),
    sheetHeight: Math.round(clampNum(raw.sheetHeight, 150, 2500, DEFAULT_SETTINGS.sheetHeight)),
    partSpacing: Number(clampNum(raw.partSpacing, 2, 25, DEFAULT_SETTINGS.partSpacing).toFixed(1)),
    sheetMargin: Number(clampNum(raw.sheetMargin, 4, 30, DEFAULT_SETTINGS.sheetMargin).toFixed(1)),
    includeLabels: raw.includeLabels !== false,
  };
}

export function getEffectiveSlotWidth(thickness, kerf = 0.15) {
  return Math.max(0.5, Number((thickness - kerf).toFixed(3)));
}

export function roundPt(x, y) {
  return {
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
  };
}

export function rectPoints(cx, cy, w, h) {
  const hw = w / 2;
  const hh = h / 2;
  return [
    roundPt(cx - hw, cy - hh),
    roundPt(cx + hw, cy - hh),
    roundPt(cx + hw, cy + hh),
    roundPt(cx - hw, cy + hh),
  ];
}

export function circlePoints(cx, cy, r, segs = 20) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push(roundPt(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return pts;
}

function slotRect(cx, cy, w, h, maxW, maxH) {
  const safeW = Math.min(Math.max(1, w), Math.max(1, maxW));
  const safeH = Math.min(Math.max(1, h), Math.max(1, maxH));
  return rectPoints(cx, cy, safeW, safeH);
}

/**
 * Generates a chamfered rectangle centered at (0, 0) with optional strictly
 * monotonic edge notches on top/bottom/left/right.
 */
function roundedRectWithNotches({
  w,
  h,
  chamfer = 2,
  topNotches = [],
  bottomNotches = [],
  leftNotches = [],
  rightNotches = [],
  notchWidth = 3,
  notchDepth = 4,
}) {
  const hw = w / 2;
  const hh = h / 2;
  const c = Math.max(0, Math.min(chamfer, hw * 0.25, hh * 0.25));
  const nw = Math.min(notchWidth, w * 0.3);
  const nd = Math.min(notchDepth, h * 0.32, w * 0.32);

  const safeTop = topNotches
    .filter((x) => Math.abs(x) + nw / 2 < hw - c - 1.5)
    .sort((a, b) => a - b);
  const safeBot = bottomNotches
    .filter((x) => Math.abs(x) + nw / 2 < hw - c - 1.5)
    .sort((a, b) => b - a);
  const safeRight = rightNotches
    .filter((y) => Math.abs(y) + nw / 2 < hh - c - 1.5)
    .sort((a, b) => a - b);
  const safeLeft = leftNotches
    .filter((y) => Math.abs(y) + nw / 2 < hh - c - 1.5)
    .sort((a, b) => b - a);

  const pts = [];
  // Bottom edge (left -> right)
  pts.push(roundPt(-hw + c, -hh));
  const botAsc = [...safeBot].sort((a, b) => a - b);
  for (const nx of botAsc) {
    pts.push(roundPt(nx - nw / 2, -hh));
    pts.push(roundPt(nx - nw / 2, -hh + nd));
    pts.push(roundPt(nx + nw / 2, -hh + nd));
    pts.push(roundPt(nx + nw / 2, -hh));
  }
  pts.push(roundPt(hw - c, -hh));

  // Right edge (bottom -> top)
  pts.push(roundPt(hw, -hh + c));
  for (const ny of safeRight) {
    pts.push(roundPt(hw, ny - nw / 2));
    pts.push(roundPt(hw - nd, ny - nw / 2));
    pts.push(roundPt(hw - nd, ny + nw / 2));
    pts.push(roundPt(hw, ny + nw / 2));
  }
  pts.push(roundPt(hw, hh - c));

  // Top edge (right -> left)
  pts.push(roundPt(hw - c, hh));
  const topDesc = [...safeTop].sort((a, b) => b - a);
  for (const nx of topDesc) {
    pts.push(roundPt(nx + nw / 2, hh));
    pts.push(roundPt(nx + nw / 2, hh - nd));
    pts.push(roundPt(nx - nw / 2, hh - nd));
    pts.push(roundPt(nx - nw / 2, hh));
  }
  pts.push(roundPt(-hw + c, hh));

  // Left edge (top -> bottom)
  pts.push(roundPt(-hw, hh - c));
  for (const ny of safeLeft) {
    pts.push(roundPt(-hw, ny + nw / 2));
    pts.push(roundPt(-hw + nd, ny + nw / 2));
    pts.push(roundPt(-hw + nd, ny - nw / 2));
    pts.push(roundPt(-hw, ny - nw / 2));
  }
  pts.push(roundPt(-hw, -hh + c));

  return pts;
}

/**
 * Generates a rounded stadium/capsule beam with evenly spaced 10mm holes.
 */
function makeBeam(holeCount, settings, opts = {}) {
  const S = getEffectiveSlotWidth(settings.thickness, settings.kerf);
  const w = holeCount * SNAPCUT_GRID_PITCH;
  const h = opts.height || 14;
  const r = h / 2;
  const straightHalf = Math.max(2, w / 2 - r);
  const arcSegs = 8;
  const outer = [];

  for (let i = 0; i <= arcSegs; i++) {
    const a = -Math.PI / 2 + (i / arcSegs) * Math.PI;
    outer.push(roundPt(straightHalf + Math.cos(a) * r, Math.sin(a) * r));
  }
  for (let i = 0; i <= arcSegs; i++) {
    const a = Math.PI / 2 + (i / arcSegs) * Math.PI;
    outer.push(roundPt(-straightHalf + Math.cos(a) * r, Math.sin(a) * r));
  }

  const holes = [];
  const snapPoints = [];
  const pinR = Math.min(2.6, Math.max(1.8, r - 2.6));
  const startX = -((holeCount - 1) * SNAPCUT_GRID_PITCH) / 2;
  for (let i = 0; i < holeCount; i++) {
    const cx = startX + i * SNAPCUT_GRID_PITCH;
    if (opts.slottedCenter && i === Math.floor(holeCount / 2)) {
      holes.push(slotRect(cx, 0, S, Math.min(8, h - 4), w - 6, h - 4));
    } else if (opts.alternateSlots && i % 2 === 1 && i < holeCount - 1) {
      holes.push(slotRect(cx, 0, Math.min(S, 5.2), Math.min(6, h - 4.5), w - 6, h - 4));
    } else {
      holes.push(circlePoints(cx, 0, pinR, 14));
    }
    snapPoints.push({ x: Number(cx.toFixed(2)), y: 0, z: 0, label: `H${i + 1}` });
  }

  return { outer, holes, snapPoints };
}

function makeArchBeam(holeCount, archHeight, settings) {
  const w = holeCount * SNAPCUT_GRID_PITCH;
  const thicknessBand = 12;
  const hw = w / 2;
  const segs = 14;
  const outer = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = -hw + t * w;
    const curve = Math.sin(t * Math.PI) * archHeight;
    outer.push(roundPt(x, -thicknessBand / 2 + curve));
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const x = -hw + t * w;
    const curve = Math.sin(t * Math.PI) * archHeight;
    outer.push(roundPt(x, thicknessBand / 2 + curve));
  }

  const holes = [];
  const snapPoints = [];
  const safeCount = Math.max(3, holeCount - 1);
  for (let i = 0; i < safeCount; i++) {
    const t = (i + 0.5) / safeCount;
    const x = -hw + t * w;
    const curve = Math.sin(t * Math.PI) * archHeight;
    holes.push(circlePoints(x, curve, 2.2, 12));
    snapPoints.push({ x: Number(x.toFixed(2)), y: Number(curve.toFixed(2)), z: 0, label: `A${i + 1}` });
  }

  // Slight clearance marker for kerf awareness
  void getEffectiveSlotWidth(settings.thickness, settings.kerf);
  return { outer, holes, snapPoints };
}

function makePlate(cols, rows, settings, opts = {}) {
  const S = getEffectiveSlotWidth(settings.thickness, settings.kerf);
  const w = cols * SNAPCUT_GRID_PITCH;
  const h = rows * SNAPCUT_GRID_PITCH;
  const slotLen = Math.min(8, Math.max(5, Math.min(w, h) * 0.22));
  const useNotches = opts.notched !== false;
  const outer = roundedRectWithNotches({
    w,
    h,
    chamfer: 2.5,
    topNotches: useNotches ? [0] : [],
    bottomNotches: useNotches ? [0] : [],
    leftNotches: [],
    rightNotches: [],
    notchWidth: S,
    notchDepth: Math.min(5, h * 0.16),
  });

  const holes = [];
  const snapPoints = [
    { x: 0, y: 0, z: 0, label: "Center" },
    { x: -w / 2 + 10, y: 0, z: 0, label: "Left" },
    { x: w / 2 - 10, y: 0, z: 0, label: "Right" },
  ];

  // Symmetrical corner mount holes inside perimeter
  const cornerX = Math.max(6, w / 2 - 8);
  const cornerY = Math.max(6, h / 2 - 8);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      holes.push(circlePoints(sx * cornerX, sy * cornerY, 2.1, 12));
    }
  }

  // Optional center ventilation / lightening slots
  if (opts.centerSlots && w >= 50) {
    const offsets = w >= 80 ? [-20, 0, 20] : [-12, 12];
    for (const ox of offsets) {
      holes.push(slotRect(ox, 0, Math.min(S, 5), slotLen, w - 12, h - 12));
    }
  }

  if (opts.crossSlot) {
    holes.push(slotRect(0, 0, slotLen * 1.4, Math.min(S, 6), w - 12, h - 12));
  }

  return { outer, holes, snapPoints };
}

function makeWheel(diameter, spokeCount, settings) {
  const S = getEffectiveSlotWidth(settings.thickness, settings.kerf);
  const r = diameter / 2;
  const outer = circlePoints(0, 0, r, diameter >= 40 ? 32 : 26);
  const holes = [];

  // Central axle bore sized cleanly for axle-strip press-fit or pin
  const boreR = Math.min(r * 0.24, Math.max(2.6, S * 0.85));
  holes.push(circlePoints(0, 0, boreR, 16));

  if (spokeCount > 0 && r >= 15) {
    const innerR = boreR + 2.8;
    const outerR = r - 3.6;
    if (outerR - innerR >= 3.2) {
      const gapAngle = 0.24;
      const step = (Math.PI * 2) / spokeCount;
      for (let i = 0; i < spokeCount; i++) {
        const a0 = i * step + gapAngle;
        const a1 = (i + 1) * step - gapAngle;
        if (a1 <= a0 + 0.08) continue;
        const segPts = [];
        for (let k = 0; k <= 4; k++) {
          const a = a0 + (k / 4) * (a1 - a0);
          segPts.push(roundPt(Math.cos(a) * outerR, Math.sin(a) * outerR));
        }
        for (let k = 4; k >= 0; k--) {
          const a = a0 + (k / 4) * (a1 - a0);
          segPts.push(roundPt(Math.cos(a) * innerR, Math.sin(a) * innerR));
        }
        holes.push(segPts);
      }
    }
  }

  return {
    outer,
    holes,
    snapPoints: [{ x: 0, y: 0, z: 0, label: "Axle Hub" }],
  };
}

function makeGear(teeth, moduleMm, settings) {
  const S = getEffectiveSlotWidth(settings.thickness, settings.kerf);
  const pitchR = (teeth * moduleMm) / 2;
  const outerR = pitchR + moduleMm * 0.9;
  const rootR = Math.max(6, pitchR - moduleMm * 1.1);
  const outer = [];

  for (let i = 0; i < teeth; i++) {
    const base = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    outer.push(roundPt(Math.cos(base + step * 0.08) * rootR, Math.sin(base + step * 0.08) * rootR));
    outer.push(roundPt(Math.cos(base + step * 0.22) * outerR, Math.sin(base + step * 0.22) * outerR));
    outer.push(roundPt(Math.cos(base + step * 0.48) * outerR, Math.sin(base + step * 0.48) * outerR));
    outer.push(roundPt(Math.cos(base + step * 0.62) * rootR, Math.sin(base + step * 0.62) * rootR));
  }

  const holes = [];
  const boreR = Math.min(rootR - 3, Math.max(2.6, S * 0.85));
  holes.push(circlePoints(0, 0, boreR, 16));

  if (rootR >= 14) {
    const holeRingR = (boreR + rootR) / 2;
    const holeR = Math.max(1.8, (rootR - boreR) * 0.28);
    if (holeRingR - holeR > boreR + 1.8 && holeRingR + holeR < rootR - 1.8) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        holes.push(circlePoints(Math.cos(a) * holeRingR, Math.sin(a) * holeRingR, holeR, 12));
      }
    }
  }

  return {
    outer,
    holes,
    snapPoints: [{ x: 0, y: 0, z: 0, label: "Gear Hub" }],
  };
}

function makePropeller(blades, radius, settings) {
  const S = getEffectiveSlotWidth(settings.thickness, settings.kerf);
  const hubR = 7.5;
  const outer = [];
  const step = (Math.PI * 2) / blades;

  for (let i = 0; i < blades; i++) {
    const a = i * step;
    const perp = a + Math.PI / 2;
    const nextA = (i + 1) * step;
    const rootAngle = a + step * 0.5;
    const bx = Math.cos(a);
    const by = Math.sin(a);
    const px = Math.cos(perp);
    const py = Math.sin(perp);

    outer.push(roundPt(bx * hubR - px * 3.8, by * hubR - py * 3.8));
    outer.push(roundPt(bx * (radius * 0.58) - px * 6.2, by * (radius * 0.58) - py * 6.2));
    outer.push(roundPt(bx * radius - px * 3.2, by * radius - py * 3.2));
    outer.push(roundPt(bx * (radius + 2.2), by * (radius + 2.2)));
    outer.push(roundPt(bx * radius + px * 3.2, by * radius + py * 3.2));
    outer.push(roundPt(bx * (radius * 0.58) + px * 6.2, by * (radius * 0.58) + py * 6.2));
    outer.push(roundPt(bx * hubR + px * 3.8, by * hubR + py * 3.8));

    if (blades === 2) {
      outer.push(roundPt(Math.cos(a + step * 0.5) * hubR, Math.sin(a + step * 0.5) * hubR));
    } else {
      const midA = (rootAngle + nextA) / 2 - step * 0.25;
      outer.push(roundPt(Math.cos(midA) * hubR, Math.sin(midA) * hubR));
    }
  }

  const boreR = Math.min(3.5, Math.max(2.2, S * 0.78));
  return {
    outer,
    holes: [circlePoints(0, 0, boreR, 14)],
    snapPoints: [{ x: 0, y: 0, z: 0, label: "Spinner Hub" }],
  };
}

function makeConnector(type, settings) {
  const S = getEffectiveSlotWidth(settings.thickness, settings.kerf);
  const arm = 13;
  const bar = 10;
  const slotLen = Math.min(8, Math.max(5, arm - 4));
  const safeS = Math.min(S, bar - 3.6);

  if (type === "L") {
    const outer = [
      roundPt(-arm, -arm),
      roundPt(arm, -arm),
      roundPt(arm, -arm + bar),
      roundPt(-arm + bar, -arm + bar),
      roundPt(-arm + bar, arm),
      roundPt(-arm, arm),
    ];
    return {
      outer,
      holes: [
        circlePoints(-arm + bar / 2, -arm + bar / 2, 2.0, 12),
        slotRect(arm - 5.5, -arm + bar / 2, slotLen * 0.65, safeS, 8, bar - 3),
        slotRect(-arm + bar / 2, arm - 5.5, safeS, slotLen * 0.65, bar - 3, 8),
      ],
      snapPoints: [
        { x: 0, y: 0, z: 0, label: "Corner" },
        { x: arm - 5.5, y: -arm + bar / 2, z: 0, label: "Arm X" },
        { x: -arm + bar / 2, y: arm - 5.5, z: 0, label: "Arm Y" },
      ],
    };
  }

  if (type === "T") {
    const outer = [
      roundPt(-arm, -bar / 2),
      roundPt(arm, -bar / 2),
      roundPt(arm, bar / 2),
      roundPt(bar / 2, bar / 2),
      roundPt(bar / 2, arm),
      roundPt(-bar / 2, arm),
      roundPt(-bar / 2, bar / 2),
      roundPt(-arm, bar / 2),
    ];
    return {
      outer,
      holes: [
        circlePoints(-arm + 4.5, 0, 1.9, 12),
        circlePoints(arm - 4.5, 0, 1.9, 12),
        circlePoints(0, arm - 4.5, 1.9, 12),
      ],
      snapPoints: [
        { x: 0, y: 0, z: 0, label: "Hub" },
        { x: -arm + 4.5, y: 0, z: 0, label: "Left" },
        { x: arm - 4.5, y: 0, z: 0, label: "Right" },
        { x: 0, y: arm - 4.5, z: 0, label: "Top" },
      ],
    };
  }

  if (type === "X") {
    const outer = [
      roundPt(-bar / 2, -arm),
      roundPt(bar / 2, -arm),
      roundPt(bar / 2, -bar / 2),
      roundPt(arm, -bar / 2),
      roundPt(arm, bar / 2),
      roundPt(bar / 2, bar / 2),
      roundPt(bar / 2, arm),
      roundPt(-bar / 2, arm),
      roundPt(-bar / 2, bar / 2),
      roundPt(-arm, bar / 2),
      roundPt(-arm, -bar / 2),
      roundPt(-bar / 2, -bar / 2),
    ];
    return {
      outer,
      holes: [
        circlePoints(0, 0, Math.min(2.4, safeS * 0.75), 14),
        circlePoints(-arm + 4.2, 0, 1.8, 10),
        circlePoints(arm - 4.2, 0, 1.8, 10),
        circlePoints(0, -arm + 4.2, 1.8, 10),
        circlePoints(0, arm - 4.2, 1.8, 10),
      ],
      snapPoints: [{ x: 0, y: 0, z: 0, label: "Center" }],
    };
  }

  // 45° gusset bracket
  const outer = [
    roundPt(-16, -12),
    roundPt(16, -12),
    roundPt(16, -2),
    roundPt(4, 14),
    roundPt(-6, 14),
    roundPt(-16, -2),
  ];
  return {
    outer,
    holes: [
      circlePoints(-9, -6, 2.0, 12),
      circlePoints(9, -6, 2.0, 12),
      circlePoints(-1, 6, 2.0, 12),
    ],
    snapPoints: [{ x: 0, y: 0, z: 0, label: "Center" }],
  };
}

export const SNAPCUT_CATEGORIES = Object.freeze([
  { id: "all", label: "All Parts" },
  { id: "beams", label: "Beams" },
  { id: "panels", label: "Panels" },
  { id: "vehicles", label: "Car & Plane" },
  { id: "marine", label: "Ship & Hull" },
  { id: "motion", label: "Wheels & Gears" },
  { id: "connectors", label: "Joints & Pins" },
]);

/**
 * 52 Universal Modular Parametric Parts (10mm pitch)
 */
export const SNAPCUT_PARTS = [
  // ── 1. Beams (10) ──────────────────────────────────────────────────────────
  {
    id: "beam-3",
    name: "Beam 30mm (3-Hole)",
    category: "beams",
    tags: ["universal", "car", "plane", "ship"],
    defaultRot: [0, 0, 0],
    description: "Short 3-hole structural bar on 10mm pitch.",
    generate: (s) => makeBeam(3, s),
  },
  {
    id: "beam-5",
    name: "Beam 50mm (5-Hole)",
    category: "beams",
    tags: ["universal", "caddy", "car"],
    defaultRot: [0, 0, 0],
    description: "Compact 5-hole bar for crossbars and caddy handles.",
    generate: (s) => makeBeam(5, s),
  },
  {
    id: "beam-7",
    name: "Beam 70mm (7-Hole)",
    category: "beams",
    tags: ["universal", "car", "plane"],
    defaultRot: [0, 0, 0],
    description: "Mid-length 7-hole frame rail with pin bores.",
    generate: (s) => makeBeam(7, s),
  },
  {
    id: "beam-9",
    name: "Beam 90mm (9-Hole)",
    category: "beams",
    tags: ["universal", "ship", "mast"],
    defaultRot: [0, 0, 0],
    description: "Tall 9-hole spar ideal for boat masts or chassis rails.",
    generate: (s) => makeBeam(9, s),
  },
  {
    id: "beam-12",
    name: "Beam 120mm (12-Hole)",
    category: "beams",
    tags: ["universal", "plane", "car"],
    defaultRot: [0, 0, 0],
    description: "Long 12-hole fuselage boom or truck rail.",
    generate: (s) => makeBeam(12, s),
  },
  {
    id: "cross-beam-5",
    name: "Slotted Crossbar 50mm",
    category: "beams",
    tags: ["universal", "car", "ship"],
    defaultRot: [0, 90, 0],
    description: "5-hole crossbar with center interlocking slot.",
    generate: (s) => makeBeam(5, s, { height: 14, slottedCenter: true }),
  },
  {
    id: "cross-beam-7",
    name: "Slotted Crossbar 70mm",
    category: "beams",
    tags: ["universal", "car", "caddy"],
    defaultRot: [0, 90, 0],
    description: "Wide 7-hole brace with center press-fit slot.",
    generate: (s) => makeBeam(7, s, { height: 14, slottedCenter: true }),
  },
  {
    id: "arch-beam-6",
    name: "Arch Strut 60mm",
    category: "beams",
    tags: ["car", "plane", "decor"],
    defaultRot: [0, 0, 0],
    description: "Curved roof or roll-cage arch span.",
    generate: (s) => makeArchBeam(6, 12, s),
  },
  {
    id: "arch-beam-9",
    name: "Arch Strut 90mm",
    category: "beams",
    tags: ["ship", "bridge", "car"],
    defaultRot: [0, 0, 0],
    description: "Long sweeping arch for canopies and hulls.",
    generate: (s) => makeArchBeam(9, 18, s),
  },
  {
    id: "angle-strut-5",
    name: "Multi-Slot Rail 50mm",
    category: "beams",
    tags: ["universal", "joints"],
    defaultRot: [0, 0, 0],
    description: "Alternating pin bores and press-fit slots.",
    generate: (s) => makeBeam(5, s, { height: 15, alternateSlots: true }),
  },

  // ── 2. Panels (10) ─────────────────────────────────────────────────────────
  {
    id: "plate-4x4",
    name: "Plate 40×40mm",
    category: "panels",
    tags: ["universal", "caddy"],
    defaultRot: [90, 0, 0],
    description: "Square 4×4 grid base plate with corner holes.",
    generate: (s) => makePlate(4, 4, s),
  },
  {
    id: "plate-6x4",
    name: "Deck Plate 60×40mm",
    category: "panels",
    tags: ["universal", "ship", "caddy"],
    defaultRot: [90, 0, 0],
    description: "Notched 6×4 deck or platform plate.",
    generate: (s) => makePlate(6, 4, s, { crossSlot: true }),
  },
  {
    id: "plate-8x4",
    name: "Chassis Plate 80×40mm",
    category: "panels",
    tags: ["universal", "car", "caddy"],
    defaultRot: [90, 0, 0],
    description: "Universal 8×4 floor for cars and desk caddies.",
    generate: (s) => makePlate(8, 4, s, { centerSlots: true }),
  },
  {
    id: "plate-10x5",
    name: "Platform 100×50mm",
    category: "panels",
    tags: ["universal", "truck", "caddy"],
    defaultRot: [90, 0, 0],
    description: "Large 10×5 flatbed or organizer tray floor.",
    generate: (s) => makePlate(10, 5, s, { centerSlots: true }),
  },
  {
    id: "plate-6x6",
    name: "Bulkhead Plate 60×60mm",
    category: "panels",
    tags: ["universal", "box"],
    defaultRot: [90, 0, 0],
    description: "Square 6×6 utility panel with center cross-slot.",
    generate: (s) => makePlate(6, 6, s, { crossSlot: true }),
  },
  {
    id: "side-panel-8x3",
    name: "Side Wall 80×30mm",
    category: "panels",
    tags: ["caddy", "car", "ship"],
    defaultRot: [0, 0, 0],
    description: "Low-profile side wall with edge lock notches.",
    generate: (s) => makePlate(8, 3, s),
  },
  {
    id: "side-panel-10x4",
    name: "Tall Wall 100×40mm",
    category: "panels",
    tags: ["caddy", "box"],
    defaultRot: [0, 0, 0],
    description: "Rear organizer wall with ventilation slots.",
    generate: (s) => makePlate(10, 4, s, { centerSlots: true }),
  },
  {
    id: "divider-4x3",
    name: "Divider 40×30mm",
    category: "panels",
    tags: ["caddy", "universal"],
    defaultRot: [0, 90, 0],
    description: "Compact internal divider or tray end-cap.",
    generate: (s) => makePlate(4, 3, s, { notched: true }),
  },
  {
    id: "divider-6x3",
    name: "Divider 60×30mm",
    category: "panels",
    tags: ["caddy", "box"],
    defaultRot: [0, 90, 0],
    description: "Medium partition panel with edge notches.",
    generate: (s) => makePlate(6, 3, s, { notched: true }),
  },
  {
    id: "trapezoid-panel-6x4",
    name: "Cab Fairing 60×40mm",
    category: "panels",
    tags: ["car", "truck", "plane"],
    defaultRot: [0, 0, 0],
    description: "Tapered trapezoid panel for cabins or ramps.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-30, -20),
          roundPt(30, -20),
          roundPt(18, 20),
          roundPt(-22, 20),
        ],
        holes: [
          circlePoints(-18, -10, 2.2, 12),
          circlePoints(18, -10, 2.2, 12),
          slotRect(0, 6, 14, Math.min(S, 5), 24, 14),
        ],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Center" }],
      };
    },
  },

  // ── 3. Car & Plane (10) ────────────────────────────────────────────────────
  {
    id: "car-side-12",
    name: "Race Car Side Rail",
    category: "vehicles",
    tags: ["car", "shared"],
    defaultRot: [0, 0, 0],
    description: "Aerodynamic 120mm side profile with axle bores.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      const outer = [
        roundPt(-60, -10),
        roundPt(58, -10),
        roundPt(60, -2),
        roundPt(42, 8),
        roundPt(14, 10),
        roundPt(-2, 18),
        roundPt(-28, 18),
        roundPt(-46, 12),
        roundPt(-58, 16),
        roundPt(-60, 12),
      ];
      const boreR = Math.min(3.4, Math.max(2.6, S * 0.85));
      return {
        outer,
        holes: [
          circlePoints(-34, -2, boreR, 16),
          circlePoints(34, -2, boreR, 16),
          slotRect(0, -1, 16, Math.min(S, 4.5), 40, 10),
        ],
        snapPoints: [
          { x: -34, y: -2, z: 0, label: "Rear Axle" },
          { x: 34, y: -2, z: 0, label: "Front Axle" },
          { x: 0, y: -1, z: 0, label: "Deck Slot" },
        ],
      };
    },
  },
  {
    id: "car-nose-4",
    name: "Front Nose Cone",
    category: "vehicles",
    tags: ["car"],
    defaultRot: [0, 90, 0],
    description: "Slotted front bumper and splitter module.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: roundedRectWithNotches({
          w: 44,
          h: 20,
          chamfer: 4,
          topNotches: [-10, 10],
          notchWidth: S,
          notchDepth: 4,
        }),
        holes: [
          circlePoints(-10, -2, 2.2, 12),
          circlePoints(10, -2, 2.2, 12),
        ],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Front" }],
      };
    },
  },
  {
    id: "car-spoiler-6",
    name: "Rear Aero Wing",
    category: "vehicles",
    tags: ["car", "plane"],
    defaultRot: [90, 90, 0],
    description: "Wide 60mm downforce spoiler with side slots.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: roundedRectWithNotches({
          w: 60,
          h: 20,
          chamfer: 3,
          bottomNotches: [-20, 20],
          notchWidth: S,
          notchDepth: 4,
        }),
        holes: [slotRect(0, 2, 22, Math.min(S, 4), 30, 8)],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Wing Center" }],
      };
    },
  },
  {
    id: "wing-straight-14",
    name: "Biplane Wing 140mm",
    category: "vehicles",
    tags: ["plane"],
    defaultRot: [90, 90, 0],
    description: "Straight 140×28mm airfoil wing with strut bores.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: roundedRectWithNotches({
          w: 140,
          h: 28,
          chamfer: 8,
          topNotches: [-12, 12],
          notchWidth: S,
          notchDepth: 4.5,
        }),
        holes: [
          circlePoints(-40, 0, 2.2, 12),
          circlePoints(40, 0, 2.2, 12),
          slotRect(0, -1, Math.min(S, 5), 10, 20, 14),
        ],
        snapPoints: [
          { x: 0, y: 0, z: 0, label: "Fuselage" },
          { x: -40, y: 0, z: 0, label: "Port Strut" },
          { x: 40, y: 0, z: 0, label: "Starboard Strut" },
        ],
      };
    },
  },
  {
    id: "wing-tapered-12",
    name: "Tapered Wing 120mm",
    category: "vehicles",
    tags: ["plane", "glider"],
    defaultRot: [90, 90, 0],
    description: "Swept-tip 120mm sport wing for fast planes.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-60, -8),
          roundPt(60, -8),
          roundPt(48, 12),
          roundPt(-48, 12),
        ],
        holes: [
          circlePoints(-28, 0, 2.1, 12),
          circlePoints(28, 0, 2.1, 12),
          slotRect(0, 0, Math.min(S, 5), 9, 20, 12),
        ],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Wing Center" }],
      };
    },
  },
  {
    id: "tail-fin-5",
    name: "Vertical Tail Fin",
    category: "vehicles",
    tags: ["plane", "rocket"],
    defaultRot: [0, 0, 0],
    description: "Swept vertical rudder fin for airplanes.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-24, -14),
          roundPt(22, -14),
          roundPt(-4, 16),
          roundPt(-20, 16),
        ],
        holes: [
          slotRect(-6, -6, 12, Math.min(S, 4), 24, 10),
          circlePoints(-14, 4, 2.0, 12),
        ],
        snapPoints: [{ x: 0, y: -14, z: 0, label: "Base" }],
      };
    },
  },
  {
    id: "tail-stabilizer-8",
    name: "Horizontal Tail 80mm",
    category: "vehicles",
    tags: ["plane"],
    defaultRot: [90, 90, 0],
    description: "Balanced elevator stabilizer for tail assemblies.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: roundedRectWithNotches({
          w: 80,
          h: 22,
          chamfer: 6,
          bottomNotches: [0],
          notchWidth: S,
          notchDepth: 4,
        }),
        holes: [
          circlePoints(-22, 0, 2.0, 12),
          circlePoints(22, 0, 2.0, 12),
        ],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Tail Mount" }],
      };
    },
  },
  {
    id: "fuselage-rib-4",
    name: "Fuselage Rib 40mm",
    category: "vehicles",
    tags: ["plane", "universal"],
    defaultRot: [0, 90, 0],
    description: "Cross-section former with side lock notches.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: roundedRectWithNotches({
          w: 36,
          h: 32,
          chamfer: 5,
          leftNotches: [0],
          rightNotches: [0],
          notchWidth: S,
          notchDepth: 4,
        }),
        holes: [circlePoints(0, 0, 4.5, 16)],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Center" }],
      };
    },
  },
  {
    id: "fender-arch-5",
    name: "Wheel Fender Arch",
    category: "vehicles",
    tags: ["car", "truck"],
    defaultRot: [0, 0, 0],
    description: "Curved fender flare sized for 32mm wheels.",
    generate: (s) => makeArchBeam(5, 10, s),
  },
  {
    id: "seat-bucket-4",
    name: "Cockpit Seat",
    category: "vehicles",
    tags: ["car", "plane", "ship"],
    defaultRot: [0, 90, 0],
    description: "Ergonomic bucket seat for cars or biplanes.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: roundedRectWithNotches({
          w: 34,
          h: 26,
          chamfer: 4,
          bottomNotches: [-8, 8],
          notchWidth: S,
          notchDepth: 3.5,
        }),
        holes: [slotRect(0, 4, 16, 6, 22, 12)],
        snapPoints: [{ x: 0, y: -10, z: 0, label: "Mount" }],
      };
    },
  },

  // ── 4. Ship & Hull (7) ─────────────────────────────────────────────────────
  {
    id: "hull-keel-14",
    name: "Boat Hull Keel 140mm",
    category: "marine",
    tags: ["ship"],
    defaultRot: [0, 0, 0],
    description: "Central curved ship spine with cross-rib slots.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-64, -14),
          roundPt(42, -14),
          roundPt(62, -6),
          roundPt(70, 14),
          roundPt(-62, 14),
          roundPt(-68, 4),
        ],
        holes: [
          slotRect(-26, 2, Math.min(S, 5), 10, 16, 16),
          slotRect(8, 2, Math.min(S, 5), 10, 16, 16),
          slotRect(38, 2, Math.min(S, 5), 10, 16, 16),
        ],
        snapPoints: [
          { x: -26, y: 2, z: 0, label: "Aft Rib" },
          { x: 8, y: 2, z: 0, label: "Mid Rib" },
          { x: 38, y: 2, z: 0, label: "Bow Rib" },
        ],
      };
    },
  },
  {
    id: "hull-rib-wide-6",
    name: "Hull Rib Wide 60mm",
    category: "marine",
    tags: ["ship"],
    defaultRot: [0, 90, 0],
    description: "Mid-ship cross rib with keel notch.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-18, -11),
          roundPt(18, -11),
          roundPt(30, 11),
          roundPt(-30, 11),
        ],
        holes: [slotRect(0, -1, Math.min(S, 5), 8, 20, 14)],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Keel" }],
      };
    },
  },
  {
    id: "hull-rib-mid-5",
    name: "Hull Rib Mid 50mm",
    category: "marine",
    tags: ["ship"],
    defaultRot: [0, 90, 0],
    description: "Forward taper rib for sleeker hulls.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-13, -10),
          roundPt(13, -10),
          roundPt(25, 10),
          roundPt(-25, 10),
        ],
        holes: [slotRect(0, -1, Math.min(S, 5), 7, 16, 12)],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Keel" }],
      };
    },
  },
  {
    id: "hull-rib-bow-4",
    name: "Hull Rib Bow 40mm",
    category: "marine",
    tags: ["ship"],
    defaultRot: [0, 90, 0],
    description: "Sharp bow bulkhead frame.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-9, -9),
          roundPt(9, -9),
          roundPt(20, 9),
          roundPt(-20, 9),
        ],
        holes: [slotRect(0, -1, Math.min(S, 5), 6, 12, 10)],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Keel" }],
      };
    },
  },
  {
    id: "sail-main-10",
    name: "Mainsail 48×72mm",
    category: "marine",
    tags: ["ship"],
    defaultRot: [0, 0, 0],
    description: "Classic triangular mainsail with mast rings.",
    generate: () => ({
      outer: [
        roundPt(-24, -36),
        roundPt(24, -36),
        roundPt(24, 36),
        roundPt(16, 28),
        roundPt(-4, 4),
      ],
      holes: [
        circlePoints(18, -22, 2.2, 12),
        circlePoints(18, 0, 2.2, 12),
        circlePoints(18, 18, 2.2, 12),
      ],
      snapPoints: [{ x: 24, y: 0, z: 0, label: "Mast Edge" }],
    }),
  },
  {
    id: "sail-jib-7",
    name: "Jib Sail 34×56mm",
    category: "marine",
    tags: ["ship"],
    defaultRot: [0, 0, 0],
    description: "Forward headsail pairing with mainsail.",
    generate: () => ({
      outer: [
        roundPt(-17, -28),
        roundPt(17, -28),
        roundPt(-17, 28),
      ],
      holes: [
        circlePoints(-10, -16, 2.0, 12),
        circlePoints(-10, 4, 2.0, 12),
      ],
      snapPoints: [{ x: -17, y: 0, z: 0, label: "Forestay" }],
    }),
  },
  {
    id: "rudder-4",
    name: "Stern Rudder",
    category: "marine",
    tags: ["ship"],
    defaultRot: [0, 0, 0],
    description: "Clip-on steering rudder for sailboats.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-10, -14),
          roundPt(10, -14),
          roundPt(10, 14),
          roundPt(-4, 14),
        ],
        holes: [slotRect(4, 2, Math.min(S, 4.5), 10, 10, 14)],
        snapPoints: [{ x: 10, y: 0, z: 0, label: "Stern Post" }],
      };
    },
  },

  // ── 5. Wheels, Gears & Propellers (8) ──────────────────────────────────────
  {
    id: "wheel-solid-24",
    name: "Wheel Solid 24mm",
    category: "motion",
    tags: ["universal", "plane", "car"],
    defaultRot: [0, 0, 0],
    description: "Compact 24mm tailwheel or landing wheel.",
    generate: (s) => makeWheel(24, 0, s),
  },
  {
    id: "wheel-spoked-32",
    name: "Wheel Spoked 32mm",
    category: "motion",
    tags: ["universal", "car"],
    defaultRot: [0, 0, 0],
    description: "Classic 5-spoke 32mm race car wheel.",
    generate: (s) => makeWheel(32, 5, s),
  },
  {
    id: "wheel-spoked-44",
    name: "Wheel Spoked 44mm",
    category: "motion",
    tags: ["universal", "car", "bike"],
    defaultRot: [0, 0, 0],
    description: "Large 6-spoke 44mm cruiser or motorcycle wheel.",
    generate: (s) => makeWheel(44, 6, s),
  },
  {
    id: "wheel-heavy-52",
    name: "Heavy Wheel 52mm",
    category: "motion",
    tags: ["truck", "tractor"],
    defaultRot: [0, 0, 0],
    description: "Oversized 52mm off-road wheel with 8 cutouts.",
    generate: (s) => makeWheel(52, 8, s),
  },
  {
    id: "gear-12t",
    name: "Spur Gear 12T",
    category: "motion",
    tags: ["universal", "gear"],
    defaultRot: [0, 0, 0],
    description: "12-tooth involute-style pinion gear (mod 2.5).",
    generate: (s) => makeGear(12, 2.5, s),
  },
  {
    id: "gear-20t",
    name: "Spur Gear 20T",
    category: "motion",
    tags: ["universal", "gear"],
    defaultRot: [0, 0, 0],
    description: "20-tooth drive gear pairing cleanly with 12T.",
    generate: (s) => makeGear(20, 2.5, s),
  },
  {
    id: "propeller-2blade",
    name: "Propeller 2-Blade",
    category: "motion",
    tags: ["plane", "ship"],
    defaultRot: [0, 90, 0],
    description: "Classic two-blade aircraft or boat prop.",
    generate: (s) => makePropeller(2, 30, s),
  },
  {
    id: "propeller-3blade",
    name: "Propeller 3-Blade",
    category: "motion",
    tags: ["plane", "ship"],
    defaultRot: [0, 90, 0],
    description: "Three-blade performance spinner propeller.",
    generate: (s) => makePropeller(3, 28, s),
  },

  // ── 6. Connectors, Axles & Pins (7) ────────────────────────────────────────
  {
    id: "conn-L-90",
    name: "L-Bracket 90°",
    category: "connectors",
    tags: ["universal", "car", "plane", "ship", "caddy"],
    defaultRot: [0, 0, 0],
    description: "Universal 90° corner joint with press-fit slots.",
    generate: (s) => makeConnector("L", s),
  },
  {
    id: "conn-T-90",
    name: "T-Connector 90°",
    category: "connectors",
    tags: ["universal", "frame"],
    defaultRot: [0, 0, 0],
    description: "Three-way structural hub on 10mm grid.",
    generate: (s) => makeConnector("T", s),
  },
  {
    id: "conn-X-90",
    name: "Cross Hub X-Joint",
    category: "connectors",
    tags: ["universal", "frame"],
    defaultRot: [0, 0, 0],
    description: "Four-way frame joiner with center axle hole.",
    generate: (s) => makeConnector("X", s),
  },
  {
    id: "conn-angle-45",
    name: "Gusset Brace 45°",
    category: "connectors",
    tags: ["universal", "plane", "caddy"],
    defaultRot: [0, 0, 0],
    description: "Triangular reinforcement bracket for rigid corners.",
    generate: (s) => makeConnector("45", s),
  },
  {
    id: "axle-strip-6",
    name: "Axle Bar 60mm",
    category: "connectors",
    tags: ["universal", "car", "plane"],
    defaultRot: [0, 90, 0],
    description: "60mm flat laser-cut axle shaft for wheels.",
    generate: () => ({
      outer: roundedRectWithNotches({ w: 60, h: 6, chamfer: 1.5 }),
      holes: [
        circlePoints(-26, 0, 1.3, 10),
        circlePoints(26, 0, 1.3, 10),
      ],
      snapPoints: [
        { x: -26, y: 0, z: 0, label: "Left Wheel" },
        { x: 0, y: 0, z: 0, label: "Center" },
        { x: 26, y: 0, z: 0, label: "Right Wheel" },
      ],
    }),
  },
  {
    id: "axle-strip-8",
    name: "Axle Bar 80mm",
    category: "connectors",
    tags: ["universal", "truck", "car"],
    defaultRot: [0, 90, 0],
    description: "Wide 80mm shaft for wide-stance vehicles.",
    generate: () => ({
      outer: roundedRectWithNotches({ w: 80, h: 6, chamfer: 1.5 }),
      holes: [
        circlePoints(-35, 0, 1.3, 10),
        circlePoints(35, 0, 1.3, 10),
      ],
      snapPoints: [
        { x: -35, y: 0, z: 0, label: "Left Wheel" },
        { x: 0, y: 0, z: 0, label: "Center" },
        { x: 35, y: 0, z: 0, label: "Right Wheel" },
      ],
    }),
  },
  {
    id: "lock-clip-2",
    name: "Locking Wheel Clip",
    category: "connectors",
    tags: ["universal", "car", "plane"],
    defaultRot: [0, 0, 0],
    description: "Glue-free C-clip collar to lock wheels on axles.",
    generate: (s) => {
      const S = getEffectiveSlotWidth(s.thickness, s.kerf);
      return {
        outer: [
          roundPt(-8, -7),
          roundPt(8, -7),
          roundPt(8, 7),
          roundPt(S / 2, 7),
          roundPt(S / 2, 0),
          roundPt(-S / 2, 0),
          roundPt(-S / 2, 7),
          roundPt(-8, 7),
        ],
        holes: [],
        snapPoints: [{ x: 0, y: 0, z: 0, label: "Clip Center" }],
      };
    },
  },
];

export const SNAPCUT_PARTS_MAP = new Map(SNAPCUT_PARTS.map((p) => [p.id, p]));

export function computeBounds(points) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  return {
    minX: Number(minX.toFixed(3)),
    maxX: Number(maxX.toFixed(3)),
    minY: Number(minY.toFixed(3)),
    maxY: Number(maxY.toFixed(3)),
    width: Number((maxX - minX).toFixed(3)),
    height: Number((maxY - minY).toFixed(3)),
  };
}

export function resolvePartGeometry(partId, rawSettings = DEFAULT_SETTINGS) {
  const part = SNAPCUT_PARTS_MAP.get(partId);
  if (!part) return null;
  const settings = clampSnapCutSettings(rawSettings);
  const generated = part.generate(settings);
  const bounds = computeBounds(generated.outer);
  return {
    id: part.id,
    name: part.name,
    category: part.category,
    outer: generated.outer,
    holes: generated.holes || [],
    snapPoints: generated.snapPoints || [{ x: 0, y: 0, z: 0, label: "Center" }],
    ...bounds,
  };
}

/**
 * 4 Shared-Part Starter Blueprints + Blank Workbench
 * Rotations use Euler 'YXZ' order (degrees): [rx, ry, rz]
 * - [90, 0, 0] lies flat on horizontal XZ floor
 * - [0, 90, 0] stands vertically rotated 90° around Y
 */
export const SNAPCUT_TEMPLATES = [
  {
    id: "race-car",
    name: "Grand Prix Racer",
    tagline: "18 parts · Rolling wheels",
    badge: "Car",
    items: [
      { id: "rc-side-l", partId: "car-side-12", pos: [0, 18, 20], rot: [0, 0, 0] },
      { id: "rc-side-r", partId: "car-side-12", pos: [0, 18, -20], rot: [0, 0, 0] },
      { id: "rc-floor", partId: "plate-8x4", pos: [0, 10, 0], rot: [90, 0, 0] },
      { id: "rc-cross-f", partId: "cross-beam-5", pos: [34, 22, 0], rot: [0, 90, 0] },
      { id: "rc-cross-r", partId: "cross-beam-5", pos: [-34, 22, 0], rot: [0, 90, 0] },
      { id: "rc-nose", partId: "car-nose-4", pos: [57, 16, 0], rot: [0, 90, 0] },
      { id: "rc-wing", partId: "car-spoiler-6", pos: [-52, 34, 0], rot: [90, 90, 0] },
      { id: "rc-seat", partId: "seat-bucket-4", pos: [-6, 24, 0], rot: [0, 90, 0] },
      { id: "rc-axle-f", partId: "axle-strip-6", pos: [34, 16, 0], rot: [0, 90, 0] },
      { id: "rc-axle-r", partId: "axle-strip-6", pos: [-34, 16, 0], rot: [0, 90, 0] },
      { id: "rc-whl-fl", partId: "wheel-spoked-32", pos: [34, 16, 25], rot: [0, 0, 0] },
      { id: "rc-whl-fr", partId: "wheel-spoked-32", pos: [34, 16, -25], rot: [0, 0, 0] },
      { id: "rc-whl-rl", partId: "wheel-spoked-32", pos: [-34, 16, 25], rot: [0, 0, 0] },
      { id: "rc-whl-rr", partId: "wheel-spoked-32", pos: [-34, 16, -25], rot: [0, 0, 0] },
      { id: "rc-clip-1", partId: "lock-clip-2", pos: [34, 16, 29], rot: [0, 0, 0] },
      { id: "rc-clip-2", partId: "lock-clip-2", pos: [34, 16, -29], rot: [0, 0, 0] },
      { id: "rc-clip-3", partId: "lock-clip-2", pos: [-34, 16, 29], rot: [0, 0, 0] },
      { id: "rc-clip-4", partId: "lock-clip-2", pos: [-34, 16, -29], rot: [0, 0, 0] },
    ],
  },
  {
    id: "biplane",
    name: "Classic Biplane",
    tagline: "17 parts · Shares axle, seat & clips",
    badge: "Plane",
    items: [
      { id: "bp-fuse-l", partId: "beam-12", pos: [0, 28, 12], rot: [0, 0, 0] },
      { id: "bp-fuse-r", partId: "beam-12", pos: [0, 28, -12], rot: [0, 0, 0] },
      { id: "bp-rib-f", partId: "fuselage-rib-4", pos: [26, 28, 0], rot: [0, 90, 0] },
      { id: "bp-rib-r", partId: "fuselage-rib-4", pos: [-20, 28, 0], rot: [0, 90, 0] },
      { id: "bp-seat", partId: "seat-bucket-4", pos: [-2, 32, 0], rot: [0, 90, 0] },
      { id: "bp-wing-lo", partId: "wing-straight-14", pos: [18, 20, 0], rot: [90, 90, 0] },
      { id: "bp-wing-hi", partId: "wing-straight-14", pos: [22, 44, 0], rot: [90, 90, 0] },
      { id: "bp-strut-l", partId: "conn-L-90", pos: [20, 32, 36], rot: [0, 0, 0] },
      { id: "bp-strut-r", partId: "conn-L-90", pos: [20, 32, -36], rot: [0, 0, 0] },
      { id: "bp-tail-h", partId: "tail-stabilizer-8", pos: [-52, 31, 0], rot: [90, 90, 0] },
      { id: "bp-tail-v", partId: "tail-fin-5", pos: [-48, 42, 0], rot: [0, 0, 0] },
      { id: "bp-prop", partId: "propeller-3blade", pos: [62, 28, 0], rot: [0, 90, 0] },
      { id: "bp-axle", partId: "axle-strip-6", pos: [22, 12, 0], rot: [0, 90, 0] },
      { id: "bp-whl-l", partId: "wheel-solid-24", pos: [22, 12, 25], rot: [0, 0, 0] },
      { id: "bp-whl-r", partId: "wheel-solid-24", pos: [22, 12, -25], rot: [0, 0, 0] },
      { id: "bp-clip-l", partId: "lock-clip-2", pos: [22, 12, 29], rot: [0, 0, 0] },
      { id: "bp-clip-r", partId: "lock-clip-2", pos: [22, 12, -29], rot: [0, 0, 0] },
    ],
  },
  {
    id: "sailboat",
    name: "Harbor Sailboat",
    tagline: "12 parts · Shares brace, deck & joints",
    badge: "Ship",
    items: [
      { id: "sb-keel", partId: "hull-keel-14", pos: [0, 14, 0], rot: [0, 0, 0] },
      { id: "sb-rib-1", partId: "hull-rib-wide-6", pos: [-26, 15, 0], rot: [0, 90, 0] },
      { id: "sb-rib-2", partId: "hull-rib-mid-5", pos: [8, 15, 0], rot: [0, 90, 0] },
      { id: "sb-rib-3", partId: "hull-rib-bow-4", pos: [38, 15, 0], rot: [0, 90, 0] },
      { id: "sb-deck", partId: "plate-6x4", pos: [-6, 26, 0], rot: [90, 0, 0] },
      { id: "sb-brace", partId: "cross-beam-5", pos: [-38, 22, 0], rot: [0, 90, 0] },
      { id: "sb-mast", partId: "beam-9", pos: [12, 70, 0], rot: [0, 0, 90] },
      { id: "sb-sail-m", partId: "sail-main-10", pos: [-16, 68, 0], rot: [0, 0, 0] },
      { id: "sb-sail-j", partId: "sail-jib-7", pos: [34, 58, 0], rot: [0, 0, 0] },
      { id: "sb-rudder", partId: "rudder-4", pos: [-68, 14, 0], rot: [0, 0, 0] },
      { id: "sb-brk-l", partId: "conn-L-90", pos: [12, 34, 12], rot: [0, 0, 0] },
      { id: "sb-brk-r", partId: "conn-L-90", pos: [12, 34, -12], rot: [0, 0, 0] },
    ],
  },
  {
    id: "desk-caddy",
    name: "Maker Desk Caddy",
    tagline: "11 parts · Practical organizer",
    badge: "Utility",
    items: [
      { id: "dc-base", partId: "plate-8x4", pos: [0, 1.5, 0], rot: [90, 0, 0] },
      { id: "dc-front", partId: "side-panel-8x3", pos: [0, 16.5, 20], rot: [0, 0, 0] },
      { id: "dc-back", partId: "side-panel-10x4", pos: [0, 21.5, -20], rot: [0, 0, 0] },
      { id: "dc-end-l", partId: "divider-4x3", pos: [-38, 16.5, 0], rot: [0, 90, 0] },
      { id: "dc-end-r", partId: "divider-4x3", pos: [38, 16.5, 0], rot: [0, 90, 0] },
      { id: "dc-mid", partId: "divider-4x3", pos: [0, 16.5, 0], rot: [0, 90, 0] },
      { id: "dc-handle", partId: "beam-5", pos: [0, 42, -20], rot: [0, 0, 0] },
      { id: "dc-c1", partId: "conn-L-90", pos: [-28, 14, 14], rot: [0, 0, 0] },
      { id: "dc-c2", partId: "conn-L-90", pos: [28, 14, 14], rot: [0, 0, 0] },
      { id: "dc-c3", partId: "conn-L-90", pos: [-28, 14, -14], rot: [0, 0, 0] },
      { id: "dc-c4", partId: "conn-L-90", pos: [28, 14, -14], rot: [0, 0, 0] },
    ],
  },
  {
    id: "blank",
    name: "Blank Workbench",
    tagline: "Build from scratch",
    badge: "Empty",
    items: [],
  },
];

export function getTemplateById(id) {
  return SNAPCUT_TEMPLATES.find((t) => t.id === id) || SNAPCUT_TEMPLATES[0];
}
