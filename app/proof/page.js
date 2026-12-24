"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Copy, Check, MessageCircle, Edit3, ShieldCheck } from "lucide-react";

const MATERIALS = {
  birch: { label: "Baltic Birch", bg1: "#E5CFA8", bg2: "#CFAF7D", stroke: "#8C6239", ink: "#3B2314", grain: "rgba(120,78,34,0.14)" },
  walnut: { label: "Dark Walnut", bg1: "#5C3A21", bg2: "#3D2514", stroke: "#2A180C", ink: "#EEDCC6", grain: "rgba(255,220,180,0.08)" },
  "acrylic-black": { label: "Black Acrylic", bg1: "#1C1C22", bg2: "#0E0E12", stroke: "#3F3F46", ink: "#F4F4F5", grain: "rgba(255,255,255,0.05)" },
  slate: { label: "Charcoal Slate", bg1: "#2E3239", bg2: "#1E2126", stroke: "#4B5563", ink: "#E5E7EB", grain: "rgba(255,255,255,0.06)" },
  brass: { label: "Brushed Brass", bg1: "#D4B064", bg2: "#A9833C", stroke: "#7A5B21", ink: "#2B1F0A", grain: "rgba(255,248,210,0.18)" },
};

const FONT_STACKS = {
  serif: 'Georgia, "Times New Roman", serif',
  sans: "Inter, Helvetica, Arial, sans-serif",
  script: '"Brush Script MT", "Apple Chancery", Georgia, serif',
};

const DEMO_PROOF = {
  shop: "0Machine Studio",
  client: "Emma & Ryan",
  title: "Custom Wedding Welcome Sign",
  line1: "Emma & Ryan",
  line2: "June 14, 2026",
  material: "walnut",
  shape: "arch",
  fontStyle: "serif",
  showHole: false,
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

function fitFontSize(text, maxWidth, maxSize, minSize) {
  const len = Math.max(1, String(text || "").length);
  return Math.round(Math.max(minSize, Math.min(maxSize, maxWidth / (len * 0.56))));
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
    const fontStyle = Object.prototype.hasOwnProperty.call(FONT_STACKS, decoded.fontStyle)
      ? decoded.fontStyle
      : "serif";
    return {
      shop: String(decoded.shop || DEMO_PROOF.shop).slice(0, 60),
      client: String(decoded.client || DEMO_PROOF.client).slice(0, 60),
      title: String(decoded.title || DEMO_PROOF.title).slice(0, 80),
      line1: String(decoded.line1 || "").slice(0, 60),
      line2: String(decoded.line2 || "").slice(0, 60),
      material,
      shape,
      fontStyle,
      showHole: Boolean(decoded.showHole),
      widthMm: Math.max(10, Math.min(2000, Number(decoded.widthMm) || 180)),
      heightMm: Math.max(10, Math.min(2000, Number(decoded.heightMm) || 240)),
      qty: Math.max(1, Math.min(10000, Math.round(Number(decoded.qty) || 1))),
      price: String(decoded.price || "").slice(0, 24),
      notes: String(decoded.notes || "").slice(0, 240),
      whatsapp: String(decoded.whatsapp || "").replace(/[^\d]/g, "").slice(0, 18),
    };
  }, [rawParam]);

  const [status, setStatus] = useState("pending");
  const [approvalCode, setApprovalCode] = useState("");
  const [changeText, setChangeText] = useState("");
  const [copied, setCopied] = useState(false);

  const mat = MATERIALS[proof.material] || MATERIALS.walnut;
  const fontFamily = FONT_STACKS[proof.fontStyle] || FONT_STACKS.serif;
  const maxTextW = proof.shape === "circle" || proof.shape === "hex" || proof.shape === "arch" ? 168 : 244;
  const line1Size = fitFontSize(proof.line1 || "Your Text", maxTextW, 24, 12);
  const line2Size = fitFontSize(proof.line2 || "", maxTextW, 12, 9);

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

  const whatsappApproveMsg = `Hi ${proof.shop}, I approved the design proof for "${proof.title}" (${proof.line1}${proof.line2 ? " / " + proof.line2 : ""}). Approval code: ${approvalCode}.`;
  const whatsappChangeMsg = `Hi ${proof.shop}, I need a small change on "${proof.title}": ${changeText.trim()}`;

  return (
    <main className="min-h-screen bg-[#09090B] text-[#FAFAFA] px-4 py-10 flex flex-col items-center">
      <div className="w-full max-w-2xl space-y-5">
        {/* Top bar (clean, client-ready — no BETA labels) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[#A1A1AA]">{proof.shop} · Design proof</div>
            <h1 className="text-2xl sm:text-3xl font-semibold mt-0.5 tracking-tight">
              {proof.title}
            </h1>
            <p className="text-sm text-[#A1A1AA] mt-0.5">
              Prepared for <span className="text-[#FAFAFA] font-medium">{proof.client}</span>
            </p>
          </div>
          {proof.price && (
            <div className="px-4 py-2 rounded-lg border border-white/[0.1] bg-[#111113] text-right">
              <div className="text-xs text-[#71717A] tabular-nums">Total ({proof.qty} pcs)</div>
              <div className="text-xl font-semibold text-[#FAFAFA] tabular-nums">{proof.price}</div>
            </div>
          )}
        </div>

        {/* Mockup stage */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0C0C0E] p-5 sm:p-8 flex flex-col items-center">
          <div className="w-full max-w-md">
            <svg viewBox="0 0 420 280" className="w-full h-auto" role="img" aria-label={proof.title}>
              <defs>
                <linearGradient id="proofMatGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor={mat.bg1} />
                  <stop offset="1" stopColor={mat.bg2} />
                </linearGradient>
              </defs>

              <line x1="68" y1="22" x2="352" y2="22" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="3,3" />
              <text x="210" y="15" fill="#71717A" fontSize="10" textAnchor="middle">{proof.widthMm} mm</text>

              {proof.shape === "circle" ? (
                <>
                  <circle cx="210" cy="146" r="108" fill="url(#proofMatGrad)" stroke={mat.stroke} strokeWidth="3" />
                  <circle cx="210" cy="146" r="100" fill="none" stroke={mat.grain} strokeWidth="1" strokeDasharray="2,3" />
                </>
              ) : proof.shape === "hex" ? (
                <>
                  <polygon
                    points="210,36 312,92 312,200 210,256 108,200 108,92"
                    fill="url(#proofMatGrad)"
                    stroke={mat.stroke}
                    strokeWidth="3"
                  />
                  <polygon
                    points="210,44 304,96 304,196 210,248 116,196 116,96"
                    fill="none"
                    stroke={mat.grain}
                    strokeWidth="1"
                  />
                </>
              ) : proof.shape === "arch" ? (
                <>
                  <path
                    d="M 110 250 L 110 136 A 100 100 0 0 1 310 136 L 310 250 Z"
                    fill="url(#proofMatGrad)"
                    stroke={mat.stroke}
                    strokeWidth="3"
                  />
                  <path
                    d="M 118 242 L 118 136 A 92 92 0 0 1 302 136 L 302 242 Z"
                    fill="none"
                    stroke={mat.grain}
                    strokeWidth="1"
                  />
                </>
              ) : (
                <>
                  <rect
                    x="68"
                    y="50"
                    width="284"
                    height="192"
                    rx={proof.shape === "rounded" ? 22 : 4}
                    fill="url(#proofMatGrad)"
                    stroke={mat.stroke}
                    strokeWidth="3"
                  />
                  <rect
                    x="77"
                    y="59"
                    width="266"
                    height="174"
                    rx={proof.shape === "rounded" ? 16 : 2}
                    fill="none"
                    stroke={mat.grain}
                    strokeWidth="1"
                  />
                </>
              )}

              {proof.showHole && (
                <circle
                  cx="210"
                  cy={proof.shape === "rect" || proof.shape === "rounded" ? "68" : "54"}
                  r="7"
                  fill="#0C0C0E"
                  stroke={mat.stroke}
                  strokeWidth="2"
                />
              )}

              <text
                x="210"
                y={proof.line2 ? "138" : "152"}
                fill={mat.ink}
                fontFamily={fontFamily}
                fontSize={line1Size}
                fontWeight="700"
                textAnchor="middle"
              >
                {proof.line1 || "Your Text"}
              </text>
              {proof.line2 && (
                <text
                  x="210"
                  y={146 + line1Size * 0.78}
                  fill={mat.ink}
                  fontSize={line2Size}
                  fontWeight="500"
                  letterSpacing="1.6"
                  textAnchor="middle"
                  opacity="0.88"
                >
                  {proof.line2}
                </text>
              )}
            </svg>
          </div>

          <div className="mt-5 w-full grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-white/[0.06] bg-[#111113] py-2.5 px-2">
              <div className="text-[11px] text-[#71717A]">Size</div>
              <div className="text-xs sm:text-sm font-medium mt-0.5 tabular-nums">
                {proof.widthMm} × {proof.heightMm} mm
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-[#111113] py-2.5 px-2">
              <div className="text-[11px] text-[#71717A]">Material</div>
              <div className="text-xs sm:text-sm font-medium mt-0.5">{mat.label}</div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-[#111113] py-2.5 px-2">
              <div className="text-[11px] text-[#71717A]">Quantity</div>
              <div className="text-xs sm:text-sm font-medium mt-0.5 tabular-nums">{proof.qty} pcs</div>
            </div>
          </div>

          {proof.notes && (
            <p className="mt-4 w-full text-xs sm:text-sm text-[#A1A1AA] bg-[#111113] border border-white/[0.06] rounded-lg p-3.5 leading-relaxed">
              {proof.notes}
            </p>
          )}
        </div>

        {/* Approval controls */}
        <div className="rounded-xl border border-white/[0.08] bg-[#111113] p-5 space-y-4">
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
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#FE7733] hover:bg-[#E86522] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <CheckCircle2 size={16} />
                  <span>Approve spelling &amp; design</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatus("changes")}
                  className="py-2.5 px-4 rounded-lg border border-white/[0.12] bg-[#18181B] hover:bg-[#202024] text-[#FAFAFA] font-medium text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Edit3 size={15} />
                  <span>Request changes</span>
                </button>
              </div>
            </>
          )}

          {status === "approved" && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3.5 rounded-lg border border-[#B1FA63]/30 bg-[#B1FA63]/10">
                <CheckCircle2 size={20} className="text-[#B1FA63] flex-shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#B1FA63]">Design approved</div>
                  <div className="text-xs text-[#D4D4D8] font-mono tabular-nums">
                    Confirmation code: {approvalCode}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {proof.whatsapp && (
                  <a
                    href={`https://wa.me/${proof.whatsapp}?text=${encodeURIComponent(whatsappApproveMsg)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#25D366] hover:bg-[#1fb85a] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <MessageCircle size={16} />
                    <span>Send approval on WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(whatsappApproveMsg)}
                  className="py-2.5 px-4 rounded-lg border border-white/[0.12] bg-[#18181B] hover:bg-[#202024] text-[#FAFAFA] font-medium text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {copied ? <Check size={15} className="text-[#B1FA63]" /> : <Copy size={15} />}
                  <span>{copied ? "Copied" : "Copy approval"}</span>
                </button>
              </div>
            </div>
          )}

          {status === "changes" && (
            <div className="space-y-3">
              <label htmlFor="proofChangesInput" className="block text-xs font-medium text-[#A1A1AA]">
                Describe the edits you need
              </label>
              <textarea
                id="proofChangesInput"
                value={changeText}
                onChange={(e) => setChangeText(e.target.value)}
                rows={3}
                placeholder="e.g., Change date to June 21, 2026 and make the font slightly larger..."
                className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#FE7733]"
              />
              <div className="flex flex-wrap gap-2.5">
                {proof.whatsapp && (
                  <a
                    href={`https://wa.me/${proof.whatsapp}?text=${encodeURIComponent(whatsappChangeMsg)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#25D366] hover:bg-[#1fb85a] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <MessageCircle size={16} />
                    <span>Send edits on WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(whatsappChangeMsg)}
                  className="py-2.5 px-4 rounded-lg border border-white/[0.12] bg-[#18181B] text-[#FAFAFA] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copied ? <Check size={15} className="text-[#B1FA63]" /> : <Copy size={15} />}
                  <span>{copied ? "Copied" : "Copy message"}</span>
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

export default function ProofPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#09090B] flex items-center justify-center text-[#A1A1AA] text-sm">Loading proof...</main>}>
      <ProofInner />
    </Suspense>
  );
}
