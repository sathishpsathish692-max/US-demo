"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { formatTime12h } from "@/lib/format-us";
import {
  Users,
  CheckCircle2,
  CalendarCheck,
  Clock,
  AlertCircle,
  TrendingUp,
  ArrowRight,
  Repeat,
} from "lucide-react";

interface AnalyticsData {
  timezone: string;
  kpis: {
    totalLeads: number;
    newLeads: number;
    contactedLeads: number;
    qualifiedLeads: number;
    bookedLeads: number;
    unconvertedLeads: number;
    pendingFollowUps: number;
    conversionRate: number;
    avgResponseSeconds: number;
    appointmentsScheduled: number;
  };
  statusDistribution: { status: string; count: number }[];
  leadsOverTime: { date: string; leads: number; converted: number }[];
  upcomingAppointments: {
    id: string;
    leadName: string;
    serviceType: string;
    appointmentDate: string;
    startTime: string;
    status: string;
  }[];
  recentLeads: {
    id: string;
    customerName: string;
    serviceRequested: string;
    status: string;
    priority: string;
    zipCode: string | null;
    leadSource: string;
  }[];
  recentFollowUps: {
    id: string;
    leadName: string;
    followUpType: string;
    status: string;
    dueAt: string;
  }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/analytics?range=30d")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setError("Failed to load dashboard metrics."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppShell title="Operations Dashboard" subtitle="Summit Air Solutions · Live Demo Metrics">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 animate-pulse">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-white rounded-xl border border-slate-200" />
          ))}
        </div>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell title="Operations Dashboard">
        <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-800 text-sm">
          {error || "Unable to load dashboard."}
        </div>
      </AppShell>
    );
  }

  const { kpis } = data;
  const maxDayLeads = Math.max(1, ...data.leadsOverTime.map((d) => d.leads));

  return (
    <AppShell
      title="Operations Dashboard"
      subtitle={`Summit Air Solutions · ${data.timezone} · Derived from live application database`}
    >
      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <KpiCard label="Total Leads" value={kpis.totalLeads} icon={Users} sub={`${kpis.newLeads} New · ${kpis.contactedLeads} Contacted`} />
        <KpiCard label="Qualified Leads" value={kpis.qualifiedLeads} icon={CheckCircle2} sub={`${kpis.unconvertedLeads} Unconverted`} />
        <KpiCard label="Booked Appts" value={kpis.appointmentsScheduled} icon={CalendarCheck} sub={`${kpis.bookedLeads} Leads booked`} />
        <KpiCard label="Conversion Rate" value={`${kpis.conversionRate}%`} icon={TrendingUp} sub="Booked + Closed / Total" />
        <KpiCard label="Avg Response" value={`${kpis.avgResponseSeconds}s`} icon={Clock} sub={`${kpis.pendingFollowUps} Pending follow-ups`} />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Leads & Conversions (Last 14 Days)</h2>
              <p className="text-xs text-slate-500">Captured vs. booked/closed leads per day</p>
            </div>
            <Link href="/analytics" className="text-xs font-medium text-sky-600 hover:text-sky-700 inline-flex items-center gap-1">
              Full Analytics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex items-end gap-2 h-44 pt-4">
            {data.leadsOverTime.map((d) => (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div className="w-full flex flex-col justify-end items-center gap-0.5 h-32">
                  <div
                    className="w-full max-w-[22px] bg-sky-600 rounded-t"
                    style={{ height: `${Math.round((d.leads / maxDayLeads) * 100)}%`, minHeight: d.leads > 0 ? "6px" : "2px" }}
                    title={`${d.date}: ${d.leads} leads, ${d.converted} converted`}
                  />
                </div>
                <span className="text-[10px] text-slate-400">{d.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">Lead Status Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Live pipeline breakdown</p>
          <div className="space-y-3">
            {data.statusDistribution.map((s) => {
              const pct = kpis.totalLeads > 0 ? Math.round((s.count / kpis.totalLeads) * 100) : 0;
              return (
                <div key={s.status}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{s.status}</span>
                    <span className="text-slate-500">{s.count} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-navy-800 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Operational Lists Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Recent Leads</h2>
            <Link href="/leads" className="text-xs font-medium text-sky-600 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentLeads.map((l) => (
              <Link key={l.id} href={`/leads/${l.id}`} className="py-2.5 flex items-center justify-between hover:bg-slate-50 -mx-2 px-2 rounded-lg">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{l.customerName}</div>
                  <div className="text-xs text-slate-500 truncate">{l.serviceRequested} · {l.zipCode || "No ZIP"}</div>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium shrink-0">
                  {l.status}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Appointments</h2>
            <Link href="/calendar" className="text-xs font-medium text-sky-600 hover:underline">Calendar</Link>
          </div>
          {data.upcomingAppointments.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No upcoming appointments scheduled.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.upcomingAppointments.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{a.leadName}</div>
                    <div className="text-xs text-slate-500 truncate">{a.serviceType}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-semibold text-slate-800">{a.appointmentDate}</div>
                    <div className="text-[11px] text-slate-500">{formatTime12h(a.startTime)} ET</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Repeat className="w-4 h-4 text-sky-600" /> Follow-up Activity
            </h2>
            <Link href="/followups" className="text-xs font-medium text-sky-600 hover:underline">Manage</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentFollowUps.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{f.leadName}</div>
                  <div className="text-xs text-slate-500 truncate">{f.followUpType}</div>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium shrink-0">
                  {f.status}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
            <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Demo communications are simulated locally.</span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function KpiCard({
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
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <Icon className="w-4 h-4 text-sky-600" />
      </div>
      <div className="text-2xl font-bold text-slate-900">{value}</div>
      <div className="text-[11px] text-slate-500 mt-1 truncate">{sub}</div>
    </div>
  );
}
