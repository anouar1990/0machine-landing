/**
 * 0Machine BoxGeometryEngine
 * 100% Client-Side Parametric Laser-Cut Box Geometry & Interlocking Joint Engine
 * Generates interlocking finger joints, kerf offset, 2D sheet nesting, SVG & DXF exports.
 */

/**
 * Calculate finger joint tab count and layout
 * Ensures odd number of segments so outer edges have symmetrical tabs
 */
export function calcFingerLayout(length, targetFingerSize) {
  const target = Math.max(5, targetFingerSize || 15);
  let count = Math.floor(length / target);
  if (count % 2 === 0) count -= 1;
  count = Math.max(3, count);
  const actualTabSize = length / count;
  return { count, actualTabSize };
}

/**
 * Builds the series of segments along a single edge of length L
 * @param {number} length Edge length (mm)
 * @param {'flat'|'male'|'female'} edgeType 
 * @param {number} thickness Material thickness (mm)
 * @param {number} targetFingerSize Target tab width (mm)
 * @param {number} kerf Total laser beam compensation (mm)
 * @returns {Array<{t1: number, t2: number, offset: number}>}
 */
export function buildEdgeSegments(length, edgeType, thickness, targetFingerSize, kerf = 0) {
  if (edgeType === 'flat') {
    return [{ t1: 0, t2: length, offset: 0 }];
  }

  const { count, actualTabSize } = calcFingerLayout(length, targetFingerSize);
  const isMale = edgeType === 'male';
  const halfKerf = kerf / 2;
  const segments = [];

  for (let i = 0; i < count; i++) {
    const isTab = i % 2 === 0;
    const segStart = i * actualTabSize;
    const segEnd = (i + 1) * actualTabSize;

    // Kerf adjustment: widen male tabs, narrow female slots
    let kAdj = 0;
    if (isMale && isTab) {
      kAdj = halfKerf;
    } else if (!isMale && !isTab) {
      kAdj = -halfKerf;
    }

    const t1 = Math.max(0, segStart - (i > 0 ? kAdj : 0));
    const t2 = Math.min(length, segEnd + (i < count - 1 ? kAdj : 0));

    // Male: tabs protrude (+thickness), gaps at 0
    // Female: tabs at 0, slots recess (-thickness)
    let offset = 0;
    if (isMale) {
      offset = isTab ? thickness : 0;
    } else {
      offset = isTab ? 0 : -thickness;
    }

    segments.push({ t1, t2, offset });
  }

  return segments;
}

/**
 * Generates closed 2D polygon vertices for a rectangular panel with 4 joint edges
 * Edges ordered clockwise: Top (0->W), Right (0->H), Bottom (W->0), Left (H->0)
 */
export function generatePanelPolygon(width, height, edgeTypes, thickness, targetFingerSize, kerf = 0) {
  const { top, right, bottom, left } = edgeTypes;
  const points = [];

  // 1. TOP EDGE: (x: 0 -> width, y: 0, offset extends in -y direction)
  const topSegs = buildEdgeSegments(width, top, thickness, targetFingerSize, kerf);
  for (let i = 0; i < topSegs.length; i++) {
    const seg = topSegs[i];
    const y = -seg.offset;
    points.push({ x: seg.t1, y });
    points.push({ x: seg.t2, y });
  }

  // 2. RIGHT EDGE: (x: width, y: 0 -> height, offset extends in +x direction)
  const rightSegs = buildEdgeSegments(height, right, thickness, targetFingerSize, kerf);
  for (let i = 0; i < rightSegs.length; i++) {
    const seg = rightSegs[i];
    const x = width + seg.offset;
    points.push({ x, y: seg.t1 });
    points.push({ x, y: seg.t2 });
  }

  // 3. BOTTOM EDGE: (x: width -> 0, y: height, offset extends in +y direction)
  const bottomSegs = buildEdgeSegments(width, bottom, thickness, targetFingerSize, kerf);
  for (let i = bottomSegs.length - 1; i >= 0; i--) {
    const seg = bottomSegs[i];
    const y = height + seg.offset;
    points.push({ x: seg.t2, y });
    points.push({ x: seg.t1, y });
  }

  // 4. LEFT EDGE: (x: 0, y: height -> 0, offset extends in -x direction)
  const leftSegs = buildEdgeSegments(height, left, thickness, targetFingerSize, kerf);
  for (let i = leftSegs.length - 1; i >= 0; i--) {
    const seg = leftSegs[i];
    const x = -seg.offset;
    points.push({ x, y: seg.t2 });
    points.push({ x, y: seg.t1 });
  }

  // Compute normalized bounding box (minX, minY can be negative due to male tabs)
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  // Normalize points so origin is at (0, 0)
  const normalizedPoints = points.map(p => ({
    x: Number((p.x - minX).toFixed(3)),
    y: Number((p.y - minY).toFixed(3)),
  }));

  // Calculate perimeter path length
  let perimeter = 0;
  for (let i = 0; i < normalizedPoints.length; i++) {
    const p1 = normalizedPoints[i];
    const p2 = normalizedPoints[(i + 1) % normalizedPoints.length];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    perimeter += Math.sqrt(dx * dx + dy * dy);
  }

  return {
    rawPoints: points,
    points: normalizedPoints,
    width,
    height,
    boundWidth: Number((maxX - minX).toFixed(3)),
    boundHeight: Number((maxY - minY).toFixed(3)),
    offsetX: -minX,
    offsetY: -minY,
    perimeter: Number(perimeter.toFixed(2)),
  };
}

/**
 * Master Box Geometry Calculator
 * Computes all 5 or 6 box panels with correct interlocking edge rules
 */
export function calculateBoxPanels(params) {
  const {
    unit = 'mm',
    dimType = 'outer',
    width = 150,
    height = 60,
    depth = 100,
    thickness = 3.0,
    fingerSize = 15,
    kerf = 0.15,
    boxType = 'lid', // 'open' | 'lid' | 'slide'
    spacing = 6,
  } = params;

  // Convert to mm if inches
  const toMm = unit === 'in' ? 25.4 : 1.0;
  let W = Math.max(20, width * toMm);
  let H = Math.max(15, height * toMm); // Box vertical height / depth
  let D = Math.max(20, depth * toMm);
  const T = Math.max(0.5, thickness * toMm);
  const F = Math.max(5, fingerSize * toMm);
  const K = Math.max(0, kerf * toMm);
  const S = Math.max(2, spacing * toMm);

  // If dimensions are inner usable volume, compute outer footprint
  if (dimType === 'inner') {
    W += 2 * T;
    D += 2 * T;
    H += (boxType === 'open' ? T : 2 * T);
  }

  // Determine Edge rules based on box type:
  // Bottom: all 4 female (slots for front, back, left, right)
  // Front & Back (W x H): bottom is male, sides are male, top flat (or female if lid)
  // Left & Right (D x H): bottom is male, sides are female (mating with front/back sides), top flat (or female if lid)
  // Lid (W x D): 4 male edges (or slide rail)
  const isLid = boxType === 'lid';
  const isSlide = boxType === 'slide';

  const bottomEdges = { top: 'female', right: 'female', bottom: 'female', left: 'female' };
  const frontEdges = { top: isLid ? 'female' : 'flat', right: 'male', bottom: 'male', left: 'male' };
  const backEdges = { top: isLid ? 'female' : 'flat', right: 'male', bottom: 'male', left: 'male' };
  const leftEdges = { top: isLid ? 'female' : 'flat', right: 'female', bottom: 'male', left: 'female' };
  const rightEdges = { top: isLid ? 'female' : 'flat', right: 'female', bottom: 'male', left: 'female' };
  const lidEdges = isSlide
    ? { top: 'flat', right: 'male', bottom: 'flat', left: 'male' }
    : { top: 'male', right: 'male', bottom: 'male', left: 'male' };

  // Generate Panel Geometries
  const bottom = {
    id: 'bottom',
    name: 'Bottom Panel',
    w: W,
    h: D,
    ...generatePanelPolygon(W, D, bottomEdges, T, F, K),
  };

  const front = {
    id: 'front',
    name: 'Front Panel',
    w: W,
    h: H,
    ...generatePanelPolygon(W, H, frontEdges, T, F, K),
  };

  const back = {
    id: 'back',
    name: 'Back Panel',
    w: W,
    h: H,
    ...generatePanelPolygon(W, H, backEdges, T, F, K),
  };

  const left = {
    id: 'left',
    name: 'Left Panel',
    w: D,
    h: H,
    ...generatePanelPolygon(D, H, leftEdges, T, F, K),
  };

  const right = {
    id: 'right',
    name: 'Right Panel',
    w: D,
    h: H,
    ...generatePanelPolygon(D, H, rightEdges, T, F, K),
  };

  const panels = [bottom, front, back, left, right];

  let lid = null;
  if (isLid || isSlide) {
    lid = {
      id: 'lid',
      name: isSlide ? 'Sliding Lid' : 'Top Lid',
      w: W,
      h: D,
      ...generatePanelPolygon(W, D, lidEdges, T, F, K),
    };
    panels.push(lid);
  }

  // 2D Sheet Nesting / Packing
  // Automatic row-based shelf packing
  const sheetWidth = Math.max(300, (W + D) * 1.35 + S * 4);
  let curX = S;
  let curY = S;
  let rowH = 0;

  const nestedPanels = panels.map(p => {
    if (curX + p.boundWidth + S > sheetWidth) {
      curX = S;
      curY += rowH + S;
      rowH = 0;
    }

    const placedX = Number(curX.toFixed(2));
    const placedY = Number(curY.toFixed(2));

    curX += p.boundWidth + S;
    if (p.boundHeight > rowH) rowH = p.boundHeight;

    // SVG path string for this panel
    const pathD = p.points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${(placedX + pt.x).toFixed(2)},${(placedY + pt.y).toFixed(2)}`)
      .join(' ') + ' Z';

    return {
      ...p,
      sheetX: placedX,
      sheetY: placedY,
      pathD,
    };
  });

  const totalSheetHeight = Number((curY + rowH + S).toFixed(2));
  const totalPerimeterMm = panels.reduce((sum, p) => sum + p.perimeter, 0);

  // Speed 40 mm/s estimated cutting time
  const cutSpeedMmPerSec = 40;
  const estCutTimeSec = Math.max(10, Math.round(totalPerimeterMm / cutSpeedMmPerSec * 1.15 + panels.length * 2));

  return {
    params: {
      W, H, D, T, F, K, S,
      unit, dimType, boxType,
      originalWidth: width,
      originalHeight: height,
      originalDepth: depth,
      originalThickness: thickness,
    },
    panels: nestedPanels,
    sheetWidth: Number(sheetWidth.toFixed(2)),
    sheetHeight: totalSheetHeight,
    totalPerimeterMm: Number(totalPerimeterMm.toFixed(1)),
    totalPerimeterIn: Number((totalPerimeterMm / 25.4).toFixed(2)),
    estCutTimeSec,
  };
}

/**
 * 100% Client-Side Standalone SVG Exporter
 * Strict physical mm dimensions, hairline red cut paths, blue engrave labels
 */
export function generateSvgString(calcResult) {
  const { sheetWidth, sheetHeight, panels, params } = calcResult;
  const { W, H, D, T, K, boxType } = params;

  let svg = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n`;
  svg += `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${sheetWidth}mm" height="${sheetHeight}mm" viewBox="0 0 ${sheetWidth} ${sheetHeight}">\n`;
  svg += `  <!-- 0Machine Parametric Laser Cut Box -->\n`;
  svg += `  <!-- Dimensions: ${W.toFixed(1)}x${H.toFixed(1)}x${D.toFixed(1)}mm | Thickness: ${T.toFixed(2)}mm | Kerf: ${K.toFixed(2)}mm | Type: ${boxType} -->\n`;
  svg += `  <metadata>\n`;
  svg += `    <generator>0Machine Laser OS (https://www.0machine.com)</generator>\n`;
  svg += `  </metadata>\n\n`;

  // Layer 0: CUT (LightBurn standard: Red 0.1mm hairline)
  svg += `  <!-- LAYER 00: CUT (Red Hairline) -->\n`;
  svg += `  <g id="CUT_00" inkscape:label="C00 - Cut" stroke="#FF0000" stroke-width="0.1" fill="none" stroke-linecap="round" stroke-linejoin="round">\n`;
  panels.forEach(p => {
    svg += `    <!-- Panel: ${p.name} -->\n`;
    svg += `    <path d="${p.pathD}" />\n`;
  });
  svg += `  </g>\n\n`;

  // Layer 1: LABELS (Blue Engrave Text for part identification)
  svg += `  <!-- LAYER 01: LABELS (Blue Text) -->\n`;
  svg += `  <g id="LABELS_01" inkscape:label="C01 - Labels" fill="#0066FF" font-family="monospace, sans-serif" font-size="3.5" text-anchor="middle">\n`;
  panels.forEach(p => {
    const textX = (p.sheetX + p.boundWidth / 2).toFixed(2);
    const textY = (p.sheetY + p.boundHeight / 2).toFixed(2);
    svg += `    <text x="${textX}" y="${textY}">${p.name} (${p.w.toFixed(0)}x${p.h.toFixed(0)}mm)</text>\n`;
  });
  svg += `  </g>\n`;
  svg += `</svg>`;

  return svg;
}

/**
 * 100% Client-Side ASCII AutoCAD R12 DXF Exporter
 * InsUnits 4 = Millimeters, Layer CUT (Color 1 - Red), Layer LABELS (Color 5 - Blue)
 */
export function generateDxfString(calcResult) {
  const { sheetHeight, panels, params } = calcResult;
  const { W, H, D, T } = params;

  let dxf = '';
  // HEADER
  dxf += '0\nSECTION\n2\nHEADER\n';
  dxf += '9\n$ACADVER\n1\nAC1009\n';
  dxf += '9\n$INSUNITS\n70\n4\n'; // 4 = Millimeters
  dxf += '0\nENDSEC\n';

  // TABLES
  dxf += '0\nSECTION\n2\nTABLES\n';
  dxf += '0\nTABLE\n2\nLAYER\n70\n2\n';
  // Cut Layer: Color 1 (Red)
  dxf += '0\nLAYER\n2\nCUT\n70\n0\n62\n1\n6\nCONTINUOUS\n0\n';
  // Labels Layer: Color 5 (Blue)
  dxf += 'LAYER\n2\nLABELS\n70\n0\n62\n5\n6\nCONTINUOUS\n';
  dxf += '0\nENDTAB\n0\nENDSEC\n';

  // ENTITIES
  dxf += '0\nSECTION\n2\nENTITIES\n';

  panels.forEach(p => {
    const pts = p.points;
    // Write closed LINE entities connecting all polygon vertices (AutoCAD R12 AC1009 compliant)
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      const x1 = (p.sheetX + p1.x).toFixed(3);
      const y1 = (sheetHeight - (p.sheetY + p1.y)).toFixed(3);
      const x2 = (p.sheetX + p2.x).toFixed(3);
      const y2 = (sheetHeight - (p.sheetY + p2.y)).toFixed(3);

      dxf += '0\nLINE\n8\nCUT\n';
      dxf += `10\n${x1}\n20\n${y1}\n30\n0.0\n`;
      dxf += `11\n${x2}\n21\n${y2}\n31\n0.0\n`;
    }

    // Add TEXT label entity (Layer: LABELS)
    const labelX = (p.sheetX + p.boundWidth / 2).toFixed(3);
    const labelY = (sheetHeight - (p.sheetY + p.boundHeight / 2)).toFixed(3);
    dxf += '0\nTEXT\n8\nLABELS\n';
    dxf += `10\n${labelX}\n20\n${labelY}\n30\n0.0\n`;
    dxf += '40\n3.5\n'; // Text height 3.5mm
    dxf += `1\n${p.name}\n`;
    dxf += '72\n1\n'; // Center aligned
    dxf += `11\n${labelX}\n21\n${labelY}\n31\n0.0\n`;
  });

  dxf += '0\nENDSEC\n0\nEOF\n';
  return dxf;
}
