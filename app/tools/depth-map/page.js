"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import {
  Layers,
  Download,
  Upload,
  RefreshCw,
  ArrowRight,
  Sliders,
  Check,
  Eye,
  Box,
  Columns2,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import AppLink from "../../components/AppLink";
import BeforeAfterSlider from "../../components/tools/BeforeAfterSlider";
import {
  triggerBinaryDownload,
  buildGrayscaleBmpUint8Array,
} from "../../lib/cad-export";

const SAMPLES = [
  { id: "lion", label: "Lion Crest", src: "/assets/demos/lion-source.webp" },
  { id: "portrait", label: "Portrait", src: "/assets/demos/portrait-source.webp" },
  { id: "car", label: "Classic Car", src: "/assets/demos/car-source.webp" },
];

const PRESETS = [
  {
    id: "brass-coin",
    label: "Brass Coin 2.5D",
    blurPx: 2,
    edgeBoost: 35,
    gamma: 1.15,
    brightness: 4,
    contrast: 28,
    invertDepth: false,
    bevelPct: 8,
    threeColor: 0xd4a448,
    threeMetal: 0.72,
    threeRough: 0.32,
  },
  {
    id: "birch-relief",
    label: "Baltic Birch Relief",
    blurPx: 3,
    edgeBoost: 24,
    gamma: 1.0,
    brightness: 0,
    contrast: 20,
    invertDepth: false,
    bevelPct: 4,
    threeColor: 0xd6b88d,
    threeMetal: 0.08,
    threeRough: 0.68,
  },
  {
    id: "black-slate",
    label: "Black Slate",
    blurPx: 1.5,
    edgeBoost: 45,
    gamma: 1.2,
    brightness: 0,
    contrast: 32,
    invertDepth: true,
    bevelPct: 2,
    threeColor: 0x3b3f46,
    threeMetal: 0.15,
    threeRough: 0.55,
  },
  {
    id: "rubber-stamp",
    label: "Rubber Stamp",
    blurPx: 1,
    edgeBoost: 15,
    gamma: 0.9,
    brightness: 10,
    contrast: 52,
    invertDepth: true,
    bevelPct: 0,
    threeColor: 0xa85549,
    threeMetal: 0.05,
    threeRough: 0.75,
  },
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Fast separable box-blur approximation of Gaussian smoothing
function separableBoxBlur(src, w, h, radius) {
  const r = Math.round(radius);
  if (r <= 0) return new Float32Array(src);
  const temp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const win = r * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -r; k <= r; k++) {
      sum += src[row + clamp(k, 0, w - 1)];
    }
    for (let x = 0; x < w; x++) {
      temp[row + x] = sum / win;
      const removeIdx = clamp(x - r, 0, w - 1);
      const addIdx = clamp(x + r + 1, 0, w - 1);
      sum += src[row + addIdx] - src[row + removeIdx];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) {
      sum += temp[clamp(k, 0, h - 1) * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / win;
      const removeIdx = clamp(y - r, 0, h - 1);
      const addIdx = clamp(y + r + 1, 0, h - 1);
      sum += temp[addIdx * w + x] - temp[removeIdx * w + x];
    }
  }
  return dst;
}

function computeDepthHeightmap(lumaFloat, w, h, params) {
  const { blurPx, edgeBoost, gamma, brightness, contrast, invertDepth, bevelPct } = params;
  const smooth1 = separableBoxBlur(lumaFloat, w, h, blurPx);
  const smoothed = blurPx > 1 ? separableBoxBlur(smooth1, w, h, Math.max(1, blurPx * 0.6)) : smooth1;
  const detailLayer = separableBoxBlur(lumaFloat, w, h, 1);

  const out = new Uint8Array(w * h);
  const cFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  const boostFactor = edgeBoost / 100;
  const bevelMarginX = (bevelPct / 100) * (w / 2);
  const bevelMarginY = (bevelPct / 100) * (h / 2);

  for (let y = 0; y < h; y++) {
    let edgeY = 1;
    if (bevelMarginY > 1) {
      const distY = Math.min(y, h - 1 - y);
      if (distY < bevelMarginY) edgeY = distY / bevelMarginY;
    }

    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      let val = smoothed[idx] + (detailLayer[idx] - smoothed[idx]) * boostFactor * 1.6;
      val = clamp(val, 0, 1);

      // Contrast + brightness
      val = cFactor * (val - 0.5) + 0.5 + brightness / 255;
      val = clamp(val, 0, 1);

      // Gamma curve for depth sculpting
      val = Math.pow(val, gamma);
      if (invertDepth) val = 1 - val;

      // Soft outer bevel feather
      if (bevelMarginX > 1 || bevelMarginY > 1) {
        const distX = Math.min(x, w - 1 - x);
        const edgeX = bevelMarginX > 1 && distX < bevelMarginX ? distX / bevelMarginX : 1;
        const bevelWeight = Math.min(edgeX, edgeY);
        const smoothStep = bevelWeight * bevelWeight * (3 - 2 * bevelWeight);
        val *= smoothStep;
      }

      out[idx] = Math.round(clamp(val, 0, 1) * 255);
    }
  }
  return out;
}

function Relief3DViewer({ grayBytes, width, height, preset }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container || !grayBytes || width === 0 || height === 0) return;

    let renderer;
    let scene;
    let camera;
    let mesh;
    let geo;
    let mat;
    let animId;
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotX = -0.35;
    let targetRotY = 0.28;

    try {
      const rectW = Math.max(320, container.clientWidth || 640);
      const rectH = Math.max(360, container.clientHeight || 480);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(rectW, rectH);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(40, rectW / rectH, 0.1, 100);
      camera.position.set(0, 0, 3.15);

      const aspect = width / height;
      const planeW = aspect >= 1 ? 2.1 : 2.1 * aspect;
      const planeH = aspect >= 1 ? 2.1 / aspect : 2.1;

      const segX = Math.min(150, width - 1);
      const segY = Math.min(150, height - 1);
      geo = new THREE.PlaneGeometry(planeW, planeH, segX, segY);

      const pos = geo.attributes.position;
      const cols = segX + 1;
      const rows = segY + 1;
      const depthScale = 0.24;

      for (let iy = 0; iy < rows; iy++) {
        const sy = Math.min(height - 1, Math.round((iy / (rows - 1)) * (height - 1)));
        for (let ix = 0; ix < cols; ix++) {
          const sx = Math.min(width - 1, Math.round((ix / (cols - 1)) * (width - 1)));
          const vIdx = iy * cols + ix;
          const hVal = grayBytes[sy * width + sx] / 255;
          pos.setZ(vIdx, (hVal - 0.3) * depthScale);
        }
      }
      geo.computeVertexNormals();

      mat = new THREE.MeshStandardMaterial({
        color: preset.threeColor,
        metalness: preset.threeMetal,
        roughness: preset.threeRough,
      });

      mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = targetRotX;
      mesh.rotation.y = targetRotY;
      scene.add(mesh);

      const ambient = new THREE.AmbientLight(0xffffff, 0.55);
      scene.add(ambient);

      const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
      keyLight.position.set(2.5, 3.0, 3.5);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xfe7733, 0.85);
      rimLight.position.set(-2.5, -1.5, 1.5);
      scene.add(rimLight);

      const onPointerDown = (e) => {
        isDragging = true;
        prevX = e.clientX;
        prevY = e.clientY;
      };
      const onPointerMove = (e) => {
        if (!isDragging) return;
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        prevX = e.clientX;
        prevY = e.clientY;
        targetRotY = clamp(targetRotY + dx * 0.008, -1.1, 1.1);
        targetRotX = clamp(targetRotX + dy * 0.008, -1.1, 1.1);
      };
      const onPointerUp = () => {
        isDragging = false;
      };

      const dom = renderer.domElement;
      dom.style.cursor = "grab";
      dom.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);

      const tick = () => {
        if (mesh) {
          mesh.rotation.x += (targetRotX - mesh.rotation.x) * 0.14;
          mesh.rotation.y += (targetRotY - mesh.rotation.y) * 0.14;
        }
        renderer.render(scene, camera);
        animId = requestAnimationFrame(tick);
      };
      tick();

      return () => {
        if (animId) cancelAnimationFrame(animId);
        dom.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        if (geo) geo.dispose();
        if (mat) mat.dispose();
        if (renderer) renderer.dispose();
      };
    } catch {
      container.innerHTML =
        '<div style="height:100%;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;color:#a1a1aa;font-size:14px;">WebGL 3D relief preview unavailable in this browser context. Switch to 2D Depth Map or Split Compare to inspect & download.</div>';
      return undefined;
    }
  }, [grayBytes, width, height, preset]);

  return (
    <div className="relative w-full h-[460px] rounded-xl border border-white/[0.08] bg-[#09090B] overflow-hidden">
      <div ref={hostRef} className="w-full h-full" />
      <span className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-[#131316]/90 border border-white/[0.1] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-300">
        Drag to orbit · {preset.label} 2.5D Relief
      </span>
    </div>
  );
}

export default function DepthMapPage() {
  const [imageSrc, setImageSrc] = useState(SAMPLES[0].src);
  const [imageLabel, setImageLabel] = useState("lion-source.webp");
  const [decoded, setDecoded] = useState({ imgEl: null, luma: null, w: 0, h: 0, natW: 0, natH: 0 });

  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [blurPx, setBlurPx] = useState(PRESETS[0].blurPx);
  const [edgeBoost, setEdgeBoost] = useState(PRESETS[0].edgeBoost);
  const [gamma, setGamma] = useState(PRESETS[0].gamma);
  const [brightness, setBrightness] = useState(PRESETS[0].brightness);
  const [contrast, setContrast] = useState(PRESETS[0].contrast);
  const [invertDepth, setInvertDepth] = useState(PRESETS[0].invertDepth);
  const [bevelPct, setBevelPct] = useState(PRESETS[0].bevelPct);
  const [exportMaxPx, setExportMaxPx] = useState("1024");
  const [viewMode, setViewMode] = useState("2d"); // "2d" | "split" | "3d"
  const [splitPos, setSplitPos] = useState(50);
  const [toast, setToast] = useState(null);

  const depthCanvasRef = useRef(null);
  const sourceCanvasRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!active) return;
      const previewMax = 640;
      const scale = Math.min(1, previewMax / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(32, Math.round(img.naturalWidth * scale));
      const h = Math.max(32, Math.round(img.naturalHeight * scale));
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const ctx = off.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const rgba = ctx.getImageData(0, 0, w, h).data;
      const luma = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const idx = i * 4;
        const a = rgba[idx + 3] / 255;
        const r = rgba[idx] * a + 255 * (1 - a);
        const g = rgba[idx + 1] * a + 255 * (1 - a);
        const b = rgba[idx + 2] * a + 255 * (1 - a);
        luma[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      }
      setDecoded({
        imgEl: img,
        luma,
        w,
        h,
        natW: img.naturalWidth,
        natH: img.naturalHeight,
      });
    };
    img.src = imageSrc;
    return () => {
      active = false;
    };
  }, [imageSrc]);

  const depthBytes = useMemo(() => {
    if (!decoded.luma || decoded.w === 0) return null;
    return computeDepthHeightmap(decoded.luma, decoded.w, decoded.h, {
      blurPx,
      edgeBoost,
      gamma,
      brightness,
      contrast,
      invertDepth,
      bevelPct,
    });
  }, [decoded.luma, decoded.w, decoded.h, blurPx, edgeBoost, gamma, brightness, contrast, invertDepth, bevelPct]);

  // Paint 2D Depth Map + Split Compare source canvas
  useEffect(() => {
    if (!depthBytes || !decoded.imgEl) return;
    const { w, h, imgEl } = decoded;
    const dCanvas = depthCanvasRef.current;
    if (dCanvas) {
      dCanvas.width = w;
      dCanvas.height = h;
      const dCtx = dCanvas.getContext("2d");
      const imgData = dCtx.createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        const v = depthBytes[i];
        const idx = i * 4;
        imgData.data[idx] = v;
        imgData.data[idx + 1] = v;
        imgData.data[idx + 2] = v;
        imgData.data[idx + 3] = 255;
      }
      dCtx.putImageData(imgData, 0, 0);
    }

    const sCanvas = sourceCanvasRef.current;
    if (sCanvas) {
      sCanvas.width = w;
      sCanvas.height = h;
      const sCtx = sCanvas.getContext("2d");
      sCtx.drawImage(imgEl, 0, 0, w, h);
    }
  }, [depthBytes, decoded, viewMode]);

  const applyPreset = (p) => {
    setPresetId(p.id);
    setBlurPx(p.blurPx);
    setEdgeBoost(p.edgeBoost);
    setGamma(p.gamma);
    setBrightness(p.brightness);
    setContrast(p.contrast);
    setInvertDepth(p.invertDepth);
    setBevelPct(p.bevelPct);
  };

  const activePreset = useMemo(
    () => PRESETS.find((p) => p.id === presetId) || PRESETS[0],
    [presetId]
  );

  const handleFileUpload = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setImageSrc(url);
    setImageLabel(file.name);
  };

  const handleExport = (format) => {
    if (!decoded.imgEl) return;
    const { imgEl, natW, natH } = decoded;
    const targetMax = exportMaxPx === "original" ? Math.max(natW, natH) : Number(exportMaxPx);
    const scale = Math.min(2.5, targetMax / Math.max(natW, natH));
    const ew = Math.max(32, Math.round(natW * scale));
    const eh = Math.max(32, Math.round(natH * scale));

    const off = document.createElement("canvas");
    off.width = ew;
    off.height = eh;
    const ctx = off.getContext("2d");
    ctx.drawImage(imgEl, 0, 0, ew, eh);
    const rgba = ctx.getImageData(0, 0, ew, eh).data;
    const luma = new Float32Array(ew * eh);
    for (let i = 0; i < ew * eh; i++) {
      const idx = i * 4;
      const a = rgba[idx + 3] / 255;
      const r = rgba[idx] * a + 255 * (1 - a);
      const g = rgba[idx + 1] * a + 255 * (1 - a);
      const b = rgba[idx + 2] * a + 255 * (1 - a);
      luma[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }

    const scaledBlur = blurPx * (ew / decoded.w);
    const heightPixels = computeDepthHeightmap(luma, ew, eh, {
      blurPx: scaledBlur,
      edgeBoost,
      gamma,
      brightness,
      contrast,
      invertDepth,
      bevelPct,
    });

    if (format === "bmp") {
      const bmp = buildGrayscaleBmpUint8Array(ew, eh, heightPixels);
      triggerBinaryDownload(`0machine-depthmap-${ew}x${eh}.bmp`, bmp, "image/bmp");
      setToast(`8-bit Grayscale BMP (${ew}×${eh}) downloaded!`);
    } else {
      const outData = ctx.createImageData(ew, eh);
      for (let i = 0; i < ew * eh; i++) {
        const v = heightPixels[i];
        const idx = i * 4;
        outData.data[idx] = v;
        outData.data[idx + 1] = v;
        outData.data[idx + 2] = v;
        outData.data[idx + 3] = 255;
      }
      ctx.putImageData(outData, 0, 0);
      off.toBlob((blob) => {
        if (!blob) return;
        triggerBinaryDownload(`0machine-depthmap-${ew}x${eh}.png`, blob, "image/png");
        setToast(`PNG Heightmap (${ew}×${eh}) downloaded!`);
      }, "image/png");
    }
    setTimeout(() => setToast(null), 3200);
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
                <Layers size={13} />
                <span>Client-Side Luminance &amp; Relief Heightmap Converter · Zero Upload</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black font-[Outfit] text-[#FAFAFA] tracking-tight">
                Depth Map &amp; <span className="text-[#FE7733]">3D Relief</span> Converter
              </h1>
              <p className="mt-2 text-sm sm:text-base text-zinc-400 max-w-2xl">
                Convert artwork into smooth 2.5D grayscale heightmaps with live Three.js 3D relief shading for LightBurn, EzCad fiber coin engraving, and CNC carving.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-lg border border-white/[0.1] bg-[#131316] px-3 py-1.5 text-zinc-300">
                Source: {decoded.natW || 0} × {decoded.natH || 0} px
              </span>
              <span className="rounded-lg border border-white/[0.1] bg-[#131316] px-3 py-1.5 text-[#FE7733]">
                100% Free · 8-Bit BMP + PNG
              </span>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Controls */}
            <aside className="lg:col-span-4 space-y-5 rounded-2xl border border-white/[0.1] bg-[#131316] p-5">
              {/* Image Picker */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    1. Source Artwork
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
                  <p className="text-xs font-medium text-zinc-200">Drop PNG, JPG or WebP — or browse</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">100% browser processing, zero upload</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />
                </div>
              </div>

              {/* Material Presets */}
              <div className="border-t border-white/[0.08] pt-4">
                <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  2. Material Presets
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                        presetId === p.id
                          ? "border-[#FE7733] bg-[#FE7733] text-[#09090B] font-bold"
                          : "border-white/[0.08] bg-[#0E0E12] text-zinc-300 hover:border-white/20"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sculpting Sliders */}
              <div className="space-y-3 border-t border-white/[0.08] pt-4 text-xs">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Sliders size={12} />
                  <span>3. Relief &amp; Heightmap Sculpting</span>
                </div>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Smoothing (Gaussian)</span>
                    <span className="font-mono text-[#FE7733]">{blurPx} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={blurPx}
                    onChange={(e) => setBlurPx(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Edge Detail Boost</span>
                    <span className="font-mono text-[#FE7733]">{edgeBoost}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={edgeBoost}
                    onChange={(e) => setEdgeBoost(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Gamma / Depth Curve</span>
                    <span className="font-mono text-[#FE7733]">{gamma.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={2.4}
                    step={0.05}
                    value={gamma}
                    onChange={(e) => setGamma(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Brightness</span>
                      <span className="font-mono text-zinc-400">{brightness}</span>
                    </div>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      step={2}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between text-zinc-300 mb-1">
                      <span>Contrast</span>
                      <span className="font-mono text-zinc-400">{contrast}</span>
                    </div>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      step={2}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full accent-[#FE7733]"
                    />
                  </label>
                </div>

                <label className="block">
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Outer Bevel Feather</span>
                    <span className="font-mono text-[#FE7733]">{bevelPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={bevelPct}
                    onChange={(e) => setBevelPct(Number(e.target.value))}
                    className="w-full accent-[#FE7733]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer rounded-lg border border-white/[0.08] bg-[#0E0E12] px-3 py-2">
                  <span className="text-zinc-200">Invert Depth (Dark = High)</span>
                  <input
                    type="checkbox"
                    checked={invertDepth}
                    onChange={(e) => setInvertDepth(e.target.checked)}
                    className="h-4 w-4 accent-[#FE7733]"
                  />
                </label>

                <div>
                  <span className="block text-zinc-300 mb-1">Export Resolution</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: "1024", label: "1024 px" },
                      { id: "2048", label: "2048 px" },
                      { id: "original", label: "Original" },
                    ].map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => setExportMaxPx(res.id)}
                        className={`rounded-lg border py-1.5 font-mono text-[11px] transition-colors ${
                          exportMaxPx === res.id
                            ? "border-[#FE7733] bg-[#FE7733]/15 text-[#FE7733]"
                            : "border-white/[0.08] bg-[#0E0E12] text-zinc-400"
                        }`}
                      >
                        {res.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Downloads */}
              <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleExport("bmp")}
                  disabled={!depthBytes}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FE7733] hover:bg-[#E56625] disabled:opacity-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#09090B] transition-colors"
                >
                  <Download size={16} />
                  <span>Download 8-Bit Grayscale BMP</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("png")}
                  disabled={!depthBytes}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-[#0E0E12] hover:border-[#FE7733] px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <Download size={15} />
                  <span>Download PNG Heightmap</span>
                </button>
                {toast && (
                  <div className="flex items-center justify-center gap-1.5 rounded-lg bg-[#FE7733]/15 border border-[#FE7733]/40 px-3 py-2 text-xs font-medium text-[#FE7733]">
                    <Check size={14} />
                    <span>{toast}</span>
                  </div>
                )}
              </div>
            </aside>

            {/* Interactive Preview Stage */}
            <div className="lg:col-span-8 rounded-2xl border border-white/[0.1] bg-[#131316] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0E0E12] p-1">
                  {[
                    { id: "2d", label: "2D Depth Map", icon: Eye },
                    { id: "split", label: "Split Compare", icon: Columns2 },
                    { id: "3d", label: "3D Relief Preview", icon: Box },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setViewMode(tab.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          viewMode === tab.id
                            ? "bg-[#FE7733] text-[#09090B]"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <Icon size={13} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => applyPreset(PRESETS[0])}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-[#FE7733]"
                >
                  <RefreshCw size={12} />
                  <span>Reset</span>
                </button>
              </div>

              {viewMode === "3d" ? (
                <Relief3DViewer
                  grayBytes={depthBytes}
                  width={decoded.w}
                  height={decoded.h}
                  preset={activePreset}
                />
              ) : (
                <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4 sm:p-6 flex flex-col items-center justify-center min-h-[420px]">
                  <div className="relative inline-block max-w-full overflow-hidden rounded-lg border border-white/[0.08]">
                    <canvas
                      ref={depthCanvasRef}
                      className="block max-w-full max-h-[540px] w-auto h-auto"
                    />
                    {viewMode === "split" && (
                      <>
                        <div
                          className="absolute inset-y-0 left-0 overflow-hidden"
                          style={{ width: `${splitPos}%` }}
                        >
                          <canvas
                            ref={sourceCanvasRef}
                            className="block max-w-none h-full w-auto"
                            style={{ maxHeight: "540px" }}
                          />
                        </div>
                        <div
                          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#FE7733]"
                          style={{ left: `${splitPos}%` }}
                        />
                        <span className="pointer-events-none absolute top-2 left-2 rounded bg-[#09090B]/85 px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-200">
                          Original
                        </span>
                        <span className="pointer-events-none absolute top-2 right-2 rounded bg-[#09090B]/85 px-2 py-0.5 font-mono text-[10px] uppercase text-[#FE7733]">
                          Depth Map
                        </span>
                      </>
                    )}
                  </div>

                  {viewMode === "split" && (
                    <div className="mt-4 w-full max-w-md flex items-center gap-3 text-xs">
                      <span className="font-mono text-zinc-400 shrink-0">Split {splitPos}%</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={splitPos}
                        onChange={(e) => setSplitPos(Number(e.target.value))}
                        className="w-full accent-[#FE7733]"
                      />
                    </div>
                  )}
                </div>
              )}

              <p className="mt-4 text-xs text-zinc-500">
                Note: This utility builds luminance-driven relief heightmaps directly in your browser (white = raised/shallow surface, black = deep cut — use &quot;Invert Depth&quot; when engraving recessed dark pockets on brass coins or slate).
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
                  Medallion Artwork → Smooth 2.5D Relief Map
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Drag the handle to compare the raw dragon medallion against a smoothed grayscale heightmap calibrated for fiber laser 2.5D depth passes and CNC carving.
                </p>
              </div>
              <div className="lg:col-span-7">
                <BeforeAfterSlider
                  beforeSrc="/assets/tools-compare/depth-map-before.webp"
                  afterSrc="/assets/tools-compare/depth-map-after.webp"
                  beforeLabel="BEFORE · MEDALLION"
                  afterLabel="AFTER · DEPTH MAP"
                  alt="Depth Map Converter black and white before and after"
                />
              </div>
            </div>
          </section>

          {/* Ecosystem CTA */}
          <div className="mt-12 rounded-2xl border border-white/[0.1] bg-[#131316] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FE7733]">
                0MACHINE LASER WORKSHOP OS
              </span>
              <h2 className="text-xl sm:text-2xl font-bold font-[Outfit] text-white mt-1">
                From relief heightmaps to production quoting &amp; nesting
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Price engraving runtime, track material inventory, and organize repeat customer orders inside 0Machine.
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
                signupSource="tool_depth_map_cta"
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
