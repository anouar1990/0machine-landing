"use client";

import { useEffect, useRef } from "react";

const NEST_WORDS = [
  { id: "P01", text: "Nest", dx: -16, dy: -12, rot: -7.5, startT: 2.25, dur: 0.44 },
  { id: "P02", text: "Laser", dx: 12, dy: 11, rot: 5.8, startT: 2.48, dur: 0.44 },
  { id: "P03", text: "Cut", dx: -11, dy: 13, rot: -6.8, startT: 2.71, dur: 0.44 },
  { id: "P04", text: "Files", dx: 16, dy: -10, rot: 6.2, startT: 2.94, dur: 0.46 },
];

const SETTLE_END = 3.55;

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function createRadialSprite(size, stops) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, half * 0.08, half, half, half);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export default function HeroLaserHeadline({ phrase }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const designBoxRef = useRef(null);
  const solidRef = useRef(null);
  const glowEdgeRef = useRef(null);
  const headRef = useRef(null);
  const wordRefs = useRef([]);
  const tagRefs = useRef([]);
  const cycleStartRef = useRef(null);
  const restartRef = useRef(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const applySettledDOM = () => {
      if (solidRef.current) solidRef.current.style.clipPath = "inset(0 0% 0 0)";
      if (glowEdgeRef.current) glowEdgeRef.current.style.opacity = "0";
      if (headRef.current) headRef.current.style.opacity = "0";
      NEST_WORDS.forEach((_, idx) => {
        const wordEl = wordRefs.current[idx];
        const tagEl = tagRefs.current[idx];
        if (wordEl) {
          wordEl.style.transform = "translate3d(0px, 0px, 0px) rotate(0deg)";
          wordEl.style.borderColor = "transparent";
          wordEl.style.backgroundColor = "transparent";
        }
        if (tagEl) {
          tagEl.style.opacity = "0";
        }
      });
    };

    if (prefersReduced) {
      applySettledDOM();
      return;
    }

    const canvas = canvasRef.current;
    const wrapEl = wrapRef.current;
    if (!canvas || !wrapEl) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const warmSprite = createRadialSprite(64, [
      [0, "rgba(255, 224, 178, 0.92)"],
      [0.42, "rgba(254, 119, 51, 0.44)"],
      [1, "rgba(254, 119, 51, 0)"],
    ]);
    const graySprite = createRadialSprite(64, [
      [0, "rgba(220, 220, 226, 0.72)"],
      [0.5, "rgba(161, 161, 170, 0.28)"],
      [1, "rgba(161, 161, 170, 0)"],
    ]);
    const flashSprite = createRadialSprite(32, [
      [0, "rgba(255, 253, 245, 0.98)"],
      [0.32, "rgba(254, 119, 51, 0.75)"],
      [1, "rgba(254, 119, 51, 0)"],
    ]);

    const MAX_SMOKE = 36;
    const MAX_SPARKS = 65;
    let rafId = null;
    let isVisible = true;
    let isDone = false;
    let lastFrameTime = performance.now();
    let lastEmitAt = 0;
    let cachedW = 0;
    let cachedH = 0;
    let designBox = { left: 16, top: 96, width: 180, height: 64 };
    const sparks = [];
    const smokePuffs = [];

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      cachedW = Math.max(1, Math.round(rect.width));
      cachedH = Math.max(1, Math.round(rect.height));
      canvas.width = cachedW;
      canvas.height = cachedH;
      canvas.style.width = `${cachedW}px`;
      canvas.style.height = `${cachedH}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      if (designBoxRef.current) {
        const dRect = designBoxRef.current.getBoundingClientRect();
        designBox = {
          left: dRect.left - rect.left,
          top: dRect.top - rect.top,
          width: dRect.width,
          height: dRect.height,
        };
      }
    };

    const trimCapacity = () => {
      if (smokePuffs.length > MAX_SMOKE) {
        smokePuffs.splice(0, smokePuffs.length - MAX_SMOKE);
      }
      if (sparks.length > MAX_SPARKS) {
        sparks.splice(0, sparks.length - MAX_SPARKS);
      }
    };

    const spawnWeldingShower = (x, y, countSparks, countSmoke, spreadVy = 1) => {
      for (let i = 0; i < countSparks; i += 1) {
        const angle = (Math.random() - 0.5) * Math.PI * 1.4 - Math.PI * 0.1;
        const speed = 160 + Math.random() * 220;
        const hotRoll = Math.random();
        sparks.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed - 30,
          vy: Math.sin(angle) * speed * spreadVy - (35 + Math.random() * 75),
          life: 0,
          maxLife: 0.18 + Math.random() * 0.16,
          hot: hotRoll < 0.36 ? 2 : hotRoll < 0.74 ? 1 : 0,
          bounced: false,
        });
      }

      for (let i = 0; i < countSmoke; i += 1) {
        smokePuffs.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 5,
          vx: (Math.random() - 0.5) * 20 - 8,
          vy: -(22 + Math.random() * 26),
          radius: 7 + Math.random() * 6,
          grow: 18 + Math.random() * 14,
          life: 0,
          maxLife: 0.72 + Math.random() * 0.38,
          warm: Math.random() < 0.48,
          alpha: 0.24 + Math.random() * 0.14,
        });
      }

      trimCapacity();
    };

    const resizeObserver = new ResizeObserver(syncCanvasSize);
    resizeObserver.observe(wrapEl);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncCanvasSize).catch(() => {});
    }
    syncCanvasSize();

    cycleStartRef.current = performance.now();

    const renderFrame = (now) => {
      if (!isVisible || isDone) {
        rafId = null;
        return;
      }

      const dt = Math.min(0.033, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      if (cycleStartRef.current === null) cycleStartRef.current = now;
      const elapsed = (now - cycleStartRef.current) / 1000;

      const isTracing = elapsed < 2.05;
      const traceProgress = isTracing ? easeOutCubic(elapsed / 2.05) : 1;
      const pct = (traceProgress * 100).toFixed(2);
      const rightClip = (100 - traceProgress * 100).toFixed(2);

      if (solidRef.current) {
        solidRef.current.style.clipPath = `inset(0 ${rightClip}% 0 0)`;
      }

      const edgeVisible = isTracing && elapsed > 0.04;
      if (glowEdgeRef.current) {
        glowEdgeRef.current.style.left = `${pct}%`;
        glowEdgeRef.current.style.opacity = edgeVisible ? "1" : "0";
      }
      if (headRef.current) {
        headRef.current.style.left = `${pct}%`;
        headRef.current.style.opacity = edgeVisible ? "1" : "0";
      }

      const laserX = designBox.left + designBox.width * traceProgress;
      const strokeOscillation = Math.sin(traceProgress * Math.PI * 10) * 0.28;
      const laserY =
        designBox.top + designBox.height * (0.5 + strokeOscillation * 0.35);

      if (edgeVisible && now - lastEmitAt > 28) {
        spawnWeldingShower(laserX, laserY, 4, 1, 1);
        lastEmitAt = now;
      }

      const floorY = designBox.top + designBox.height + 16;

      ctx.clearRect(0, 0, cachedW, cachedH);

      if (edgeVisible) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.85;
        ctx.drawImage(flashSprite, laserX - 24, laserY - 24, 48, 48);

        const beamGrad = ctx.createLinearGradient(laserX, 0, laserX, laserY);
        beamGrad.addColorStop(0, "rgba(254, 119, 51, 0)");
        beamGrad.addColorStop(0.7, "rgba(254, 119, 51, 0.35)");
        beamGrad.addColorStop(1, "rgba(255, 253, 245, 0.95)");
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(laserX, 4);
        ctx.lineTo(laserX, laserY);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = smokePuffs.length - 1; i >= 0; i -= 1) {
        const s = smokePuffs[i];
        s.life += dt;
        const p = s.life / s.maxLife;
        if (p >= 1) {
          smokePuffs.splice(i, 1);
          continue;
        }

        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.96;
        s.vy -= 10 * dt;
        const radius = s.radius + s.grow * p;
        const fade = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.84;
        const alpha = s.alpha * Math.max(0, fade);

        ctx.globalAlpha = alpha;
        ctx.drawImage(
          s.warm && p < 0.45 ? warmSprite : graySprite,
          s.x - radius,
          s.y - radius,
          radius * 2,
          radius * 2
        );
      }
      ctx.globalAlpha = 1;

      if (sparks.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";

        for (let i = sparks.length - 1; i >= 0; i -= 1) {
          const sp = sparks[i];
          sp.life += dt;
          const p = sp.life / sp.maxLife;
          if (p >= 1) {
            sparks.splice(i, 1);
            continue;
          }

          sp.prevX = sp.x;
          sp.prevY = sp.y;
          sp.vy += 620 * dt;
          sp.vx *= 0.985;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;

          if (!sp.bounced && sp.y >= floorY && sp.vy > 0) {
            sp.y = floorY;
            sp.vy = -sp.vy * 0.42;
            sp.vx *= 0.72;
            sp.bounced = true;
          }

          const alpha = 1 - p * p;
          const tailX = sp.prevX - sp.vx * 0.015;
          const tailY = sp.prevY - sp.vy * 0.015;

          ctx.lineWidth = sp.hot === 2 ? 2.1 : 1.4;
          if (sp.hot === 2) {
            ctx.strokeStyle = `rgba(255, 253, 245, ${alpha.toFixed(3)})`;
          } else if (sp.hot === 1) {
            ctx.strokeStyle = `rgba(255, 179, 71, ${(alpha * 0.95).toFixed(3)})`;
          } else {
            ctx.strokeStyle = `rgba(254, 119, 51, ${(alpha * 0.88).toFixed(3)})`;
          }

          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      const isScattering = elapsed < 0.35;

      NEST_WORDS.forEach((word, idx) => {
        const wordEl = wordRefs.current[idx];
        const tagEl = tagRefs.current[idx];
        if (!wordEl) return;

        let factor = 1;
        if (isScattering) {
          factor = easeOutCubic(elapsed / 0.35);
        } else if (elapsed < word.startT) {
          factor = 1;
        } else if (elapsed < word.startT + word.dur) {
          const p = (elapsed - word.startT) / word.dur;
          factor = 1 - easeOutCubic(p);
        } else {
          factor = 0;
        }

        const idleBreathe =
          factor > 0.2 ? Math.sin(elapsed * 2.8 + idx * 1.4) * 1.6 * factor : 0;

        const curX = (word.dx * factor + idleBreathe).toFixed(2);
        const curY = (word.dy * factor - idleBreathe * 0.6).toFixed(2);
        const curRot = (word.rot * factor).toFixed(2);

        wordEl.style.transform = `translate3d(${curX}px, ${curY}px, 0px) rotate(${curRot}deg)`;

        if (factor > 0.08) {
          wordEl.style.borderColor = `rgba(254, 119, 51, ${(0.55 * factor).toFixed(2)})`;
          wordEl.style.backgroundColor = `rgba(254, 119, 51, ${(0.07 * factor).toFixed(3)})`;
          if (tagEl) tagEl.style.opacity = factor.toFixed(2);
        } else {
          wordEl.style.borderColor = "transparent";
          wordEl.style.backgroundColor = "transparent";
          if (tagEl) tagEl.style.opacity = "0";
        }
      });

      if (elapsed >= SETTLE_END && sparks.length === 0 && smokePuffs.length === 0) {
        applySettledDOM();
        ctx.clearRect(0, 0, cachedW, cachedH);
        isDone = true;
        rafId = null;
        return;
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    restartRef.current = () => {
      sparks.length = 0;
      smokePuffs.length = 0;
      isDone = false;
      lastEmitAt = 0;
      cycleStartRef.current = performance.now();
      lastFrameTime = performance.now();
      if (isVisible && rafId === null) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const nextVisible = Boolean(entry?.isIntersecting);
        if (nextVisible === isVisible) return;
        isVisible = nextVisible;
        if (isVisible && !isDone) {
          syncCanvasSize();
          lastFrameTime = performance.now();
          if (rafId === null) {
            rafId = window.requestAnimationFrame(renderFrame);
          }
        } else if (!isVisible && rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      },
      { threshold: 0 }
    );
    intersectionObserver.observe(wrapEl);

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      restartRef.current = null;
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleReplay = () => {
    restartRef.current?.();
  };

  return (
    <div
      ref={wrapRef}
      onClick={handleReplay}
      title="Click to replay laser cut & auto-nesting intro"
      className="relative cursor-pointer select-none"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -bottom-4 -left-4 -right-4 w-[calc(100%+2rem)] h-[calc(100%+7rem)] z-20"
      />

      <h1 className="relative z-10 text-4xl sm:text-5xl lg:text-[62px] font-black font-[Outfit] text-[#FAFAFA] leading-[1.12] tracking-[-0.03em]">
        <span className="inline-flex flex-wrap items-baseline justify-center gap-x-[0.26em] gap-y-2">
          <span ref={designBoxRef} className="relative inline-block">
            <span className="hero-laser-outline">Design</span>

            <span
              ref={solidRef}
              aria-hidden="true"
              className="absolute inset-0 text-[#FAFAFA]"
              style={{ clipPath: "inset(0 0% 0 0)" }}
            >
              Design
            </span>

            <span
              ref={glowEdgeRef}
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 -bottom-2 w-[3px] -translate-x-1/2 rounded-full bg-[#FE7733] opacity-0"
              style={{
                boxShadow:
                  "0 0 12px 3px #FE7733, 0 0 28px 6px rgba(254, 119, 51, 0.5)",
              }}
            />

            <span
              ref={headRef}
              aria-hidden="true"
              className="pointer-events-none absolute -top-3.5 -translate-x-1/2 flex flex-col items-center opacity-0"
            >
              <span className="h-2.5 w-2 rounded-b-sm bg-gradient-to-b from-zinc-300 to-[#FE7733] ring-1 ring-white/40" />
              <span className="h-2.5 w-0.5 bg-[#FFFDF5] shadow-[0_0_8px_#FE7733]" />
            </span>
          </span>

          <span className="text-zinc-500">&amp;</span>

          <span className="relative inline-flex flex-wrap items-baseline justify-center gap-x-[0.18em] gap-y-2">
            {NEST_WORDS.map((word, idx) => (
              <span
                key={word.id}
                ref={(el) => {
                  wordRefs.current[idx] = el;
                }}
                className="relative inline-block rounded-lg border px-1.5 py-0.5 transition-none will-change-transform"
                style={{
                  borderColor: "transparent",
                  backgroundColor: "transparent",
                }}
              >
                {word.text}
                <span
                  ref={(el) => {
                    tagRefs.current[idx] = el;
                  }}
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-3.5 left-1 rounded bg-[#09090B]/90 px-1 font-mono text-[9px] font-semibold tracking-wider text-[#FE7733] opacity-0 ring-1 ring-[#FE7733]/40"
                >
                  {word.id}
                </span>
              </span>
            ))}
          </span>
        </span>

        <span className="block mt-2 text-[#FE7733]">{phrase}</span>
      </h1>
    </div>
  );
}
