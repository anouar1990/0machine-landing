"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Box,
  Check,
  ChevronRight,
  Copy,
  Download,
  Grid,
  Layers,
  Lock,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import Navbar from "../../../components/Navbar";
import Footer from "../../../components/Footer";
import { useNavbarAuthState } from "../../../components/AccountDropdown";
import { triggerDownload } from "../../../lib/cad-export";
import {
  PRODUCTION_WORKSPACE_URL,
  buildWorkspaceDestinationUrl,
  resolveWorkspaceBaseUrl,
} from "../../../lib/workspace-url";
import ThreeSnapCutStudio from "./ThreeSnapCutStudio";
import {
  DEFAULT_SETTINGS,
  SNAPCUT_CATEGORIES,
  SNAPCUT_PARTS,
  SNAPCUT_PARTS_MAP,
  SNAPCUT_TEMPLATES,
  clampSnapCutSettings,
  getEffectiveSlotWidth,
  getTemplateById,
  resolvePartGeometry,
} from "../lib/SnapCutParts";
import {
  buildFitTestSvg,
  computePartLabelPlacement,
  packSnapCutSheets,
} from "../lib/SnapCutExporter";

const EASE = "transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]";

const BED_PRESETS = [
  { label: "300×200 mm", w: 300, h: 200 },
  { label: "400×400 mm", w: 400, h: 400 },
  { label: "600×400 mm", w: 600, h: 400 },
  { label: "1200×600 mm", w: 1200, h: 600 },
];

const MATERIAL_OPTIONS = [
  { id: "birch", label: "Birch", swatch: "#D9C2A3" },
  { id: "walnut", label: "Walnut", swatch: "#6F4B32" },
  { id: "acrylic_black", label: "Black", swatch: "#1E1E22" },
  { id: "acrylic_clear", label: "Clear", swatch: "#CBD5E1" },
];

const CATEGORY_LABELS = {
  all: "All",
  beams: "Beams",
  panels: "Panels",
  vehicles: "Car & plane",
  marine: "Ship & hull",
  motion: "Wheels",
  connectors: "Joints",
};

const KERF_REFERENCE_ROWS = [
  { stock: "3.0 mm Baltic birch", kerf: "0.15 mm", slot: "2.85 mm", use: "Toys, planes, boats" },
  { stock: "4.0 mm MDF", kerf: "0.18 mm", slot: "3.82 mm", use: "Sturdy frames, caddies" },
  { stock: "6.0 mm Plywood", kerf: "0.22 mm", slot: "5.78 mm", use: "Heavy stands, organizers" },
  { stock: "3.0 mm Cast acrylic", kerf: "0.12 mm", slot: "2.88 mm", use: "Display models, gears" },
];

const ADMIN_EMAILS = new Set([
  "admin@0machine.com",
  "anouarkharbache@gmail.com",
  "cooldelodxf@gmail.com",
  "jocasisto@gmail.com",
  "anwarreal120@gmail.com",
  "admin@cooldelo.com",
  "anouar@cooldelo.com",
  "anouar.kharbache@gmail.com",
]);

function cloneItems(list) {
  return list.map((it) => ({
    id: it.id,
    partId: it.partId,
    pos: [...it.pos],
    rot: [...it.rot],
  }));
}

function makePartSvgPath(pts) {
  if (!pts || pts.length < 2) return "";
  let d = `M ${pts[0].x} ${-pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i].x} ${-pts[i].y}`;
  }
  return `${d} Z`;
}

function Keycap({ children }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded bg-[#232325] border border-[#EDEDED]/[0.12] text-xs font-mono text-[#EDEDED] leading-none">
      {children}
    </kbd>
  );
}

function PartThumbnail({ partId, settings }) {
  const geo = useMemo(
    () => resolvePartGeometry(partId, { ...settings, thickness: settings.thickness, kerf: settings.kerf }),
    [partId, settings]
  );
  if (!geo) return null;

  const pad = Math.max(geo.width, geo.height) * 0.14 + 2;
  const vbX = geo.minX - pad;
  const vbY = -geo.maxY - pad;
  const vbW = geo.width + pad * 2;
  const vbH = geo.height + pad * 2;

  return (
    <svg
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      className="w-full h-14 overflow-visible"
      aria-hidden="true"
    >
      <path
        d={makePartSvgPath(geo.outer)}
        fill="#CBB89D"
        fillOpacity="0.10"
        stroke="#CBB89D"
        strokeOpacity="0.72"
        strokeWidth={Math.max(vbW, vbH) * 0.026}
        strokeLinejoin="round"
      />
      {geo.holes.map((h, i) => (
        <path
          key={i}
          d={makePartSvgPath(h)}
          fill="#0F0F10"
          stroke="#85858B"
          strokeOpacity="0.7"
          strokeWidth={Math.max(vbW, vbH) * 0.022}
        />
      ))}
    </svg>
  );
}

function SheetPreviewCanvas({ sheet, showWatermark }) {
  if (!sheet) return null;
  const pad = 8;
  return (
    <div className="relative w-full rounded-xl border border-[#EDEDED]/[0.08] bg-[#0F0F10] overflow-hidden">
      <svg
        viewBox={`${-pad} ${-pad} ${sheet.width + pad * 2} ${sheet.height + pad * 2}`}
        className="w-full max-h-[500px] block"
        role="img"
        aria-label={`Sheet ${sheet.sheetIndex} laser cut layout preview`}
      >
        <rect
          x="0"
          y="0"
          width={sheet.width}
          height={sheet.height}
          fill="#141415"
          stroke="#2E2E32"
          strokeWidth="1.2"
        />
        {sheet.placements.map((p) => {
          const outerD =
            p.outer.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`).join(" ") + " Z";
          const label = computePartLabelPlacement(p);
          return (
            <g key={p.itemId}>
              <path
                d={outerD}
                fill="#CBB89D"
                fillOpacity="0.08"
                stroke="#EF4444"
                strokeWidth="0.9"
              />
              {p.holes.map((h, idx) => {
                const hd =
                  h.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x} ${pt.y}`).join(" ") + " Z";
                return (
                  <path
                    key={idx}
                    d={hd}
                    fill="#141415"
                    stroke="#60A5FA"
                    strokeWidth="0.7"
                  />
                );
              })}
              {label && (
                <text
                  x={label.x}
                  y={label.y}
                  textAnchor="middle"
                  fill="#93C5FD"
                  fontSize={Math.max(3.6, label.fontSize * 1.25)}
                  fontFamily="monospace"
                >
                  {label.text}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {showWatermark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0F0F10]/20"
        >
          <div className="rotate-[-12deg] px-5 py-3 rounded-lg border border-[#EDEDED]/[0.14] bg-[#141415]/90 text-center">
            <p className="text-sm font-medium text-[#EDEDED]">
              Preview only · Pro export
            </p>
            <p className="text-xs text-[#A1A1A6] mt-1">
              Upgrade to download clean 1:1 SVG and DXF
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

const subscribeNoop = () => () => {};
const getServerWorkspaceUrl = () => PRODUCTION_WORKSPACE_URL;
const getClientWorkspaceUrl = () => {
  try {
    return resolveWorkspaceBaseUrl() || PRODUCTION_WORKSPACE_URL;
  } catch {
    return PRODUCTION_WORKSPACE_URL;
  }
};

export default function SnapCutStudioClient() {
  const { user, isAuthenticated, planInfo } = useNavbarAuthState();
  const workspaceBase = useSyncExternalStore(
    subscribeNoop,
    getClientWorkspaceUrl,
    getServerWorkspaceUrl
  );
  const workspaceSignInHref = useMemo(() => {
    try {
      return buildWorkspaceDestinationUrl("dashboard", { baseUrl: workspaceBase, mode: "signin" });
    } catch {
      return `${PRODUCTION_WORKSPACE_URL}/?mode=signin`;
    }
  }, [workspaceBase]);

  const isProBadge = useMemo(() => {
    if (!isAuthenticated || !user) return false;
    const email = String(user.email || "").toLowerCase().trim();
    if (
      user?.app_metadata?.is_admin === true ||
      (user.email_confirmed_at && ADMIN_EMAILS.has(email))
    ) {
      return true;
    }
    const plan = String(planInfo?.plan || "free").toLowerCase();
    const status = String(planInfo?.status || "free").toLowerCase();
    return (plan === "pro" || plan === "starter") && status === "active";
  }, [isAuthenticated, user, planInfo]);

  const initialTemplate = SNAPCUT_TEMPLATES[0];
  const [templateId, setTemplateId] = useState(initialTemplate.id);
  const [items, setItems] = useState(() => cloneItems(initialTemplate.items));
  const [history, setHistory] = useState(() => [cloneItems(initialTemplate.items)]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS }));
  const [viewMode, setViewMode] = useState("3d");
  const [selectedSheetIdx, setSelectedSheetIdx] = useState(0);
  const [materialId, setMaterialId] = useState("birch");
  const [explodedPercent, setExplodedPercent] = useState(0);
  const [snapStep, setSnapStep] = useState(5);
  const [showGrid, setShowGrid] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [cameraPreset, setCameraPreset] = useState({ key: 0, mode: "iso" });

  const [assemblyStep, setAssemblyStep] = useState(null);
  const [isPlayingSteps, setIsPlayingSteps] = useState(false);

  const [category, setCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [rightTab, setRightTab] = useState("inspector");

  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(null);
  const [exportError, setExportError] = useState(null);
  const [exportSuccess, setExportSuccess] = useState(null);
  const [paywallTriggered, setPaywallTriggered] = useState(false);
  const [statusNotice, setStatusNotice] = useState("");

  const noticeTimerRef = useRef(null);
  const idCounterRef = useRef(100);

  const showNotice = useCallback((msg) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setStatusNotice(""), 2400);
  }, []);

  useEffect(() => () => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
  }, []);

  const pushHistory = useCallback(
    (nextItems) => {
      const snap = cloneItems(nextItems);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const updated = [...sliced, snap].slice(-40);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  const commitItems = useCallback(
    (nextItems) => {
      setItems(nextItems);
      pushHistory(nextItems);
    },
    [pushHistory]
  );

  const undo = useCallback(() => {
    if (historyIdx <= 0) return;
    const prevIdx = historyIdx - 1;
    setHistoryIdx(prevIdx);
    setItems(cloneItems(history[prevIdx]));
    setSelectedId(null);
    showNotice("Undid last change");
  }, [history, historyIdx, showNotice]);

  const redo = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setItems(cloneItems(history[nextIdx]));
    setSelectedId(null);
    showNotice("Redid change");
  }, [history, historyIdx, showNotice]);

  const handleLoadTemplate = useCallback(
    (id) => {
      const tpl = getTemplateById(id);
      const next = cloneItems(tpl.items);
      setTemplateId(tpl.id);
      setSelectedId(null);
      setAssemblyStep(null);
      setIsPlayingSteps(false);
      setExplodedPercent(0);
      setSelectedSheetIdx(0);
      commitItems(next);
      setCameraPreset((c) => ({ key: c.key + 1, mode: "iso" }));
      showNotice(`Loaded ${tpl.name}`);
    },
    [commitItems, showNotice]
  );

  const handleAddPart = useCallback(
    (partId) => {
      const part = SNAPCUT_PARTS_MAP.get(partId);
      if (!part) return;
      idCounterRef.current += 1;
      const newId = `p-${Date.now().toString(36)}-${idCounterRef.current}`;
      const selected = items.find((it) => it.id === selectedId);
      const basePos = selected
        ? [selected.pos[0] + 10, selected.pos[1] + 5, selected.pos[2] + 10]
        : [0, 20, 0];

      const newItem = {
        id: newId,
        partId: part.id,
        pos: basePos,
        rot: [...(part.defaultRot || [0, 0, 0])],
      };
      const next = [...items, newItem];
      commitItems(next);
      setSelectedId(newId);
      setRightTab("inspector");
      setAssemblyStep(null);
      setViewMode("3d");
      showNotice(`Added ${part.name}`);
    },
    [items, selectedId, commitItems, showNotice]
  );

  const handleMoveItem = useCallback(
    (id, newPos, { commit = false } = {}) => {
      setItems((prev) => {
        const next = prev.map((it) => (it.id === id ? { ...it, pos: [...newPos] } : it));
        if (commit) pushHistory(next);
        return next;
      });
    },
    [pushHistory]
  );

  const handleRotateItem = useCallback(
    (id, axisIdx, deltaDeg = 90) => {
      const next = items.map((it) => {
        if (it.id !== id) return it;
        const rot = [...it.rot];
        rot[axisIdx] = ((rot[axisIdx] || 0) + deltaDeg + 360) % 360;
        return { ...it, rot };
      });
      commitItems(next);
    },
    [items, commitItems]
  );

  const handleDuplicateSelected = useCallback(() => {
    const sel = items.find((it) => it.id === selectedId);
    if (!sel) return;
    idCounterRef.current += 1;
    const newId = `p-${Date.now().toString(36)}-${idCounterRef.current}`;
    const copy = {
      id: newId,
      partId: sel.partId,
      pos: [sel.pos[0] + 10, sel.pos[1], sel.pos[2] + 10],
      rot: [...sel.rot],
    };
    const next = [...items, copy];
    commitItems(next);
    setSelectedId(newId);
    showNotice("Duplicated part");
  }, [items, selectedId, commitItems, showNotice]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedId) return;
    const next = items.filter((it) => it.id !== selectedId);
    commitItems(next);
    setSelectedId(null);
    showNotice("Removed part");
  }, [items, selectedId, commitItems, showNotice]);

  const handleDropToFloor = useCallback(
    (id) => {
      const sel = items.find((it) => it.id === id);
      if (!sel) return;
      const geo = resolvePartGeometry(sel.partId, settings);
      const isFlat = Math.abs((sel.rot[0] || 0) % 180) === 90;
      const floorY = isFlat
        ? Number((settings.thickness / 2).toFixed(2))
        : Number(((geo?.height || 20) / 2).toFixed(2));
      handleMoveItem(id, [sel.pos[0], floorY, sel.pos[2]], { commit: true });
      showNotice(`Grounded at Y ${floorY} mm`);
    },
    [items, settings, handleMoveItem, showNotice]
  );

  // Assembly walkthrough auto-advance
  useEffect(() => {
    if (!isPlayingSteps || items.length === 0) return;
    const timer = setInterval(() => {
      setAssemblyStep((prev) => {
        if (prev === null) return 0;
        if (prev >= items.length - 1) {
          setIsPlayingSteps(false);
          return items.length - 1;
        }
        return prev + 1;
      });
    }, 850);
    return () => clearInterval(timer);
  }, [isPlayingSteps, items.length]);

  // Guarded keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (exportOpen) {
        if (e.key === "Escape") setExportOpen(false);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if (!selectedId) return;
      const sel = items.find((it) => it.id === selectedId);
      if (!sel) return;

      const key = e.key.toLowerCase();
      const nudge = e.shiftKey ? 1 : snapStep;

      if (key === "r" && !e.shiftKey) {
        e.preventDefault();
        handleRotateItem(selectedId, 1, 90);
      } else if (key === "r" && e.shiftKey) {
        e.preventDefault();
        handleRotateItem(selectedId, 0, 90);
      } else if (key === "t") {
        e.preventDefault();
        handleRotateItem(selectedId, 2, 90);
      } else if (key === "q") {
        e.preventDefault();
        handleMoveItem(selectedId, [sel.pos[0], Math.max(0.5, sel.pos[1] - nudge), sel.pos[2]], { commit: true });
      } else if (key === "e") {
        e.preventDefault();
        handleMoveItem(selectedId, [sel.pos[0], sel.pos[1] + nudge, sel.pos[2]], { commit: true });
      } else if (key === "d") {
        e.preventDefault();
        handleDuplicateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        handleDeleteSelected();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleMoveItem(selectedId, [sel.pos[0] - nudge, sel.pos[1], sel.pos[2]], { commit: true });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleMoveItem(selectedId, [sel.pos[0] + nudge, sel.pos[1], sel.pos[2]], { commit: true });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        handleMoveItem(selectedId, [sel.pos[0], sel.pos[1], sel.pos[2] - nudge], { commit: true });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        handleMoveItem(selectedId, [sel.pos[0], sel.pos[1], sel.pos[2] + nudge], { commit: true });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    exportOpen,
    selectedId,
    items,
    snapStep,
    undo,
    redo,
    handleRotateItem,
    handleMoveItem,
    handleDuplicateSelected,
    handleDeleteSelected,
  ]);

  const packed = useMemo(() => packSnapCutSheets(items, settings), [items, settings]);

  const filteredParts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SNAPCUT_PARTS.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, searchQuery]);

  const selectedItem = useMemo(
    () => items.find((it) => it.id === selectedId) || null,
    [items, selectedId]
  );
  const selectedPartMeta = selectedItem ? SNAPCUT_PARTS_MAP.get(selectedItem.partId) : null;
  const selectedPartGeo = selectedItem ? resolvePartGeometry(selectedItem.partId, settings) : null;

  const groupedBom = useMemo(() => {
    const map = new Map();
    for (const it of items) {
      const meta = SNAPCUT_PARTS_MAP.get(it.partId);
      if (!meta) continue;
      const cur = map.get(it.partId) || {
        partId: it.partId,
        name: meta.name,
        category: meta.category,
        count: 0,
      };
      cur.count += 1;
      map.set(it.partId, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [items]);

  const activeSheet =
    packed.sheets[Math.min(selectedSheetIdx, Math.max(0, packed.sheets.length - 1))] || null;
  const effectiveSlot = getEffectiveSlotWidth(settings.thickness, settings.kerf);
  const activeTemplateName = getTemplateById(templateId)?.name || "SnapCut build";

  const handleDownloadFitTest = () => {
    const svg = buildFitTestSvg(settings.thickness, settings.kerf);
    triggerDownload(
      `0machine-snapcut-fittest-${settings.thickness}mm.svg`,
      svg,
      "image/svg+xml;charset=utf-8"
    );
    showNotice("Downloaded free kerf fit-test SVG");
  };

  const handleProExport = async (format) => {
    setExportError(null);
    setExportSuccess(null);
    setPaywallTriggered(false);
    setExportBusy(format);

    try {
      let accessToken = null;
      try {
        const mod = await import("../../../lib/supabase");
        const { data } = await mod.supabase.auth.getSession();
        accessToken = data?.session?.access_token || null;
      } catch {
        accessToken = null;
      }

      if (!accessToken) {
        setPaywallTriggered(true);
        setExportError(
          "Sign in with an active 0Machine Starter or Pro account to export full 1:1 cut files"
        );
        return;
      }

      const res = await fetch("/api/tools/snapcut-export", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          format,
          projectName: activeTemplateName,
          items: items.map((it) => ({ id: it.id, partId: it.partId })),
          settings,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401 || res.status === 403 || payload.upgradeRequired) {
          setPaywallTriggered(true);
        }
        setExportError(payload.error || "Unable to export cut file");
        return;
      }

      triggerDownload(payload.filename, payload.content, payload.mimeType);
      setExportSuccess(
        `Exported ${payload.filename} (${payload.stats?.totalParts || items.length} parts)`
      );
    } catch {
      setExportError("Network error while contacting export server");
    } finally {
      setExportBusy(null);
    }
  };

  const updateSettings = (patch) => {
    setSettings((prev) => clampSnapCutSettings({ ...prev, ...patch }));
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#141415] text-[#EDEDED] pt-20 pb-20">
        {/* Compact Studio Header & Bench Bar */}
        <section className="max-w-[1600px] mx-auto px-4 sm:px-6 pt-4 pb-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-medium text-[#EDEDED] tracking-[-0.015em]">
                SnapCut 3D
              </h1>
              <p className="text-sm text-[#A1A1A6] mt-1">
                Assemble 52 parametric parts on a 10mm grid and export kerf-calibrated cut sheets
              </p>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={undo}
                disabled={historyIdx <= 0}
                title="Undo (Ctrl+Z)"
                className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm font-medium bg-[#19191B] border border-[#EDEDED]/[0.08] hover:border-[#EDEDED]/[0.16] hover:bg-[#232325] text-[#EDEDED] disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] ${EASE}`}
              >
                <Undo2 size={16} strokeWidth={1.5} className="text-[#85858B]" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={historyIdx >= history.length - 1}
                title="Redo (Ctrl+Shift+Z)"
                className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm font-medium bg-[#19191B] border border-[#EDEDED]/[0.08] hover:border-[#EDEDED]/[0.16] hover:bg-[#232325] text-[#EDEDED] disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] ${EASE}`}
              >
                <Redo2 size={16} strokeWidth={1.5} className="text-[#85858B]" />
                <span className="hidden sm:inline">Redo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportError(null);
                  setExportSuccess(null);
                  setPaywallTriggered(false);
                  setExportOpen(true);
                }}
                disabled={items.length === 0}
                className={`inline-flex items-center gap-2 h-9 px-4 rounded-lg text-sm font-medium bg-[#FE7733] hover:bg-[#e8692a] text-[#0F0F10] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] ${EASE}`}
              >
                <Download size={16} strokeWidth={1.5} className="text-[#0F0F10]" />
                <span>Export cut files</span>
                {!isProBadge && <Lock size={16} strokeWidth={1.5} className="text-[#0F0F10]/70" />}
              </button>
            </div>
          </div>

          {/* Single-Row Bench Bar */}
          <div className="bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-xl p-2 flex flex-wrap items-center justify-between gap-2">
            {/* Template Switcher */}
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Starter blueprints">
              {SNAPCUT_TEMPLATES.map((tpl) => {
                const active = tpl.id === templateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleLoadTemplate(tpl.id)}
                    className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap ${EASE} ${
                      active
                        ? "bg-[#232325] text-[#EDEDED] border border-[#EDEDED]/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "text-[#A1A1A6] hover:text-[#EDEDED] hover:bg-[#232325]/60 border border-transparent"
                    }`}
                  >
                    {tpl.id === "blank" ? "Blank" : tpl.name}
                  </button>
                );
              })}
            </div>

            {/* Machinist Parameter Readout & Mode Switch */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1 h-8 px-2 rounded-md bg-[#0F0F10] border border-[#EDEDED]/[0.08]">
                <span className="text-[#85858B] pr-1">T</span>
                {[3, 4, 6].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => updateSettings({ thickness: t })}
                    className={`h-6 px-2 rounded text-xs font-mono tabular-nums ${EASE} ${
                      settings.thickness === t
                        ? "bg-[#FE7733] text-[#0F0F10] font-medium"
                        : "text-[#A1A1A6] hover:text-[#EDEDED] hover:bg-[#232325]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
                <input
                  id="snapcut-thickness"
                  name="thickness"
                  type="number"
                  min={1.5}
                  max={12}
                  step={0.1}
                  value={settings.thickness}
                  onChange={(e) => updateSettings({ thickness: e.target.value })}
                  aria-label="Material thickness in millimeters"
                  className="w-16 h-6 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded px-1 font-mono tabular-nums text-xs text-[#EDEDED] text-center focus:outline-none focus:border-[#FE7733]/60"
                />
                <span className="text-[#85858B] pl-1">mm</span>
              </div>

              <div className="flex items-center gap-2 h-8 px-2 rounded-md bg-[#0F0F10] border border-[#EDEDED]/[0.08]">
                <span className="text-[#85858B]">K</span>
                <input
                  id="snapcut-kerf"
                  name="kerf"
                  type="number"
                  min={0}
                  max={0.6}
                  step={0.01}
                  value={settings.kerf}
                  onChange={(e) => updateSettings({ kerf: e.target.value })}
                  aria-label="Laser kerf offset in millimeters"
                  className="w-16 h-6 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded px-1 font-mono tabular-nums text-xs text-[#EDEDED] text-center focus:outline-none focus:border-[#FE7733]/60"
                />
                <span className="text-[#85858B]">·</span>
                <span
                  className="font-mono tabular-nums text-[#EDEDED] whitespace-nowrap"
                  title="Effective press-fit slot width (T - K)"
                >
                  Slot {effectiveSlot.toFixed(2)} mm
                </span>
              </div>

              <select
                id="snapcut-bed"
                name="bedSize"
                value={`${settings.sheetWidth}x${settings.sheetHeight}`}
                onChange={(e) => {
                  const [w, h] = e.target.value.split("x").map(Number);
                  updateSettings({ sheetWidth: w, sheetHeight: h });
                  setSelectedSheetIdx(0);
                }}
                aria-label="Laser bed dimensions"
                className="h-8 bg-[#0F0F10] border border-[#EDEDED]/[0.08] rounded-md px-2 text-[#EDEDED] font-mono tabular-nums text-xs focus:outline-none focus:border-[#FE7733]/60"
              >
                {BED_PRESETS.map((b) => (
                  <option key={b.label} value={`${b.w}x${b.h}`}>
                    {b.label}
                  </option>
                ))}
              </select>

              <div className="inline-flex h-8 rounded-md bg-[#0F0F10] border border-[#EDEDED]/[0.08] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setViewMode("3d")}
                  className={`inline-flex items-center gap-1 px-2 rounded text-xs font-medium whitespace-nowrap ${EASE} ${
                    viewMode === "3d"
                      ? "bg-[#232325] text-[#EDEDED]"
                      : "text-[#85858B] hover:text-[#EDEDED]"
                  }`}
                >
                  <Box size={16} strokeWidth={1.5} className="text-current" />
                  <span>3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("2d")}
                  className={`inline-flex items-center gap-1 px-2 rounded text-xs font-medium whitespace-nowrap ${EASE} ${
                    viewMode === "2d"
                      ? "bg-[#232325] text-[#EDEDED]"
                      : "text-[#85858B] hover:text-[#EDEDED]"
                  }`}
                >
                  <Layers size={16} strokeWidth={1.5} className="text-current" />
                  <span>2D</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Main 3-Column Workbench */}
        <section className="max-w-[1600px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT: 52 Modular Parts Library */}
            <aside className="lg:col-span-3 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-2xl p-4 flex flex-col max-h-[700px]">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-medium text-[#EDEDED]">Parts library</h2>
                <span className="text-xs font-mono tabular-nums text-[#85858B]">
                  {filteredParts.length} / {SNAPCUT_PARTS.length}
                </span>
              </div>

              <div className="relative mb-3">
                <Search
                  size={16}
                  strokeWidth={1.5}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#85858B]"
                />
                <input
                  id="snapcut-parts-search"
                  name="partsSearch"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search parts"
                  aria-label="Search modular parts"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0F0F10] border border-[#EDEDED]/[0.08] text-sm text-[#EDEDED] placeholder:text-[#85858B] focus:outline-none focus:border-[#FE7733]/60"
                />
              </div>

              <div className="flex flex-wrap gap-1 mb-3">
                {SNAPCUT_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`h-8 px-2 rounded-md text-xs font-medium border ${EASE} ${
                        active
                          ? "bg-[#232325] border-[#EDEDED]/[0.14] text-[#EDEDED]"
                          : "bg-transparent border-transparent text-[#85858B] hover:text-[#EDEDED] hover:bg-[#232325]/50"
                      }`}
                    >
                      {CATEGORY_LABELS[cat.id] || cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 overflow-y-auto pr-1 flex-1">
                {filteredParts.map((part) => (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => handleAddPart(part.id)}
                    className={`group text-left p-2 rounded-lg bg-[#0F0F10] border border-[#EDEDED]/[0.06] hover:border-[#EDEDED]/[0.18] hover:bg-[#141415] flex flex-col justify-between active:scale-[0.98] ${EASE}`}
                  >
                    <PartThumbnail partId={part.id} settings={settings} />
                    <div className="mt-2">
                      <p className="text-xs font-medium text-[#EDEDED] leading-4 min-h-[32px]">
                        {part.name}
                      </p>
                      <p className="text-xs font-mono text-[#85858B] mt-1 truncate">
                        {part.tags.slice(0, 2).join(" · ")}
                      </p>
                    </div>
                  </button>
                ))}
                {filteredParts.length === 0 && (
                  <div className="col-span-2 text-center py-8 text-sm text-[#85858B]">
                    No matching parts
                  </div>
                )}
              </div>
            </aside>

            {/* CENTER: 3D Builder / 2D Sheet Preview */}
            <div className="lg:col-span-6 flex flex-col gap-3">
              {viewMode === "3d" ? (
                <div className="relative bg-[#0F0F10] border border-[#EDEDED]/[0.08] rounded-2xl overflow-hidden flex-1 min-h-[540px] lg:min-h-[640px]">
                  <ThreeSnapCutStudio
                    items={items}
                    settings={settings}
                    materialId={materialId}
                    selectedId={selectedId}
                    explodedPercent={explodedPercent}
                    assemblyStep={assemblyStep}
                    snapStep={snapStep}
                    showGrid={showGrid}
                    cameraPreset={cameraPreset}
                    onSelectItem={(id) => {
                      setSelectedId(id);
                      if (id) setRightTab("inspector");
                    }}
                    onMoveItem={handleMoveItem}
                    onSnapNotice={showNotice}
                  />

                  {/* Top-left HUD: Camera + Grid */}
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-lg p-1">
                    {[
                      { id: "iso", label: "Iso" },
                      { id: "front", label: "Front" },
                      { id: "side", label: "Side" },
                      { id: "top", label: "Top" },
                    ].map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => setCameraPreset((c) => ({ key: c.key + 1, mode: cam.id }))}
                        className={`h-8 px-2 rounded-md text-xs font-medium text-[#A1A1A6] hover:text-[#EDEDED] hover:bg-[#232325] ${EASE}`}
                      >
                        {cam.label}
                      </button>
                    ))}
                    <span className="h-4 w-px bg-[#EDEDED]/[0.08] mx-1" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => setShowGrid((g) => !g)}
                      className={`inline-flex items-center gap-1 h-8 px-2 rounded-md text-xs font-medium ${EASE} ${
                        showGrid
                          ? "bg-[#232325] text-[#EDEDED]"
                          : "text-[#85858B] hover:text-[#EDEDED]"
                      }`}
                      title="Toggle 10mm grid"
                    >
                      <Grid size={16} strokeWidth={1.5} className="text-[#85858B]" />
                      <span>Grid</span>
                    </button>
                  </div>

                  {/* Top-right HUD: Material Swatches + Snap */}
                  <div className="absolute top-3 right-3 flex items-center gap-2 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-lg p-1">
                    <div className="flex items-center gap-2 px-2">
                      {MATERIAL_OPTIONS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMaterialId(m.id)}
                          title={m.label}
                          aria-label={`Preview material: ${m.label}`}
                          className={`w-4 h-4 rounded-full border border-[#EDEDED]/[0.2] ${EASE} ${
                            materialId === m.id
                              ? "ring-1 ring-[#FE7733] ring-offset-2 ring-offset-[#19191B]"
                              : "opacity-80 hover:opacity-100"
                          }`}
                          style={{ backgroundColor: m.swatch }}
                        />
                      ))}
                    </div>
                    <span className="h-4 w-px bg-[#EDEDED]/[0.08]" aria-hidden="true" />
                    <select
                      id="snapcut-snap-step"
                      name="snapStep"
                      value={snapStep}
                      onChange={(e) => setSnapStep(Number(e.target.value))}
                      aria-label="Drag grid snap step"
                      className="h-8 px-2 rounded-md text-xs font-mono tabular-nums bg-[#0F0F10] border border-[#EDEDED]/[0.08] text-[#EDEDED] focus:outline-none focus:border-[#FE7733]/60"
                    >
                      <option value={5}>Snap 5 mm</option>
                      <option value={10}>Snap 10 mm</option>
                      <option value={1}>Snap 1 mm</option>
                    </select>
                  </div>

                  {/* Status Notice */}
                  {statusNotice && (
                    <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 px-3 py-1 rounded-md bg-[#19191B] border border-[#4CC38A]/40 text-[#4CC38A] text-xs font-mono tabular-nums">
                      {statusNotice}
                    </div>
                  )}

                  {/* Bottom HUD: Explode + Step Walkthrough */}
                  <div className="absolute bottom-3 left-3 right-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-lg px-3 py-2">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-[#A1A1A6] whitespace-nowrap">Explode</span>
                      <input
                        id="snapcut-explode"
                        name="explodePercent"
                        type="range"
                        min={0}
                        max={100}
                        value={explodedPercent}
                        onChange={(e) => setExplodedPercent(Number(e.target.value))}
                        aria-label="Exploded view percentage"
                        className="w-28 sm:w-36 accent-[#FE7733]"
                      />
                      <span className="font-mono tabular-nums text-[#EDEDED] w-9 text-right">
                        {explodedPercent}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (items.length === 0) return;
                          if (isPlayingSteps) {
                            setIsPlayingSteps(false);
                          } else {
                            setAssemblyStep((prev) =>
                              prev === null || prev >= items.length - 1 ? 0 : prev
                            );
                            setIsPlayingSteps(true);
                          }
                        }}
                        className={`inline-flex items-center gap-2 h-8 px-3 rounded-md text-xs font-medium bg-[#232325] border border-[#EDEDED]/[0.08] hover:border-[#EDEDED]/[0.16] text-[#EDEDED] ${EASE}`}
                      >
                        {isPlayingSteps ? (
                          <Pause size={16} strokeWidth={1.5} className="text-[#85858B]" />
                        ) : (
                          <Play size={16} strokeWidth={1.5} className="text-[#85858B]" />
                        )}
                        <span className="tabular-nums">
                          {assemblyStep !== null ? `Step ${assemblyStep + 1}/${items.length}` : "Guide"}
                        </span>
                      </button>
                      {assemblyStep !== null && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setAssemblyStep((s) => Math.min(items.length - 1, (s ?? 0) + 1))
                            }
                            aria-label="Next assembly step"
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#232325] border border-[#EDEDED]/[0.08] text-[#A1A1A6] hover:text-[#EDEDED] ${EASE}`}
                          >
                            <ChevronRight size={16} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsPlayingSteps(false);
                              setAssemblyStep(null);
                            }}
                            className={`h-8 px-2 rounded-md text-xs text-[#A1A1A6] hover:text-[#EDEDED] ${EASE}`}
                          >
                            Show all
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* 2D Nested Sheet Preview */
                <div className="bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-2xl p-4 flex flex-col gap-4 flex-1 min-h-[540px]">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { label: "Parts", value: packed.stats.totalParts },
                      { label: "Sheets", value: packed.stats.sheetCount },
                      { label: "Yield", value: `${packed.stats.yieldPct}%` },
                      { label: "Cut path", value: `${(packed.stats.totalCutLengthMm / 1000).toFixed(2)} m` },
                      { label: "Est. time", value: `~${packed.stats.estimatedCutMinutes} m` },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="bg-[#0F0F10] border border-[#EDEDED]/[0.06] rounded-lg px-3 py-2"
                      >
                        <p className="text-xs text-[#85858B]">{kpi.label}</p>
                        <p className="text-base font-medium font-mono tabular-nums text-[#EDEDED] mt-1">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {packed.sheets.length > 1 && (
                    <div className="flex items-center gap-2">
                      {packed.sheets.map((sh, i) => (
                        <button
                          key={sh.sheetIndex}
                          type="button"
                          onClick={() => setSelectedSheetIdx(i)}
                          className={`h-8 px-3 rounded-md text-xs font-medium border ${EASE} ${
                            i === selectedSheetIdx
                              ? "bg-[#232325] border-[#EDEDED]/[0.14] text-[#EDEDED]"
                              : "bg-[#0F0F10] border-[#EDEDED]/[0.06] text-[#85858B] hover:text-[#EDEDED]"
                          }`}
                        >
                          Sheet {sh.sheetIndex}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeSheet ? (
                    <SheetPreviewCanvas sheet={activeSheet} showWatermark={!isProBadge} />
                  ) : (
                    <div className="flex-1 flex items-center justify-center rounded-xl border border-dashed border-[#EDEDED]/[0.12] text-sm text-[#85858B] py-16">
                      Add parts from the library to preview nested laser sheets
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1A6]">
                    <span>Red: C00 cut contours · Blue: C01 labels</span>
                    <button
                      type="button"
                      onClick={() => setExportOpen(true)}
                      className={`inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#FE7733] hover:bg-[#e8692a] text-[#0F0F10] font-medium text-sm ${EASE}`}
                    >
                      <Download size={16} strokeWidth={1.5} className="text-[#0F0F10]" />
                      <span>Download SVG / DXF</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Signature CAD Keycap Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#19191B] border border-[#EDEDED]/[0.08] text-xs text-[#A1A1A6]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Keycap>R</Keycap>
                    <span>Rotate Y</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Keycap>⇧R</Keycap>
                    <span>X</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Keycap>Q</Keycap>
                    <Keycap>E</Keycap>
                    <span>Height</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Keycap>D</Keycap>
                    <span>Duplicate</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Keycap>Del</Keycap>
                    <span>Remove</span>
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[#EDEDED] whitespace-nowrap">
                  {packed.stats.totalParts} parts · {packed.stats.sheetCount} sheet{packed.stats.sheetCount === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            {/* RIGHT: Inspector & BOM */}
            <aside className="lg:col-span-3 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-2xl p-4 flex flex-col max-h-[700px]">
              <div className="grid grid-cols-2 gap-1 bg-[#0F0F10] p-1 rounded-lg border border-[#EDEDED]/[0.08] mb-4">
                <button
                  type="button"
                  onClick={() => setRightTab("inspector")}
                  className={`h-8 rounded-md text-xs font-medium ${EASE} ${
                    rightTab === "inspector"
                      ? "bg-[#232325] text-[#EDEDED]"
                      : "text-[#85858B] hover:text-[#EDEDED]"
                  }`}
                >
                  Inspector
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab("bom")}
                  className={`h-8 rounded-md text-xs font-medium tabular-nums ${EASE} ${
                    rightTab === "bom"
                      ? "bg-[#232325] text-[#EDEDED]"
                      : "text-[#85858B] hover:text-[#EDEDED]"
                  }`}
                >
                  BOM ({items.length})
                </button>
              </div>

              {rightTab === "inspector" ? (
                selectedItem && selectedPartMeta ? (
                  <div className="flex flex-col gap-3 overflow-y-auto pr-1">
                    <div className="p-3 rounded-lg bg-[#0F0F10] border border-[#EDEDED]/[0.06]">
                      <p className="text-xs text-[#85858B]">Selected part</p>
                      <h3 className="text-sm font-medium text-[#EDEDED] mt-1">
                        {selectedPartMeta.name}
                      </h3>
                      <p className="text-xs text-[#A1A1A6] mt-1 leading-relaxed">
                        {selectedPartMeta.description}
                      </p>
                      {selectedPartGeo && (
                        <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#EDEDED]/[0.08] text-xs font-mono tabular-nums text-[#A1A1A6]">
                          <span>
                            {Number(selectedPartGeo.width.toFixed(1))} ×{" "}
                            {Number(selectedPartGeo.height.toFixed(1))} mm
                          </span>
                          <span className="text-[#EDEDED]">
                            Slot {effectiveSlot.toFixed(2)} mm
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-lg bg-[#0F0F10] border border-[#EDEDED]/[0.06] space-y-2">
                      <p className="text-xs text-[#85858B]">Position (mm)</p>
                      {["X", "Y", "Z"].map((axis, idx) => (
                        <div key={axis} className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-[#85858B] w-4">{axis}</span>
                          <div className="flex items-center gap-1 flex-1">
                            <button
                              type="button"
                              onClick={() => {
                                const nextPos = [...selectedItem.pos];
                                nextPos[idx] = Number((nextPos[idx] - snapStep).toFixed(1));
                                handleMoveItem(selectedItem.id, nextPos, { commit: true });
                              }}
                              className={`w-8 h-8 rounded-md bg-[#19191B] border border-[#EDEDED]/[0.08] text-sm font-mono text-[#A1A1A6] hover:text-[#EDEDED] hover:border-[#EDEDED]/[0.16] ${EASE}`}
                            >
                              -
                            </button>
                            <input
                              id={`snapcut-pos-${axis.toLowerCase()}`}
                              name={`pos${axis}`}
                              type="number"
                              value={Number(selectedItem.pos[idx].toFixed(1))}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (!Number.isFinite(v)) return;
                                const nextPos = [...selectedItem.pos];
                                nextPos[idx] = v;
                                handleMoveItem(selectedItem.id, nextPos, { commit: true });
                              }}
                              aria-label={`${axis} position in mm`}
                              className="flex-1 h-8 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-md px-2 text-xs font-mono tabular-nums text-[#EDEDED] text-center focus:outline-none focus:border-[#FE7733]/60"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const nextPos = [...selectedItem.pos];
                                nextPos[idx] = Number((nextPos[idx] + snapStep).toFixed(1));
                                handleMoveItem(selectedItem.id, nextPos, { commit: true });
                              }}
                              className={`w-8 h-8 rounded-md bg-[#19191B] border border-[#EDEDED]/[0.08] text-sm font-mono text-[#A1A1A6] hover:text-[#EDEDED] hover:border-[#EDEDED]/[0.16] ${EASE}`}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleDropToFloor(selectedItem.id)}
                        className={`w-full h-8 mt-1 rounded-md bg-[#232325] border border-[#EDEDED]/[0.08] hover:border-[#EDEDED]/[0.16] text-xs font-medium text-[#EDEDED] ${EASE}`}
                      >
                        Drop to floor
                      </button>
                    </div>

                    <div className="p-3 rounded-lg bg-[#0F0F10] border border-[#EDEDED]/[0.06] space-y-2">
                      <p className="text-xs text-[#85858B]">Rotate 90°</p>
                      <div className="grid grid-cols-3 gap-2">
                        {["X", "Y", "Z"].map((axis, idx) => (
                          <button
                            key={axis}
                            type="button"
                            onClick={() => handleRotateItem(selectedItem.id, idx, 90)}
                            className={`inline-flex items-center justify-center gap-1 h-8 rounded-md bg-[#19191B] border border-[#EDEDED]/[0.08] hover:border-[#EDEDED]/[0.16] hover:bg-[#232325] text-xs font-mono text-[#EDEDED] ${EASE}`}
                          >
                            <RotateCw size={16} strokeWidth={1.5} className="text-[#85858B]" />
                            <span>{axis}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleDuplicateSelected}
                        className={`inline-flex items-center justify-center gap-2 h-9 rounded-lg bg-[#232325] border border-[#EDEDED]/[0.08] hover:border-[#EDEDED]/[0.16] text-xs font-medium text-[#EDEDED] ${EASE}`}
                      >
                        <Copy size={16} strokeWidth={1.5} className="text-[#85858B]" />
                        <span>Duplicate</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteSelected}
                        className={`inline-flex items-center justify-center gap-2 h-9 rounded-lg bg-[#0F0F10] border border-[#EDEDED]/[0.08] hover:bg-[#E5484D]/10 hover:border-[#E5484D]/30 text-xs font-medium text-[#E5484D] ${EASE}`}
                      >
                        <Trash2 size={16} strokeWidth={1.5} className="text-[#E5484D]" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8 rounded-lg border border-dashed border-[#EDEDED]/[0.10]">
                    <Box size={16} strokeWidth={1.5} className="text-[#85858B] mb-2" />
                    <p className="text-sm font-medium text-[#EDEDED]">No part selected</p>
                    <p className="text-xs text-[#85858B] mt-1 leading-relaxed">
                      Click any part on the bench to move, rotate 90°, duplicate, or check slot width
                    </p>
                    <button
                      type="button"
                      onClick={() => handleLoadTemplate(templateId)}
                      className={`mt-4 inline-flex items-center gap-2 h-8 px-3 rounded-md bg-[#232325] border border-[#EDEDED]/[0.08] hover:border-[#EDEDED]/[0.16] text-xs font-medium text-[#EDEDED] ${EASE}`}
                    >
                      <RotateCcw size={16} strokeWidth={1.5} className="text-[#85858B]" />
                      <span>Reset template</span>
                    </button>
                  </div>
                )
              ) : (
                <div className="flex flex-col gap-2 overflow-y-auto pr-1 flex-1">
                  {groupedBom.map((row) => (
                    <div
                      key={row.partId}
                      className="flex items-center justify-between gap-2 h-10 px-3 rounded-lg bg-[#0F0F10] border border-[#EDEDED]/[0.06]"
                    >
                      <span className="text-xs font-medium text-[#EDEDED] truncate">
                        {row.name}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#A1A1A6] flex-shrink-0">
                        ×{row.count}
                      </span>
                    </div>
                  ))}
                  {groupedBom.length === 0 && (
                    <p className="text-sm text-[#85858B] text-center py-8">Workbench is empty</p>
                  )}

                  {items.length > 0 && (
                    <div className="pt-3 mt-2 border-t border-[#EDEDED]/[0.08]">
                      <p className="text-xs text-[#85858B] mb-2">Placed parts</p>
                      <div className="space-y-1">
                        {items.map((it, idx) => {
                          const meta = SNAPCUT_PARTS_MAP.get(it.partId);
                          const isSel = it.id === selectedId;
                          return (
                            <button
                              key={it.id}
                              type="button"
                              onClick={() => {
                                setSelectedId(it.id);
                                setRightTab("inspector");
                              }}
                              className={`w-full text-left flex items-center justify-between h-8 px-3 rounded-md text-xs font-mono tabular-nums border ${EASE} ${
                                isSel
                                  ? "bg-[#232325] border-[#FE7733]/50 text-[#EDEDED]"
                                  : "bg-[#0F0F10] border-transparent text-[#A1A1A6] hover:text-[#EDEDED] hover:border-[#EDEDED]/[0.08]"
                              }`}
                            >
                              <span className="truncate">
                                {idx + 1}. {meta?.name || it.partId}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>
        </section>

        {/* Below-the-Fold Workshop Specification Reference */}
        <section className="max-w-[1600px] mx-auto px-4 sm:px-6 mt-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-2xl p-6 overflow-x-auto">
              <h2 className="text-base font-medium text-[#EDEDED]">
                10mm modular standard and kerf reference
              </h2>
              <p className="text-sm text-[#A1A1A6] mt-1">
                Every slot width is calculated as thickness minus kerf so the same parts fit across stocks
              </p>

              <table className="w-full text-left mt-4 border-collapse">
                <thead>
                  <tr className="border-b border-[#EDEDED]/[0.08] text-xs text-[#85858B]">
                    <th className="py-2 pr-4 font-normal">Stock</th>
                    <th className="py-2 pr-4 font-normal">Typical kerf</th>
                    <th className="py-2 pr-4 font-normal">Cut slot width</th>
                    <th className="py-2 font-normal">Best use</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-[#EDEDED]/[0.06]">
                  {KERF_REFERENCE_ROWS.map((row) => (
                    <tr key={row.stock}>
                      <td className="py-3 pr-4 text-[#EDEDED] whitespace-nowrap">{row.stock}</td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-[#A1A1A6] whitespace-nowrap">
                        {row.kerf}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-[#EDEDED] whitespace-nowrap">
                        {row.slot}
                      </td>
                      <td className="py-3 text-[#A1A1A6]">{row.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-5 bg-[#19191B] border border-[#EDEDED]/[0.08] rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-medium text-[#EDEDED]">Cut-file layer specification</h2>
                <p className="text-sm text-[#A1A1A6] mt-1">
                  Exported at exact 1:1 millimeter scale for LightBurn, xTool, and AutoCAD workflows
                </p>

                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EDEDED]/[0.06]">
                    <dt className="font-mono text-xs text-[#EDEDED] whitespace-nowrap">
                      C00-CUT
                    </dt>
                    <dd className="text-right text-[#A1A1A6] text-xs leading-relaxed">
                      Closed red (#EF4444) outer contours and interior bores
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EDEDED]/[0.06]">
                    <dt className="font-mono text-xs text-[#EDEDED] whitespace-nowrap">
                      C01-ENGRAVE
                    </dt>
                    <dd className="text-right text-[#A1A1A6] text-xs leading-relaxed">
                      Blue (#2563EB) part IDs and sheet boundary guides
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="font-mono text-xs text-[#EDEDED] whitespace-nowrap">
                      AutoCAD R12
                    </dt>
                    <dd className="text-right text-[#A1A1A6] text-xs leading-relaxed">
                      Closed DXF polylines with millimeter units ($INSUNITS 4)
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Export & Pro Paywall Modal */}
      {exportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="snapcut-export-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#19191B] border border-[#EDEDED]/[0.12] p-6 relative max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setExportOpen(false)}
              aria-label="Close export modal"
              className={`absolute top-4 right-4 inline-flex items-center justify-center w-8 h-8 rounded-md text-[#85858B] hover:text-[#EDEDED] hover:bg-[#232325] ${EASE}`}
            >
              <X size={16} strokeWidth={1.5} />
            </button>

            <div className="flex items-center gap-2 pr-8">
              <h2 id="snapcut-export-title" className="text-lg font-medium text-[#EDEDED]">
                Export {activeTemplateName}
              </h2>
              {isProBadge && (
                <span className="text-xs font-mono text-[#4CC38A]">Pro active</span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4 mb-4">
              <div className="bg-[#0F0F10] border border-[#EDEDED]/[0.06] rounded-lg p-3">
                <p className="text-xs text-[#85858B]">Parts</p>
                <p className="text-base font-medium font-mono tabular-nums text-[#EDEDED] mt-1">
                  {packed.stats.totalParts}
                </p>
              </div>
              <div className="bg-[#0F0F10] border border-[#EDEDED]/[0.06] rounded-lg p-3">
                <p className="text-xs text-[#85858B]">Sheets</p>
                <p className="text-base font-medium font-mono tabular-nums text-[#EDEDED] mt-1">
                  {packed.stats.sheetCount}
                </p>
              </div>
              <div className="bg-[#0F0F10] border border-[#EDEDED]/[0.06] rounded-lg p-3">
                <p className="text-xs text-[#85858B]">Slot width</p>
                <p className="text-base font-medium font-mono tabular-nums text-[#EDEDED] mt-1">
                  {effectiveSlot.toFixed(2)} mm
                </p>
              </div>
            </div>

            {/* Always-Free Kerf Fit-Test */}
            <div className="rounded-xl bg-[#141415] border border-[#EDEDED]/[0.08] p-4 mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#EDEDED]">
                    Free kerf fit-test gauge
                  </p>
                  <p className="text-xs text-[#A1A1A6] mt-1">
                    Test {settings.thickness} mm stock and {settings.kerf} mm kerf with 2 interlocking joints before cutting the full kit
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadFitTest}
                  className={`h-9 px-3 rounded-lg text-xs font-medium bg-[#232325] border border-[#EDEDED]/[0.12] hover:border-[#EDEDED]/[0.24] text-[#EDEDED] whitespace-nowrap ${EASE}`}
                >
                  Download free fit-test
                </button>
              </div>
            </div>

            {/* Server-Gated Full Model Export */}
            <div className="rounded-xl bg-[#0F0F10] border border-[#EDEDED]/[0.08] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#EDEDED]">Full 1:1 cut files</p>
                {!isProBadge && (
                  <span className="text-xs text-[#85858B]">Starter or Pro</span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleProExport("svg")}
                  disabled={exportBusy !== null}
                  className={`inline-flex items-center justify-center gap-2 h-10 px-3 rounded-lg text-xs font-medium disabled:opacity-50 ${EASE} ${
                    isProBadge
                      ? "bg-[#FE7733] hover:bg-[#e8692a] text-[#0F0F10]"
                      : "bg-[#232325] hover:bg-[#2a2a2d] border border-[#EDEDED]/[0.10] text-[#EDEDED]"
                  }`}
                >
                  {isProBadge ? (
                    <Download size={16} strokeWidth={1.5} className="text-[#0F0F10]" />
                  ) : (
                    <Lock size={16} strokeWidth={1.5} className="text-[#85858B]" />
                  )}
                  <span>{exportBusy === "svg" ? "Exporting..." : "LightBurn SVG (1:1)"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleProExport("dxf")}
                  disabled={exportBusy !== null}
                  className={`inline-flex items-center justify-center gap-2 h-10 px-3 rounded-lg bg-[#232325] hover:bg-[#2a2a2d] border border-[#EDEDED]/[0.10] text-[#EDEDED] text-xs font-medium disabled:opacity-50 ${EASE}`}
                >
                  {isProBadge ? (
                    <Download size={16} strokeWidth={1.5} className="text-[#85858B]" />
                  ) : (
                    <Lock size={16} strokeWidth={1.5} className="text-[#85858B]" />
                  )}
                  <span>{exportBusy === "dxf" ? "Exporting..." : "AutoCAD R12 DXF"}</span>
                </button>
              </div>

              {exportSuccess && (
                <div className="flex items-center gap-2 text-xs text-[#4CC38A] bg-[#4CC38A]/10 border border-[#4CC38A]/25 rounded-lg px-3 py-2">
                  <Check size={16} strokeWidth={1.5} className="text-[#4CC38A] flex-shrink-0" />
                  <span>{exportSuccess}</span>
                </div>
              )}

              {exportError && (
                <div className="text-xs text-[#E5484D] bg-[#E5484D]/10 border border-[#E5484D]/25 rounded-lg px-3 py-2">
                  {exportError}
                </div>
              )}

              {(paywallTriggered || !isProBadge) && (
                <div className="pt-3 mt-1 border-t border-[#EDEDED]/[0.08]">
                  <p className="text-xs text-[#85858B] mb-2">
                    Included with 0Machine Starter and Workshop Pro
                  </p>
                  <ul className="space-y-2 text-xs text-[#A1A1A6] mb-4">
                    {[
                      "1:1 kerf-calibrated multi-sheet SVG and AutoCAD R12 DXF",
                      "LightBurn C00 cut and C01 engrave label layers",
                      "All 52 parametric SnapCut parts and starter blueprints",
                      "0Machine workshop OS with nesting, quoting, and orders",
                    ].map((b) => (
                      <li key={b} className="flex items-center gap-2">
                        <Check size={16} strokeWidth={1.5} className="text-[#85858B] flex-shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center gap-3">
                    <Link
                      href="/#pricing"
                      onClick={() => setExportOpen(false)}
                      className={`flex-1 inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#FE7733] hover:bg-[#e8692a] text-[#0F0F10] font-medium text-sm ${EASE}`}
                    >
                      Upgrade to 0Machine Pro
                    </Link>
                    {!isAuthenticated && (
                      <a
                        href={workspaceSignInHref}
                        className={`px-3 h-10 inline-flex items-center justify-center text-sm text-[#A1A1A6] hover:text-[#EDEDED] ${EASE}`}
                      >
                        Sign in
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
}
