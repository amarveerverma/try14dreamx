"use client";

import * as React from "react";
import { Pause, Play, Zap } from "lucide-react";

export function AdminTelemetryWave({
  onSimulateWebhook,
}: {
  onSimulateWebhook?: () => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = React.useState(false);
  const [spike, setSpike] = React.useState(0);
  const [lastWebhookStatus, setLastWebhookStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let phase = 0;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = Math.max(76, Math.round(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const mid = h / 2;
      const ampBoost = 1 + spike * 0.9;

      const drawWave = (color: string, freq: number, speed: number, amp: number, lineWidth: number) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        for (let x = 0; x <= w; x += 4) {
          const t = (x / w) * Math.PI * 2 * freq + phase * speed;
          const env = Math.sin((x / w) * Math.PI);
          const y = mid + Math.sin(t) * amp * env * ampBoost;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };

      drawWave("rgba(168, 85, 247, 0.72)", 3.2, 0.9, 18, 2);
      drawWave("#EC4899", 2.4, 1.35, 22, 2.5);

      if (!paused && !prefersReduced) {
        phase += 0.045;
        rafId = window.requestAnimationFrame(render);
      }
    };

    render();
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, spike]);

  const triggerWebhook = () => {
    setSpike(1);
    window.setTimeout(() => setSpike(0), 900);
    setLastWebhookStatus(`wh_${Math.random().toString(36).slice(2, 8)} · 200 OK · 34ms`);
    onSimulateWebhook?.();
  };

  return (
    <div className="rounded-2xl bg-[#1E1B2E] p-5 text-white shadow-lg border border-[#312B4A] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3B223C] px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#F472B6] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#EC4899] animate-pulse" />
            Live Telemetry
          </span>
          <h2 className="text-sm sm:text-base font-bold text-white">
            Backend API &amp; Webhook Pulse
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={triggerWebhook}
            className="tactile inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#A855F7] px-3.5 py-1.5 text-xs font-bold text-white shadow-pink-glow cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5" />
            Simulate Webhook
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="tactile inline-flex items-center gap-1.5 rounded-xl border border-[#473E66] bg-[#2B273E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#36304E] cursor-pointer"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? "Resume" : "Pause"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-[#9488A6]">
        <span>SUPABASE RLS · NEXT.JS SERVER ACTIONS · WEBHOOK IDEMPOTENCY</span>
        {lastWebhookStatus && (
          <span className="text-emerald-400 font-semibold">
            Idempotency Lock Passed ({lastWebhookStatus})
          </span>
        )}
      </div>

      <div className="h-24 w-full rounded-xl bg-[#151322] border border-[#2C2740] overflow-hidden">
        <canvas ref={canvasRef} className="h-full w-full block" />
      </div>
    </div>
  );
}
