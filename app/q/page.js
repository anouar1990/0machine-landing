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
  const lineRe = /<line\b[^>]*>/gi;
  let m;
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
    const t = m[0];
    const r = parseFloat((t.match(/\br\s*=\s*["']([\d.]+)/i) || [])[1] || "0");
    cutLen += 2 * Math.PI * r;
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
    if (file.name.toLowerCase().endsWith(".svg")) {
      const txt = await file.text();
      const metrics = measureSvgText(txt);
      setWidthMm(metrics.widthMm);
      setHeightMm(metrics.heightMm);
      setCutLengthMm(metrics.cutLengthMm);
    } else {
      // Fallback estimate for DXF if dropped quickly
      setCutLengthMm(Math.round(2 * (widthMm + heightMm) * 1.4));
    }
  };

  // Price calculation (buyer never sees internal markup % or cost rates)
  const estimate = useMemo(() => {
    const areaSqm = (widthMm * heightMm) / 1_000_000;
    const matCost = areaSqm * selectedMat.pricePerSqm * 1.25; // includes scrap allowance
    const runtimeMin = cutLengthMm / Math.max(1, selectedMat.speedMmS * 60);
    const machineCost = Math.max(0.5, runtimeMin) * config.machineRatePerMin;
    const baseUnit = matCost + machineCost;
    const unitPrice = baseUnit * (1 + config.markupPct / 100);
    const bulkDiscount = qty >= 50 ? 0.8 : qty >= 20 ? 0.88 : qty >= 10 ? 0.94 : 1;
    const finalUnit = unitPrice * bulkDiscount;
    const subtotal = finalUnit * qty;
    const total = Math.max(config.minOrder, subtotal);
    return {
      unit: total / qty,
      total,
      runtimeMin: Math.max(0.5, runtimeMin * qty),
    };
  }, [widthMm, heightMm, cutLengthMm, selectedMat, qty, config]);

  const quoteSummary = `Hi ${config.shop}! Instant Quote request:\n• File: ${fileName || "Custom dimensions"}\n• Size: ${widthMm} × ${heightMm} mm\n• Material: ${selectedMat.name} (${selectedMat.thicknessMm}mm)\n• Quantity: ${qty}\n• Estimated Total: ${config.currency}${estimate.total.toFixed(2)}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(quoteSummary).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <main className="min-h-screen bg-[#09090B] text-[#FAFAFA] px-4 py-10 flex flex-col items-center">
      <div className="w-full max-w-xl space-y-5">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#B1FA63]/30 bg-[#B1FA63]/10 text-[#B1FA63] text-[10px] font-bold font-mono uppercase tracking-[0.16em]">
            Instant Laser Quote · BETA
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-[Outfit]">{config.shop}</h1>
          <p className="text-sm text-[#A1A1AA]">
            Upload your SVG/DXF or enter dimensions to get an instant cutting estimate.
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
          className="cursor-pointer rounded-2xl border border-dashed border-white/[0.16] hover:border-[#FE7733]/60 bg-[#0E0E11] p-6 text-center transition"
        >
          <input
            ref={fileRef}
            type="file"
            accept=".svg,.dxf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <UploadCloud size={26} className="mx-auto text-[#FE7733] mb-2" />
          <div className="text-sm font-semibold">
            {fileName ? fileName : "Drop your SVG or DXF file here"}
          </div>
          <div className="text-xs text-[#71717A] mt-1">
            {fileName ? "Click to replace file" : "Or adjust dimensions manually below"}
          </div>
        </div>

        {/* Dimensions & Material */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#131316] p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                Width (mm)
              </label>
              <input
                type="number"
                value={widthMm}
                onChange={(e) => {
                  const v = Math.max(10, Number(e.target.value) || 10);
                  setWidthMm(v);
                  if (!fileName) setCutLengthMm(Math.round(2 * (v + heightMm) * 1.4));
                }}
                className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FE7733]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                Height (mm)
              </label>
              <input
                type="number"
                value={heightMm}
                onChange={(e) => {
                  const v = Math.max(10, Number(e.target.value) || 10);
                  setHeightMm(v);
                  if (!fileName) setCutLengthMm(Math.round(2 * (widthMm + v) * 1.4));
                }}
                className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 text-sm text-[#FAFAFA] focus:outline-none focus:border-[#FE7733]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase tracking-wider text-[#71717A] mb-1.5">
              Select Material
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {config.materials.map((m) => {
                const active = m.id === selectedMat.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMatId(m.id)}
                    className={`text-left px-3 py-2.5 rounded-xl border text-sm transition cursor-pointer ${
                      active
                        ? "border-[#FE7733]/50 bg-[#FE7733]/12 text-[#FAFAFA]"
                        : "border-white/[0.08] bg-[#09090B] text-[#A1A1AA] hover:border-white/[0.18]"
                    }`}
                  >
                    <div className="font-semibold">{m.name}</div>
                    <div className="text-[11px] font-mono text-[#71717A]">{m.thicknessMm}mm thick</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                Quantity
              </div>
              <div className="text-[11px] text-[#A1A1AA]">
                {qty >= 50 ? "20% bulk discount applied" : qty >= 20 ? "12% bulk discount applied" : qty >= 10 ? "6% bulk discount applied" : "Bulk discounts start at 10 pcs"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-lg border border-white/[0.1] bg-[#09090B] flex items-center justify-center hover:bg-[#18181D] cursor-pointer"
              >
                <Minus size={14} />
              </button>
              <input
                type="number"
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.min(5000, Math.round(Number(e.target.value) || 1))))}
                className="w-16 text-center rounded-lg border border-white/[0.1] bg-[#09090B] py-1.5 text-sm font-bold font-mono"
              />
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(5000, q + 1))}
                className="w-8 h-8 rounded-lg border border-white/[0.1] bg-[#09090B] flex items-center justify-center hover:bg-[#18181D] cursor-pointer"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Estimate card */}
        <div className="rounded-2xl border border-[#FE7733]/35 bg-[#0E0E11] p-5 space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                Estimated Total
              </div>
              <div className="text-4xl font-bold font-[Outfit] text-[#FAFAFA] mt-0.5">
                {config.currency}
                {estimate.total.toFixed(2)}
              </div>
            </div>
            <div className="text-right text-xs text-[#A1A1AA] font-mono">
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
                className="flex-1 py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-[#09090B] font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                <MessageCircle size={16} />
                <span>Send Order via WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 py-3 px-4 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#09090B] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
              <span>{copied ? "Quote Copied!" : "Copy Quote Summary"}</span>
            </button>
          </div>
        </div>

        <div className="text-center text-xs text-[#71717A] pt-1">
          Powered by{" "}
          <Link href="/" className="text-[#FE7733] hover:underline font-semibold">
            0Machine
          </Link>{" "}
          · Instant Quote Beta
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
