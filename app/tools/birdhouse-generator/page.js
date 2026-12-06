"use client";
import React, { useState, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Navbar from "../../components/Navbar";
import { supabase } from "../../lib/supabase";
import {
  calculateBirdhouse,
  generateBirdhouseSvg,
  generateBirdhouseDxf,
  getMinModelSizeMm,
  UPPER_STYLES,
  ROOF_EDGE_STYLES,
  ENTRANCE_STYLES,
  BASE_STYLES,
} from "./lib/BirdhouseGeometryEngine";
import {
  Home,
  Download,
  Lock,
  Unlock,
  UserPlus,
  Sparkles,
  Layers,
  Sliders,
  Info,
  X,
  Check,
  ChevronDown,
  RotateCcw,
  AlertCircle,
  Zap,
} from "lucide-react";

const ThreeBirdhouseViewer = dynamic(
  () => import("./components/ThreeBirdhouseViewer"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full min-h-[460px] lg:min-h-0 bg-[#0D1016] rounded-2xl flex flex-col items-center justify-center border border-white/10 gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#FE7733] border-t-transparent animate-spin" />
        <span className="text-xs font-mono text-gray-400">
          Loading 3D Birdhouse Studio...
        </span>
      </div>
    ),
  }
);

const THICKNESS_PRESETS_MM = [
  { label: "1.5 mm (Thin Birch)", value: 1.5 },
  { label: "2.0 mm (Craft Ply)", value: 2.0 },
  { label: "3.0 mm (Standard Ply)", value: 3.0 },
  { label: '3.175 mm (1/8" Baltic)', value: 3.175 },
  { label: "4.0 mm (Poplar / MDF)", value: 4.0 },
  { label: "5.0 mm (Basswood)", value: 5.0 },
  { label: "6.0 mm (Heavy 1/4\")", value: 6.0 },
];

const CURATED_PRESETS = [
  {
    name: "Classic Ornament",
    size: 42.5,
    upper: "classic_bevel",
    roof: "classic",
    entrance: "circle",
    base: "classic",
  },
  {
    name: "Floral Cottage",
    size: 54.0,
    upper: "floral_scroll",
    roof: "semicircles",
    entrance: "heart",
    base: "flower",
  },
  {
    name: "Starlight Chalet",
    size: 65.0,
    upper: "winged",
    roof: "perforated_scallops",
    entrance: "star",
    base: "rosette",
  },
  {
    name: "Archway Lantern",
    size: 82.0,
    upper: "baroque_scroll",
    roof: "ribbon_wave",
    entrance: "arch",
    base: "notched_square",
  },
];

export default function BirdhouseOrnamentGeneratorPage() {
  // Core Parametric State (always stored in exact mm internally)
  const [unit, setUnit] = useState("mm"); // 'mm' | 'in'
  const [thicknessMm, setThicknessMm] = useState(3.0);
  const [showThickDropdown, setShowThickDropdown] = useState(false);

  const [addBumps, setAddBumps] = useState(false);
  const [bumpDiameterMm, setBumpDiameterMm] = useState(0.6);

  const [addKerf, setAddKerf] = useState(false);
  const [kerfMm, setKerfMm] = useState(0.1);

  const [modelSizeMm, setModelSizeMm] = useState(42.5);
  const [guardToast, setGuardToast] = useState(null);

  // Decorative Styles (36 options across 4 menus)
  const [upperStyle, setUpperStyle] = useState("classic_bevel");
  const [roofStyle, setRoofStyle] = useState("classic");
  const [entranceStyle, setEntranceStyle] = useState("circle");
  const [baseStyle, setBaseStyle] = useState("classic");

  // Optional Fine-Tune Local Modifiers (null = follow proportional model size)
  const [showFineTune, setShowFineTune] = useState(false);
  const [customWidthMm, setCustomWidthMm] = useState(null);
  const [customDepthMm, setCustomDepthMm] = useState(null);
  const [customUpperSlotHeightMm, setCustomUpperSlotHeightMm] = useState(null);
  const [customRoofExtensionMm, setCustomRoofExtensionMm] = useState(null);
  const [customSideHorizontalMm, setCustomSideHorizontalMm] = useState(null);
  const [customWallShoulderYMm, setCustomWallShoulderYMm] = useState(null);
  const [customEntranceDiaMm, setCustomEntranceDiaMm] = useState(null);
  const [customEntranceYMm, setCustomEntranceYMm] = useState(null);

  // 3D Viewport / Exploded State
  const [explodedPercent, setExplodedPercent] = useState(0);
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Auth & Free Sign-Up Unlock State
  const [user, setUser] = useState(null);
  const [showExportGateModal, setShowExportGateModal] = useState(false);
  const [pendingFormat, setPendingFormat] = useState("svg");
  const [authMode, setAuthMode] = useState("signup"); // 'signup' | 'login'
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [downloadNotice, setDownloadNotice] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const minSizeMm = useMemo(() => getMinModelSizeMm(thicknessMm), [thicknessMm]);

  const handleThicknessChangeMm = (nextT) => {
    const clampedT = Math.max(0.5, Math.min(40, Number(nextT) || 3));
    setThicknessMm(clampedT);
    const reqMin = getMinModelSizeMm(clampedT);
    if (modelSizeMm < reqMin) {
      setModelSizeMm(reqMin);
      setGuardToast(
        `Model size was raised to ${formatDim(reqMin, unit)} so ${formatDim(
          clampedT,
          unit
        )} material keeps complete walls, slots, and decorative cut-outs.`
      );
    } else {
      setGuardToast(null);
    }
    if (bumpDiameterMm > clampedT * 0.5) {
      setBumpDiameterMm(Number((clampedT * 0.5).toFixed(2)));
    }
    const maxKerf = Math.max(0.01, clampedT * 0.5 - 0.01);
    if (Math.abs(kerfMm) > maxKerf) {
      setKerfMm(Number(( Math.sign(kerfMm || 1) * maxKerf ).toFixed(2)));
    }
  };

  function formatDim(valMm, u = unit) {
    if (u === "in") {
      return `${(valMm / 25.4).toFixed(3)} in`;
    }
    return `${Number(valMm.toFixed(2))} mm`;
  }

  const toDisplay = (valMm, decimalsMm = 1, decimalsIn = 3) =>
    unit === "in"
      ? Number((valMm / 25.4).toFixed(decimalsIn))
      : Number(valMm.toFixed(decimalsMm));

  const fromDisplay = (dispVal) => {
    const num = parseFloat(dispVal);
    if (Number.isNaN(num)) return 0;
    return unit === "in" ? num * 25.4 : num;
  };

  // Master Geometry Calculation
  const calcResult = useMemo(() => {
    return calculateBirdhouse({
      unit,
      thicknessMm,
      modelSizeMm,
      bodyWidthMm: customWidthMm,
      modelDepthMm: customDepthMm,
      upperSlotHeightMm: customUpperSlotHeightMm,
      roofExtensionMm: customRoofExtensionMm,
      sideHorizontalMm: customSideHorizontalMm,
      wallShoulderYMm: customWallShoulderYMm,
      entranceDiaMm: customEntranceDiaMm,
      entranceYMm: customEntranceYMm,
      addPressFitBumps: addBumps,
      bumpDiameterMm,
      addKerfCompensation: addKerf,
      kerfMm,
      upperStyle,
      roofStyle,
      entranceStyle,
      baseStyle,
    });
  }, [
    unit,
    thicknessMm,
    modelSizeMm,
    customWidthMm,
    customDepthMm,
    customUpperSlotHeightMm,
    customRoofExtensionMm,
    customSideHorizontalMm,
    customWallShoulderYMm,
    customEntranceDiaMm,
    customEntranceYMm,
    addBumps,
    bumpDiameterMm,
    addKerf,
    kerfMm,
    upperStyle,
    roofStyle,
    entranceStyle,
    baseStyle,
  ]);

  const resetLocalModifiers = () => {
    setCustomWidthMm(null);
    setCustomDepthMm(null);
    setCustomUpperSlotHeightMm(null);
    setCustomRoofExtensionMm(null);
    setCustomSideHorizontalMm(null);
    setCustomWallShoulderYMm(null);
    setCustomEntranceDiaMm(null);
    setCustomEntranceYMm(null);
  };

  const handleModifierChange = (patch) => {
    if ("bodyWidthMm" in patch) setCustomWidthMm(patch.bodyWidthMm);
    if ("modelDepthMm" in patch) setCustomDepthMm(patch.modelDepthMm);
    if ("upperSlotHeightMm" in patch)
      setCustomUpperSlotHeightMm(patch.upperSlotHeightMm);
    if ("roofExtensionMm" in patch)
      setCustomRoofExtensionMm(patch.roofExtensionMm);
    if ("sideHorizontalMm" in patch)
      setCustomSideHorizontalMm(patch.sideHorizontalMm);
    if ("wallShoulderYMm" in patch)
      setCustomWallShoulderYMm(patch.wallShoulderYMm);
    if ("entranceDiaMm" in patch) setCustomEntranceDiaMm(patch.entranceDiaMm);
    if ("entranceYMm" in patch) setCustomEntranceYMm(patch.entranceYMm);
  };

  const hasCustomModifiers =
    customWidthMm !== null ||
    customDepthMm !== null ||
    customUpperSlotHeightMm !== null ||
    customRoofExtensionMm !== null ||
    customSideHorizontalMm !== null ||
    customWallShoulderYMm !== null ||
    customEntranceDiaMm !== null ||
    customEntranceYMm !== null;

  const applyPreset = (p) => {
    resetLocalModifiers();
    const safeSize = Math.max(minSizeMm, p.size);
    setModelSizeMm(safeSize);
    setUpperStyle(p.upper);
    setRoofStyle(p.roof);
    setEntranceStyle(p.entrance);
    setBaseStyle(p.base);
    setExplodedPercent(0);
  };

  const triggerBrowserDownload = (content, filename, mime) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadNotice(`Downloaded ${filename}`);
    setTimeout(() => setDownloadNotice(null), 3000);
  };

  const downloadFormatNow = (format) => {
    if (format === "svg") {
      const svg = generateBirdhouseSvg(calcResult);
      triggerBrowserDownload(
        svg,
        `0machine-birdhouse-${Math.round(calcResult.params.modelSize)}mm.svg`,
        "image/svg+xml;charset=utf-8"
      );
    } else {
      const dxf = generateBirdhouseDxf(calcResult);
      triggerBrowserDownload(
        dxf,
        `0machine-birdhouse-${Math.round(calcResult.params.modelSize)}mm.dxf`,
        "application/dxf"
      );
    }
  };

  const openSignUpModal = (format = "svg") => {
    setPendingFormat(format);
    setAuthMode("signup");
    setAuthError(null);
    setShowExportGateModal(true);
  };

  const handleExportRequest = (format) => {
    if (!user) {
      openSignUpModal(format);
      return;
    }
    downloadFormatNow(format);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) {
          if (error.message?.toLowerCase().includes("already registered")) {
            setAuthMode("login");
            setAuthError(
              "This email is already registered. Log in below to download."
            );
            setAuthLoading(false);
            return;
          }
          throw error;
        }
        if (data?.user) {
          setUser(data.user);
          setShowExportGateModal(false);
          downloadFormatNow(pendingFormat);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) throw error;
        if (data?.user) {
          setUser(data.user);
          setShowExportGateModal(false);
          downloadFormatNow(pendingFormat);
        }
      }
    } catch (err) {
      setAuthError(err?.message || "Authentication failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo:
          typeof window !== "undefined"
            ? window.location.href
            : "https://0machine.com/tools/birdhouse-generator",
      },
    });
  };

  const explodedStatusLabel =
    explodedPercent === 0
      ? "Assembled"
      : explodedPercent === 100
      ? "1:1 layout"
      : `Separating ${explodedPercent}%`;

  return (
    <>
      <Navbar />

      <main className="min-h-[100dvh] lg:h-[100dvh] pt-20 pb-3 bg-[#111317] text-gray-200 flex flex-col lg:overflow-hidden">
        <div className="max-w-[1480px] w-full mx-auto px-4 sm:px-6 flex-1 min-h-0 flex flex-col">
          {/* Top Compact Breadcrumb + Preset Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 py-1.5 mb-2 shrink-0">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <Link href="/tools" className="hover:text-white transition-colors">
                CAD Tools
              </Link>
              <span>/</span>
              <span className="text-[#FE7733] font-semibold">
                Birdhouse Ornament Generator
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-gray-500 font-bold mr-1">
                Quick Presets:
              </span>
              {CURATED_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#1A1D24] hover:bg-[#232732] border border-white/10 hover:border-[#FE7733]/50 text-gray-200 transition-all"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* Studio 2-Column Zero-Scroll Workspace */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT SIDEBAR CONTROLS */}
            <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-2.5 min-h-0 lg:overflow-y-auto lg:pr-0.5">
              {/* Title Card */}
              <div className="bg-[#171A21] border border-white/10 rounded-xl px-4 py-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#FE7733]/15 border border-[#FE7733]/30 flex items-center justify-center text-[#FE7733] shrink-0">
                    <Home size={16} />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-sm font-bold text-white font-[Outfit] leading-tight truncate">
                      Birdhouse Ornament Generator
                    </h1>
                    <p className="text-[11px] text-gray-400 mt-0.5 leading-snug">
                      9-part press-fit 3D CAD · 1:1 SVG &amp; DXF plan
                    </p>
                  </div>
                </div>
              </div>

              {/* Units + Material + Fit Settings */}
              <div className="bg-[#171A21] border border-white/10 rounded-xl p-3.5 space-y-2.5 shrink-0">
                {/* Segmented Measurement Units */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                    Measurement units
                  </label>
                  <div className="grid grid-cols-2 p-0.5 rounded-lg bg-[#0F1218] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setUnit("mm")}
                      className={`py-1.5 rounded-md text-xs font-bold transition-all ${
                        unit === "mm"
                          ? "bg-[#FE7733] text-white shadow"
                          : "text-gray-400 hover:text-white"
                      }`}
                    >
                      Millimetres
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnit("in")}
                      className={`py-1.5 rounded-md text-xs font-bold transition-all ${
                        unit === "in"
                          ? "bg-[#FE7733] text-white shadow"
                          : "text-gray-400 hover:text-white"
                      }`}
                    >
                      Inches
                    </button>
                  </div>
                </div>

                {/* Material Thickness + Preset Dropdown */}
                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="bh-thickness"
                      className="text-xs font-semibold text-gray-200"
                    >
                      Material thickness
                    </label>
                    <div className="flex items-center bg-[#0F1218] border border-white/15 rounded-lg overflow-hidden focus-within:border-[#FE7733]">
                      <input
                        id="bh-thickness"
                        type="number"
                        step={unit === "in" ? 0.005 : 0.05}
                        min={unit === "in" ? 0.02 : 0.5}
                        max={unit === "in" ? 1.57 : 40}
                        value={toDisplay(thicknessMm, 2, 4)}
                        onChange={(e) =>
                          handleThicknessChangeMm(fromDisplay(e.target.value))
                        }
                        className="w-16 bg-transparent px-2 py-1.5 text-right text-xs font-bold text-white focus:outline-none"
                      />
                      <span className="text-[11px] text-gray-400 pr-1.5">
                        {unit}
                      </span>
                      <button
                        type="button"
                        aria-label="Material thickness presets"
                        onClick={() => setShowThickDropdown((v) => !v)}
                        className="px-1.5 py-1.5 border-l border-white/10 text-gray-400 hover:text-white"
                      >
                        <ChevronDown size={13} />
                      </button>
                    </div>
                  </div>

                  {showThickDropdown && (
                    <div className="absolute right-0 mt-1.5 z-30 w-56 bg-[#1C2029] border border-white/15 rounded-xl p-1.5 shadow-2xl">
                      {THICKNESS_PRESETS_MM.map((preset) => (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => {
                            handleThicknessChangeMm(preset.value);
                            setShowThickDropdown(false);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-xs text-gray-200 hover:bg-[#FE7733]/20 hover:text-[#FE7733] transition-colors"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Press-Fit Bumps */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-gray-200">
                      <input
                        type="checkbox"
                        checked={addBumps}
                        onChange={(e) => setAddBumps(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#FE7733]"
                      />
                      Add Press-Fit Bumps
                    </span>
                    {addBumps && (
                      <div className="flex items-center bg-[#0F1218] border border-white/15 rounded-lg px-2 py-1">
                        <input
                          type="number"
                          aria-label="Press-fit bump diameter"
                          step={unit === "in" ? 0.002 : 0.05}
                          min={unit === "in" ? 0.002 : 0.05}
                          max={toDisplay(thicknessMm * 0.5, 2, 4)}
                          value={toDisplay(bumpDiameterMm, 2, 4)}
                          onChange={(e) =>
                            setBumpDiameterMm(
                              Math.max(
                                0.05,
                                Math.min(
                                  thicknessMm * 0.5,
                                  fromDisplay(e.target.value)
                                )
                              )
                            )
                          }
                          className="w-14 bg-transparent text-right text-xs font-bold text-white focus:outline-none"
                        />
                        <span className="text-[10px] text-gray-400 ml-1">
                          {unit}
                        </span>
                      </div>
                    )}
                  </label>

                  {/* Kerf Compensation */}
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="flex items-center gap-2.5 text-xs font-semibold text-gray-200">
                      <input
                        type="checkbox"
                        checked={addKerf}
                        onChange={(e) => setAddKerf(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#FE7733]"
                      />
                      Add Kerf Compensation
                    </span>
                    {addKerf && (
                      <div className="flex items-center bg-[#0F1218] border border-white/15 rounded-lg px-2 py-1">
                        <input
                          type="number"
                          aria-label="Kerf compensation"
                          step={unit === "in" ? 0.001 : 0.01}
                          min={toDisplay(-(thicknessMm * 0.5 - 0.01), 2, 4)}
                          max={toDisplay(thicknessMm * 0.5 - 0.01, 2, 4)}
                          value={toDisplay(kerfMm, 2, 4)}
                          onChange={(e) =>
                            setKerfMm(fromDisplay(e.target.value))
                          }
                          className="w-14 bg-transparent text-right text-xs font-bold text-white focus:outline-none"
                        />
                        <span className="text-[10px] text-gray-400 ml-1">
                          {unit}
                        </span>
                      </div>
                    )}
                  </label>
                </div>

                {/* Proportional Model Size */}
                <div className="pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="bh-size"
                      className="text-xs font-semibold text-gray-200"
                    >
                      Proportional model size
                    </label>
                    <div className="flex items-center bg-[#0F1218] border border-white/15 rounded-lg px-2 py-1">
                      <input
                        id="bh-size"
                        type="number"
                        step={unit === "in" ? 0.05 : 0.5}
                        min={toDisplay(minSizeMm, 1, 3)}
                        max={toDisplay(120, 1, 3)}
                        value={toDisplay(modelSizeMm, 1, 3)}
                        onChange={(e) =>
                          setModelSizeMm(
                            Math.max(
                              minSizeMm,
                              Math.min(120, fromDisplay(e.target.value))
                            )
                          )
                        }
                        className="w-14 bg-transparent text-right text-xs font-bold text-white focus:outline-none"
                      />
                      <span className="text-[11px] text-gray-400 ml-1">
                        {unit}
                      </span>
                    </div>
                  </div>

                  <input
                    type="range"
                    aria-label="Proportional model size slider"
                    min={minSizeMm}
                    max={120}
                    step={0.1}
                    value={modelSizeMm}
                    onChange={(e) => setModelSizeMm(parseFloat(e.target.value))}
                    className="w-full accent-[#FE7733] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                    <span>{formatDim(minSizeMm)}</span>
                    <span>{formatDim(120)}</span>
                  </div>

                  {guardToast && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 leading-relaxed">
                      {guardToast}
                    </div>
                  )}
                </div>

                {/* Collapsible Local Modifiers (6 Spatial Controls) */}
                <div className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setShowFineTune((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold text-gray-300 hover:text-white py-1"
                  >
                    <span className="flex items-center gap-2">
                      <Sliders size={13} className="text-[#FE7733]" />
                      Local Proportions &amp; Entrance
                    </span>
                    <ChevronDown
                      size={14}
                      className={`transition-transform ${
                        showFineTune ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {showFineTune && (
                    <div className="mt-3 space-y-3 bg-[#0F1218] border border-white/10 rounded-xl p-3">
                      <div>
                        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                          <span>Body width</span>
                          <span className="text-white font-mono">
                            {formatDim(calcResult.params.bodyWidth)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Math.max(thicknessMm * 6.5, 24)}
                          max={135}
                          step={0.5}
                          value={calcResult.params.bodyWidth}
                          onChange={(e) =>
                            setCustomWidthMm(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#FE7733]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                          <span>Model depth</span>
                          <span className="text-white font-mono">
                            {formatDim(calcResult.params.modelDepth)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Math.max(thicknessMm * 5.8, 22)}
                          max={125}
                          step={0.5}
                          value={calcResult.params.modelDepth}
                          onChange={(e) =>
                            setCustomDepthMm(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#FE7733]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                          <span>Upper slot height</span>
                          <span className="text-white font-mono">
                            {formatDim(calcResult.params.upperSlotHeight)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Math.max(minSizeMm * 0.78, thicknessMm * 7.2)}
                          max={150}
                          step={0.5}
                          value={calcResult.params.upperSlotHeight}
                          onChange={(e) =>
                            setCustomUpperSlotHeightMm(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#FE7733]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                          <span>Roof extension (overhang)</span>
                          <span className="text-white font-mono">
                            {formatDim(calcResult.params.roofExtension)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={25}
                          step={0.2}
                          value={calcResult.params.roofExtension}
                          onChange={(e) =>
                            setCustomRoofExtensionMm(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#FE7733]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                          <span>Side angle (horizontal)</span>
                          <span className="text-white font-mono">
                            {formatDim(calcResult.params.sideHorizontal)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Math.max(thicknessMm * 3.2, 13)}
                          max={Math.max(36, calcResult.params.bodyWidth * 0.85)}
                          step={0.2}
                          value={calcResult.params.sideHorizontal}
                          onChange={(e) =>
                            setCustomSideHorizontalMm(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#FE7733]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                          <span>Side angle (vertical)</span>
                          <span className="text-white font-mono">
                            {formatDim(calcResult.params.wallShoulderY)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Math.max(thicknessMm * 2.8, 10)}
                          max={Math.max(
                            16,
                            calcResult.params.upperSlotHeight - thicknessMm * 3.5
                          )}
                          step={0.2}
                          value={calcResult.params.wallShoulderY}
                          onChange={(e) =>
                            setCustomWallShoulderYMm(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#FE7733]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                          <span>Entrance size</span>
                          <span className="text-white font-mono">
                            {formatDim(calcResult.params.entranceDia)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={Math.max(4, thicknessMm * 1.4)}
                          max={Math.max(
                            8,
                            calcResult.params.bodyWidth * 0.52
                          )}
                          step={0.5}
                          value={calcResult.params.entranceDia}
                          onChange={(e) =>
                            setCustomEntranceDiaMm(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#FE7733]"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                          <span>Entrance height</span>
                          <span className="text-white font-mono">
                            {formatDim(calcResult.params.entranceY)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={thicknessMm * 2.2 + 4}
                          max={calcResult.params.bodyHeight * 0.62}
                          step={0.5}
                          value={calcResult.params.entranceY}
                          onChange={(e) =>
                            setCustomEntranceYMm(parseFloat(e.target.value))
                          }
                          className="w-full accent-[#FE7733]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={resetLocalModifiers}
                        className="w-full py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-gray-300 flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw size={12} />
                        Reset local proportions
                      </button>
                    </div>
                  )}
                  {hasCustomModifiers && (
                    <button
                      type="button"
                      onClick={resetLocalModifiers}
                      className="mt-2 w-full py-1.5 rounded-lg bg-[#B1FA63]/10 hover:bg-[#B1FA63]/20 border border-[#B1FA63]/35 text-[11px] font-semibold text-[#B1FA63] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <RotateCcw size={12} />
                      Reset 3D handle tweaks
                    </button>
                  )}
                </div>
              </div>

              {/* Exploded / 1:1 Layout Slider Card */}
              <div className="bg-[#171A21] border border-white/10 rounded-xl p-3.5 shrink-0">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Layers size={13} className="text-[#FE7733]" />
                    Exploded view
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FE7733]/15 text-[#FE7733] border border-[#FE7733]/30">
                    {explodedStatusLabel}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Exploded view slider"
                  min={0}
                  max={100}
                  step={1}
                  value={explodedPercent}
                  onChange={(e) =>
                    setExplodedPercent(parseInt(e.target.value, 10))
                  }
                  className="w-full accent-[#FE7733] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500 mt-0.5">
                  <span>Assembled</span>
                  <span>1:1 Layout</span>
                </div>
              </div>

              {/* Download SVG & DXF Card (Locked until Free Sign-Up) */}
              <div className="bg-[#171A21] border border-white/10 rounded-xl p-3.5 space-y-2.5 shrink-0 mt-auto">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    Download 1:1 Cutting Files
                  </span>
                  {user ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#B1FA63]/15 text-[#B1FA63] border border-[#B1FA63]/30">
                      <Unlock size={10} />
                      Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FE7733]/15 text-[#FE7733] border border-[#FE7733]/30">
                      <Lock size={10} />
                      Locked
                    </span>
                  )}
                </div>

                {user ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportRequest("svg")}
                        className="py-2.5 px-3 rounded-xl font-bold text-xs bg-[#FE7733] hover:bg-[#e56524] text-white transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-[#FE7733]/20"
                      >
                        <Download size={13} />
                        <span>Download SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportRequest("dxf")}
                        className="py-2.5 px-3 rounded-xl font-bold text-xs bg-[#232732] hover:bg-[#2d3240] text-white border border-white/15 transition-all flex items-center justify-center gap-1.5"
                      >
                        <Download size={13} />
                        <span>Download DXF</span>
                      </button>
                    </div>

                    {downloadNotice && (
                      <div className="flex items-center gap-2 text-xs text-[#B1FA63] bg-[#B1FA63]/10 border border-[#B1FA63]/25 rounded-lg px-3 py-1.5">
                        <Check size={13} />
                        <span>{downloadNotice}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowGuideModal(true)}
                      className="w-full py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-gray-300 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Info size={12} />
                      <span>About &amp; Assembly Instructions</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openSignUpModal("svg")}
                        title="Sign up free to unlock SVG download"
                        className="py-2 px-3 rounded-xl font-semibold text-xs bg-[#0F1218] hover:bg-[#191E28] text-gray-400 hover:text-gray-200 border border-white/10 transition-all flex items-center justify-center gap-1.5"
                      >
                        <Lock size={12} className="text-[#FE7733]" />
                        <span>Download SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openSignUpModal("dxf")}
                        title="Sign up free to unlock DXF download"
                        className="py-2 px-3 rounded-xl font-semibold text-xs bg-[#0F1218] hover:bg-[#191E28] text-gray-400 hover:text-gray-200 border border-white/10 transition-all flex items-center justify-center gap-1.5"
                      >
                        <Lock size={12} className="text-[#FE7733]" />
                        <span>Download DXF</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openSignUpModal("svg")}
                        className="flex-1 py-2.5 px-3 rounded-xl font-bold text-xs bg-[#FE7733] hover:bg-[#e56524] text-white transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-[#FE7733]/25"
                      >
                        <UserPlus size={13} />
                        <span>Sign Up Free to Unlock</span>
                      </button>
                      <button
                        type="button"
                        aria-label="About & Assembly Instructions"
                        title="About & Assembly Instructions"
                        onClick={() => setShowGuideModal(true)}
                        className="py-2.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white flex items-center justify-center transition-colors shrink-0"
                      >
                        <Info size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </aside>

            {/* RIGHT 3D VIEWPORT */}
            <section className="lg:col-span-8 xl:col-span-9 flex flex-col min-h-0 h-[500px] lg:h-full">
              <ThreeBirdhouseViewer
                calcResult={calcResult}
                explodedPercent={explodedPercent}
                onExplodedChange={setExplodedPercent}
                onModifierChange={handleModifierChange}
                upperStyle={upperStyle}
                onUpperStyleChange={setUpperStyle}
                roofStyle={roofStyle}
                onRoofStyleChange={setRoofStyle}
                entranceStyle={entranceStyle}
                onEntranceStyleChange={setEntranceStyle}
                baseStyle={baseStyle}
                onBaseStyleChange={setBaseStyle}
                formatDim={(mm) => formatDim(mm, unit)}
              />
            </section>
          </div>
        </div>
      </main>

      {/* Free Sign-Up / Log-In Unlock Modal */}
      {showExportGateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#171A21] border border-white/15 rounded-2xl max-w-md w-full p-6 relative shadow-2xl">
            <button
              type="button"
              aria-label="Close modal"
              onClick={() => setShowExportGateModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X size={18} />
            </button>

            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#B1FA63]/15 text-[#B1FA63] border border-[#B1FA63]/30 mb-3">
              <Zap size={12} />
              <span>Free CAD Export Unlock</span>
            </div>

            <h2 className="text-xl font-bold text-white font-[Outfit] mb-1.5">
              {authMode === "signup"
                ? `Sign up free to download your ${pendingFormat.toUpperCase()} file`
                : `Log in to download your ${pendingFormat.toUpperCase()} file`}
            </h2>
            <p className="text-xs text-gray-400 mb-4 leading-relaxed">
              Create your free 0Machine account in seconds to unlock instant 1:1
              LightBurn SVG &amp; AutoCAD DXF cutting files.
            </p>

            {/* 1-Click Google OAuth */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 rounded-xl bg-white text-gray-900 font-bold text-xs hover:bg-gray-100 transition-colors flex items-center justify-center gap-2.5 shadow"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3 my-3.5 text-[10px] text-gray-500 uppercase tracking-widest font-mono">
              <div className="flex-1 h-px bg-white/10" />
              <span>or with email</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            {/* Segmented Sign Up / Log In Switcher */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0F1218] border border-white/10 mb-3">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  authMode === "signup"
                    ? "bg-[#FE7733] text-white shadow"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                Sign Up Free
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  authMode === "login"
                    ? "bg-[#FE7733] text-white shadow"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                Log In
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <input
                type="email"
                required
                placeholder="Workshop email address"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0F1218] border border-white/15 text-xs text-white focus:outline-none focus:border-[#FE7733]"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 characters)"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0F1218] border border-white/15 text-xs text-white focus:outline-none focus:border-[#FE7733]"
              />

              {authError && (
                <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-xl bg-[#FE7733] hover:bg-[#e56524] text-white font-bold text-xs transition-colors shadow-lg shadow-[#FE7733]/25"
              >
                {authLoading
                  ? "Creating account..."
                  : authMode === "signup"
                  ? `Create Free Account & Download ${pendingFormat.toUpperCase()}`
                  : `Log In & Download ${pendingFormat.toUpperCase()}`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Assembly & Layer Guide Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#171A21] border border-white/15 rounded-2xl max-w-lg w-full p-6 relative shadow-2xl">
            <button
              type="button"
              aria-label="Close guide"
              onClick={() => setShowGuideModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold text-white font-[Outfit] mb-3">
              Birdhouse Ornament — 9-Part Cut &amp; Assembly Guide
            </h2>
            <div className="space-y-3 text-xs text-gray-300 leading-relaxed">
              <p>
                <strong className="text-white">1. Cut Order Color Coding:</strong>{" "}
                Interior slots and holes are exported in{" "}
                <span className="text-red-400 font-semibold">Red (#FF0000)</span>{" "}
                so LightBurn/RDWorks cuts inner features first; outer perimeters
                are exported in <span className="text-white font-semibold">Black (#000000)</span>.
              </p>
              <p>
                <strong className="text-white">2. Dry-Fit Wall Assembly:</strong>{" "}
                Slot the Left &amp; Right Side Walls into the angled side notches of
                the Front &amp; Back Gable Walls, then press the bottom tabs into the
                Base Plate mortise slots.
              </p>
              <p>
                <strong className="text-white">3. Cross-Halving Ridge Lock:</strong>{" "}
                Slide the Upper Ornament Hanger Spine down into the top apex slots
                of the Front &amp; Back Walls, press both Roof Panels over the upper
                slope tabs, and glue the decorative Entrance Trim Ring onto the
                Front Wall doorway.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
