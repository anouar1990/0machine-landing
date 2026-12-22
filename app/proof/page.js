"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Copy, Check, MessageCircle, Edit3, ShieldCheck } from "lucide-react";

const MATERIALS = {
  birch: { label: "Baltic Birch", bg1: "#E5CFA8", bg2: "#CFAF7D", stroke: "#8C6239", ink: "#3B2314" },
  walnut: { label: "Dark Walnut", bg1: "#5C3A21", bg2: "#3D2514", stroke: "#2A180C", ink: "#EEDCC6" },
  "acrylic-black": { label: "Black Acrylic", bg1: "#1C1C22", bg2: "#0E0E12", stroke: "#3F3F46", ink: "#F4F4F5" },
  slate: { label: "Charcoal Slate", bg1: "#2E3239", bg2: "#1E2126", stroke: "#4B5563", ink: "#E5E7EB" },
  brass: { label: "Brushed Brass", bg1: "#D4B064", bg2: "#A9833C", stroke: "#7A5B21", ink: "#2B1F0A" },
};

const DEMO_PROOF = {
  shop: "0Machine Studio",
  client: "Emma & Ryan",
  title: "Custom Wedding Welcome Sign",
  line1: "Emma & Ryan",
  line2: "JUNE 14 · 2026",
  material: "walnut",
  shape: "arch",
  widthMm: 180,
  heightMm: 240,
  qty: 1,
  price: "$65",
  notes: "Please verify exact spelling of both names and the date before laser cutting begins.",
  whatsapp: "",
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
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function ProofInner() {
  const searchParams = useSearchParams();
  const rawParam = searchParams.get("p") || "";

  const proof = useMemo(() => {
    const decoded = decodeBase64UrlJson(rawParam);
    if (!decoded || typeof decoded !== "object") return DEMO_PROOF;
    const material = Object.prototype.hasOwnProperty.call(MATERIALS, decoded.material)
      ? decoded.material
      : "walnut";
    const shape = ["rect", "rounded", "circle", "arch", "hex"].includes(decoded.shape)
      ? decoded.shape
      : "arch";
    return {
      shop: String(decoded.shop || DEMO_PROOF.shop).slice(0, 60),
      client: String(decoded.client || DEMO_PROOF.client).slice(0, 60),
      title: String(decoded.title || DEMO_PROOF.title).slice(0, 80),
      line1: String(decoded.line1 || "").slice(0, 60),
      line2: String(decoded.line2 || "").slice(0, 60),
      material,
      shape,
      widthMm: Math.max(10, Math.min(2000, Number(decoded.widthMm) || 180)),
      heightMm: Math.max(10, Math.min(2000, Number(decoded.heightMm) || 240)),
      qty: Math.max(1, Math.min(10000, Math.round(Number(decoded.qty) || 1))),
      price: String(decoded.price || "").slice(0, 24),
      notes: String(decoded.notes || "").slice(0, 240),
      whatsapp: String(decoded.whatsapp || "").replace(/[^\d]/g, "").slice(0, 18),
    };
  }, [rawParam]);

  const [status, setStatus] = useState("pending"); // pending | approved | changes
  const [approvalCode, setApprovalCode] = useState("");
  const [changeText, setChangeText] = useState("");
  const [copied, setCopied] = useState(false);

  const mat = MATERIALS[proof.material] || MATERIALS.walnut;

  const handleApprove = () => {
    const code = `APR-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    setApprovalCode(code);
    setStatus("approved");
  };

  const handleCopy = (txt) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const whatsappApproveMsg = `Hi ${proof.shop}, I APPROVED the design proof for "${proof.title}" (${proof.line1}${proof.line2 ? " / " + proof.line2 : ""}). Approval code: ${approvalCode}.`;
  const whatsappChangeMsg = `Hi ${proof.shop}, I need a small change on "${proof.title}": ${changeText.trim()}`;

  return (
    <main className="min-h-screen bg-[#09090B] text-[#FAFAFA] px-4 py-10 flex flex-col items-center">
      <div className="w-full max-w-2xl space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-[0.18em] text-[#A1A1AA]">
                {proof.shop}
              </span>
              <span className="px-2 py-0.5 rounded-md border border-[#B1FA63]/35 bg-[#B1FA63]/10 text-[#B1FA63] text-[10px] font-bold tracking-wider">
                BETA
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-[Outfit] mt-1">
              {proof.title}
            </h1>
            <p className="text-sm text-[#A1A1AA] mt-0.5">
              Prepared for <span className="text-[#FAFAFA] font-medium">{proof.client}</span>
            </p>
          </div>
          {proof.price && (
            <div className="px-4 py-2 rounded-xl border border-white/[0.1] bg-[#131316] text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#71717A] font-mono">
                Total ({proof.qty} pcs)
              </div>
              <div className="text-xl font-bold text-[#FAFAFA] font-[Outfit]">{proof.price}</div>
            </div>
          )}
        </div>

        {/* Mockup stage */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E11] p-5 sm:p-8 flex flex-col items-center">
          <div className="w-full max-w-md">
            <svg viewBox="0 0 420 280" className="w-full h-auto">
              <defs>
                <linearGradient id="proofMatGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor={mat.bg1} />
                  <stop offset="1" stopColor={mat.bg2} />
                </linearGradient>
              </defs>
              {proof.shape === "circle" ? (
                <circle cx="210" cy="140" r="112" fill="url(#proofMatGrad)" stroke={mat.stroke} strokeWidth="3" />
              ) : proof.shape === "hex" ? (
                <polygon
                  points="210,24 322,82 322,198 210,256 98,198 98,82"
                  fill="url(#proofMatGrad)"
                  stroke={mat.stroke}
                  strokeWidth="3"
                />
              ) : proof.shape === "arch" ? (
                <path
                  d="M 104 246 L 104 128 A 106 106 0 0 1 316 128 L 316 246 Z"
                  fill="url(#proofMatGrad)"
                  stroke={mat.stroke}
                  strokeWidth="3"
                />
              ) : (
                <rect
                  x="62"
                  y="40"
                  width="296"
                  height="200"
                  rx={proof.shape === "rounded" ? 22 : 4}
                  fill="url(#proofMatGrad)"
                  stroke={mat.stroke}
                  strokeWidth="3"
                />
              )}
              <text
                x="210"
                y={proof.line2 ? "132" : "146"}
                fill={mat.ink}
                fontSize="24"
                fontWeight="700"
                textAnchor="middle"
              >
                {proof.line1 || "Your Text"}
              </text>
              {proof.line2 && (
                <text
                  x="210"
                  y="164"
                  fill={mat.ink}
                  fontSize="12"
                  fontWeight="600"
                  letterSpacing="2"
                  textAnchor="middle"
                  opacity="0.88"
                >
                  {proof.line2}
                </text>
              )}
            </svg>
          </div>

          <div className="mt-5 w-full grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/[0.06] bg-[#131316] py-2.5 px-2">
              <div className="text-[10px] font-mono text-[#71717A] uppercase">Size</div>
              <div className="text-xs sm:text-sm font-semibold mt-0.5">
                {proof.widthMm} × {proof.heightMm} mm
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#131316] py-2.5 px-2">
              <div className="text-[10px] font-mono text-[#71717A] uppercase">Material</div>
              <div className="text-xs sm:text-sm font-semibold mt-0.5">{mat.label}</div>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#131316] py-2.5 px-2">
              <div className="text-[10px] font-mono text-[#71717A] uppercase">Quantity</div>
              <div className="text-xs sm:text-sm font-semibold mt-0.5">{proof.qty} pcs</div>
            </div>
          </div>

          {proof.notes && (
            <p className="mt-4 w-full text-xs sm:text-sm text-[#A1A1AA] bg-[#131316] border border-white/[0.06] rounded-xl p-3.5 leading-relaxed">
              {proof.notes}
            </p>
          )}
        </div>

        {/* Approval controls */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#131316] p-5 space-y-4">
          {status === "pending" && (
            <>
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#A1A1AA]">
                <ShieldCheck size={18} className="text-[#FE7733] flex-shrink-0 mt-0.5" />
                <span>
                  Please check every letter, date, and layout detail carefully. Once approved, your order moves straight to laser production.
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleApprove}
                  className="flex-1 py-3 px-4 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#09090B] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <CheckCircle2 size={16} />
                  <span>Approve Spelling &amp; Design</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatus("changes")}
                  className="py-3 px-4 rounded-xl border border-white/[0.12] bg-[#18181D] hover:bg-[#222228] text-[#FAFAFA] font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Edit3 size={15} />
                  <span>Request Changes</span>
                </button>
              </div>
            </>
          )}

          {status === "approved" && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
                <CheckCircle2 size={20} className="text-emerald-400 flex-shrink-0" />
                <div>
                  <div className="text-sm font-bold text-emerald-300">Design Approved ✓</div>
                  <div className="text-xs text-emerald-200/80 font-mono">
                    Confirmation Code: {approvalCode}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {proof.whatsapp && (
                  <a
                    href={`https://wa.me/${proof.whatsapp}?text=${encodeURIComponent(whatsappApproveMsg)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-[#09090B] font-bold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <MessageCircle size={16} />
                    <span>Send Approval on WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(whatsappApproveMsg)}
                  className="py-2.5 px-4 rounded-xl border border-white/[0.12] bg-[#18181D] hover:bg-[#222228] text-[#FAFAFA] font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {copied ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
                  <span>{copied ? "Copied!" : "Copy Approval"}</span>
                </button>
              </div>
            </div>
          )}

          {status === "changes" && (
            <div className="space-y-3">
              <label className="block text-xs font-mono uppercase tracking-wider text-[#A1A1AA]">
                Describe the edits you need
              </label>
              <textarea
                value={changeText}
                onChange={(e) => setChangeText(e.target.value)}
                rows={3}
                placeholder="e.g., Change date to June 21, 2026 and make the font slightly larger..."
                className="w-full rounded-xl border border-white/[0.1] bg-[#09090B] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#FE7733]"
              />
              <div className="flex flex-wrap gap-2.5">
                {proof.whatsapp && (
                  <a
                    href={`https://wa.me/${proof.whatsapp}?text=${encodeURIComponent(whatsappChangeMsg)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-[#09090B] font-bold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <MessageCircle size={16} />
                    <span>Send Edits on WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(whatsappChangeMsg)}
                  className="py-2.5 px-4 rounded-xl border border-white/[0.12] bg-[#18181D] text-[#FAFAFA] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copied ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
                  <span>{copied ? "Copied!" : "Copy Message"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatus("pending")}
                  className="py-2.5 px-3 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                >
                  Back
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer branding */}
        <div className="text-center text-xs text-[#71717A] pt-2">
          Powered by{" "}
          <Link href="/" className="text-[#FE7733] hover:underline font-semibold">
            0Machine
          </Link>{" "}
          · Client Proof Beta
        </div>
      </div>
    </main>
  );
}

export default function ProofPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#09090B] flex items-center justify-center text-[#A1A1AA] text-sm">Loading proof...</main>}>
      <ProofInner />
    </Suspense>
  );
}
