"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, FolderKanban, Layers } from "lucide-react";
import { trackEvent } from "../../lib/analytics";

const OS_TABS = [
  { id: "nesting", label: "True-Shape Sheet Nesting", icon: Layers },
  { id: "costing", label: "Job Cost & Profit Math", icon: Calculator },
  { id: "vault", label: "Commercial Design Vault", icon: FolderKanban },
];

const SHEET_PRESETS = [
  { id: "600x400", label: "600 × 400 mm", w: 600, h: 400, cost: 8 },
  { id: "1000x600", label: "1000 × 600 mm", w: 1000, h: 600, cost: 16 },
  { id: "1200x600", label: "1200 × 600 mm", w: 1200, h: 600, cost: 20 },
];

const VAULT_SAMPLES = [
  { title: "3D Puzzle Globe", file: "SVG + DXF", img: "/assets/designs/3d_puzzle_globe.webp", free: true },
  { title: "Layered Bear Wall Art", file: "SVG + DXF", img: "/assets/designs/animal_bear_multilayer.webp", free: true },
  { title: "Gift & Lid Box Pack", file: "SVG + DXF", img: "/assets/designs/gift_boxes.webp", free: true },
  { title: "Layered Rose Mandalas", file: "SVG + DXF", img: "/assets/designs/layered_rose.webp", free: false },
  { title: "Laser Wall Clocks", file: "SVG + DXF", img: "/assets/designs/wall_clock.webp", free: false },
  { title: "Cake Topper Bundle", file: "SVG + DXF", img: "/assets/designs/cake_topper_pack.webp", free: false },
];

export default function InteractiveOsPreviewV2() {
  const [activeTab, setActiveTab] = useState("nesting");
  const [sheetId, setSheetId] = useState("1000x600");
  const [kerfMm, setKerfMm] = useState(2);
  const [materialCost, setMaterialCost] = useState(16);
  const [laserMinutes, setLaserMinutes] = useState(18);
  const [batchQty, setBatchQty] = useState(12);

  const activeSheet = SHEET_PRESETS.find((s) => s.id === sheetId) || SHEET_PRESETS[1];

  const nestPreview = useMemo(() => {
    const partW = 140;
    const partH = 110;
    const margin = 10;
    const usableW = activeSheet.w - margin * 2;
    const usableH = activeSheet.h - margin * 2;
    const cols = Math.max(1, Math.floor((usableW + kerfMm) / (partW + kerfMm)));
    const rows = Math.max(1, Math.floor((usableH + kerfMm) / (partH + kerfMm)));
    const perSheet = cols * rows;
    const usedArea = perSheet * partW * partH;
    const totalArea = activeSheet.w * activeSheet.h;
    const usagePct = Math.min(98, Number(((usedArea / totalArea) * 100).toFixed(1)));
    return { cols, rows, perSheet, usagePct, partW, partH, margin };
  }, [activeSheet, kerfMm]);

  const quoteMath = useMemo(() => {
    const machineRatePerMin = 0.65;
    const matPerPart = materialCost / Math.max(1, Math.min(20, batchQty));
    const runtimeCost = laserMinutes * machineRatePerMin;
    const unitCost = Number((matPerPart + runtimeCost / batchQty).toFixed(2));
    const totalCost = Number((unitCost * batchQty).toFixed(2));
    const retailTotal = Number((totalCost * 2.4).toFixed(2));
    const netProfit = Number((retailTotal - totalCost).toFixed(2));
    return { unitCost, totalCost, retailTotal, netProfit };
  }, [materialCost, laserMinutes, batchQty]);

  return (
    <section
      id="optimize-production"
      className="relative py-16 sm:py-24 bg-[#0E0E11] border-b border-white/[0.08] scroll-mt-20"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#FE7733]">
            Workshop Production Engine
          </span>
          <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FAFAFA] tracking-[-0.025em] mt-2">
            Nest Sheets. Price Jobs. Run Production.
          </h2>
          <p className="text-sm sm:text-base text-[#A1A1AA] mt-2">
            Preview the workshop workflows that protect your plywood budget and turn cut files into profitable client quotes.
          </p>
        </div>

        {/* Clean Monochrome Tab Switcher */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-8" role="tablist" aria-label="Workshop OS previews">
          {OS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  trackEvent("v2_os_preview_tab", { tab: tab.id });
                }}
                className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold font-[Outfit] transition-colors cursor-pointer ${
                  active
                    ? "bg-[#FAFAFA] text-[#09090B]"
                    : "bg-[#131316] text-[#A1A1AA] hover:text-[#FAFAFA] border border-white/[0.08]"
                }`}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Panel Card */}
        <div className="rounded-2xl border border-white/[0.1] bg-[#131316] p-5 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
          {activeTab === "nesting" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-5">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                    Interactive Sheet Packing Estimator
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black font-[Outfit] text-[#FAFAFA] mt-1">
                    True-Shape CAM Nesting
                  </h3>
                  <p className="text-sm text-[#A1A1AA] mt-1.5">
                    Pick a laser bed size and kerf spacing to inspect sheet yield before cutting. Starter includes up to 25 parts per nest; Pro unlocks unlimited multi-sheet DXF/SVG nesting.
                  </p>
                </div>

                <div>
                  <div className="text-xs font-mono text-[#71717A] mb-2">Sheet Size:</div>
                  <div className="flex flex-wrap gap-2">
                    {SHEET_PRESETS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSheetId(s.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          sheetId === s.id
                            ? "bg-[#FAFAFA] text-[#09090B]"
                            : "bg-white/[0.04] text-[#A1A1AA] hover:text-[#FAFAFA] border border-white/[0.08]"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-mono text-[#A1A1AA] mb-2">
                    <span>Part Spacing (Kerf)</span>
                    <span className="text-[#FAFAFA] font-bold">{kerfMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={1}
                    value={kerfMm}
                    onChange={(e) => setKerfMm(Number(e.target.value))}
                    aria-label="Part kerf spacing in millimeters"
                    className="w-full accent-[#FE7733] cursor-pointer"
                  />
                </div>

                <Link
                  href="/tools/nesting"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FE7733] hover:bg-[#E56625] text-[#09090B] font-extrabold text-xs sm:text-sm font-[Outfit] transition-colors"
                >
                  <span>Open Full Nesting Tool</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4">
                  <svg
                    viewBox={`0 0 ${activeSheet.w} ${activeSheet.h}`}
                    className="w-full h-auto max-h-[260px] rounded-lg border border-white/10 bg-[#0E0E11]"
                    role="img"
                    aria-label={`Simulated sheet nesting layout on ${activeSheet.label} fitting ${nestPreview.perSheet} parts`}
                  >
                    {Array.from({ length: nestPreview.rows }).map((_, r) =>
                      Array.from({ length: nestPreview.cols }).map((__, c) => {
                        const x = nestPreview.margin + c * (nestPreview.partW + kerfMm);
                        const y = nestPreview.margin + r * (nestPreview.partH + kerfMm);
                        return (
                          <g key={`${r}-${c}`}>
                            <rect
                              x={x}
                              y={y}
                              width={nestPreview.partW}
                              height={nestPreview.partH}
                              rx={6}
                              fill="rgba(254,119,51,0.12)"
                              stroke="#FE7733"
                              strokeWidth={3}
                            />
                            <circle
                              cx={x + nestPreview.partW / 2}
                              cy={y + nestPreview.partH / 2}
                              r={16}
                              fill="none"
                              stroke="rgba(255,255,255,0.45)"
                              strokeWidth={2}
                            />
                          </g>
                        );
                      })
                    )}
                  </svg>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-3 text-center">
                    <div className="text-[10px] font-mono uppercase text-[#71717A]">Parts / Sheet</div>
                    <div className="text-xl font-black font-[Outfit] text-[#FAFAFA] mt-0.5">
                      {nestPreview.perSheet}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-3 text-center">
                    <div className="text-[10px] font-mono uppercase text-[#71717A]">Sheet Usage</div>
                    <div className="text-xl font-black font-[Outfit] text-[#FE7733] mt-0.5">
                      {nestPreview.usagePct}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-3 text-center">
                    <div className="text-[10px] font-mono uppercase text-[#71717A]">Est. Sheet Cost</div>
                    <div className="text-xl font-black font-[Outfit] text-[#FAFAFA] mt-0.5">
                      ${activeSheet.cost}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "costing" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                    Instant Fabrication Margin Math
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black font-[Outfit] text-[#FAFAFA] mt-1">
                    Stop Guessing Laser Job Prices
                  </h3>
                  <p className="text-sm text-[#A1A1AA] mt-1.5">
                    Price every custom job from real material sheet cost, laser runtime, and batch quantity — then convert directly into a client PDF or WhatsApp quote inside Workshop OS.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-mono text-[#A1A1AA] mb-1.5">
                      <span>Sheet Material Cost</span>
                      <span className="text-[#FAFAFA] font-bold">${materialCost}</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={60}
                      value={materialCost}
                      onChange={(e) => setMaterialCost(Number(e.target.value))}
                      aria-label="Sheet material cost in USD"
                      className="w-full accent-[#FE7733] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-mono text-[#A1A1AA] mb-1.5">
                      <span>Total Laser Runtime</span>
                      <span className="text-[#FAFAFA] font-bold">{laserMinutes} min</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={90}
                      value={laserMinutes}
                      onChange={(e) => setLaserMinutes(Number(e.target.value))}
                      aria-label="Total laser runtime in minutes"
                      className="w-full accent-[#FE7733] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-mono text-[#A1A1AA] mb-1.5">
                      <span>Order Quantity</span>
                      <span className="text-[#FAFAFA] font-bold">{batchQty} pcs</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={50}
                      value={batchQty}
                      onChange={(e) => setBatchQty(Number(e.target.value))}
                      aria-label="Order batch quantity"
                      className="w-full accent-[#FE7733] cursor-pointer"
                    />
                  </div>
                </div>

                <Link
                  href="/calculator"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FE7733] hover:bg-[#E56625] text-[#09090B] font-extrabold text-xs sm:text-sm font-[Outfit] transition-colors"
                >
                  <span>Open Free Job Cost Calculator</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <div className="lg:col-span-6 grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-5">
                  <div className="text-xs font-mono uppercase text-[#71717A]">Cost Per Piece</div>
                  <div className="text-3xl font-black font-[Outfit] text-[#FAFAFA] mt-1">
                    ${quoteMath.unitCost}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-5">
                  <div className="text-xs font-mono uppercase text-[#71717A]">Shop Production Cost</div>
                  <div className="text-3xl font-black font-[Outfit] text-[#FAFAFA] mt-1">
                    ${quoteMath.totalCost}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-5">
                  <div className="text-xs font-mono uppercase text-[#71717A]">Suggested Client Quote</div>
                  <div className="text-3xl font-black font-[Outfit] text-[#FAFAFA] mt-1">
                    ${quoteMath.retailTotal}
                  </div>
                </div>
                <div className="rounded-xl border border-[#FE7733]/40 bg-[#FE7733]/10 p-5">
                  <div className="text-xs font-mono uppercase text-[#FE7733]">Estimated Gross Profit</div>
                  <div className="text-3xl font-black font-[Outfit] text-[#FE7733] mt-1">
                    +${quoteMath.netProfit}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "vault" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                    Cut-Tested SVG &amp; DXF Packs
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black font-[Outfit] text-[#FAFAFA] mt-1">
                    Commercial Design Vault (3 Free Sample Packs Included)
                  </h3>
                  <p className="text-sm text-[#A1A1AA] mt-1">
                    Every free account includes 3 verified Commercial Sample Design Packs you can download and test right away. Starter &amp; Pro unlock full vault downloads.
                  </p>
                </div>
                <Link
                  href="/designs"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FE7733] hover:bg-[#E56625] text-[#09090B] font-extrabold text-xs sm:text-sm font-[Outfit] self-start sm:self-auto flex-shrink-0"
                >
                  <span>Browse Design Vault</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {VAULT_SAMPLES.map((pack) => (
                  <Link
                    key={pack.title}
                    href="/designs"
                    className="group rounded-xl overflow-hidden border border-white/[0.08] hover:border-white/[0.2] bg-[#09090B] transition-colors"
                  >
                    <div className="relative aspect-square overflow-hidden">
                      <img
                        src={pack.img}
                        alt={pack.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="p-2.5">
                      <div className="text-xs font-bold text-[#FAFAFA] truncate">{pack.title}</div>
                      <div className="text-[10px] font-mono text-[#71717A] mt-0.5 flex items-center justify-between">
                        <span>{pack.file}</span>
                        {pack.free && <span className="text-[#FE7733] font-bold">FREE</span>}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
