"use client";

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Create or Convert CAD Files",
    desc: "Generate closed SVG vectors from a prompt, convert photos into layered stencils, or dial in a 3D press-fit box with exact kerf.",
  },
  {
    num: "02",
    title: "Nest Tightly & Price Your Job",
    desc: "Pack parts efficiently onto your wood or acrylic sheet, verify material usage %, and calculate machine runtime + margin in seconds.",
  },
  {
    num: "03",
    title: "Cut, Track & Invoice Clients",
    desc: "Export LightBurn/Ruida-ready SVG & AutoCAD DXF files while tracking inventory, production status, and PDF or WhatsApp quotes.",
  },
];

export default function HowItWorksV2() {
  return (
    <section className="py-16 sm:py-24 bg-[#090B0A] border-b border-white/[0.08]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#B1FA63]">
            3 Connected Steps
          </span>
          <h2 className="text-2xl sm:text-4xl font-black font-[Outfit] text-[#FFFCE1] tracking-[-0.025em] mt-2">
            How Your Workshop Runs on 0Machine
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {WORKFLOW_STEPS.map((step) => (
            <div
              key={step.num}
              className="rounded-2xl border border-white/12 bg-[#141513] p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[#FE7733]/15 border border-[#FE7733]/35 text-xs font-mono font-extrabold text-[#FE7733] mb-4">
                  STEP {step.num}
                </div>
                <h3 className="text-lg sm:text-xl font-black font-[Outfit] text-[#FFFCE1]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#AAB4C4] mt-2 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
