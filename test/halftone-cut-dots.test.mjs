import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { generateDxfString } from '../app/lib/cad-export.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('generateDxfString emits valid native AutoCAD R12 CIRCLE entities', () => {
  const dxf = generateDxfString({
    circles: [
      { cx: 10, cy: 20, r: 2.5, layer: 'CUT' },
      { cx: 30.5, cy: 40.25, r: 1.2, layer: 'ENGRAVE' },
      { cx: 0, cy: 0, r: 0, layer: 'CUT' }, // skipped
    ],
  });

  assert.match(dxf, /0\r\nCIRCLE\r\n8\r\nCUT\r\n10\r\n10\.000\r\n20\r\n20\.000\r\n30\r\n0\.0\r\n40\r\n2\.500/);
  assert.match(dxf, /0\r\nCIRCLE\r\n8\r\nENGRAVE\r\n10\r\n30\.500\r\n20\r\n40\.250\r\n30\r\n0\.0\r\n40\r\n1\.200/);
  assert.doesNotMatch(dxf, /40\r\n0\.000/);
});

test('Halftone Studio wires Cut-Through Dots mode, bridge safety, backlit preview, and DXF export', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'app/tools/halftone-generator/page.js'),
    'utf8'
  );

  assert.match(src, /outputMode/);
  assert.match(src, /minBridgeMm/);
  assert.match(src, /minHoleMm/);
  assert.match(src, /CUT_DOTS_C00/);
  assert.match(src, /stroke="#FF0000"/);
  assert.match(src, /handleDownloadDxf/);
  assert.match(src, /generateDxfString/);
  assert.match(src, /id:\s*"backlit"/);
});
