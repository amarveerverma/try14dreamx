"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, Pause, Play, Sparkles } from "lucide-react";
import { AnimatedNumber, MotionCard, TactileButton } from "@/components/ui/motion";

const PULSE_EVENTS = [
  {
    id: "ev-1",
    ref: "REQ-92AF",
    text: "S06 Technical Mock claimed by Google L5 Mentor",
    amount: "₹999",
    time: "Just now · IST",
  },
  {
    id: "ev-2",
    ref: "DX-88C1",
    text: "S01 Resume X-Ray 48h Rubric delivered (+14 Readiness)",
    amount: "₹499",
    time: "2m ago · IST",
  },
  {
    id: "ev-3",
    ref: "REQ-47BD",
    text: "Same-day System Design session locked via Razorpay Escrow",
    amount: "₹1,299",
    time: "4m ago · IST",
  },
  {
    id: "ev-4",
    ref: "DX-51E9",
    text: "S04 LinkedIn Inbound Audit completed by Flipkart Staff PM",
    amount: "₹299",
    time: "7m ago · IST",
  },
];

export function LivePulseSection() {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = React.useState(false);
  const [matchCount, setMatchCount] = React.useState(1428);
  const [eventIdx, setEventIdx] = React.useState(0);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Dual-layer Canvas waveform signal
  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let animId = 0;
    let phase = 0;

    const renderWave = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 640;
      const h = 150;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Grid baseline
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // Primary Indigo Signal Wave
      ctx.beginPath();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "rgba(99, 102, 241, 0.9)";
      for (let x = 0; x <= w; x += 4) {
        const env = Math.sin((x / w) * Math.PI);
        const y =
          h / 2 +
          Math.sin(x * 0.025 + phase) * 26 * env +
          Math.sin(x * 0.06 - phase * 1.4) * 10 * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Secondary Accent Violet Wave
      ctx.beginPath();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "rgba(139, 92, 246, 0.72)";
      for (let x = 0; x <= w; x += 4) {
        const env = Math.sin((x / w) * Math.PI);
        const y =
          h / 2 +
          Math.cos(x * 0.02 - phase * 0.9) * 22 * env +
          Math.sin(x * 0.048 + phase) * 8 * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (!paused && !reducedMotion) {
        phase += 0.045;
        animId = window.requestAnimationFrame(renderWave);
      }
    };

    renderWave();
    window.addEventListener("resize", renderWave);
    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", renderWave);
    };
  }, [paused, reducedMotion]);

  // Sliding match feed ticker
  React.useEffect(() => {
    if (paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setEventIdx((i) => (i + 1) % PULSE_EVENTS.length);
      setMatchCount((c) => c + 1);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion]);

  const orderedEvents = React.useMemo(() => {
    return Array.from({ length: 3 }, (_, offset) => {
      return PULSE_EVENTS[(eventIdx + offset) % PULSE_EVENTS.length];
    });
  }, [eventIdx]);

  return (
    <section id="live-pulse" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-10 bg-[#0F172A] text-white">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-mono font-bold text-indigo-300">
              <Activity className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Live Mentorship Pulse</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Real-time IST matching signal.
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
                Verified Matches Logged
              </div>
              <div className="font-mono text-2xl font-extrabold text-white">
                <AnimatedNumber value={matchCount} suffix="+" />
              </div>
            </div>

            <TactileButton
              variant="secondary"
              size="sm"
              onClick={() => setPaused((p) => !p)}
              className="!bg-slate-800 !border-slate-700 !text-white hover:!bg-slate-700"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{paused ? "Resume" : "Pause"}</span>
            </TactileButton>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Dual-Layer Waveform Monitor */}
          <MotionCard
            variant="dark"
            className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 flex flex-col justify-between space-y-4"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-indigo-300 font-semibold">
                WAVE_DISPATCH_TELEMETRY · IST
              </span>
              <span className="font-mono text-emerald-400">
                {paused ? "PAUSED" : "LIVE 60FPS"}
              </span>
            </div>
            <div className="w-full overflow-hidden rounded-xl bg-slate-950/70 border border-slate-800/90 p-2">
              <canvas ref={canvasRef} className="w-full h-[150px] block" />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Indigo: Smart Match Velocity</span>
              <span>Violet: Escrow Settlement Signal</span>
            </div>
          </MotionCard>

          {/* Pop-In Sliding Match Feed */}
          <div className="lg:col-span-6 space-y-2.5 flex flex-col justify-center">
            <AnimatePresence mode="popLayout">
              {orderedEvents.map((ev, idx) => (
                <motion.div
                  key={`${ev.id}-${eventIdx + idx}`}
                  layout
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.98 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-indigo-300">
                          {ev.ref}
                        </span>
                        <span className="text-[11px] text-slate-400">{ev.time}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-white truncate">
                        {ev.text}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-extrabold text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-lg shrink-0">
                    {ev.amount}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
