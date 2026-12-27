/**
 * 0Machine CAD Vector Export Engine (Web)
 * Generates standard AutoCAD DXF R12 and clean SVG files compatible with:
 * LightBurn, LaserGRBL, RDWorks, AutoCAD, Fusion 360, Illustrator, Inkscape.
 */

export function triggerDownload(filename, content, mimeType = "application/dxf") {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function triggerBinaryDownload(filename, bytes, mimeType = "image/bmp") {
  if (typeof window === "undefined") return;
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Encodes a standard uncompressed 8-bit indexed grayscale Windows BMP.
 * Compatible with LightBurn, EzCad, xTool, and CNC heightmap pipelines.
 */
export function buildGrayscaleBmpUint8Array(width, height, grayPixels) {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const rowStride = (w + 3) & ~3; // Rows must align to 4-byte boundaries
  const pixelDataSize = rowStride * h;
  const paletteSize = 256 * 4;
  const headerSize = 14 + 40;
  const offsetToPixels = headerSize + paletteSize; // 1078 bytes
  const fileSize = offsetToPixels + pixelDataSize;

  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  // BITMAPFILEHEADER (14 bytes)
  out[0] = 0x42; // 'B'
  out[1] = 0x4d; // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, 0, true);
  view.setUint32(10, offsetToPixels, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, w, true);
  view.setInt32(22, h, true); // Positive = bottom-up row order
  view.setUint16(26, 1, true); // Planes
  view.setUint16(28, 8, true); // 8-bit grayscale indexed
  view.setUint32(30, 0, true); // BI_RGB (uncompressed)
  view.setUint32(34, pixelDataSize, true);
  view.setInt32(38, 11811, true); // ~300 DPI horizontal
  view.setInt32(42, 11811, true); // ~300 DPI vertical
  view.setUint32(46, 256, true);
  view.setUint32(50, 256, true);

  // 256-entry grayscale BGRA palette
  for (let i = 0; i < 256; i++) {
    const p = headerSize + i * 4;
    out[p] = i;
    out[p + 1] = i;
    out[p + 2] = i;
    out[p + 3] = 0;
  }

  // Pixel data stored bottom-up
  for (let y = 0; y < h; y++) {
    const srcRow = (h - 1 - y) * w;
    const dstRow = offsetToPixels + y * rowStride;
    for (let x = 0; x < w; x++) {
      const val = grayPixels[srcRow + x] ?? 0;
      out[dstRow + x] = val < 0 ? 0 : val > 255 ? 255 : val | 0;
    }
  }

  return out;
}

export function generateDxfString({ lines = [], polylines = [], circles = [], texts = [] }) {
  const out = [];

  // Header section
  out.push("0", "SECTION", "2", "HEADER");
  out.push("9", "$ACADVER", "1", "AC1009"); // AutoCAD R12 standard
  out.push("9", "$INSUNITS", "70", "4");    // Millimeters
  out.push("0", "ENDSEC");

  // Tables section (Layers)
  out.push("0", "SECTION", "2", "TABLES");
  out.push("0", "TABLE", "2", "LAYER", "70", "2");
  out.push("0", "LAYER", "2", "CUT", "70", "0", "62", "1", "6", "CONTINUOUS"); // Color 1: Red
  out.push("0", "LAYER", "2", "ENGRAVE", "70", "0", "62", "5", "6", "CONTINUOUS"); // Color 5: Blue
  out.push("0", "ENDTAB");
  out.push("0", "ENDSEC");

  // Entities section
  out.push("0", "SECTION", "2", "ENTITIES");

  // Straight Lines
  for (const line of lines) {
    out.push("0", "LINE");
    out.push("8", line.layer || "CUT");
    out.push("10", Number(line.x1).toFixed(3));
    out.push("20", Number(line.y1).toFixed(3));
    out.push("30", "0.0");
    out.push("11", Number(line.x2).toFixed(3));
    out.push("21", Number(line.y2).toFixed(3));
    out.push("31", "0.0");
  }

  // 2D Polylines
  for (const poly of polylines) {
    if (!poly.points || poly.points.length < 2) continue;
    out.push("0", "POLYLINE");
    out.push("8", poly.layer || "CUT");
    out.push("66", "1");
    out.push("70", poly.closed ? "1" : "0");
    out.push("10", "0.0");
    out.push("20", "0.0");
    out.push("30", "0.0");

    for (const pt of poly.points) {
      out.push("0", "VERTEX");
      out.push("8", poly.layer || "CUT");
      out.push("10", Number(pt.x).toFixed(3));
      out.push("20", Number(pt.y).toFixed(3));
      out.push("30", "0.0");
    }
    out.push("0", "SEQEND");
  }

  // Native R12 Circles (ideal for perforated laser cut-through dots)
  for (const c of circles) {
    if (!Number.isFinite(c?.cx) || !Number.isFinite(c?.cy) || !Number.isFinite(c?.r) || c.r <= 0) {
      continue;
    }
    out.push("0", "CIRCLE");
    out.push("8", c.layer || "CUT");
    out.push("10", Number(c.cx).toFixed(3));
    out.push("20", Number(c.cy).toFixed(3));
    out.push("30", "0.0");
    out.push("40", Number(c.r).toFixed(3));
  }

  // Text Entities
  for (const txt of texts) {
    out.push("0", "TEXT");
    out.push("8", txt.layer || "ENGRAVE");
    out.push("10", Number(txt.x).toFixed(3));
    out.push("20", Number(txt.y).toFixed(3));
    out.push("30", "0.0");
    out.push("40", Number(txt.height || 2.5).toFixed(3));
    out.push("1", String(txt.text));
  }

  out.push("0", "ENDSEC");
  out.push("0", "EOF");

  return out.join("\r\n");
}

