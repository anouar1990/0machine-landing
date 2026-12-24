"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { UploadCloud, MessageCircle, Copy, Check, Minus, Plus } from "lucide-react";

const DEMO_CONFIG = {
  shop: "0Machine Custom Laser",
  whatsapp: "",
  currency: "$",
  machineRatePerMin: 0.75,
  markupPct: 45,
  minOrder: 15,
  materials: [
    { id: "birch_3", name: "Baltic Birch Plywood", thicknessMm: 3, pricePerSqm: 28, speedMmS: 22 },
    { id: "acrylic_3", name: "Black Cast Acrylic", thicknessMm: 3, pricePerSqm: 45, speedMmS: 18 },
    { id: "acrylic_5", name: "Clear Cast Acrylic", thicknessMm: 5, pricePerSqm: 68, speedMmS: 10 },
    { id: "slate_5", name: "Engraved Slate", thicknessMm: 5, pricePerSqm: 55, speedMmS: 35 },
  ],
};

function decodeBase64UrlJson(encoded) {
  try {
    if (!encoded || typeof encoded !== "string") return null;
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

function measureSvgPathLength(d) {
  const cmds = d.match(/([a-df-z][^a-df-z]*)/gi) || [];
  let cx = 0, cy = 0, sx = 0, sy = 0, len = 0;
  for (const c of cmds) {
    const t = c[0];
    const nums = (c.slice(1).match(/[-+]?(?:\d*\.\d+|\d+)/g) || []).map(Number);
    if (t === "M" || t === "m") {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const nx = t === "M" ? nums[i] : cx + nums[i];
        const ny = t === "M" ? nums[i + 1] : cy + nums[i + 1];
        if (i === 0) { sx = nx; sy = ny; } else { len += Math.hypot(nx - cx, ny - cy); }
        cx = nx; cy = ny;
      }
    } else if (t === "L" || t === "l") {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const nx = t === "L" ? nums[i] : cx + nums[i];
        const ny = t === "L" ? nums[i + 1] : cy + nums[i + 1];
        len += Math.hypot(nx - cx, ny - cy);
        cx = nx; cy = ny;
      }
    } else if (t === "H" || t === "h") {
      for (const v of nums) {
        const nx = t === "H" ? v : cx + v;
        len += Math.abs(nx - cx);
        cx = nx;
      }
    } else if (t === "V" || t === "v") {
      for (const v of nums) {
        const ny = t === "V" ? v : cy + v;
        len += Math.abs(ny - cy);
        cy = ny;
      }
    } else if (t === "C" || t === "c") {
      for (let i = 0; i + 5 < nums.length; i += 6) {
        const nx = t === "C" ? nums[i + 4] : cx + nums[i + 4];
        const ny = t === "C" ? nums[i + 5] : cy + nums[i + 5];
        len += Math.hypot(nx - cx, ny - cy) * 1.15;
        cx = nx; cy = ny;
      }
    } else if (t === "Q" || t === "q") {
      for (let i = 0; i + 3 < nums.length; i += 4) {
        const nx = t === "Q" ? nums[i + 2] : cx + nums[i + 2];
        const ny = t === "Q" ? nums[i + 3] : cy + nums[i + 3];
        len += Math.hypot(nx - cx, ny - cy) * 1.08;
        cx = nx; cy = ny;
      }
    } else if (t === "Z" || t === "z") {
      len += Math.hypot(sx - cx, sy - cy);
      cx = sx; cy = sy;
    }
  }
  return len;
}

function measureSvgText(raw) {
  let widthMm = 150;
  let heightMm = 100;
  const vb = raw.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (vb) {
    const p = vb[1].trim().split(/[\s,]+/).map(Number);
    if (p.length === 4 && p[2] > 0 && p[3] > 0) {
      widthMm = p[2];
      heightMm = p[3];
    }
  } else {
    const wm = raw.match(/\bwidth\s*=\s*["']([\d.]+)/i);
    const hm = raw.match(/\bheight\s*=\s*["']([\d.]+)/i);
    if (wm) widthMm = parseFloat(wm[1]) || 150;
    if (hm) heightMm = parseFloat(hm[1]) || 100;
  }

  let cutLen = 0;
  let m;
  const lineRe = /<line\b[^>]*>/gi;
  while ((m = lineRe.exec(raw)) !== null) {
    const t = m[0];
    const g = (a) => parseFloat((t.match(new RegExp(`\\b${a}\\s*=\\s*["']([-\\d.]+)`, "i")) || [])[1] || "0");
    cutLen += Math.hypot(g("x2") - g("x1"), g("y2") - g("y1"));
  }
  const rectRe = /<rect\b[^>]*>/gi;
  while ((m = rectRe.exec(raw)) !== null) {
    const t = m[0];
    const g = (a) => parseFloat((t.match(new RegExp(`\\b${a}\\s*=\\s*["']([-\\d.]+)`, "i")) || [])[1] || "0");
    cutLen += 2 * (g("width") + g("height"));
  }
  const circRe = /<circle\b[^>]*>/gi;
  while ((m = circRe.exec(raw)) !== null) {
    const r = parseFloat((m[0].match(/\br\s*=\s*["']([\d.]+)/i) || [])[1] || "0");
    cutLen += 2 * Math.PI * r;
  }
  const ellRe = /<ellipse\b[^>]*>/gi;
  while ((m = ellRe.exec(raw)) !== null) {
    const t = m[0];
    const rx = parseFloat((t.match(/\brx\s*=\s*["']([\d.]+)/i) || [])[1] || "0");
    const ry = parseFloat((t.match(/\bry\s*=\s*["']([\d.]+)/i) || [])[1] || "0");
    cutLen += Math.PI * (rx + ry);
  }
  const polyRe = /<(polygon|polyline)\b[^>]*\bpoints\s*=\s*["']([^"']+)["'][^>]*>/gi;
  while ((m = polyRe.exec(raw)) !== null) {
    const isPoly = m[1].toLowerCase() === "polygon";
    const nums = (m[2].match(/[-+]?(?:\d*\.\d+|\d+)/g) || []).map(Number);
    for (let i = 0; i + 3 < nums.length; i += 2) {
      cutLen += Math.hypot(nums[i + 2] - nums[i], nums[i + 3] - nums[i + 1]);
    }
    if (isPoly && nums.length >= 4) {
      cutLen += Math.hypot(nums[0] - nums[nums.length - 2], nums[1] - nums[nums.length - 1]);
    }
  }
  const pathRe = /<path\b[^>]*\bd\s*=\s*["']([^"']+)["'][^>]*>/gi;
  while ((m = pathRe.exec(raw)) !== null) {
    cutLen += measureSvgPathLength(m[1]);
  }

  if (cutLen < 10) {
    cutLen = 2 * (widthMm + heightMm) * 1.4;
  }
  return {
    widthMm: Math.round(Math.max(10, widthMm)),
    heightMm: Math.round(Math.max(10, heightMm)),
    cutLengthMm: Math.round(cutLen),
  };
}

function measureDxfText(raw) {
  const lines = raw.split(/\r?\n/).map((l) => l.trim());
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let cutLen = 0;
  const expand = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  let i = 0;
  while (i + 1 < lines.length) {
    if (lines[i] === "0") {
      const entity = lines[i + 1].toUpperCase();
      if (entity === "LINE" || entity === "CIRCLE" || entity === "ARC" || entity === "LWPOLYLINE") {
        const props = {};
        const polyPts = [];
        let j = i + 2;
        while (j + 1 < lines.length && lines[j] !== "0") {
          const code = lines[j];
          const val = parseFloat(lines[j + 1]);
          if (entity === "LWPOLYLINE" && code === "10") {
            polyPts.push({ x: val, y: 0 });
          } else if (entity === "LWPOLYLINE" && code === "20" && polyPts.length > 0) {
            polyPts[polyPts.length - 1].y = val;
          } else {
            props[code] = val;
          }
          j += 2;
        }
        if (entity === "LINE") {
          const x1 = props["10"] || 0, y1 = props["20"] || 0, x2 = props["11"] || 0, y2 = props["21"] || 0;
          expand(x1, y1); expand(x2, y2);
          cutLen += Math.hypot(x2 - x1, y2 - y1);
        } else if (entity === "CIRCLE") {
          const cx = props["10"] || 0, cy = props["20"] || 0, r = Math.abs(props["40"] || 0);
          expand(cx - r, cy - r); expand(cx + r, cy + r);
          cutLen += 2 * Math.PI * r;
        } else if (entity === "ARC") {
          const cx = props["10"] || 0, cy = props["20"] || 0, r = Math.abs(props["40"] || 0);
          const a0 = props["50"] || 0, a1 = props["51"] || 360;
          const sweep = ((a1 - a0 + 360) % 360) || 360;
          expand(cx - r, cy - r); expand(cx + r, cy + r);
          cutLen += 2 * Math.PI * r * (sweep / 360);
        } else if (entity === "LWPOLYLINE" && polyPts.length >= 2) {
          for (let k = 0; k < polyPts.length; k++) {
            expand(polyPts[k].x, polyPts[k].y);
            if (k > 0) {
              cutLen += Math.hypot(polyPts[k].x - polyPts[k - 1].x, polyPts[k].y - polyPts[k - 1].y);
            }
          }
          if (((props["70"] || 0) & 1) === 1) {
            const first = polyPts[0], last = polyPts[polyPts.length - 1];
            cutLen += Math.hypot(first.x - last.x, first.y - last.y);
          }
        }
        i = j;
        continue;
      }
    }
    i += 1;
  }

  const widthMm = Number.isFinite(minX) && maxX > minX ? Math.round(maxX - minX) : 150;
  const heightMm = Number.isFinite(minY) && maxY > minY ? Math.round(maxY - minY) : 100;
  return {
    widthMm: Math.max(10, widthMm),
    heightMm: Math.max(10, heightMm),
    cutLengthMm: Math.max(10, Math.round(cutLen > 5 ? cutLen : 2 * (widthMm + heightMm) * 1.4)),
  };
}

function buildSafePreviewUri(rawSvg) {
  const safe = rawSvg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\bon[a-z]+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/javascript\s*:/gi, "");
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safe)}`;
}

function QuoteInner() {
  const searchParams = useSearchParams();
  const rawConfig = searchParams.get("c") || "";
  const fileRef = useRef(null);

  const config = useMemo(() => {
    const decoded = decodeBase64UrlJson(rawConfig);
    if (!decoded || typeof decoded !== "object") return DEMO_CONFIG;
    const mats = Array.isArray(decoded.materials) && decoded.materials.length > 0
      ? decoded.materials.slice(0, 8).map((m, idx) => ({
          id: String(m.id || `m_${idx}`).slice(0, 24),
          name: String(m.name || "Material").slice(0, 40),
          thicknessMm: Math.max(0.5, Math.min(50, Number(m.thicknessMm) || 3)),
          pricePerSqm: Math.max(1, Math.min(5000, Number(m.pricePerSqm) || 35)),
          speedMmS: Math.max(1, Math.min(1000, Number(m.speedMmS) || 20)),
        }))
      : DEMO_CONFIG.materials;
    return {
      shop: String(decoded.shop || DEMO_CONFIG.shop).slice(0, 60),
      whatsapp: String(decoded.whatsapp || "").replace(/[^\d]/g, "").slice(0, 18),
      currency: String(decoded.currency || "$").slice(0, 6),
      machineRatePerMin: Math.max(0.05, Math.min(100, Number(decoded.machineRatePerMin) || 0.75)),
      markupPct: Math.max(0, Math.min(300, Number(decoded.markupPct) || 45)),
      minOrder: Math.max(0, Math.min(10000, Number(decoded.minOrder) || 15)),
      materials: mats,
    };
  }, [rawConfig]);

  const [fileName, setFileName] = useState("");
  const [svgPreviewUri, setSvgPreviewUri] = useState("");
  const [widthMm, setWidthMm] = useState(150);
  const [heightMm, setHeightMm] = useState(100);
  const [cutLengthMm, setCutLengthMm] = useState(700);
  const [selectedMatId, setSelectedMatId] = useState(config.materials[0].id);
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);

  const selectedMat = config.materials.find((m) => m.id === selectedMatId) || config.materials[0];

  const handleFile = async (file) => {
    if (!file) return;
    setFileName(file.name);
    const lower = file.name.toLowerCase();
    const txt = await file.text();
    if (lower.endsWith(".svg")) {
      const metrics = measureSvgText(txt);
      setWidthMm(metrics.widthMm);
      setHeightMm(metrics.heightMm);
      setCutLengthMm(metrics.cutLengthMm);
      setSvgPreviewUri(buildSafePreviewUri(txt));
    } else if (lower.endsWith(".dxf")) {
      const metrics = measureDxfText(txt);
      setWidthMm(metrics.widthMm);
      setHeightMm(metrics.heightMm);
      setCutLengthMm(metrics.cutLengthMm);
      setSvgPreviewUri("");
    }
  };

  const estimate = useMemo(() => {
    const areaSqm = (widthMm * heightMm) / 1_000_000;
    const matCost = areaSqm * selectedMat.pricePerSqm * 1.25;
    const runtimeMin = cutLengthMm / Math.max(1, selectedMat.speedMmS * 60);
    const machineCost = Math.max(0.5, runtimeMin) * config.machineRatePerMin;
    const baseUnit = matCost + machineCost;
    const unitPrice = baseUnit * (1 + config.markupPct / 100);
    const bulkDiscountPct = qty >= 50 ? 20 : qty >= 20 ? 12 : qty >= 10 ? 6 : 0;
    const finalUnit = unitPrice * (1 - bulkDiscountPct / 100);
    const subtotal = finalUnit * qty;
    const total = Math.max(config.minOrder, subtotal);
    return {
      unit: total / qty,
      total,
      bulkDiscountPct,
      runtimeMin: Math.max(0.5, runtimeMin * qty),
    };
  }, [widthMm, heightMm, cutLengthMm, selectedMat, qty, config]);

  const quoteSummary = `Hi ${config.shop}! Instant quote request:\n• File: ${fileName || "Custom dimensions"}\n• Size: ${widthMm} × ${heightMm} mm\n• Cut path: ${cutLengthMm} mm\n• Material: ${selectedMat.name} (${selectedMat.thicknessMm}mm)\n• Quantity: ${qty}\n• Estimated Total: ${config.currency}${estimate.total.toFixed(2)}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(quoteSummary).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <main className="min-h-screen bg-[#09090B] text-[#FAFAFA] px-4 py-10 flex flex-col items-center">
      <div className="w-full max-w-xl space-y-5">
        <div className="text-center space-y-1.5">
          <div className="text-xs font-medium text-[#A1A1AA]">Instant laser quote</div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{config.shop}</h1>
          <p className="text-sm text-[#A1A1AA]">
            Upload your SVG or DXF, pick a material, and see your estimate instantly.
          </p>
        </div>

        {/* Upload Dropzone */}
        <div
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="cursor-pointer rounded-xl border border-dashed border-white/[0.16] hover:border-[#FE7733]/60 bg-[#111113] p-5 text-center transition"
        >
          <input
            ref={fileRef}
            type="file"
            accept=".svg,.dxf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          {svgPreviewUri ? (
            <div className="flex flex-col items-center gap-2">
              <div className="rounded-lg border border-white/[0.08] bg-[#0C0C0E] p-3 flex items-center justify-center max-h-40 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={svgPreviewUri} alt="Uploaded vector preview" className="max-h-32 max-w-full object-contain" />
              </div>
              <div className="text-xs font-medium text-[#FAFAFA]">{fileName}</div>
              <div className="text-[11px] text-[#71717A] tabular-nums">
                Detected {widthMm} × {heightMm} mm · {cutLengthMm} mm cut path · Click to replace
              </div>
            </div>
          ) : (
            <>
              <UploadCloud size={24} className="mx-auto text-[#FE7733] mb-2" />
              <div className="text-sm font-medium">
                {fileName ? fileName : "Drop your SVG or DXF file here"}
              </div>
              <div className="text-xs text-[#71717A] mt-1 tabular-nums">
                {fileName
                  ? `Measured ${widthMm} × ${heightMm} mm · ${cutLengthMm} mm cut path · Click to replace`
                  : "Supports vector SVG & ASCII DXF — or adjust dimensions below"}
              </div>
            </>
          )}
        </div>

        {/* Dimensions & Material */}
        <div className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="quoteWidthInput" className="block text-xs font-medium text-[#A1A1AA] mb-1">
                Width (mm)
              </label>
              <input
                id="quoteWidthInput"
                type="number"
                value={widthMm}
                onChange={(e) => {
                  const v = Math.max(10, Number(e.target.value) || 10);
                  setWidthMm(v);
                  if (!fileName) setCutLengthMm(Math.round(2 * (v + heightMm) * 1.4));
                }}
                className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 text-sm text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#FE7733]"
              />
            </div>
            <div>
              <label htmlFor="quoteHeightInput" className="block text-xs font-medium text-[#A1A1AA] mb-1">
                Height (mm)
              </label>
              <input
                id="quoteHeightInput"
                type="number"
                value={heightMm}
                onChange={(e) => {
                  const v = Math.max(10, Number(e.target.value) || 10);
                  setHeightMm(v);
                  if (!fileName) setCutLengthMm(Math.round(2 * (widthMm + v) * 1.4));
                }}
                className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 text-sm text-[#FAFAFA] tabular-nums focus:outline-none focus:border-[#FE7733]"
              />
            </div>
          </div>

          <div>
            <div className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Select material
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {config.materials.map((m) => {
                const active = m.id === selectedMat.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMatId(m.id)}
                    className={`text-left px-3 py-2.5 rounded-lg border text-sm transition cursor-pointer ${
                      active
                        ? "border-[#FE7733]/50 bg-[#FE7733]/12 text-[#FAFAFA]"
                        : "border-white/[0.08] bg-[#09090B] text-[#A1A1AA] hover:border-white/[0.18]"
                    }`}
                  >
                    <div className="font-medium">{m.name}</div>
                    <div className="text-xs font-mono text-[#71717A] tabular-nums">{m.thicknessMm} mm thick</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-xs font-medium text-[#A1A1AA]">Quantity</div>
              <div className={`text-xs mt-0.5 ${estimate.bulkDiscountPct > 0 ? "text-[#B1FA63]" : "text-[#71717A]"}`}>
                {estimate.bulkDiscountPct > 0
                  ? `${estimate.bulkDiscountPct}% bulk discount applied`
                  : "Bulk discounts start at 10 pcs"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-lg border border-white/[0.1] bg-[#09090B] flex items-center justify-center hover:bg-[#18181B] cursor-pointer"
              >
                <Minus size={14} />
              </button>
              <input
                type="number"
                aria-label="Quantity"
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.min(5000, Math.round(Number(e.target.value) || 1))))}
                className="w-16 text-center rounded-lg border border-white/[0.1] bg-[#09090B] py-1.5 text-sm font-medium font-mono tabular-nums"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => Math.min(5000, q + 1))}
                className="w-8 h-8 rounded-lg border border-white/[0.1] bg-[#09090B] flex items-center justify-center hover:bg-[#18181B] cursor-pointer"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Estimate card */}
        <div className="rounded-xl border border-[#FE7733]/35 bg-[#111113] p-5 space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-xs font-medium text-[#A1A1AA]">Estimated total</div>
              <div className="text-3xl sm:text-4xl font-semibold text-[#FAFAFA] mt-0.5 tabular-nums">
                {config.currency}
                {estimate.total.toFixed(2)}
              </div>
            </div>
            <div className="text-right text-xs text-[#A1A1AA] font-mono tabular-nums">
              <div>{config.currency}{estimate.unit.toFixed(2)} / unit</div>
              <div>~{Math.ceil(estimate.runtimeMin)} min laser</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {config.whatsapp && (
              <a
                href={`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(quoteSummary)}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#25D366] hover:bg-[#1fb85a] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                <MessageCircle size={16} />
                <span>Send order on WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#FE7733] hover:bg-[#E86522] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? "Quote copied" : "Copy quote summary"}</span>
            </button>
          </div>
        </div>

        <div className="text-center text-xs text-[#71717A] pt-1">
          Powered by{" "}
          <Link href="/" className="text-[#FE7733] hover:underline font-medium">
            0Machine
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function InstantQuotePage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#09090B] flex items-center justify-center text-[#A1A1AA] text-sm">Loading quote calculator...</main>}>
      <QuoteInner />
    </Suspense>
  );
}
