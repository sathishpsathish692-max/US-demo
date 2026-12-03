"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { LeadTrendChart, ConversionFunnelChart } from "@/components/Charts";
import { CardSkeleton, LeadStatusBadge, PriorityBadge } from "@/components/StatusBadges";
import { useToast } from "@/components/ToastProvider";
import { formatTime12h, formatUsd } from "@/lib/format-us";
import {
  Users,
  Sparkles,
  CalendarCheck,
  TrendingUp,
  DollarSign,
  ArrowRight,
  Repeat,
  Play,
  Bot,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Zap,
  Wind,
} from "lucide-react";

interface AnalyticsData {
  range: string;
  timezone: string;
  kpis: {
    totalLeads: number;
    newLeads: number;
    contactedLeads: number;
    qualifiedLeads: number;
    bookedLeads: number;
    closedLeads: number;
    recoveredLeads: number;
    unconvertedLeads: number;
    conversionRate: number;
    avgResponseSeconds: number;
    revenueRecoveredUsd: number;
    pipelineValueUsd: number;
    aiAssistedLeads: number;
    appointmentsScheduled: number;
    pendingFollowUps: number;
    followUpCompletionRate: number;
  };
  statusDistribution: { status: string; count: number }[];
  conversionFunnel: { stage: string; count: number; pct: number }[];
  aiInsights: {
    summary: string;
    items: {
      id: string;
      kind: string;
      title: string;
      description: string;
      leadId: string | null;
      actionLabel: string;
      href: string;
    }[];
  };
  leadsOverTime: { date: string; leads: number; converted: number; revenueUsd?: number }[];
  upcomingAppointments: {
    id: string;
    leadId: string;
    leadName: string;
    serviceType: string;
    appointmentDate: string;
    startTime: string;
    status: string;
    zipCode?: string | null;
  }[];
  recentLeads: {
    id: string;
    customerName: string;
    serviceRequested: string;
    status: string;
    priority: string;
    zipCode: string | null;
    leadSource: string;
    estimatedValueUsd?: number;
    updatedAt: string;
  }[];
  recentFollowUps: {
    id: string;
    leadName: string;
    followUpType: string;
    status: string;
    priority?: string;
    dueAt: string;
    channel: string;
  }[];
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { pushToast } = useToast();
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningFollowUpId, setRunningFollowUpId] = useState<string | null>(null);

  const loadDashboard = useCallback(() => {
    setError(null);
    fetch(`/api/analytics?range=${range}`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      })
      .then((d) => setData(d))
      .catch(() => setError("Failed to load live dashboard metrics."))
      .finally(() => setLoading(false));
  }, [range]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function runQuickFollowUp(followUpId?: string) {
    setRunningFollowUpId(followUpId || "all");
    try {
      const res = await fetch("/api/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "run_demo",
          followUpId: followUpId || null,
          simulateReply: true,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        const sent = (d.executed || []).filter((x: any) => x.outcome === "simulated_sent").length;
        pushToast({
          kind: "success",
          title: "Follow-up Simulation Executed",
          description: `${sent} simulated message(s) dispatched with customer replies logged.`,
        });
        loadDashboard();
      } else {
        pushToast({ kind: "error", title: "Execution Failed", description: d.error || "Unable to run." });
      }
    } finally {
      setRunningFollowUpId(null);
    }
  }

  if (loading) {
    return (
      <AppShell title="Operations Command" subtitle="Summit Air Solutions · Loading live telemetry...">
        <div className="space-y-6">
          <div className="h-36 saas-card animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-28 saas-card animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2"><CardSkeleton rows={4} /></div>
            <CardSkeleton rows={4} />
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell title="Operations Command">
        <div className="saas-card p-6 border-rose-500/40 bg-rose-500/10 text-rose-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{error || "Unable to load dashboard."}</span>
          </div>
          <button type="button" onClick={loadDashboard} className="saas-btn-secondary text-xs">
            Retry
          </button>
        </div>
      </AppShell>
    );
  }

  const { kpis } = data;

  return (
    <AppShell
      title="Operations Command"
      subtitle={`Summit Air Solutions · ${data.timezone} · Derived from live application database`}
      onDemoReset={loadDashboard}
      actions={
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          {[
            { id: "7d", label: "7D" },
            { id: "30d", label: "30D" },
            { id: "90d", label: "90D" },
            { id: "all", label: "All" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-metric font-medium transition-colors ${
                range === opt.id
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      }
    >
      {/* Welcome / Command Overview Hero */}
      <section className="saas-card relative overflow-hidden p-5 sm:p-6 mb-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-80 h-80 rounded-full bg-cyan-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-16 w-64 h-64 rounded-full bg-violet-500/10 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/25 text-[11px] font-medium text-cyan-300">
              <Wind className="w-3.5 h-3.5" />
              Greater Charlotte HVAC Dispatch · Sub-Minute AI Lead Recovery
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
              {getGreeting()}, Summit Air Dispatch
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {data.aiInsights.summary}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link href="/assistant" className="saas-btn-primary text-xs">
                <Bot className="w-4 h-4" /> Test AI Receptionist
              </Link>
              <button
                type="button"
                disabled={runningFollowUpId !== null || kpis.pendingFollowUps === 0}
                onClick={() => runQuickFollowUp()}
                className="saas-btn-secondary text-xs"
              >
                <Zap className="w-3.5 h-3.5 text-cyan-400" />
                {runningFollowUpId === "all"
                  ? "Running Queue..."
                  : `Execute Due Follow-ups (${kpis.pendingFollowUps})`}
              </button>
              <Link href="/leads" className="saas-btn-secondary text-xs">
                Inspect Lead Inbox <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Crisp Architectural HVAC Telemetry Schematic */}
          <div className="lg:col-span-4 hidden sm:block">
            <div className="rounded-xl border border-slate-700/60 bg-slate-950/65 p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                <span className="font-metric uppercase tracking-wider text-cyan-300">Zone Telemetry</span>
                <span className="font-metric text-emerald-400">Online · Demo</span>
              </div>
              <svg viewBox="0 0 280 96" className="w-full h-24" role="img" aria-label="HVAC zone coverage schematic">
                <defs>
                  <linearGradient id="hvacFlow" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.85" />
                  </linearGradient>
                </defs>
                <rect x="6" y="14" width="66" height="68" rx="10" fill="rgba(15,23,42,0.9)" stroke="rgba(34,211,238,0.35)" />
                <circle cx="39" cy="40" r="14" fill="none" stroke="#22d3ee" strokeWidth="1.5" strokeDasharray="4 3" />
                <circle cx="39" cy="40" r="5" fill="#22d3ee" fillOpacity="0.35" stroke="#22d3ee" />
                <text x="39" y="70" textAnchor="middle" className="fill-slate-300 text-[9px] font-metric">UNIT AI</text>

                <path d="M72 34 H134" stroke="url(#hvacFlow)" strokeWidth="2" strokeLinecap="round" />
                <path d="M72 62 H134" stroke="rgba(56,189,248,0.45)" strokeWidth="1.5" strokeDasharray="3 3" />

                <rect x="134" y="12" width="140" height="30" rx="8" fill="rgba(16,27,52,0.85)" stroke="rgba(148,163,184,0.22)" />
                <text x="144" y="30" className="fill-slate-200 text-[10px] font-metric">
                  {kpis.appointmentsScheduled} Slots Scheduled
                </text>

                <rect x="134" y="52" width="140" height="30" rx="8" fill="rgba(16,27,52,0.85)" stroke="rgba(139,92,246,0.28)" />
                <text x="144" y="70" className="fill-violet-200 text-[10px] font-metric">
                  {formatUsd(kpis.pipelineValueUsd)} Open Pipeline
                </text>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <KpiCard
          label="Total Leads"
          value={kpis.totalLeads}
          icon={Users}
          accent="cyan"
          sub={`${kpis.newLeads} New · ${kpis.contactedLeads} Contacted`}
        />
        <KpiCard
          label="Recovered Leads"
          value={kpis.recoveredLeads}
          icon={Sparkles}
          accent="violet"
          sub={`${kpis.aiAssistedLeads} AI-assisted · Qualified/Booked`}
        />
        <KpiCard
          label="Booked Appointments"
          value={kpis.appointmentsScheduled}
          icon={CalendarCheck}
          accent="emerald"
          sub={`${kpis.bookedLeads} Leads booked`}
        />
        <KpiCard
          label="Conversion Rate"
          value={`${kpis.conversionRate}%`}
          icon={TrendingUp}
          accent="sky"
          sub={`Avg ${kpis.avgResponseSeconds}s first response`}
        />
        <KpiCard
          label="Revenue Recovered"
          value={formatUsd(kpis.revenueRecoveredUsd)}
          icon={DollarSign}
          accent="emerald"
          sub={`Est. USD booked/closed (${formatUsd(kpis.pipelineValueUsd)} open)`}
        />
      </section>

      {/* Analytics + Funnel Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 saas-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Lead Acquisition &amp; Conversion Velocity
              </h2>
              <p className="text-xs text-slate-400">14-day captured leads, bookings, and estimated USD value</p>
            </div>
            <Link
              href="/analytics"
              className="text-xs font-medium text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
            >
              Deep Analytics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <LeadTrendChart data={data.leadsOverTime} />
        </div>

        <div className="saas-card p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display text-sm font-semibold text-white">Conversion Funnel</h2>
            <p className="text-xs text-slate-400 mt-0.5 mb-4">Stage progression across persisted leads</p>
            <ConversionFunnelChart stages={data.conversionFunnel} />
          </div>
          <div className="pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-3">
              <div className="text-slate-400">Follow-up Rate</div>
              <div className="font-metric text-lg font-bold text-white mt-0.5">
                {kpis.followUpCompletionRate}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-3">
              <div className="text-slate-400">Unconverted</div>
              <div className="font-metric text-lg font-bold text-amber-300 mt-0.5">
                {kpis.unconvertedLeads}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Insights Command Panel */}
      <section className="saas-card p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-violet-500/15 border border-violet-400/30 text-violet-300">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-white">AI Operational Insights</h2>
              <p className="text-xs text-slate-400">Live recommendations calculated from persisted demo records</p>
            </div>
          </div>
          <span className="text-[11px] font-metric text-slate-400">Range: {range.toUpperCase()}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {data.aiInsights.items.map((item) => {
            const Icon =
              item.kind === "missed_opportunity"
                ? ShieldAlert
                : item.kind === "followup"
                  ? Clock
                  : item.kind === "high_value"
                    ? DollarSign
                    : TrendingUp;
            const tone =
              item.kind === "missed_opportunity"
                ? "border-rose-500/30 bg-rose-500/5 text-rose-300"
                : item.kind === "high_value"
                  ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-300"
                  : item.kind === "followup"
                    ? "border-amber-500/30 bg-amber-500/5 text-amber-300"
                    : "border-cyan-500/30 bg-cyan-500/5 text-cyan-300";

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4 flex flex-col justify-between gap-3 hover:border-cyan-400/35 transition-colors"
              >
                <div className="space-y-2">
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${tone}`}>
                    <Icon className="w-3 h-3" />
                    {item.kind.replace("_", " ")}
                  </span>
                  <div className="text-xs font-semibold text-white leading-snug">{item.title}</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{item.description}</p>
                </div>
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
                >
                  {item.actionLabel} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Operational Queues Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Lead Activity */}
        <div className="saas-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-semibold text-white">Recent Lead Activity</h2>
            <Link href="/leads" className="text-xs font-medium text-cyan-300 hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-800/80">
            {data.recentLeads.map((l) => (
              <Link
                key={l.id}
                href={`/leads/${l.id}`}
                className="py-3 flex items-center justify-between gap-3 hover:bg-slate-800/40 -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-white truncate">{l.customerName}</span>
                    <PriorityBadge priority={l.priority} />
                  </div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">
                    {l.serviceRequested} · {l.zipCode || "Charlotte"} ·{" "}
                    <span className="font-metric text-slate-300">{formatUsd(l.estimatedValueUsd)}</span>
                  </div>
                </div>
                <LeadStatusBadge status={l.status} />
              </Link>
            ))}
          </div>
        </div>

        {/* Follow-up Queue */}
        <div className="saas-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                <Repeat className="w-4 h-4 text-cyan-400" /> Follow-up Queue
              </h2>
              <Link href="/followups" className="text-xs font-medium text-cyan-300 hover:underline">
                Manage
              </Link>
            </div>
            <div className="divide-y divide-slate-800/80">
              {data.recentFollowUps.map((f) => {
                const actionable = f.status === "Pending" || f.status === "Scheduled";
                return (
                  <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-white truncate">{f.leadName}</span>
                        {f.priority && <PriorityBadge priority={f.priority} />}
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {f.followUpType} · Due {new Date(f.dueAt).toLocaleDateString("en-US")}
                      </div>
                    </div>
                    {actionable ? (
                      <button
                        type="button"
                        disabled={runningFollowUpId !== null}
                        onClick={() => runQuickFollowUp(f.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 hover:bg-cyan-500/25 text-[11px] font-medium shrink-0"
                      >
                        <Play className="w-3 h-3" />
                        {runningFollowUpId === f.id ? "Running..." : "Run"}
                      </button>
                    ) : (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-800/80 text-slate-300 border border-slate-700 shrink-0">
                        {f.status}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Outreach is simulated locally; TCPA &amp; opt-out guards are enforced.</span>
          </div>
        </div>

        {/* Upcoming Appointments */}
        <div className="saas-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-semibold text-white">Upcoming Appointments</h2>
            <Link href="/calendar" className="text-xs font-medium text-cyan-300 hover:underline">
              Calendar
            </Link>
          </div>
          {data.upcomingAppointments.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No upcoming appointments scheduled.</p>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {data.upcomingAppointments.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/leads/${a.leadId}`}
                      className="text-sm font-medium text-white hover:text-cyan-300 truncate block"
                    >
                      {a.leadName}
                    </Link>
                    <div className="text-xs text-slate-400 truncate mt-0.5">{a.serviceType}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-metric text-xs font-semibold text-cyan-200">{a.appointmentDate}</div>
                    <div className="font-metric text-[11px] text-slate-400">
                      {formatTime12h(a.startTime)} ET
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: "cyan" | "violet" | "emerald" | "sky";
}) {
  const iconTone: Record<string, string> = {
    cyan: "text-cyan-300 bg-cyan-500/15 border-cyan-400/30",
    violet: "text-violet-300 bg-violet-500/15 border-violet-400/30",
    emerald: "text-emerald-300 bg-emerald-500/15 border-emerald-400/30",
    sky: "text-sky-300 bg-sky-500/15 border-sky-400/30",
  };

  return (
    <div className="saas-card saas-card-hover p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        <div className={`p-1.5 rounded-lg border ${iconTone[accent]}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="font-metric text-2xl sm:text-[26px] font-bold text-white tracking-tight">
        {value}
      </div>
      <div className="text-[11px] text-slate-400 mt-1.5 truncate">{sub}</div>
    </div>
  );
}
