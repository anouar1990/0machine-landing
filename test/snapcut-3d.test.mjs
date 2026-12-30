import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  SNAPCUT_CATEGORIES,
  SNAPCUT_PARTS,
  SNAPCUT_PARTS_MAP,
  SNAPCUT_TEMPLATES,
  clampSnapCutSettings,
  getEffectiveSlotWidth,
  resolvePartGeometry,
} from "../app/tools/snapcut-3d/lib/SnapCutParts.js";
import {
  buildFitTestSvg,
  buildSnapCutDxf,
  buildSnapCutSvg,
  computePartLabelPlacement,
  packSnapCutSheets,
  validateExportPayload,
} from "../app/tools/snapcut-3d/lib/SnapCutExporter.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function rectsOverlap(a, b, tol = 0.01) {
  return (
    a.x < b.x + b.width - tol &&
    a.x + a.width > b.x + tol &&
    a.y < b.y + b.height - tol &&
    a.y + a.height > b.y + tol
  );
}

test("SnapCut 3D catalog has >= 50 unique parts across all 6 categories", () => {
  assert.ok(SNAPCUT_PARTS.length >= 50, `Expected >= 50 parts, got ${SNAPCUT_PARTS.length}`);
  assert.equal(SNAPCUT_PARTS_MAP.size, SNAPCUT_PARTS.length, "Part IDs must be unique");

  const expectedCats = ["beams", "panels", "vehicles", "marine", "motion", "connectors"];
  for (const cat of expectedCats) {
    assert.ok(
      SNAPCUT_CATEGORIES.some((c) => c.id === cat),
      `Missing category definition: ${cat}`
    );
    const count = SNAPCUT_PARTS.filter((p) => p.category === cat).length;
    assert.ok(count >= 6, `Category ${cat} should have >= 6 parts, got ${count}`);
  }
});

test("Every part produces valid closed outer polygon and contained holes across T & kerf values", () => {
  const configs = [
    { thickness: 3, kerf: 0 },
    { thickness: 3, kerf: 0.15 },
    { thickness: 4, kerf: 0.15 },
    { thickness: 6, kerf: 0.25 },
  ];

  for (const cfg of configs) {
    const slotW = getEffectiveSlotWidth(cfg.thickness, cfg.kerf);
    assert.ok(slotW >= 0.5 && slotW <= cfg.thickness);

    for (const part of SNAPCUT_PARTS) {
      const geo = resolvePartGeometry(part.id, cfg);
      assert.ok(geo, `Failed to resolve ${part.id}`);
      assert.ok(geo.outer.length >= 3, `${part.id} outer needs >= 3 points`);
      assert.ok(geo.width > 0 && geo.height > 0, `${part.id} needs positive dimensions`);

      for (const pt of geo.outer) {
        assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `${part.id} outer has non-finite point`);
      }

      for (const hole of geo.holes) {
        assert.ok(hole.length >= 3, `${part.id} hole needs >= 3 points`);
        for (const pt of hole) {
          assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `${part.id} hole has non-finite point`);
          assert.ok(
            pt.x >= geo.minX - 0.05 && pt.x <= geo.maxX + 0.05 &&
            pt.y >= geo.minY - 0.05 && pt.y <= geo.maxY + 0.05,
            `${part.id} hole escapes outer bounds at T=${cfg.thickness}, K=${cfg.kerf}`
          );
        }
      }
    }
  }
});

test("Starter templates reference valid parts and share >= 5 universal parts across models", () => {
  const nonBlank = SNAPCUT_TEMPLATES.filter((t) => t.id !== "blank");
  assert.ok(nonBlank.length >= 4, "Expected at least 4 starter templates");

  const usageCount = new Map();
  for (const tpl of nonBlank) {
    assert.ok(tpl.items.length >= 10, `${tpl.id} should have >= 10 parts`);
    const seenInTpl = new Set();
    for (const item of tpl.items) {
      assert.ok(SNAPCUT_PARTS_MAP.has(item.partId), `${tpl.id} references unknown part ${item.partId}`);
      assert.equal(item.pos.length, 3);
      assert.equal(item.rot.length, 3);
      seenInTpl.add(item.partId);
    }
    for (const pid of seenInTpl) {
      usageCount.set(pid, (usageCount.get(pid) || 0) + 1);
    }
  }

  const sharedAcrossModels = [...usageCount.entries()].filter(([, n]) => n >= 2);
  assert.ok(
    sharedAcrossModels.length >= 5,
    `Expected >= 5 shared universal parts across templates, got ${sharedAcrossModels.length}`
  );
});

test("packSnapCutSheets packs 100% of items without overlap across single and multi-sheet beds", () => {
  const car = SNAPCUT_TEMPLATES.find((t) => t.id === "race-car");

  // Single roomy sheet
  const single = packSnapCutSheets(car.items, { sheetWidth: 600, sheetHeight: 400, thickness: 3, kerf: 0.15 });
  assert.equal(single.stats.totalParts, car.items.length);
  assert.equal(single.stats.sheetCount, 1);
  assert.ok(single.stats.yieldPct > 0 && single.stats.yieldPct <= 100);
  assert.ok(single.stats.totalCutLengthMm > 0);
  assert.ok(single.stats.estimatedCutMinutes > 0);

  // Check zero overlap on sheet 1
  const ps = single.sheets[0].placements;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      assert.equal(
        rectsOverlap(ps[i], ps[j]),
        false,
        `Parts ${ps[i].partId} and ${ps[j].partId} overlap on sheet`
      );
    }
  }

  // Tight bed forces multi-sheet spill
  const multi = packSnapCutSheets(car.items, { sheetWidth: 160, sheetHeight: 160, thickness: 3, kerf: 0.15 });
  assert.equal(multi.stats.totalParts, car.items.length);
  assert.ok(multi.stats.sheetCount >= 2, `Expected multi-sheet spill, got ${multi.stats.sheetCount}`);
  const totalPlaced = multi.sheets.reduce((acc, s) => acc + s.placements.length, 0);
  assert.equal(totalPlaced, car.items.length);
});

test("buildSnapCutSvg, buildSnapCutDxf, and buildFitTestSvg produce valid laser CAD outputs", () => {
  const boat = SNAPCUT_TEMPLATES.find((t) => t.id === "sailboat");
  const packed = packSnapCutSheets(boat.items, { thickness: 4, kerf: 0.2, sheetWidth: 600, sheetHeight: 400 });

  const svg = buildSnapCutSvg(packed, { includeLabels: true });
  assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes("mm\""));
  assert.ok(svg.includes('id="C00-CUT"'));
  assert.ok(svg.includes("#EF4444"));
  assert.ok(!svg.includes("PREVIEW-WATERMARK"));

  const dxf = buildSnapCutDxf(packed, { includeLabels: true });
  assert.ok(dxf.includes("AC1009"));
  assert.ok(dxf.includes("CUT"));
  assert.ok(dxf.includes("POLYLINE"));
  assert.ok(dxf.includes("EOF"));

  const fitSvg = buildFitTestSvg(4, 0.2);
  assert.ok(fitSvg.includes("T=4mm"));
  assert.ok(fitSvg.includes("K=0.2mm"));
  assert.ok(fitSvg.includes("3.75"));
  assert.ok(fitSvg.includes("3.8"));
  assert.ok(fitSvg.includes("3.85"));
  assert.ok(fitSvg.includes("#EF4444"));
});

test("validateExportPayload enforces format, part count, and known partId allowlist", () => {
  assert.equal(validateExportPayload(null).ok, false);
  assert.equal(validateExportPayload({ format: "pdf", items: [{ partId: "beam-3" }] }).ok, false);
  assert.equal(validateExportPayload({ format: "svg", items: [] }).ok, false);
  assert.equal(validateExportPayload({ format: "svg", items: [{ partId: "hack-part" }] }).ok, false);

  const tooMany = Array.from({ length: 251 }, () => ({ partId: "beam-3" }));
  assert.equal(validateExportPayload({ format: "dxf", items: tooMany }).ok, false);

  const ok = validateExportPayload({
    format: "dxf",
    projectName: "My Race Car!!",
    items: [{ id: "1", partId: "beam-3" }],
    settings: { thickness: 99, kerf: -1 },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.projectName, "my-race-car");
  assert.equal(ok.settings.thickness, 12);
  assert.equal(ok.settings.kerf, 0);
  assert.deepEqual(clampSnapCutSettings({ thickness: 3 }), {
    thickness: 3,
    kerf: 0.15,
    sheetWidth: 600,
    sheetHeight: 400,
    partSpacing: 4,
    sheetMargin: 8,
    includeLabels: true,
  });
});

test("Server export route enforces Supabase auth, Pro entitlement, and no-store headers", () => {
  const routePath = path.join(rootDir, "app/api/tools/snapcut-export/route.js");
  const src = fs.readFileSync(routePath, "utf8");
  assert.ok(src.includes("extractBearerToken"));
  assert.ok(src.includes("supabaseAdmin.auth.getUser"));
  assert.ok(src.includes("hasPaidVaultEntitlement"));
  assert.ok(src.includes("isVerifiedVaultAdmin"));
  assert.ok(src.includes("UPGRADE_REQUIRED"));
  assert.ok(src.includes("no-store"));
  assert.ok(!src.includes("body.isPro"));
  assert.ok(!src.includes("body.bypass"));
});

test("Smart P# label placement, lead-magnet exclusion, and Tools Hub WebP assets", () => {
  // Tiny clips and narrow axles should suppress labels
  assert.equal(computePartLabelPlacement({ index: 1, x: 10, y: 10, width: 16, height: 14 }), null);
  assert.equal(computePartLabelPlacement({ index: 2, x: 10, y: 10, width: 60, height: 6 }), null);

  // Standard parts get centered, scaled labels inside bounds
  const lbl = computePartLabelPlacement({ index: 7, x: 20, y: 30, width: 80, height: 40 });
  assert.ok(lbl);
  assert.equal(lbl.text, "P7");
  assert.equal(lbl.x, 60);
  assert.ok(lbl.y > 30 && lbl.y < 70);
  assert.ok(lbl.fontSize >= 2.2 && lbl.fontSize <= 3.6);

  // Lead-magnet popup excludes /tools/snapcut-3d
  const popupSrc = fs.readFileSync(path.join(rootDir, "app/components/LeadMagnetPopup.js"), "utf8");
  assert.ok(popupSrc.includes('"/tools/snapcut-3d"'));

  // Dedicated before/after WebP thumbnails exist
  assert.ok(fs.existsSync(path.join(rootDir, "public/assets/tools-compare/snapcut-before.webp")));
  assert.ok(fs.existsSync(path.join(rootDir, "public/assets/tools-compare/snapcut-after.webp")));
});
