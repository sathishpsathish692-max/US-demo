"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";

export default function AnalyticsPage() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/analytics?range=${range}`)
      .then((r) => r.json())
      .then((d) => setData(d));
  }, [range]);

  if (!data) {
    return (
      <AppShell title="Analytics">
        <div className="p-6 bg-white rounded-xl border border-slate-200 text-sm text-slate-500">Loading analytics...</div>
      </AppShell>
    );
  }

  const { kpis } = data;

  return (
    <AppShell title="Analytics" subtitle="Lead recovery, source attribution, and conversion performance">
      <div className="flex justify-end gap-2 mb-5">
        {[
          { id: "7d", label: "Last 7 Days" },
          { id: "30d", label: "Last 30 Days" },
          { id: "90d", label: "Last 90 Days" },
          { id: "all", label: "All Time" },
        ].map((r) => (
          <button
            key={r.id}
            onClick={() => setRange(r.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              range === r.id ? "bg-navy-900 text-white border-navy-900" : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat label="Total Leads" value={kpis.totalLeads} />
        <Stat label="Conversion Rate" value={`${kpis.conversionRate}%`} />
        <Stat label="Follow-up Completion" value={`${kpis.followUpCompletionRate}%`} />
        <Stat label="Avg First Response" value={`${kpis.avgResponseSeconds}s`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Lead Source Breakdown</h2>
          <div className="space-y-3">
            {(data.sourceBreakdown || []).map((s: any) => {
              const pct = kpis.totalLeads > 0 ? Math.round((s.count / kpis.totalLeads) * 100) : 0;
              return (
                <div key={s.source}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{s.source}</span>
                    <span className="text-slate-500">{s.count} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-sky-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Outcomes Summary</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="p-3 rounded-lg bg-slate-50"><div className="text-xs text-slate-500">Bookings Scheduled</div><div className="text-xl font-bold">{kpis.appointmentsScheduled}</div></div>
            <div className="p-3 rounded-lg bg-slate-50"><div className="text-xs text-slate-500">Appts Completed</div><div className="text-xl font-bold">{kpis.appointmentsCompleted}</div></div>
            <div className="p-3 rounded-lg bg-slate-50"><div className="text-xs text-slate-500">Lost Leads</div><div className="text-xl font-bold">{kpis.lostLeads}</div></div>
            <div className="p-3 rounded-lg bg-slate-50"><div className="text-xs text-slate-500">Completed Follow-ups</div><div className="text-xl font-bold">{kpis.completedFollowUps}</div></div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-2xl font-bold text-slate-900 mt-1">{value}</div>
    </div>
  );
}
