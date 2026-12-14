"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CircleDot,
  Download,
  Upload,
  RefreshCw,
  ArrowRight,
  Sliders,
  Check,
  Image as ImageIcon,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AppLink from "../../components/AppLink";
import BeforeAfterSlider from "../../components/tools/BeforeAfterSlider";
import {
  triggerDownload,
  triggerBinaryDownload,
  buildGrayscaleBmpUint8Array,
} from "../../lib/cad-export";

const SAMPLES = [
  { id: "lion", label: "Lion Portrait", src: "/assets/demos/lion-source.webp" },
  { id: "portrait", label: "Human Portrait", src: "/assets/demos/portrait-source.webp" },
  { id: "car", label: "Vintage Coupe", src: "/assets/demos/car-source.webp" },
];

const PATTERNS = [
  { id: "dots", label: "Dots (Circle)" },
  { id: "squares", label: "Squares" },
  { id: "diamonds", label: "Diamonds" },
  { id: "lines", label: "Lines" },
  { id: "crosshatch", label: "Crosshatch" },
];

const SURFACES = [
  { id: "birch", label: "Birch Wood", bg: "#E7CFA8", fg: "#1D140A" },
  { id: "slate", label: "Black Slate", bg: "#18191C", fg: "#E4E4E7" },
  { id: "white", label: "Pure White", bg: "#FFFFFF", fg: "#09090B" },
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function adjustLuminance(norm, brightness, contrast, invertTone) {
  let v = norm;
  // Apply contrast centered at 0.5
  const cFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  v = cFactor * (v - 0.5) + 0.5 + brightness / 255;
  v = clamp(v, 0, 1);
  // By default dark pixels produce larger burn coverage; invertTone maps bright highlights to dots (ideal for dark slate)
  return invertTone ? v : 1 - v;
}

function computeHalftoneShapes({
  lumaGrid,
  imgW,
  imgH,
  widthMm,
  heightMm,
  pattern,
  pitchMm,
  angleDeg,
  minPct,
  maxPct,
  brightness,
  contrast,
  invertTone,
}) {
  if (!lumaGrid || imgW === 0 || imgH === 0) return [];

  const theta = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);

  const minRatio = clamp(minPct / 100, 0.02, 0.9);
  const maxRatio = clamp(maxPct / 100, minRatio + 0.05, 0.98);

  const cx = widthMm / 2;
  const cy = heightMm / 2;
  const diag = Math.hypot(widthMm, heightMm);
  const halfSpan = diag / 2 + pitchMm;

  const sampleLumaMm = (mx, my) => {
    const px = Math.round((mx / widthMm) * (imgW - 1));
    const py = Math.round((my / heightMm) * (imgH - 1));
    if (px < 0 || px >= imgW || py < 0 || py >= imgH) return null;
    const raw = lumaGrid[py * imgW + px];
    return adjustLuminance(raw, brightness, contrast, invertTone);
  };

  const shapes = [];

  if (pattern === "dots" || pattern === "squares" || pattern === "diamonds") {
    const maxCellsSide = Math.ceil((halfSpan * 2) / pitchMm);
    const step = maxCellsSide > 210 ? pitchMm * (maxCellsSide / 210) : pitchMm;

    for (let u = -halfSpan; u <= halfSpan; u += step) {
      for (let v = -halfSpan; v <= halfSpan; v += step) {
        const mx = cx + u * cos - v * sin;
        const my = cy + u * sin + v * cos;
        if (mx < -step * 0.5 || mx > widthMm + step * 0.5 || my < -step * 0.5 || my > heightMm + step * 0.5) {
          continue;
        }
        const sx = clamp(mx, 0, widthMm);
        const sy = clamp(my, 0, heightMm);
        const coverage = sampleLumaMm(sx, sy);
        if (coverage === null) continue;
        const ratio = minRatio + coverage * (maxRatio - minRatio);
        if (ratio < 0.045) continue;
        shapes.push({
          kind: pattern,
          x: mx,
          y: my,
          size: step * ratio,
        });
      }
    }
    return shapes;
  }

  // Modulated parallel line engraving strips (for "lines" or "crosshatch")
  const buildPass = (passAngleDeg) => {
    const rad = (passAngleDeg * Math.PI) / 180;
    const pCos = Math.cos(rad);
    const pSin = Math.sin(rad);
    const stepAlong = Math.max(0.8, pitchMm * 0.65);

    for (let v = -halfSpan; v <= halfSpan; v += pitchMm) {
      let currentPolyTop = [];
      let currentPolyBot = [];

      const flushPoly = () => {
        if (currentPolyTop.length >= 2) {
          shapes.push({
            kind: "polygon",
            points: [...currentPolyTop, ...currentPolyBot.reverse()],
          });
        }
        currentPolyTop = [];
        currentPolyBot = [];
      };

      for (let u = -halfSpan; u <= halfSpan; u += stepAlong) {
        const mx = cx + u * pCos - v * pSin;
        const my = cy + u * pSin + v * pCos;
        if (mx < -0.5 || mx > widthMm + 0.5 || my < -0.5 || my > heightMm + 0.5) {
          flushPoly();
          continue;
        }
        const coverage = sampleLumaMm(clamp(mx, 0, widthMm), clamp(my, 0, heightMm));
        if (coverage === null) {
          flushPoly();
          continue;
        }
        const ratio = minRatio + coverage * (maxRatio - minRatio);
        const halfThick = (pitchMm * ratio) / 2;
        if (halfThick < 0.06) {
          flushPoly();
          continue;
        }
        // Perpendicular offset (-pSin, pCos)
        currentPolyTop.push({ x: mx - pSin * halfThick, y: my + pCos * halfThick });
        currentPolyBot.push({ x: mx + pSin * halfThick, y: my - pCos * halfThick });
      }
      flushPoly();
    }
  };

  buildPass(angleDeg);
  if (pattern === "crosshatch") {
    buildPass(angleDeg + 90);
  }
  return shapes;
}

function drawHalftoneToCanvas(ctx, shapes, { widthMm, heightMm, scalePxPerMm, bg, fg, angleDeg, includeBorder }) {
  const cw = Math.round(widthMm * scalePxPerMm);
  const ch = Math.round(heightMm * scalePxPerMm);
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);

  ctx.fillStyle = fg;
  const rotRad = (angleDeg * Math.PI) / 180;

  for (const s of shapes) {
    if (s.kind === "dots") {
      ctx.beginPath();
      ctx.arc(s.x * scalePxPerMm, s.y * scalePxPerMm, (s.size * scalePxPerMm) / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.kind === "squares") {
      const px = s.x * scalePxPerMm;
      const py = s.y * scalePxPerMm;
      const side = s.size * scalePxPerMm;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rotRad);
      ctx.fillRect(-side / 2, -side / 2, side, side);
      ctx.restore();
    } else if (s.kind === "diamonds") {
      const px = s.x * scalePxPerMm;
      const py = s.y * scalePxPerMm;
      const r = (s.size * scalePxPerMm) / 2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rotRad);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (s.kind === "polygon" && s.points.length >= 3) {
      ctx.beginPath();
      ctx.moveTo(s.points[0].x * scalePxPerMm, s.points[0].y * scalePxPerMm);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x * scalePxPerMm, s.points[i].y * scalePxPerMm);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  if (includeBorder) {
    ctx.strokeStyle = "#EF4444";
    ctx.lineWidth = Math.max(1.5, 0.35 * scalePxPerMm);
    ctx.strokeRect(1, 1, cw - 2, ch - 2);
  }
  ctx.restore();
}

export default function HalftoneGeneratorPage() {
  const [imageSrc, setImageSrc] = useState(SAMPLES[0].src);
  const [imageLabel, setImageLabel] = useState("lion-source.webp");
  const [lumaData, setLumaData] = useState({ grid: null, w: 0, h: 0, aspect: 1 });

  const [pattern, setPattern] = useState("dots");
  const [widthMm, setWidthMm] = useState(180);
  const [pitchMm, setPitchMm] = useState(2.6);
  const [angleDeg, setAngleDeg] = useState(45);
  const [minPct, setMinPct] = useState(8);
  const [maxPct, setMaxPct] = useState(90);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(18);
  const [invertTone, setInvertTone] = useState(false);
  const [includeBorder, setIncludeBorder] = useState(true);
  const [surfaceId, setSurfaceId] = useState("birch");
  const [toast, setToast] = useState(null);

  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  // Decode selected/uploaded image into fast luminance buffer (max 360px sample resolution)
  useEffect(() => {
    let active = true;
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!active) return;
      const maxSample = 360;
      const scale = Math.min(1, maxSample / Math.max(img.naturalWidth, img.naturalHeight));
      const sw = Math.max(16, Math.round(img.naturalWidth * scale));
      const sh = Math.max(16, Math.round(img.naturalHeight * scale));
      const off = document.createElement("canvas");
      off.width = sw;
      off.height = sh;
      const ctx = off.getContext("2d");
      ctx.drawImage(img, 0, 0, sw, sh);
      const rgba = ctx.getImageData(0, 0, sw, sh).data;
      const grid = new Float32Array(sw * sh);
      for (let i = 0; i < sw * sh; i++) {
        const idx = i * 4;
        // Blend alpha over white background cleanly
        const alpha = rgba[idx + 3] / 255;
        const r = rgba[idx] * alpha + 255 * (1 - alpha);
        const g = rgba[idx + 1] * alpha + 255 * (1 - alpha);
        const b = rgba[idx + 2] * alpha + 255 * (1 - alpha);
        grid[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      }
      setLumaData({
        grid,
        w: sw,
        h: sh,
        aspect: img.naturalHeight / img.naturalWidth,
      });
    };
    img.src = imageSrc;
    return () => {
      active = false;
    };
  }, [imageSrc]);

  const heightMm = useMemo(
    () => Math.max(20, Math.round(widthMm * (lumaData.aspect || 1))),
    [widthMm, lumaData.aspect]
  );

  const shapes = useMemo(
    () =>
      computeHalftoneShapes({
        lumaGrid: lumaData.grid,
        imgW: lumaData.w,
        imgH: lumaData.h,
        widthMm,
        heightMm,
        pattern,
        pitchMm,
        angleDeg,
        minPct,
        maxPct,
        brightness,
        contrast,
        invertTone,
      }),
    [lumaData, widthMm, heightMm, pattern, pitchMm, angleDeg, minPct, maxPct, brightness, contrast, invertTone]
  );

  const surface = useMemo(
    () => SURFACES.find((s) => s.id === surfaceId) || SURFACES[0],
    [surfaceId]
  );

  // Render interactive preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !lumaData.grid) return;
    const maxPreviewPx = 880;
    const scalePxPerMm = maxPreviewPx / Math.max(widthMm, heightMm);
    canvas.width = Math.max(100, Math.round(widthMm * scalePxPerMm));
    canvas.height = Math.max(100, Math.round(heightMm * scalePxPerMm));
    const ctx = canvas.getContext("2d");
    drawHalftoneToCanvas(ctx, shapes, {
      widthMm,
      heightMm,
      scalePxPerMm,
      bg: surface.bg,
      fg: surface.fg,
      angleDeg,
      includeBorder,
    });
  }, [shapes, lumaData.grid, widthMm, heightMm, surface, angleDeg, includeBorder]);

  const handleFileUpload = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setImageSrc(url);
    setImageLabel(file.name);
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleDownloadSvg = () => {
    const lines = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${widthMm} ${heightMm}" width="${widthMm}mm" height="${heightMm}mm">`,
      `  <defs>`,
      `    <clipPath id="halftone-bounds"><rect x="0" y="0" width="${widthMm}" height="${heightMm}" /></clipPath>`,
      `  </defs>`,
      `  <g id="ENGRAVE_HALFTONE" clip-path="url(#halftone-bounds)" fill="#000000" stroke="none">`,
    ];

    for (const s of shapes) {
      if (s.kind === "dots") {
        lines.push(
          `    <circle cx="${s.x.toFixed(2)}" cy="${s.y.toFixed(2)}" r="${(s.size / 2).toFixed(2)}" />`
        );
      } else if (s.kind === "squares") {
        const half = s.size / 2;
        lines.push(
          `    <rect x="${(-half).toFixed(2)}" y="${(-half).toFixed(2)}" width="${s.size.toFixed(2)}" height="${s.size.toFixed(2)}" transform="translate(${s.x.toFixed(2)} ${s.y.toFixed(2)}) rotate(${angleDeg})" />`
        );
      } else if (s.kind === "diamonds") {
        const r = s.size / 2;
        lines.push(
          `    <polygon points="0,${(-r).toFixed(2)} ${r.toFixed(2)},0 0,${r.toFixed(2)} ${(-r).toFixed(2)},0" transform="translate(${s.x.toFixed(2)} ${s.y.toFixed(2)}) rotate(${angleDeg})" />`
        );
      } else if (s.kind === "polygon") {
        const pts = s.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
        lines.push(`    <polygon points="${pts}" />`);
      }
    }

    lines.push(`  </g>`);
    if (includeBorder) {
      lines.push(
        `  <g id="CUT_BORDER" stroke="#EF4444" stroke-width="0.2" fill="none">`,
        `    <rect x="0" y="0" width="${widthMm}" height="${heightMm}" />`,
        `  </g>`
      );
    }
    lines.push(`</svg>`);

    triggerDownload(
      `0machine-halftone-${pattern}-${widthMm}x${heightMm}mm.svg`,
      lines.join("\n"),
      "image/svg+xml"
    );
    showToast("LightBurn SVG downloaded!");
  };

  const handleDownloadRaster = (format) => {
    const pxPerMm = format === "png" ? Math.min(11.811, 2200 / Math.max(widthMm, heightMm)) : Math.min(8.5, 1400 / Math.max(widthMm, heightMm));
    const ew = Math.max(64, Math.round(widthMm * pxPerMm));
    const eh = Math.max(64, Math.round(heightMm * pxPerMm));
    const off = document.createElement("canvas");
    off.width = ew;
    off.height = eh;
    const ctx = off.getContext("2d");

    // Standard black-on-white for laser raster BMP/PNG import
    drawHalftoneToCanvas(ctx, shapes, {
      widthMm,
      heightMm,
      scalePxPerMm: pxPerMm,
      bg: surfaceId === "slate" ? "#000000" : "#FFFFFF",
      fg: surfaceId === "slate" ? "#FFFFFF" : "#000000",
      angleDeg,
      includeBorder: false,
    });

    if (format === "png") {
      off.toBlob((blob) => {
        if (!blob) return;
        triggerBinaryDownload(
          `0machine-halftone-${pattern}-${widthMm}x${heightMm}mm.png`,
          blob,
          "image/png"
        );
        showToast("High-Res PNG downloaded!");
      }, "image/png");
    } else {
      const rgba = ctx.getImageData(0, 0, ew, eh).data;
      const gray = new Uint8Array(ew * eh);
      for (let i = 0; i < ew * eh; i++) {
        const idx = i * 4;
        gray[i] = Math.round(0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2]);
      }
      const bmp = buildGrayscaleBmpUint8Array(ew, eh, gray);
      triggerBinaryDownload(
        `0machine-halftone-${pattern}-${widthMm}x${heightMm}mm.bmp`,
        bmp,
        "image/bmp"
      );
      showToast("8-bit Laser BMP downloaded!");
    }
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#09090B] text-zinc-200 pt-28 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Header */}
          <div className="mb-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-white/[0.08] pb-6">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733] mb-2">
                <CircleDot size={13} />
                <span>Free Laser Engraving Utility · 100% Browser-Based</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black font-[Outfit] text-[#FAFAFA] tracking-tight">
                Laser Halftone <span className="text-[#FE7733]">Generator</span>
              </h1>
              <p className="mt-2 text-sm sm:text-base text-zinc-400 max-w-2xl">
                Turn photographs into clean halftone dots, squares, diamonds, lines, or crosshatch vectors for CO2, Diode, and Fiber lasers. Zero sign-up required.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-lg border border-white/[0.1] bg-[#131316] px-3 py-1.5 text-zinc-300">
                Output: {widthMm} × {heightMm} mm
              </span>
              <span className="rounded-lg border border-white/[0.1] bg-[#131316] px-3 py-1.5 text-[#FE7733]">
                {shapes.length.toLocaleString()} {pattern === "lines" || pattern === "crosshatch" ? "Strips" : "Vector Shapes"}
              </span>
            </div>
          </div>

          {/* Workspace */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Controls Column */}
            <aside className="lg:col-span-4 space-y-5 rounded-2xl border border-white/[0.1] bg-[#131316] p-5">
              {/* Source Image */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    1. Source Photo
                  </span>
                  <span className="truncate max-w-[160px] text-[11px] text-zinc-500">{imageLabel}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {SAMPLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setImageSrc(s.src);
                        setImageLabel(s.label);
                      }}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                        imageSrc === s.src
                          ? "border-[#FE7733] bg-[#FE7733]/10 text-[#FE7733]"
                          : "border-white/[0.08] bg-[#0E0E12] text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileUpload(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className="cursor-pointer rounded-xl border border-dashed border-white/[0.18] bg-[#0E0E12] p-3.5 text-center transition-colors hover:border-[#FE7733]"
                >
                  <Upload className="mx-auto mb-1.5 h-4 w-4 text-[#FE7733]" />
                  <p className="text-xs font-medium text-zinc-200">Drop JPG, PNG or WebP — or browse</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Processed locally on your device</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />
                </div>
              </div>

              {/* Pattern Selector */}
              <div className="border-t border-white/[0.08] pt-4">
                <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  2. Halftone Geometry
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {PATTERNS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPattern(p.id)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                        pattern === p.id
                          ? "border-[#FE7733] bg-[#FE7733] text-[#09090B] font-bold"
                          : "border-white/[0.08] bg-[#0E0E12] text-zinc-300 hover:border-white/20"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sliders */}
              <div className="space-y-3.5 border-t border-white/[0.08] pt-4 text-xs">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Sliders size={12} />
                  <span>3. Laser Calibration</span>
                </div>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Physical Width</span>
                    <span className="font-mono text-[#FE7733]">{widthMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={400}
                    step={5}
                    value={widthMm}
                    onChange={(e) => setWidthMm(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Dot / Line Pitch</span>
                    <span className="font-mono text-[#FE7733]">{pitchMm.toFixed(1)} mm</span>
                  </div>
                  <input
                    type="range"
                    min={1.2}
                    max={8}
                    step={0.2}
                    value={pitchMm}
                    onChange={(e) => setPitchMm(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Screen Angle</span>
                    <span className="font-mono text-[#FE7733]">{angleDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={angleDeg}
                    onChange={(e) => setAngleDeg(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Min Scale</span>
                      <span className="font-mono text-zinc-400">{minPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={40}
                      step={2}
                      value={minPct}
                      onChange={(e) => setMinPct(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Max Scale</span>
                      <span className="font-mono text-zinc-400">{maxPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={96}
                      step={2}
                      value={maxPct}
                      onChange={(e) => setMaxPct(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Brightness</span>
                      <span className="font-mono text-zinc-400">{brightness > 0 ? `+${brightness}` : brightness}</span>
                    </div>
                    <input
                      type="range"
                      min={-80}
                      max={80}
                      step={4}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Contrast</span>
                      <span className="font-mono text-zinc-400">{contrast > 0 ? `+${contrast}` : contrast}</span>
                    </div>
                    <input
                      type="range"
                      min={-80}
                      max={80}
                      step={4}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between cursor-pointer rounded-lg border border-white/[0.08] bg-[#0E0E12] px-3 py-2">
                    <span className="text-zinc-200">Invert for Dark Slate / Anodized Metal</span>
                    <input
                      type="checkbox"
                      checked={invertTone}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setInvertTone(checked);
                        if (checked && surfaceId === "birch") setSurfaceId("slate");
                        if (!checked && surfaceId === "slate") setSurfaceId("birch");
                      }}
                      className="h-4 w-4 accent-[#FE7733]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer rounded-lg border border-white/[0.08] bg-[#0E0E12] px-3 py-2">
                    <span className="text-zinc-200">Include Cut Border (LightBurn C00 Red)</span>
                    <input
                      type="checkbox"
                      checked={includeBorder}
                      onChange={(e) => setIncludeBorder(e.target.checked)}
                      className="h-4 w-4 accent-[#FE7733]"
                    />
                  </label>
                </div>
              </div>

              {/* Download Actions */}
              <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  disabled={!lumaData.grid}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FE7733] hover:bg-[#E56625] disabled:opacity-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#09090B] transition-colors"
                >
                  <Download size={16} />
                  <span>Download LightBurn SVG (1:1 mm)</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadRaster("png")}
                    disabled={!lumaData.grid}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0E0E12] hover:border-[#FE7733] px-3 py-2.5 text-xs font-semibold text-zinc-200 transition-colors"
                  >
                    <ImageIcon size={14} />
                    <span>PNG (High-Res)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadRaster("bmp")}
                    disabled={!lumaData.grid}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0E0E12] hover:border-[#FE7733] px-3 py-2.5 text-xs font-semibold text-zinc-200 transition-colors"
                  >
                    <Download size={14} />
                    <span>Laser 8-bit BMP</span>
                  </button>
                </div>
                {toast && (
                  <div className="flex items-center justify-center gap-1.5 rounded-lg bg-[#FE7733]/15 border border-[#FE7733]/40 px-3 py-2 text-xs font-medium text-[#FE7733]">
                    <Check size={14} />
                    <span>{toast}</span>
                  </div>
                )}
              </div>
            </aside>

            {/* Live Canvas Preview */}
            <div className="lg:col-span-8 rounded-2xl border border-white/[0.1] bg-[#131316] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    Material Preview:
                  </span>
                  {SURFACES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSurfaceId(s.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        surfaceId === s.id
                          ? "border-[#FE7733] bg-[#FE7733]/15 text-[#FE7733]"
                          : "border-white/[0.08] bg-[#0E0E12] text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPattern("dots");
                    setWidthMm(180);
                    setPitchMm(2.6);
                    setAngleDeg(45);
                    setMinPct(8);
                    setMaxPct(90);
                    setBrightness(0);
                    setContrast(18);
                    setInvertTone(false);
                    setSurfaceId("birch");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-[#FE7733] transition-colors"
                >
                  <RefreshCw size={12} />
                  <span>Reset</span>
                </button>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4 sm:p-6 flex items-center justify-center min-h-[380px] sm:min-h-[540px]">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[620px] rounded-md shadow-xl"
                />
              </div>

              <p className="mt-4 text-xs text-zinc-500">
                Tip: In LightBurn, import the SVG directly for vector speed (dots/squares/lines filled cleanly), or import the 8-bit grayscale BMP with &quot;Pass-Through&quot; enabled to prevent re-dithering.
              </p>
            </div>
          </div>

          {/* Black & White Before / After Showcase */}
          <section className="mt-12 rounded-2xl border border-white/[0.1] bg-[#131316] p-6 sm:p-8">
            <div className="grid lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733]">
                  BLACK &amp; WHITE BEFORE / AFTER
                </span>
                <h2 className="text-2xl font-bold font-[Outfit] text-white">
                  Photo Luminance → Crisp Laser Halftone Dots
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Drag the slider to inspect how rich monochrome shading translates into clean variable-radius dots ready for CO2 wood engraving or anodized aluminum.
                </p>
              </div>
              <div className="lg:col-span-7">
                <BeforeAfterSlider
                  beforeSrc="/assets/tools-compare/halftone-before.webp"
                  afterSrc="/assets/tools-compare/halftone-after.webp"
                  beforeLabel="BEFORE · SOURCE B&W"
                  afterLabel="AFTER · HALFTONE DOTS"
                  alt="Laser Halftone Generator black and white before and after"
                />
              </div>
            </div>
          </section>

          {/* Ecosystem Conversion Banner */}
          <div className="mt-12 rounded-2xl border border-white/[0.1] bg-[#131316] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733]">
                0MACHINE LASER WORKSHOP OS
              </span>
              <h2 className="text-xl sm:text-2xl font-bold font-[Outfit] text-white mt-1">
                Ready to quote, nest, and cut these files for paying clients?
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Manage orders, machine runtime, sheet yields, and AI vector studio inside one free workspace.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/tools"
                className="rounded-xl border border-white/[0.12] bg-[#0E0E12] hover:border-white/30 px-4 py-2.5 text-xs font-semibold text-zinc-200"
              >
                All Free CAD Tools
              </Link>
              <AppLink
                queryParams={{ mode: "signup" }}
                trackSignupStart
                signupSource="tool_halftone_cta"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FE7733] hover:bg-[#E56625] px-5 py-2.5 text-xs font-bold text-[#09090B]"
              >
                <span>Start Free Workspace</span>
                <ArrowRight size={14} />
              </AppLink>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
