"use client";

import React, { useState } from "react";
import { formatUsd } from "@/lib/format-us";

export interface TrendPoint {
  date: string;
  leads: number;
  converted: number;
  revenueUsd?: number;
}

export function LeadTrendChart({ data }: { data: TrendPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const items = data.length > 0 ? data : [{ date: new Date().toISOString().slice(0, 10), leads: 0, converted: 0, revenueUsd: 0 }];
  const maxVal = Math.max(2, ...items.map((d) => d.leads));

  const w = 680;
  const h = 210;
  const padL = 28;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const stepX = items.length > 1 ? innerW / (items.length - 1) : innerW;

  const getX = (i: number) => (items.length === 1 ? padL + innerW / 2 : padL + i * stepX);
  const getY = (val: number) => padT + innerH - (val / maxVal) * innerH;

  const linePath = items
    .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(d.leads).toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${getX(items.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const convPath = items
    .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(d.converted).toFixed(1)}`)
    .join(" ");

  const activePoint = hoverIdx !== null ? items[hoverIdx] : items[items.length - 1];

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Captured Leads
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-400" /> Converted / Booked
          </span>
        </div>
        {activePoint && (
          <div className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700/70 text-[11px] text-slate-200 font-metric flex items-center gap-2.5">
            <span className="text-slate-400">{activePoint.date}</span>
            <span className="text-cyan-300 font-semibold">{activePoint.leads} leads</span>
            <span className="text-violet-300 font-semibold">{activePoint.converted} booked</span>
            {typeof activePoint.revenueUsd === "number" && activePoint.revenueUsd > 0 && (
              <span className="text-emerald-300 font-semibold">{formatUsd(activePoint.revenueUsd)}</span>
            )}
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-52 overflow-visible select-none"
        role="img"
        aria-label="14-day Lead Acquisition and Conversion Trend Chart"
      >
        <defs>
          <linearGradient id="cyanAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const yPos = padT + innerH * (1 - frac);
          const tickVal = Math.round(maxVal * frac);
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={yPos}
                x2={w - padR}
                y2={yPos}
                stroke="rgba(148,163,184,0.12)"
                strokeDasharray="3 4"
              />
              <text
                x={padL - 8}
                y={yPos + 3}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-metric"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {/* Area + Lines */}
        <path d={areaPath} fill="url(#cyanAreaFill)" />
        <path d={linePath} fill="none" stroke="#22d3ee" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        <path d={convPath} fill="none" stroke="#a78bfa" strokeWidth="2" strokeDasharray="5 3" strokeLinecap="round" />

        {/* Data points & hit zones */}
        {items.map((d, i) => {
          const x = getX(i);
          const yLead = getY(d.leads);
          const yConv = getY(d.converted);
          const isHovered = hoverIdx === i;
          return (
            <g
              key={d.date}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              {isHovered && (
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + innerH}
                  stroke="rgba(34,211,238,0.35)"
                  strokeWidth="1"
                />
              )}
              <circle
                cx={x}
                cy={yLead}
                r={isHovered ? 4.5 : d.leads > 0 ? 3 : 2}
                fill="#070d1b"
                stroke="#22d3ee"
                strokeWidth="2"
              />
              {d.converted > 0 && (
                <circle
                  cx={x}
                  cy={yConv}
                  r={isHovered ? 4 : 2.5}
                  fill="#070d1b"
                  stroke="#a78bfa"
                  strokeWidth="2"
                />
              )}
              {(i % 2 === 0 || i === items.length - 1) && (
                <text
                  x={x}
                  y={h - 6}
                  textAnchor="middle"
                  className={`text-[10px] font-metric ${isHovered ? "fill-cyan-300" : "fill-slate-500"}`}
                >
                  {d.date.slice(5)}
                </text>
              )}
              <rect
                x={x - Math.max(12, stepX / 2)}
                y={padT}
                width={Math.max(24, stepX)}
                height={innerH + 18}
                fill="transparent"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ConversionFunnelChart({
  stages,
}: {
  stages: { stage: string; count: number; pct: number }[];
}) {
  const colors = [
    "from-cyan-500 to-sky-500",
    "from-sky-500 to-indigo-500",
    "from-indigo-500 to-violet-500",
    "from-emerald-400 to-cyan-400",
  ];
  return (
    <div className="space-y-3">
      {stages.map((st, idx) => (
        <div key={st.stage} className="group">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-200">{st.stage}</span>
            <span className="font-metric text-slate-400">
              <strong className="text-white">{st.count}</strong> ({st.pct}%)
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-900/90 border border-slate-800/80 overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${colors[idx % colors.length]} transition-all duration-500`}
              style={{ width: `${Math.max(st.count > 0 ? 6 : 0, st.pct)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
