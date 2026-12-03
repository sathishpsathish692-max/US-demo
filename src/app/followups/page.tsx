"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { CardSkeleton, EmptyState, PriorityBadge } from "@/components/StatusBadges";
import { useToast } from "@/components/ToastProvider";
import { Play, Plus, Check, XCircle, Repeat, Clock } from "lucide-react";

export default function FollowUpsPage() {
  const { pushToast } = useToast();
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("All");
  const [leadId, setLeadId] = useState("");
  const [followUpType, setFollowUpType] = useState("Lead follow-up");
  const [channel, setChannel] = useState("Email (Simulated)");
  const [messageTemplate, setMessageTemplate] = useState("");
  const [runningAll, setRunningAll] = useState(false);

  const loadData = useCallback(() => {
    const params = statusFilter !== "All" ? `?status=${encodeURIComponent(statusFilter)}` : "";
    Promise.all([
      fetch(`/api/followups${params}`).then((r) => r.json()),
      fetch("/api/leads").then((r) => r.json()),
    ])
      .then(([fuData, leadData]) => {
        setFollowUps(fuData.followUps || []);
        const list = leadData.leads || [];
        setLeads(list);
        if (!leadId && list.length > 0) setLeadId(list[0].id);
      })
      .finally(() => setLoading(false));
  }, [statusFilter, leadId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, followUpType, channel, messageTemplate }),
    });
    const d = await res.json();
    if (res.ok) {
      setMessageTemplate("");
      pushToast({ kind: "success", title: "Follow-up Scheduled", description: `${followUpType} queued.` });
      loadData();
    } else {
      pushToast({ kind: "error", title: "Unable to Schedule", description: d.error });
    }
  }

  async function runDemo(id?: string) {
    setRunningAll(true);
    try {
      const res = await fetch("/api/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run_demo", followUpId: id || null, simulateReply: true }),
      });
      const d = await res.json();
      if (res.ok) {
        const sent = (d.executed || []).filter((x: any) => x.outcome === "simulated_sent").length;
        const replies = (d.executed || []).filter((x: any) => x.simulatedReply).length;
        pushToast({
          kind: "success",
          title: "Follow-up Simulation Complete",
          description: `Executed ${d.executed?.length || 0} task(s): ${sent} sent, ${replies} customer replies logged.`,
        });
        loadData();
      } else {
        pushToast({ kind: "error", title: "Execution Error", description: d.error });
      }
    } finally {
      setRunningAll(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    await fetch("/api/followups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    pushToast({ kind: "info", title: "Follow-up Updated", description: `Marked ${status}.` });
    loadData();
  }

  const leadPriorityMap = new Map(leads.map((l) => [l.id, l.priority]));
  const priorityWeight: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
  const sortedFollowUps = [...followUps].sort((a, b) => {
    const pA = priorityWeight[leadPriorityMap.get(a.leadId) || "Medium"] ?? 2;
    const pB = priorityWeight[leadPriorityMap.get(b.leadId) || "Medium"] ?? 2;
    if (pA !== pB) return pA - pB;
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });

  const pendingCount = followUps.filter((f) => f.status === "Pending" || f.status === "Scheduled").length;
  const completedCount = followUps.filter((f) => f.status === "Completed").length;

  return (
    <AppShell
      title="Follow-up Automation"
      subtitle="Priority-sorted task queue with US TCPA/opt-out guard & simulated replies"
      onDemoReset={loadData}
      actions={
        <button
          type="button"
          disabled={runningAll}
          onClick={() => runDemo()}
          className="saas-btn-primary text-xs"
        >
          <Play className="w-3.5 h-3.5" />
          {runningAll ? "Executing..." : "Run Demo Follow-up (All Due)"}
        </button>
      }
    >
      {/* Summary & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap gap-2">
          {["All", "Pending", "Scheduled", "Completed", "Cancelled"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                statusFilter === s
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/35"
                  : "bg-slate-900/80 text-slate-400 border-slate-800 hover:text-white"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-xs font-metric">
          <span className="text-amber-300">{pendingCount} Active/Due</span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-300">{completedCount} Completed</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-4 saas-card p-5 space-y-3.5 h-fit">
          <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-cyan-400" /> Schedule Follow-up
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Lead</label>
            <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className="saas-input">
              {leads.map((l) => (
                <option key={l.id} value={l.id}>{l.customerName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Sequence Stage</label>
            <select value={followUpType} onChange={(e) => setFollowUpType(e.target.value)} className="saas-input">
              <option>Initial response</option>
              <option>Lead follow-up</option>
              <option>Appointment reminder</option>
              <option>Post-appointment follow-up</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Simulated Channel</label>
            <select value={channel} onChange={(e) => setChannel(e.target.value)} className="saas-input">
              <option value="Email (Simulated)">Email (Simulated)</option>
              <option value="SMS (Simulated)">SMS (Simulated)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Message Template</label>
            <textarea
              rows={3}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              placeholder="Optional custom outreach template..."
              className="saas-input"
            />
          </div>
          <button type="submit" className="saas-btn-primary w-full">Schedule Task</button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {loading ? (
            <CardSkeleton rows={5} />
          ) : sortedFollowUps.length === 0 ? (
            <div className="saas-card">
              <EmptyState
                icon={Repeat}
                title="No follow-up tasks in this view"
                description="Switch status filter or schedule a new simulated outreach sequence."
              />
            </div>
          ) : (
            sortedFollowUps.map((f) => {
              const priority = leadPriorityMap.get(f.leadId) || "Medium";
              const actionable = f.status === "Pending" || f.status === "Scheduled";
              return (
                <div
                  key={f.id}
                  className="saas-card saas-card-hover p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/leads/${f.leadId}`} className="text-sm font-semibold text-white hover:text-cyan-300">
                        {f.leadName}
                      </Link>
                      <PriorityBadge priority={priority} />
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 border border-slate-700/70">
                        {f.followUpType}
                      </span>
                      <span
                        className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${
                          f.status === "Completed"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                            : f.status === "Cancelled"
                              ? "bg-rose-500/15 text-rose-300 border-rose-400/30"
                              : "bg-cyan-500/15 text-cyan-300 border-cyan-400/30"
                        }`}
                      >
                        {f.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{f.messageTemplate}</p>
                    <div className="text-[11px] font-metric text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-slate-500" />
                      Due: {new Date(f.dueAt).toLocaleString("en-US")}
                      {f.executionResult ? ` · ${f.executionResult}` : ""}
                    </div>
                  </div>
                  {actionable && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => runDemo(f.id)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 text-xs font-medium"
                      >
                        Run Demo
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStatus(f.id, "Completed")}
                        className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-emerald-400 hover:bg-emerald-500/15"
                        title="Mark Complete"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStatus(f.id, "Cancelled")}
                        className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-rose-400 hover:bg-rose-500/15"
                        title="Cancel"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppShell>
  );
}
