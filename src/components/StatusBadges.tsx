"use client";

import React from "react";

export function LeadStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    New: "bg-cyan-500/15 text-cyan-300 border-cyan-400/30",
    Contacted: "bg-sky-500/15 text-sky-300 border-sky-400/30",
    Qualified: "bg-violet-500/15 text-violet-300 border-violet-400/30",
    "Appointment Booked": "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
    Closed: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
    Lost: "bg-slate-800/80 text-slate-400 border-slate-700/70",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
        styles[status] || "bg-slate-800/80 text-slate-300 border-slate-700"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const styles: Record<string, string> = {
    Urgent: "bg-rose-500/15 text-rose-300 border-rose-500/35",
    High: "bg-amber-500/15 text-amber-300 border-amber-500/35",
    Medium: "bg-sky-500/10 text-sky-300 border-sky-500/25",
    Low: "bg-slate-800/80 text-slate-400 border-slate-700",
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${
        styles[priority] || styles.Medium
      }`}
    >
      {priority}
    </span>
  );
}

export function DeliveryStatusBadge({ status }: { status: string }) {
  const s = status || "Simulated - Demo";
  const cls = s.includes("Blocked")
    ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
    : s.includes("Reply")
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
      : "bg-amber-500/12 text-amber-300 border-amber-500/30";

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}>
      {s}
    </span>
  );
}

export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="saas-card p-5 space-y-3 animate-pulse">
      <div className="h-4 w-40 rounded bg-slate-800/90" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 rounded-lg bg-slate-800/60" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-10 px-4 text-center flex flex-col items-center justify-center">
      <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-cyan-400 mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <div className="font-display text-sm font-semibold text-white">{title}</div>
      <p className="text-xs text-slate-400 max-w-sm mt-1 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
