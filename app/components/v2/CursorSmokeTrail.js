"use client";

import { useEffect, useRef } from "react";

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

export default function CursorSmokeTrail() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const isDesktop = () => finePointer && window.innerWidth >= 768;

    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const warmSprite = createRadialSprite(64, [
      [0, "rgba(255, 224, 178, 0.9)"],
      [0.45, "rgba(254, 119, 51, 0.45)"],
      [1, "rgba(254, 119, 51, 0)"],
    ]);
    const graySprite = createRadialSprite(64, [
      [0, "rgba(220, 220, 226, 0.72)"],
      [0.5, "rgba(161, 161, 170, 0.28)"],
      [1, "rgba(161, 161, 170, 0)"],
    ]);
    const flashSprite = createRadialSprite(32, [
      [0, "rgba(255, 253, 245, 0.95)"],
      [0.35, "rgba(254, 119, 51, 0.65)"],
      [1, "rgba(254, 119, 51, 0)"],
    ]);

    const MAX_SMOKE = 28;
    const MAX_SPARKS = 55;
    const sparks = [];
    const smokePuffs = [];
    const arcFlashes = [];

    let hostW = 1;
    let hostH = 1;
    let isVisible = true;
    let pointerInside = false;
    let lastClientX = 0;
    let lastClientY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let lastEmitX = null;
    let lastEmitY = null;
    let lastScrollY = window.scrollY;
    let lastScrollTime = 0;
    let rafId = null;
    let lastFrameTime = performance.now();

    const syncCanvasSize = () => {
      const rect = host.getBoundingClientRect();
      hostW = Math.max(1, Math.round(rect.width));
      hostH = Math.max(1, Math.round(rect.height));
      canvas.width = hostW;
      canvas.height = hostH;
      canvas.style.width = `${hostW}px`;
      canvas.style.height = `${hostH}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    };

    const trimCapacity = () => {
      if (smokePuffs.length > MAX_SMOKE) {
        smokePuffs.splice(0, smokePuffs.length - MAX_SMOKE);
      }
      if (sparks.length > MAX_SPARKS) {
        sparks.splice(0, sparks.length - MAX_SPARKS);
      }
      if (arcFlashes.length > 8) {
        arcFlashes.splice(0, arcFlashes.length - 8);
      }
    };

    const spawnWeldingBurst = (x, y, dirX, dirY, intensity = 1) => {
      if (!isDesktop() || !isVisible) return;

      arcFlashes.push({
        x,
        y,
        life: 0,
        maxLife: 0.08,
        radius: 14 + Math.random() * 10,
      });

      const sparkCount = Math.max(2, Math.round(5 * intensity));
      for (let i = 0; i < sparkCount; i += 1) {
        const angle = (Math.random() - 0.5) * Math.PI * 1.45 - Math.PI * 0.15;
        const speed = 160 + Math.random() * 220;
        const hotRoll = Math.random();
        sparks.push({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed - dirX * 45 + (Math.random() - 0.5) * 60,
          vy: Math.sin(angle) * speed - dirY * 35 - (40 + Math.random() * 90),
          life: 0,
          maxLife: 0.16 + Math.random() * 0.14,
          hot: hotRoll < 0.35 ? 2 : hotRoll < 0.72 ? 1 : 0,
          bounced: false,
        });
      }

      const smokeCount = intensity >= 1 ? 2 : 1;
      for (let i = 0; i < smokeCount; i += 1) {
        smokePuffs.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 20 - dirX * 10,
          vy: -(22 + Math.random() * 24),
          radius: 7 + Math.random() * 6,
          grow: 18 + Math.random() * 14,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.35,
          warm: Math.random() < 0.45,
          alpha: 0.2 + Math.random() * 0.12,
        });
      }

      trimCapacity();
      startLoop();
    };

    const tick = (now) => {
      if (!isVisible) {
        rafId = null;
        return;
      }

      const dt = Math.min(0.033, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      ctx.clearRect(0, 0, hostW, hostH);

      for (let i = arcFlashes.length - 1; i >= 0; i -= 1) {
        const f = arcFlashes[i];
        f.life += dt;
        const p = f.life / f.maxLife;
        if (p >= 1) {
          arcFlashes.splice(i, 1);
          continue;
        }
        const r = f.radius * (1 - p * 0.35);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (1 - p) * 0.65;
        ctx.drawImage(flashSprite, f.x - r, f.y - r, r * 2, r * 2);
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

          if (!sp.bounced && sp.y >= hostH - 4 && sp.vy > 0) {
            sp.y = hostH - 4;
            sp.vy = -sp.vy * 0.4;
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

      if (sparks.length === 0 && smokePuffs.length === 0 && arcFlashes.length === 0) {
        rafId = null;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId !== null || !isVisible) return;
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const handlePointerMove = (e) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      if (!isDesktop() || !isVisible) return;

      const rect = host.getBoundingClientRect();
      pointerInside = true;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      pointerX = e.clientX - rect.left;
      pointerY = e.clientY - rect.top;

      if (lastEmitX === null || lastEmitY === null) {
        lastEmitX = pointerX;
        lastEmitY = pointerY;
        return;
      }

      const dx = pointerX - lastEmitX;
      const dy = pointerY - lastEmitY;
      const dist = Math.hypot(dx, dy);
      if (dist < 14) return;

      const inv = 1 / dist;
      spawnWeldingBurst(pointerX, pointerY, dx * inv, dy * inv, Math.min(1.4, dist / 30));
      lastEmitX = pointerX;
      lastEmitY = pointerY;
    };

    const handleScroll = () => {
      if (!isDesktop() || !isVisible || !pointerInside) return;
      const now = performance.now();
      const currentScrollY = window.scrollY;
      const deltaY = currentScrollY - lastScrollY;
      lastScrollY = currentScrollY;

      if (Math.abs(deltaY) < 2 || now - lastScrollTime < 28) return;
      const rect = host.getBoundingClientRect();
      const localX = lastClientX - rect.left;
      const localY = lastClientY - rect.top;
      if (localY < 0 || localY > hostH) return;

      lastScrollTime = now;
      pointerX = localX;
      pointerY = localY;

      const scrollDirY = deltaY > 0 ? 1 : -1;
      spawnWeldingBurst(
        localX,
        localY,
        (Math.random() - 0.5) * 0.35,
        scrollDirY,
        Math.min(1.5, 0.7 + Math.abs(deltaY) / 48)
      );
    };

    const handlePointerLeave = () => {
      pointerInside = false;
      lastEmitX = null;
      lastEmitY = null;
    };

    const resizeObserver = new ResizeObserver(syncCanvasSize);
    resizeObserver.observe(host);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
        if (!isVisible) {
          sparks.length = 0;
          smokePuffs.length = 0;
          arcFlashes.length = 0;
          ctx.clearRect(0, 0, hostW, hostH);
          if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
          }
        }
      },
      { threshold: 0 }
    );
    intersectionObserver.observe(host);

    syncCanvasSize();
    host.addEventListener("pointermove", handlePointerMove, { passive: true });
    host.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      host.removeEventListener("pointermove", handlePointerMove);
      host.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("scroll", handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 hidden md:block"
    />
  );
}
