"use client";

import * as React from "react";

interface VelocityDay {
  day: string;
  gmvInr: number;
  sessions: number;
}

const DEFAULT_DAYS: VelocityDay[] = [
  { day: "Thu", gmvInr: 12400, sessions: 14 },
  { day: "Fri", gmvInr: 17900, sessions: 20 },
  { day: "Sat", gmvInr: 23500, sessions: 28 },
  { day: "Sun", gmvInr: 19800, sessions: 24 },
  { day: "Mon", gmvInr: 26400, sessions: 31 },
  { day: "Tue", gmvInr: 29100, sessions: 35 },
  { day: "Today", gmvInr: 34200, sessions: 41 },
];

export function AdminVelocityChart({
  days = DEFAULT_DAYS,
  slaRate = "94.2%",
}: {
  days?: VelocityDay[];
  slaRate?: string;
}) {
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);
  const activeDay = hoverIdx !== null ? days[hoverIdx] : days[days.length - 1];

  const maxGmv = Math.max(...days.map((d) => d.gmvInr), 10000);
  const w = 620;
  const h = 230;
  const padX = 28;
  const padY = 24;
  const chartW = w - padX * 2;
  const chartH = h - padY * 2;

  const pointsGmv = days.map((d, i) => ({
    x: padX + (i / Math.max(1, days.length - 1)) * chartW,
    y: padY + chartH - (d.gmvInr / maxGmv) * chartH,
  }));

  const pointsSessions = days.map((d, i) => ({
    x: padX + (i / Math.max(1, days.length - 1)) * chartW,
    y: padY + chartH - ((d.sessions * 500) / maxGmv) * chartH,
  }));

  const toPath = (pts: Array<{ x: number; y: number }>) =>
    pts
      .map((p, i) => {
        if (i === 0) return `M ${p.x} ${p.y}`;
        const prev = pts[i - 1];
        const cx = (prev.x + p.x) / 2;
        return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
      })
      .join(" ");

  const gmvPath = toPath(pointsGmv);
  const areaPath = `${gmvPath} L ${pointsGmv[pointsGmv.length - 1].x} ${h - padY} L ${pointsGmv[0].x} ${h - padY} Z`;
  const sessPath = toPath(pointsSessions);

  return (
    <div className="motion-card rounded-2xl bg-white border border-[#F5DCE8] p-5 flex flex-col justify-between space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[#1E1B2E]">
            7-Day Marketplace Velocity (INR &amp; Sessions)
          </h3>
          <p className="text-xs text-[#9488A6]">
            Live pilot booking &amp; revenue telemetry in Asia-Kolkata (IST)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#FCE7F3] border border-[#FBCFE8] px-3 py-1 text-[11px] font-bold text-[#DB2777] font-mono">
            {slaRate} 48h SLA
          </span>
        </div>
      </div>

      <div className="relative w-full h-56">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="roseVelGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EC4899" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#EC4899" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0.2, 0.45, 0.7, 0.95].map((ratio, idx) => (
            <line
              key={idx}
              x1={padX}
              x2={w - padX}
              y1={padY + chartH * ratio}
              y2={padY + chartH * ratio}
              stroke="#F5DCE8"
              strokeDasharray="4 4"
            />
          ))}

          <path d={areaPath} fill="url(#roseVelGrad)" />
          <path d={gmvPath} fill="none" stroke="#EC4899" strokeWidth="3" strokeLinecap="round" />
          <path
            d={sessPath}
            fill="none"
            stroke="#A855F7"
            strokeWidth="2.5"
            strokeDasharray="6 5"
            strokeLinecap="round"
          />

          {pointsGmv.map((p, idx) => (
            <g
              key={idx}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={hoverIdx === idx ? 7 : 5}
                fill="#FFFFFF"
                stroke="#EC4899"
                strokeWidth="2.5"
              />
            </g>
          ))}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F5DCE8] text-[11px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F7] border border-[#FBCFE8] px-2.5 py-1 font-semibold text-[#DB2777]">
            ■ GMV (₹)
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF5FF] border border-[#E9D5FF] px-2.5 py-1 font-semibold text-[#9333EA]">
            -- Completed Sessions × ₹500
          </span>
        </div>
        <span className="font-mono text-[#5B536E]">
          {activeDay.day}: <strong className="text-[#1E1B2E]">₹{activeDay.gmvInr.toLocaleString("en-IN")}</strong> ·{" "}
          {activeDay.sessions} sessions
        </span>
      </div>
    </div>
  );
}
