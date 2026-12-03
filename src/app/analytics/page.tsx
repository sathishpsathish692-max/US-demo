"use client";

import React, { useCallback, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { ConversionFunnelChart, LeadTrendChart } from "@/components/Charts";
import { CardSkeleton } from "@/components/StatusBadges";
import { formatUsd } from "@/lib/format-us";
import { DollarSign, TrendingUp, Users, Clock, CalendarCheck, Award } from "lucide-react";

export default function AnalyticsPage() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(() => {
    setLoading(true);
    fetch(`/api/analytics?range=${range}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [range]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading || !data) {
    return (
      <AppShell title="Analytics & Revenue" subtitle="Loading live funnel and pipeline analytics...">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 saas-card animate-pulse" />
          ))}
        </div>
        <CardSkeleton rows={5} />
      </AppShell>
    );
  }

  const { kpis } = data;

  return (
    <AppShell
      title="Analytics & Revenue"
      subtitle="Lead acquisition attribution, funnel conversion, and USD pipeline recovery"
      onDemoReset={loadAnalytics}
      actions={
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          {[
            { id: "7d", label: "7 Days" },
            { id: "30d", label: "30 Days" },
            { id: "90d", label: "90 Days" },
            { id: "all", label: "All Time" },
          ].map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                range === r.id
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/35"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      }
    >
      {/* Executive Revenue & Efficiency Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <Stat label="Revenue Recovered" value={formatUsd(kpis.revenueRecoveredUsd)} sub="Est. USD booked/closed" icon={DollarSign} />
        <Stat label="Active Open Pipeline" value={formatUsd(kpis.pipelineValueUsd)} sub={`Avg ${formatUsd(kpis.avgDealValueUsd)} / lead`} icon={TrendingUp} />
        <Stat label="Total Captured" value={kpis.totalLeads} sub={`${kpis.aiAssistedLeads} AI-assisted`} icon={Users} />
        <Stat label="Conversion Rate" value={`${kpis.conversionRate}%`} sub={`${kpis.bookedLeads + kpis.closedLeads} booked/closed`} icon={Award} />
        <Stat label="Avg First Response" value={`${kpis.avgResponseSeconds}s`} sub={`${kpis.followUpCompletionRate}% follow-up rate`} icon={Clock} />
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 saas-card p-5">
          <h2 className="font-display text-sm font-semibold text-white mb-1">Lead &amp; Revenue Trend</h2>
          <p className="text-xs text-slate-400 mb-4">Hover points for daily captures, bookings, and estimated USD</p>
          <LeadTrendChart data={data.leadsOverTime || []} />
        </div>

        <div className="saas-card p-5">
          <h2 className="font-display text-sm font-semibold text-white mb-1">Conversion Funnel</h2>
          <p className="text-xs text-slate-400 mb-4">Lead progression across selected period</p>
          <ConversionFunnelChart stages={data.conversionFunnel || []} />
        </div>
      </div>

      {/* Attribution & Outcomes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="saas-card p-5">
          <h2 className="font-display text-sm font-semibold text-white mb-4">Lead Source Attribution</h2>
          <div className="space-y-3.5">
            {(data.sourceBreakdown || []).map((s: any) => {
              const pct = kpis.totalLeads > 0 ? Math.round((s.count / kpis.totalLeads) * 100) : 0;
              return (
                <div key={s.source} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-white">{s.source}</span>
                    <span className="font-metric text-slate-400">
                      <strong className="text-slate-200">{s.count}</strong> leads ({pct}%) ·{" "}
                      <span className="text-cyan-300">{s.converted} booked</span> ·{" "}
                      <span className="text-emerald-300">{formatUsd(s.revenueUsd)}</span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-900 border border-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-violet-400 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="saas-card p-5">
          <h2 className="font-display text-sm font-semibold text-white mb-4 flex items-center gap-1.5">
            <CalendarCheck className="w-4 h-4 text-cyan-400" /> Operational Outcomes Summary
          </h2>
          <div className="grid grid-cols-2 gap-3.5 text-sm">
            <OutcomeTile label="Bookings Scheduled" value={kpis.appointmentsScheduled} />
            <OutcomeTile label="Appts Completed" value={kpis.appointmentsCompleted} />
            <OutcomeTile label="Recovered / Qualified" value={kpis.recoveredLeads} />
            <OutcomeTile label="Completed Follow-ups" value={kpis.completedFollowUps} />
            <OutcomeTile label="Pending Follow-ups" value={kpis.pendingFollowUps} tone="amber" />
            <OutcomeTile label="Lost Leads" value={kpis.lostLeads} tone="muted" />
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Stat({
  label,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="saas-card saas-card-hover p-4">
      <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
        <span>{label}</span>
        <Icon className="w-4 h-4 text-cyan-400" />
      </div>
      <div className="font-metric text-2xl font-bold text-white">{value}</div>
      <div className="text-[11px] text-slate-400 mt-1">{sub}</div>
    </div>
  );
}

function OutcomeTile({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "amber" | "muted";
}) {
  const valTone =
    tone === "amber" ? "text-amber-300" : tone === "muted" ? "text-slate-400" : "text-white";
  return (
    <div className="p-3.5 rounded-xl bg-slate-950/65 border border-slate-800/80">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`font-metric text-xl font-bold mt-1 ${valTone}`}>{value}</div>
    </div>
  );
}
