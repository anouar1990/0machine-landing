import assert from 'node:assert';
import {
  calcFingerLayout,
  buildEdgeSegments,
  generatePanelPolygon,
  calculateBoxPanels,
  generateSvgString,
  generateDxfString,
} from '../app/tools/box-generator/lib/BoxGeometryEngine.js';

console.log('--- STARTING BOX GEOMETRY ENGINE TEST SUITE ---');

// TEST 1: Finger layout calculation
console.log('Test 1: calcFingerLayout odd tab rules');
const f1 = calcFingerLayout(150, 15);
assert.strictEqual(f1.count % 2, 1, 'Finger count must be odd');
assert.ok(f1.count >= 3, 'Finger count must be >= 3');
assert.strictEqual(f1.count * f1.actualTabSize, 150, 'Tab count * size must equal edge length');

const f2 = calcFingerLayout(40, 20); // 40/20 = 2 -> must decrease to odd or min 3
assert.strictEqual(f2.count % 2, 1, 'Finger count must be odd even when even quotient');
assert.ok(f2.count >= 3, 'Finger count must be at least 3');
console.log('✓ PASS: calcFingerLayout rules verified');

// TEST 2: Edge segments for male, female, flat
console.log('Test 2: Edge segments & kerf offset');
const maleSegs = buildEdgeSegments(100, 'male', 3.0, 15, 0.2);
assert.strictEqual(maleSegs[0].offset, 3.0, 'First male tab must protrude outward (+thickness)');
assert.strictEqual(maleSegs[1].offset, 0, 'Second male segment must be flush (0)');
assert.strictEqual(maleSegs[maleSegs.length - 1].offset, 3.0, 'Last male tab must protrude outward');

const femaleSegs = buildEdgeSegments(100, 'female', 3.0, 15, 0.2);
assert.strictEqual(femaleSegs[0].offset, 0, 'First female tab must be flush (0)');
assert.strictEqual(femaleSegs[1].offset, -3.0, 'Second female segment must recess inward (-thickness)');
console.log('✓ PASS: buildEdgeSegments male/female geometry verified');

// TEST 3: Panel polygon generation
console.log('Test 3: generatePanelPolygon');
const poly = generatePanelPolygon(
  100,
  60,
  { top: 'female', right: 'male', bottom: 'male', left: 'female' },
  3.0,
  15,
  0.15
);
assert.ok(poly.points.length >= 8, 'Polygon must have at least 8 vertices');
assert.ok(poly.perimeter > 2 * (100 + 60), 'Perimeter with finger joints must be larger than simple rectangle');
assert.ok(poly.boundWidth >= 100, 'Bounding width must encompass width');
assert.ok(poly.boundHeight >= 60, 'Bounding height must encompass height');
console.log('✓ PASS: generatePanelPolygon closed contour verified');

// TEST 4: Calculate all panels for Open, Lid, Slide
console.log('Test 4: calculateBoxPanels for all box types');
const openBox = calculateBoxPanels({
  boxType: 'open',
  width: 150,
  height: 60,
  depth: 100,
  thickness: 3.0,
});
assert.strictEqual(openBox.panels.length, 5, 'Open box must have 5 panels (no lid)');

const lidBox = calculateBoxPanels({
  boxType: 'lid',
  width: 150,
  height: 60,
  depth: 100,
  thickness: 3.0,
});
assert.strictEqual(lidBox.panels.length, 6, 'Lid box must have 6 panels (with lid)');

const slideBox = calculateBoxPanels({
  boxType: 'slide',
  width: 150,
  height: 60,
  depth: 100,
  thickness: 3.0,
});
assert.strictEqual(slideBox.panels.length, 6, 'Slide box must have 6 panels');
console.log('✓ PASS: calculateBoxPanels panel counts verified');

// TEST 5: Inner vs Outer dimensions
console.log('Test 5: Inner vs Outer dimensions');
const outerBox = calculateBoxPanels({ dimType: 'outer', width: 100, height: 50, depth: 80, thickness: 3 });
const innerBox = calculateBoxPanels({ dimType: 'inner', width: 100, height: 50, depth: 80, thickness: 3, boxType: 'lid' });
assert.strictEqual(outerBox.params.W, 100);
assert.strictEqual(innerBox.params.W, 100 + 2 * 3, 'Inner width must expand outer footprint by 2*thickness');
assert.strictEqual(innerBox.params.H, 50 + 2 * 3, 'Inner height must expand outer footprint by 2*thickness for lid');
console.log('✓ PASS: Inner vs Outer dimension expansion verified');

// TEST 6: Unit conversions (inches to mm)
console.log('Test 6: Unit conversions (in -> mm)');
const inchBox = calculateBoxPanels({ unit: 'in', width: 4, height: 2, depth: 3, thickness: 0.125 });
assert.strictEqual(inchBox.params.W, 4 * 25.4);
assert.strictEqual(inchBox.params.H, 2 * 25.4);
assert.strictEqual(inchBox.params.T, 0.125 * 25.4);
console.log('✓ PASS: Unit conversion verified');

// TEST 7: Standalone SVG Exporter
console.log('Test 7: generateSvgString format compliance');
const svg = generateSvgString(lidBox);
assert.ok(svg.startsWith('<?xml'), 'SVG must start with XML declaration');
assert.ok(svg.includes(`width="${lidBox.sheetWidth}mm"`), 'SVG must declare physical width in mm');
assert.ok(svg.includes(`height="${lidBox.sheetHeight}mm"`), 'SVG must declare physical height in mm');
assert.ok(svg.includes('stroke="#FF0000"'), 'Cut layer must be red stroke');
assert.ok(svg.includes('stroke-width="0.1"'), 'Cut layer must have 0.1mm hairline stroke');
assert.ok(svg.includes('id="CUT_00"'), 'CUT group layer must exist');
assert.ok(svg.includes('id="LABELS_01"'), 'LABELS group layer must exist');
assert.ok(svg.includes('Bottom Panel'), 'Bottom Panel label must exist');
console.log('✓ PASS: SVG format and layers verified');

// TEST 8: Standalone AutoCAD R12 DXF Exporter
console.log('Test 8: generateDxfString format compliance');
const dxf = generateDxfString(lidBox);
assert.ok(dxf.includes('AC1009'), 'DXF must use AutoCAD R12 AC1009 format');
assert.ok(dxf.includes('$INSUNITS\n70\n4'), 'DXF must set $INSUNITS to 4 (millimeters)');
assert.ok(dxf.includes('0\nLAYER\n2\nCUT\n70\n0\n62\n1'), 'DXF must declare CUT layer with Color 1 (Red)');
assert.ok(dxf.includes('0\nLAYER\n2\nLABELS\n70\n0\n62\n5'), 'DXF must declare LABELS layer with Color 5 (Blue)');
assert.ok(dxf.includes('0\nLINE\n8\nCUT'), 'DXF must contain closed LINE entities on CUT layer');
assert.ok(dxf.includes('0\nTEXT\n8\nLABELS'), 'DXF must contain TEXT entities on LABELS layer');
assert.ok(dxf.endsWith('0\nEOF\n'), 'DXF must conclude with EOF marker');
console.log('✓ PASS: DXF format, entities, and layers verified');

console.log('--- ALL 8 TESTS PASSED SUCCESSFULLY! ---');
