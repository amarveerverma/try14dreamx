"use client";

import * as React from "react";

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  size: number;
  color: string;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
}

const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, [role="tab"], [role="button"], .motion-card, .motion-card-dark, .tactile';

export function CursorEffects() {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const auraRef = React.useRef<HTMLDivElement | null>(null);
  const haloRef = React.useRef<HTMLDivElement | null>(null);
  const dotRef = React.useRef<HTMLDivElement | null>(null);

  const [isFinePointer, setIsFinePointer] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const rmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

    const syncPreferences = () => {
      setReducedMotion(rmQuery.matches);
      setIsFinePointer(fineQuery.matches);
    };
    syncPreferences();

    rmQuery.addEventListener("change", syncPreferences);
    fineQuery.addEventListener("change", syncPreferences);
    return () => {
      rmQuery.removeEventListener("change", syncPreferences);
      fineQuery.removeEventListener("change", syncPreferences);
    };
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined" || reducedMotion) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d") || null;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    // State outside React renders for consistent 60fps performance
    const target = { x: width * 0.5, y: height * 0.35 };
    const prev = { x: target.x, y: target.y };
    const aura = { x: target.x, y: target.y };
    const halo = { x: target.x, y: target.y, size: 34 };

    let visible = false;
    let isHovering = false;
    let isPressed = false;
    let lastSparkTime = 0;

    const sparks: Spark[] = [];
    const ripples: Ripple[] = [];

    const spawnBurst = (x: number, y: number, count: number, ringRadius: number) => {
      ripples.push({
        x,
        y,
        radius: 6,
        maxRadius: ringRadius,
        life: 1,
      });
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = 1.2 + Math.random() * 2.4;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 0.85,
          size: 1.5 + Math.random() * 2,
          color: Math.random() < 0.65 ? "236, 72, 153" : "168, 85, 247",
        });
      }
      if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isFinePointer || e.pointerType === "touch") return;
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible) {
        visible = true;
        aura.x = target.x;
        aura.y = target.y;
        halo.x = target.x;
        halo.y = target.y;
      }

      const el = e.target as Element | null;
      isHovering = Boolean(el && typeof el.closest === "function" && el.closest(INTERACTIVE_SELECTOR));

      const dx = target.x - prev.x;
      const dy = target.y - prev.y;
      const speed = Math.hypot(dx, dy);
      prev.x = target.x;
      prev.y = target.y;

      const now = performance.now();
      if (speed > 14 && now - lastSparkTime > 24) {
        lastSparkTime = now;
        sparks.push({
          x: target.x + (Math.random() - 0.5) * 6,
          y: target.y + (Math.random() - 0.5) * 6,
          vx: -dx * 0.08 + (Math.random() - 0.5) * 0.9,
          vy: -dy * 0.08 + (Math.random() - 0.5) * 0.9,
          alpha: 0.72,
          size: 1.6 + Math.random() * 1.6,
          color: Math.random() < 0.65 ? "236, 72, 153" : "168, 85, 247",
        });
        if (sparks.length > 90) sparks.shift();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isPressed = true;
      spawnBurst(e.clientX, e.clientY, e.pointerType === "touch" ? 7 : 8, 44);
    };

    const onPointerUp = () => {
      isPressed = false;
    };

    const onPointerLeave = () => {
      visible = false;
      isHovering = false;
      isPressed = false;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);

    const tick = () => {
      if (isFinePointer) {
        aura.x += (target.x - aura.x) * 0.11;
        aura.y += (target.y - aura.y) * 0.11;
        halo.x += (target.x - halo.x) * 0.22;
        halo.y += (target.y - halo.y) * 0.22;

        const targetSize = isPressed ? 26 : isHovering ? 52 : 34;
        halo.size += (targetSize - halo.size) * 0.24;

        if (auraRef.current) {
          auraRef.current.style.opacity = visible ? "1" : "0";
          auraRef.current.style.transform = `translate3d(${aura.x - 260}px, ${aura.y - 260}px, 0)`;
        }

        if (haloRef.current) {
          const half = halo.size / 2;
          haloRef.current.style.opacity = visible ? "1" : "0";
          haloRef.current.style.width = `${halo.size}px`;
          haloRef.current.style.height = `${halo.size}px`;
          haloRef.current.style.transform = `translate3d(${halo.x - half}px, ${halo.y - half}px, 0)`;
          haloRef.current.classList.toggle("is-hovering", isHovering && !isPressed);
          haloRef.current.classList.toggle("is-pressed", isPressed);
          haloRef.current.style.borderColor = isPressed
            ? "rgba(219, 39, 119, 0.95)"
            : isHovering
            ? "rgba(168, 85, 247, 0.82)"
            : "rgba(236, 72, 153, 0.58)";
          haloRef.current.style.backgroundColor = isPressed
            ? "rgba(236, 72, 153, 0.22)"
            : isHovering
            ? "rgba(236, 72, 153, 0.12)"
            : "rgba(236, 72, 153, 0.06)";
        }

        if (dotRef.current) {
          dotRef.current.style.opacity = visible ? "1" : "0";
          dotRef.current.style.transform = `translate3d(${target.x - 3.5}px, ${target.y - 3.5}px, 0) scale(${
            isPressed ? 0.75 : isHovering ? 1.2 : 1
          })`;
        }
      }

      if (ctx) {
        ctx.clearRect(0, 0, width, height);

        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.radius += (rp.maxRadius - rp.radius) * 0.16;
          rp.life -= 0.055;
          if (rp.life <= 0.02) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(236, 72, 153, ${(rp.life * 0.45).toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vx *= 0.94;
          sp.vy *= 0.94;
          sp.alpha -= 0.032;
          if (sp.alpha <= 0.02) {
            sparks.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${sp.color}, ${sp.alpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("mouseleave", onPointerLeave);
    };
  }, [isFinePointer, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[9990] overflow-hidden"
    >
      {/* Full-viewport micro-spark & tap ripple canvas */}
      <canvas id="cursorCanvas" ref={canvasRef} className="fixed inset-0 pointer-events-none" />

      {/* Fine-pointer-only ambient aura, halo ring & center micro-dot */}
      {isFinePointer && (
        <>
          <div
            id="cursorAura"
            ref={auraRef}
            className="fixed top-0 left-0 w-[520px] h-[520px] rounded-full opacity-0 transition-opacity duration-300 pointer-events-none"
            style={{
              background:
                "radial-gradient(circle, rgba(236, 72, 153, 0.13) 0%, rgba(168, 85, 247, 0.07) 38%, rgba(236, 72, 153, 0) 70%)",
              willChange: "transform, opacity",
            }}
          />
          <div
            id="cursorHalo"
            ref={haloRef}
            className="fixed top-0 left-0 rounded-full opacity-0 pointer-events-none"
            style={{
              width: "34px",
              height: "34px",
              border: "1.5px solid rgba(236, 72, 153, 0.58)",
              background: "rgba(236, 72, 153, 0.06)",
              transition: "opacity 200ms ease, border-color 180ms ease, background-color 180ms ease",
              willChange: "transform, width, height, opacity",
            }}
          />
          <div
            id="cursorDot"
            ref={dotRef}
            className="fixed top-0 left-0 w-[7px] h-[7px] rounded-full opacity-0 pointer-events-none"
            style={{
              background: "linear-gradient(135deg, #EC4899, #A855F7)",
              boxShadow: "0 0 10px rgba(236, 72, 153, 0.65)",
              transition: "opacity 180ms ease",
              willChange: "transform, opacity",
            }}
          />
        </>
      )}
    </div>
  );
}
