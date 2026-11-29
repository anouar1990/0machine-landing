"use client";
import React, { useState, useMemo, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import ParticleField from "../../components/ParticleField";
import SheetLayoutModal from "./components/SheetLayoutModal";
import {
  calculateBoxPanels,
  generateSvgString,
  generateDxfString,
} from "./lib/BoxGeometryEngine";
import {
  Box,
  Download,
  Settings,
  RefreshCw,
  Calculator,
  ArrowRight,
  ShieldCheck,
  Check,
  Copy,
  Layers,
  Sliders,
  Eye,
  Maximize2,
  Sparkles,
  Zap,
  Info,
  Clock,
  Ruler,
} from "lucide-react";
import Link from "next/link";

// Dynamically import ThreeBoxViewer (Client-side only WebGL)
const ThreeBoxViewer = dynamic(() => import("./components/ThreeBoxViewer"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[460px] bg-[#111317] rounded-2xl flex flex-col items-center justify-center border border-[#23262f] gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-[#fe7733] border-t-transparent animate-spin" />
      <span className="text-xs font-mono text-neutral-400">Loading 3D WebGL Studio...</span>
    </div>
  ),
});

const PRESETS = [
  {
    name: "Keepsake Box",
    w: 150,
    h: 60,
    d: 100,
    t: 3.0,
    f: 15,
    type: "lid",
  },
  {
    name: "Business Card Box",
    w: 105,
    h: 45,
    d: 65,
    t: 3.0,
    f: 12,
    type: "lid",
  },
  {
    name: "Game Token Box",
    w: 120,
    h: 80,
    d: 120,
    t: 4.0,
    f: 18,
    type: "open",
  },
  {
    name: "Tea / Spice Organizer",
    w: 180,
    h: 90,
    d: 100,
    t: 3.0,
    f: 20,
    type: "slide",
  },
];

export default function LaserBoxGeneratorPage() {
  // Parametric State
  const [unit, setUnit] = useState("mm"); // 'mm' | 'in'
  const [dimType, setDimType] = useState("outer"); // 'outer' | 'inner'
  const [width, setWidth] = useState(150);
  const [height, setHeight] = useState(60);
  const [depth, setDepth] = useState(100);
  const [thickness, setThickness] = useState(3.0);
  const [fingerSize, setFingerSize] = useState(15);
  const [kerf, setKerf] = useState(0.15);
  const [boxType, setBoxType] = useState("lid"); // 'open' | 'lid' | 'slide'
  const [spacing, setSpacing] = useState(6); // Cut sheet spacing

  // 3D Viewport State
  const [foldPercent, setFoldPercent] = useState(100);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isSheetModalOpen, setIsSheetModalOpen] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(null);

  // Auto-play fold animation loop
  const autoPlayDirectionRef = useRef(1); // 1 = folding to 100, -1 = unfolding to 0
  useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = setInterval(() => {
      setFoldPercent((prev) => {
        let next = prev + autoPlayDirectionRef.current * 2;
        if (next >= 100) {
          next = 100;
          autoPlayDirectionRef.current = -1;
        } else if (next <= 0) {
          next = 0;
          autoPlayDirectionRef.current = 1;
        }
        return next;
      });
    }, 40);
    return () => clearInterval(interval);
  }, [isAutoPlaying]);

  // Unit switch helper
  const handleUnitChange = (newUnit) => {
    if (newUnit === unit) return;
    if (newUnit === "in") {
      setWidth(Number((width / 25.4).toFixed(2)));
      setHeight(Number((height / 25.4).toFixed(2)));
      setDepth(Number((depth / 25.4).toFixed(2)));
      setThickness(Number((thickness / 25.4).toFixed(3)));
      setFingerSize(Number((fingerSize / 25.4).toFixed(2)));
      setKerf(Number((kerf / 25.4).toFixed(4)));
      setSpacing(Number((spacing / 25.4).toFixed(2)));
    } else {
      setWidth(Math.round(width * 25.4));
      setHeight(Math.round(height * 25.4));
      setDepth(Math.round(depth * 25.4));
      setThickness(Number((thickness * 25.4).toFixed(1)));
      setFingerSize(Math.round(fingerSize * 25.4));
      setKerf(Number((kerf * 25.4).toFixed(2)));
      setSpacing(Math.round(spacing * 25.4));
    }
    setUnit(newUnit);
  };

  // Preset loader
  const loadPreset = (preset) => {
    const toCurrentUnit = (val) => (unit === "in" ? Number((val / 25.4).toFixed(2)) : val);
    setWidth(toCurrentUnit(preset.w));
    setHeight(toCurrentUnit(preset.h));
    setDepth(toCurrentUnit(preset.d));
    setThickness(unit === "in" ? Number((preset.t / 25.4).toFixed(3)) : preset.t);
    setFingerSize(toCurrentUnit(preset.f));
    setBoxType(preset.type);
    setFoldPercent(100);
  };

  // Master Geometry Calculation
  const calcResult = useMemo(() => {
    return calculateBoxPanels({
      unit,
      dimType,
      width: Number(width) || 10,
      height: Number(height) || 10,
      depth: Number(depth) || 10,
      thickness: Number(thickness) || 1,
      fingerSize: Number(fingerSize) || 10,
      kerf: Number(kerf) || 0,
      boxType,
      spacing: Number(spacing) || 4,
    });
  }, [unit, dimType, width, height, depth, thickness, fingerSize, kerf, boxType, spacing]);

  // Export SVG Handler
  const handleDownloadSvg = () => {
    const svgStr = generateSvgString(calcResult);
    const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `0machine_box_${calcResult.params.W.toFixed(0)}x${calcResult.params.H.toFixed(0)}x${calcResult.params.D.toFixed(0)}_${calcResult.params.T}mm.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadSuccess("SVG");
    setTimeout(() => setDownloadSuccess(null), 3000);
  };

  // Export DXF Handler
  const handleDownloadDxf = () => {
    const dxfStr = generateDxfString(calcResult);
    const blob = new Blob([dxfStr], { type: "application/dxf;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `0machine_box_${calcResult.params.W.toFixed(0)}x${calcResult.params.H.toFixed(0)}x${calcResult.params.D.toFixed(0)}_${calcResult.params.T}mm.dxf`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadSuccess("DXF");
    setTimeout(() => setDownloadSuccess(null), 3000);
  };

  // Copy SVG Path
  const handleCopySvg = () => {
    const svgStr = generateSvgString(calcResult);
    navigator.clipboard.writeText(svgStr);
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 2500);
  };

  return (
    <>
      <ParticleField />
      <Navbar />

      <main className="min-h-screen pt-28 pb-20 bg-[#0b0d11] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header Title & Breadcrumb */}
          <div className="mb-8">
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-400 mb-3">
              <Link href="/" className="hover:text-white transition-colors">
                Home
              </Link>
              <span>/</span>
              <Link href="/tools" className="hover:text-white transition-colors">
                Free CAD Tools
              </Link>
              <span>/</span>
              <span className="text-[#fe7733]">Parametric Box Generator</span>
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fe7733]/15 border border-[#fe7733]/30 text-[#fe7733] text-xs font-mono font-bold mb-3">
                  <Box size={13} />
                  <span>100% Client-Side · Zero Server Roundtrip</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold font-[Outfit] text-white tracking-tight">
                  Parametric Laser Cut Box Generator
                </h1>
                <p className="text-sm text-neutral-400 mt-2 max-w-2xl leading-relaxed">
                  Design finger-jointed press-fit boxes with real-time 3D folding assembly, automatic kerf
                  compensation, and production-ready SVG & DXF exports for LightBurn, xTool, Glowforge, and CNC lasers.
                </p>
              </div>

              {/* Unit & Dimension Type Toggle */}
              <div className="flex items-center gap-2 bg-[#16191f] p-1.5 rounded-2xl border border-white/10 self-start md:self-auto">
                <div className="flex items-center bg-[#111317] rounded-xl p-1 border border-white/5">
                  <button
                    onClick={() => handleUnitChange("mm")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      unit === "mm" ? "bg-[#fe7733] text-white shadow-md shadow-[#fe7733]/20" : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    Metric (mm)
                  </button>
                  <button
                    onClick={() => handleUnitChange("in")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      unit === "in" ? "bg-[#fe7733] text-white shadow-md shadow-[#fe7733]/20" : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    Imperial (in)
                  </button>
                </div>

                <div className="flex items-center bg-[#111317] rounded-xl p-1 border border-white/5">
                  <button
                    onClick={() => setDimType("outer")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      dimType === "outer" ? "bg-[#b1fa63] text-neutral-900" : "text-neutral-400 hover:text-white"
                    }`}
                    title="External footprint dimensions"
                  >
                    Outer Dim
                  </button>
                  <button
                    onClick={() => setDimType("inner")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                      dimType === "inner" ? "bg-[#b1fa63] text-neutral-900" : "text-neutral-400 hover:text-white"
                    }`}
                    title="Usable internal volume"
                  >
                    Inner Vol
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Presets Bar */}
          <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            <span className="text-xs font-mono text-neutral-500 whitespace-nowrap flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#fe7733]" /> Presets:
            </span>
            {PRESETS.map((p, idx) => (
              <button
                key={idx}
                onClick={() => loadPreset(p)}
                className="px-3 py-1.5 bg-[#16191f] hover:bg-[#20242e] border border-white/10 hover:border-[#fe7733]/40 rounded-xl text-xs font-mono text-neutral-300 hover:text-white whitespace-nowrap transition-all flex items-center gap-1.5"
              >
                <span>{p.name}</span>
                <span className="text-[10px] text-neutral-500">
                  ({p.w}×{p.h}×{p.d})
                </span>
              </button>
            ))}
          </div>

          {/* Main 2-Column Studio Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: Parametric Controls (4 cols) */}
            <div className="lg:col-span-4 flex flex-col gap-5 bg-[#16191f] border border-white/10 rounded-2xl p-5 shadow-xl">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Sliders size={16} className="text-[#fe7733]" />
                  <h2 className="text-sm font-bold font-mono tracking-wider uppercase text-white">
                    Box Parameters
                  </h2>
                </div>
                <button
                  onClick={() => loadPreset(PRESETS[0])}
                  className="text-[11px] font-mono text-neutral-400 hover:text-[#fe7733] flex items-center gap-1 transition-colors"
                >
                  <RefreshCw size={11} /> Reset
                </button>
              </div>

              {/* 1. Box Style & Lid Type */}
              <div>
                <label className="block text-xs font-mono text-neutral-300 font-bold mb-2">
                  1. Box Structure & Lid
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setBoxType("open")}
                    className={`py-2 px-2.5 rounded-xl text-xs font-mono font-bold border transition-all text-center ${
                      boxType === "open"
                        ? "bg-[#fe7733]/15 border-[#fe7733] text-[#fe7733]"
                        : "bg-[#111317] border-white/5 text-neutral-400 hover:border-white/20"
                    }`}
                  >
                    Open Top
                  </button>
                  <button
                    onClick={() => setBoxType("lid")}
                    className={`py-2 px-2.5 rounded-xl text-xs font-mono font-bold border transition-all text-center ${
                      boxType === "lid"
                        ? "bg-[#fe7733]/15 border-[#fe7733] text-[#fe7733]"
                        : "bg-[#111317] border-white/5 text-neutral-400 hover:border-white/20"
                    }`}
                  >
                    Fitted Lid
                  </button>
                  <button
                    onClick={() => setBoxType("slide")}
                    className={`py-2 px-2.5 rounded-xl text-xs font-mono font-bold border transition-all text-center ${
                      boxType === "slide"
                        ? "bg-[#fe7733]/15 border-[#fe7733] text-[#fe7733]"
                        : "bg-[#111317] border-white/5 text-neutral-400 hover:border-white/20"
                    }`}
                  >
                    Sliding Lid
                  </button>
                </div>
              </div>

              {/* 2. Primary Dimensions: X, Y, Z */}
              <div className="space-y-3">
                <label className="block text-xs font-mono text-neutral-300 font-bold">
                  2. Box Dimensions ({unit})
                </label>

                {/* Width (X) */}
                <div className="flex items-center justify-between gap-3 bg-[#111317] px-3.5 py-2.5 rounded-xl border border-white/5">
                  <span className="text-xs font-mono text-neutral-400">Width (X / Length)</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={unit === "in" ? "0.1" : "1"}
                      min="20"
                      value={width}
                      onChange={(e) => setWidth(parseFloat(e.target.value) || 0)}
                      className="w-20 bg-transparent text-right font-mono font-bold text-sm text-white focus:outline-none"
                    />
                    <span className="text-xs font-mono text-neutral-500">{unit}</span>
                  </div>
                </div>

                {/* Depth (Z) */}
                <div className="flex items-center justify-between gap-3 bg-[#111317] px-3.5 py-2.5 rounded-xl border border-white/5">
                  <span className="text-xs font-mono text-neutral-400">Depth (Z / Front-Back)</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={unit === "in" ? "0.1" : "1"}
                      min="20"
                      value={depth}
                      onChange={(e) => setDepth(parseFloat(e.target.value) || 0)}
                      className="w-20 bg-transparent text-right font-mono font-bold text-sm text-white focus:outline-none"
                    />
                    <span className="text-xs font-mono text-neutral-500">{unit}</span>
                  </div>
                </div>

                {/* Height (Y) */}
                <div className="flex items-center justify-between gap-3 bg-[#111317] px-3.5 py-2.5 rounded-xl border border-white/5">
                  <span className="text-xs font-mono text-neutral-400">Height (Y / Depth)</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={unit === "in" ? "0.1" : "1"}
                      min="15"
                      value={height}
                      onChange={(e) => setHeight(parseFloat(e.target.value) || 0)}
                      className="w-20 bg-transparent text-right font-mono font-bold text-sm text-white focus:outline-none"
                    />
                    <span className="text-xs font-mono text-neutral-500">{unit}</span>
                  </div>
                </div>
              </div>

              {/* 3. Material Thickness & Finger Size */}
              <div className="space-y-3">
                <label className="block text-xs font-mono text-neutral-300 font-bold">
                  3. Material & Joint Specifications
                </label>

                {/* Thickness */}
                <div className="flex items-center justify-between gap-3 bg-[#111317] px-3.5 py-2.5 rounded-xl border border-white/5">
                  <div>
                    <span className="block text-xs font-mono text-neutral-400">Material Thickness</span>
                    <span className="text-[10px] text-neutral-500 font-mono">Baltic Birch, Acrylic, MDF</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={unit === "in" ? "0.01" : "0.5"}
                      min="1"
                      max="20"
                      value={thickness}
                      onChange={(e) => setThickness(parseFloat(e.target.value) || 0)}
                      className="w-16 bg-transparent text-right font-mono font-bold text-sm text-[#b1fa63] focus:outline-none"
                    />
                    <span className="text-xs font-mono text-neutral-500">{unit}</span>
                  </div>
                </div>

                {/* Finger Size */}
                <div className="flex items-center justify-between gap-3 bg-[#111317] px-3.5 py-2.5 rounded-xl border border-white/5">
                  <div>
                    <span className="block text-xs font-mono text-neutral-400">Target Tab Size</span>
                    <span className="text-[10px] text-neutral-500 font-mono">Nominal width of fingers</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={unit === "in" ? "0.05" : "1"}
                      min="5"
                      value={fingerSize}
                      onChange={(e) => setFingerSize(parseFloat(e.target.value) || 0)}
                      className="w-16 bg-transparent text-right font-mono font-bold text-sm text-white focus:outline-none"
                    />
                    <span className="text-xs font-mono text-neutral-500">{unit}</span>
                  </div>
                </div>

                {/* Kerf Offset */}
                <div className="flex items-center justify-between gap-3 bg-[#111317] px-3.5 py-2.5 rounded-xl border border-white/5">
                  <div>
                    <span className="block text-xs font-mono text-neutral-400">Laser Kerf Offset</span>
                    <span className="text-[10px] text-neutral-500 font-mono">Beam width compensation</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={unit === "in" ? "0.001" : "0.01"}
                      min="0"
                      max="1.0"
                      value={kerf}
                      onChange={(e) => setKerf(parseFloat(e.target.value) || 0)}
                      className="w-16 bg-transparent text-right font-mono font-bold text-sm text-[#fe7733] focus:outline-none"
                    />
                    <span className="text-xs font-mono text-neutral-500">{unit}</span>
                  </div>
                </div>

                {/* Part Spacing */}
                <div className="flex items-center justify-between gap-3 bg-[#111317] px-3.5 py-2.5 rounded-xl border border-white/5">
                  <span className="text-xs font-mono text-neutral-400">Sheet Part Spacing</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={unit === "in" ? "0.05" : "1"}
                      min="2"
                      value={spacing}
                      onChange={(e) => setSpacing(parseFloat(e.target.value) || 0)}
                      className="w-16 bg-transparent text-right font-mono font-bold text-sm text-white focus:outline-none"
                    />
                    <span className="text-xs font-mono text-neutral-500">{unit}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons: 2D Inspect & Instant Downloads */}
              <div className="pt-2 space-y-2.5">
                <button
                  onClick={() => setIsSheetModalOpen(true)}
                  className="w-full py-3 bg-[#20252e] hover:bg-[#282e3b] text-white text-xs font-mono font-bold rounded-xl border border-white/10 flex items-center justify-center gap-2 transition-all"
                >
                  <Eye size={15} className="text-[#fe7733]" />
                  <span>Inspect 2D Cut Sheet Layout</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleDownloadSvg}
                    className="py-3 bg-[#fe7733] hover:bg-[#ff894d] text-white text-xs font-mono font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#fe7733]/25 active:scale-[0.98]"
                  >
                    <Download size={15} />
                    <span>Download SVG</span>
                  </button>

                  <button
                    onClick={handleDownloadDxf}
                    className="py-3 bg-[#111317] hover:bg-[#1a1d24] text-white text-xs font-mono font-bold rounded-xl border border-white/10 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                  >
                    <Download size={15} />
                    <span>Download DXF</span>
                  </button>
                </div>

                <button
                  onClick={handleCopySvg}
                  className="w-full py-2 bg-transparent hover:bg-white/5 text-neutral-400 hover:text-white text-[11px] font-mono flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copiedSvg ? <Check size={13} className="text-[#b1fa63]" /> : <Copy size={13} />}
                  <span>{copiedSvg ? "SVG Copied to Clipboard!" : "Copy Raw SVG Markup"}</span>
                </button>
              </div>
            </div>

            {/* RIGHT COLUMN: 3D WebGL Studio & Real-Time Stats (8 cols) */}
            <div className="lg:col-span-8 flex flex-col gap-5">
              {/* 3D Viewport Canvas */}
              <div className="w-full h-[520px]">
                <ThreeBoxViewer
                  calcResult={calcResult}
                  foldPercent={foldPercent}
                  onFoldChange={setFoldPercent}
                  isAutoPlaying={isAutoPlaying}
                  onToggleAutoPlay={() => setIsAutoPlaying(!isAutoPlaying)}
                />
              </div>

              {/* Real-Time Telemetry & Fabrication Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#16191f] border border-white/10 rounded-2xl p-4 shadow-xl">
                {/* 1. Sheet Size */}
                <div className="bg-[#111317] p-3 rounded-xl border border-white/5">
                  <span className="text-[10px] font-mono uppercase text-neutral-500 tracking-wider flex items-center gap-1">
                    <Maximize2 size={11} className="text-[#fe7733]" /> Sheet Footprint
                  </span>
                  <div className="text-base font-mono font-bold text-white mt-1">
                    {calcResult.sheetWidth} × {calcResult.sheetHeight}
                    <span className="text-xs text-neutral-500 font-normal ml-1">mm</span>
                  </div>
                  <span className="text-[10px] text-neutral-400 font-mono">
                    ({(calcResult.sheetWidth / 25.4).toFixed(1)}×{(calcResult.sheetHeight / 25.4).toFixed(1)} in)
                  </span>
                </div>

                {/* 2. Total Cut Path */}
                <div className="bg-[#111317] p-3 rounded-xl border border-white/5">
                  <span className="text-[10px] font-mono uppercase text-neutral-500 tracking-wider flex items-center gap-1">
                    <Ruler size={11} className="text-[#b1fa63]" /> Total Cut Path
                  </span>
                  <div className="text-base font-mono font-bold text-[#b1fa63] mt-1">
                    {(calcResult.totalPerimeterMm / 1000).toFixed(2)}
                    <span className="text-xs text-neutral-500 font-normal ml-1">m</span>
                  </div>
                  <span className="text-[10px] text-neutral-400 font-mono">
                    {calcResult.totalPerimeterIn} linear inches
                  </span>
                </div>

                {/* 3. Est. Cut Time */}
                <div className="bg-[#111317] p-3 rounded-xl border border-white/5">
                  <span className="text-[10px] font-mono uppercase text-neutral-500 tracking-wider flex items-center gap-1">
                    <Clock size={11} className="text-[#60a5fa]" /> Est. Machine Time
                  </span>
                  <div className="text-base font-mono font-bold text-[#60a5fa] mt-1">
                    ~{Math.floor(calcResult.estCutTimeSec / 60)}m {calcResult.estCutTimeSec % 60}s
                  </div>
                  <span className="text-[10px] text-neutral-400 font-mono">Nominal @ 40 mm/s</span>
                </div>

                {/* 4. Panels Count */}
                <div className="bg-[#111317] p-3 rounded-xl border border-white/5">
                  <span className="text-[10px] font-mono uppercase text-neutral-500 tracking-wider flex items-center gap-1">
                    <Layers size={11} className="text-[#f59e0b]" /> Panels Generated
                  </span>
                  <div className="text-base font-mono font-bold text-white mt-1">
                    {calcResult.panels.length} Pieces
                  </div>
                  <span className="text-[10px] text-neutral-400 font-mono">
                    {boxType === "open" ? "5 Panels (No Lid)" : "6 Panels (Enclosed)"}
                  </span>
                </div>
              </div>

              {/* 0Machine Pro Nesting & Job Quoting Upsell Banner */}
              <div className="bg-gradient-to-r from-[#191919] via-[#16191f] to-[#1c1611] border border-[#fe7733]/40 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-xl">
                <div className="space-y-1.5 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase font-bold text-[#b1fa63] bg-[#b1fa63]/10 border border-[#b1fa63]/25 px-2.5 py-0.5 rounded-full">
                    <Zap size={11} /> 0Machine Workshop OS
                  </div>
                  <h3 className="text-base sm:text-lg font-bold font-[Outfit] text-white">
                    Need True-Shape Multi-Sheet Nesting & Cost Estimations?
                  </h3>
                  <p className="text-xs text-neutral-400 max-w-xl leading-relaxed">
                    Import these box cut contours into <strong>0Machine Nest</strong> to pack them alongside 50+ other
                    project files, minimize scrap waste by ~30%, and generate 1-click WhatsApp quotes.
                  </p>
                </div>

                <Link
                  href="https://app.0machine.com"
                  target="_blank"
                  className="px-6 py-3 bg-[#fe7733] hover:bg-[#ff894d] text-white text-xs font-mono font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 whitespace-nowrap transition-all shadow-lg shadow-[#fe7733]/30"
                >
                  <span>Open 0Machine App</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>

          {/* Technical Guide & FAQ Section */}
          <div className="mt-16 pt-12 border-t border-white/10 max-w-4xl mx-auto space-y-8">
            <div className="text-center">
              <span className="text-xs font-mono uppercase tracking-widest text-[#fe7733]">Fabrication Guide</span>
              <h2 className="text-2xl sm:text-3xl font-bold font-[Outfit] text-white mt-1">
                How Laser Cut Finger Joints & Kerf Work
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono leading-relaxed text-neutral-400">
              <div className="bg-[#16191f] border border-white/5 p-5 rounded-2xl space-y-2">
                <h4 className="text-sm font-bold text-white font-[Outfit] flex items-center gap-2">
                  <ShieldCheck size={16} className="text-[#b1fa63]" /> Kerf Compensation
                </h4>
                <p>
                  Every laser beam vaporizes a narrow sliver of material called the <strong>kerf</strong> (typically
                  0.10mm to 0.20mm on CO2 and diode lasers). Without compensation, tabs will be too loose. Our engine
                  automatically offsets male tabs by <code>+kerf/2</code> and female slots by <code>-kerf/2</code> for a
                  tight friction fit.
                </p>
              </div>

              <div className="bg-[#16191f] border border-white/5 p-5 rounded-2xl space-y-2">
                <h4 className="text-sm font-bold text-white font-[Outfit] flex items-center gap-2">
                  <ShieldCheck size={16} className="text-[#fe7733]" /> Symmetrical Tab Distribution
                </h4>
                <p>
                  To ensure perfect 90° corner mating without awkward half-tabs, the engine forces an odd number of tab
                  subdivisions ($n \ge 3$) along every edge. This guarantees that both outer corners share identical
                  protrusion geometry.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* 2D Cut Sheet Inspection Modal */}
      <SheetLayoutModal
        isOpen={isSheetModalOpen}
        onClose={() => setIsSheetModalOpen(false)}
        calcResult={calcResult}
        onDownloadSvg={handleDownloadSvg}
        onDownloadDxf={handleDownloadDxf}
      />

      <Footer />
    </>
  );
}
