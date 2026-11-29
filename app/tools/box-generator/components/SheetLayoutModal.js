"use client";
import React, { useState } from "react";
import { X, ZoomIn, ZoomOut, Maximize2, Download, Copy, Check, Info } from "lucide-react";

/**
 * SheetLayoutModal
 * Interactive 2D modal to inspect nested laser cut sheet layout before downloading
 */
export default function SheetLayoutModal({ isOpen, onClose, calcResult, onDownloadSvg, onDownloadDxf }) {
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);

  if (!isOpen || !calcResult) return null;

  const { sheetWidth, sheetHeight, panels, params, totalPerimeterMm, estCutTimeSec } = calcResult;
  const { W, H, D, T, K, boxType } = params;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-5xl bg-[#16191f] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#111317]">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-[#fe7733]" />
            <div>
              <h3 className="text-base font-bold text-white font-[Outfit]">
                2D Laser Cut Sheet Inspection
              </h3>
              <p className="text-xs text-neutral-400 font-mono">
                Sheet: {sheetWidth} × {sheetHeight} mm · Spacing: {params.S}mm · Kerf: {K}mm
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Zoom Controls */}
            <div className="flex items-center bg-[#1c2027] border border-white/10 rounded-xl p-1 gap-1">
              <button
                onClick={() => setZoom(Math.max(0.5, zoom - 0.2))}
                className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title="Zoom Out"
              >
                <ZoomOut size={15} />
              </button>
              <span className="text-[11px] font-mono px-1.5 text-neutral-300">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom(Math.min(2.5, zoom + 0.2))}
                className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title="Zoom In"
              >
                <ZoomIn size={15} />
              </button>
              <button
                onClick={() => setZoom(1)}
                className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
                title="Reset Zoom"
              >
                <Maximize2 size={14} />
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-neutral-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors ml-2"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body: Interactive SVG Viewport */}
        <div className="flex-1 overflow-auto p-6 bg-[#0d0f12] flex items-center justify-center min-h-[350px]">
          <div
            className="transition-transform duration-150 origin-center bg-[#16191f] border border-neutral-700/80 rounded-xl p-4 shadow-xl"
            style={{ transform: `scale(${zoom})` }}
          >
            <svg
              width={`${sheetWidth}mm`}
              height={`${sheetHeight}mm`}
              viewBox={`0 0 ${sheetWidth} ${sheetHeight}`}
              className="max-w-[80vw] max-h-[60vh] h-auto drop-shadow-md"
              style={{ display: "block" }}
            >
              {/* Sheet Boundary Outline (Dash grey) */}
              <rect
                x="0"
                y="0"
                width={sheetWidth}
                height={sheetHeight}
                fill="#13151a"
                stroke="#374151"
                strokeWidth="0.8"
                strokeDasharray="4 4"
              />

              {/* Red Laser Cut Contours */}
              <g stroke="#ff3333" strokeWidth="0.8" fill="#1c2028" strokeLinecap="round" strokeLinejoin="round">
                {panels.map((p) => (
                  <path key={p.id} d={p.pathD} className="hover:fill-[#272c38] transition-colors" />
                ))}
              </g>

              {/* Blue Text Labels */}
              <g fill="#60a5fa" fontFamily="monospace" fontSize="4.5" textAnchor="middle" fontWeight="bold">
                {panels.map((p) => (
                  <text
                    key={`label-${p.id}`}
                    x={p.sheetX + p.boundWidth / 2}
                    y={p.sheetY + p.boundHeight / 2}
                  >
                    {p.name}
                  </text>
                ))}
              </g>
            </svg>
          </div>
        </div>

        {/* Modal Footer: Summary & Instant Export Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 bg-[#111317] border-t border-white/10">
          <div className="flex items-center gap-6 text-xs font-mono text-neutral-400">
            <div>
              <span className="text-neutral-500">Panels:</span>{" "}
              <strong className="text-white">{panels.length} pieces</strong>
            </div>
            <div>
              <span className="text-neutral-500">Total Cut Path:</span>{" "}
              <strong className="text-[#fe7733]">{(totalPerimeterMm / 1000).toFixed(2)} m</strong>
            </div>
            <div>
              <span className="text-neutral-500">Est. Cut Time:</span>{" "}
              <strong className="text-[#b1fa63]">~{Math.round(estCutTimeSec / 60)}m {estCutTimeSec % 60}s</strong>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onDownloadSvg}
              className="px-4 py-2.5 bg-[#fe7733] hover:bg-[#ff894d] text-white text-xs font-bold font-mono rounded-xl flex items-center gap-2 transition-all shadow-md shadow-[#fe7733]/20"
            >
              <Download size={14} />
              <span>Download SVG</span>
            </button>
            <button
              onClick={onDownloadDxf}
              className="px-4 py-2.5 bg-[#1f242d] hover:bg-[#2b313d] text-white border border-white/10 text-xs font-bold font-mono rounded-xl flex items-center gap-2 transition-all"
            >
              <Download size={14} />
              <span>Download DXF (R12)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
