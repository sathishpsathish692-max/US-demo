"use client";

import React, { useCallback, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Play, Plus, Check, XCircle } from "lucide-react";

export default function FollowUpsPage() {
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [leadId, setLeadId] = useState("");
  const [followUpType, setFollowUpType] = useState("Lead follow-up");
  const [channel, setChannel] = useState("Email (Simulated)");
  const [messageTemplate, setMessageTemplate] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(() => {
    const params = statusFilter !== "All" ? `?status=${encodeURIComponent(statusFilter)}` : "";
    fetch(`/api/followups${params}`).then((r) => r.json()).then((d) => setFollowUps(d.followUps || []));
    fetch("/api/leads").then((r) => r.json()).then((d) => {
      const list = d.leads || [];
      setLeads(list);
      if (!leadId && list.length > 0) setLeadId(list[0].id);
    });
  }, [statusFilter, leadId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, followUpType, channel, messageTemplate }),
    });
    const d = await res.json();
    setFeedback(res.ok ? "Follow-up scheduled." : d.error);
    if (res.ok) setMessageTemplate("");
    loadData();
  }

  async function runDemo(id?: string) {
    setFeedback(null);
    const res = await fetch("/api/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "run_demo", followUpId: id || null, simulateReply: true }),
    });
    const d = await res.json();
    const sent = (d.executed || []).filter((x: any) => x.outcome === "simulated_sent").length;
    const replies = (d.executed || []).filter((x: any) => x.simulatedReply).length;
    setFeedback(res.ok ? `Executed ${d.executed?.length || 0} follow-up(s) (${sent} sent, ${replies} customer replies simulated).` : d.error);
    loadData();
  }

  async function updateStatus(id: string, status: string) {
    await fetch("/api/followups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    loadData();
  }

  return (
    <AppShell title="Follow-up Management" subtitle="Deterministic follow-up workflow with US compliance opt-out checks">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex gap-2">
          {["All", "Pending", "Scheduled", "Completed", "Cancelled"].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                statusFilter === s ? "bg-navy-900 text-white border-navy-900" : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          onClick={() => runDemo()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-700"
        >
          <Play className="w-3.5 h-3.5" /> Run Demo Follow-up (All Due)
        </button>
      </div>

      {feedback && (
        <div className="mb-4 p-3 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-sm">{feedback}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-sky-600" /> Schedule Follow-up
          </h2>
          <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            {leads.map((l) => <option key={l.id} value={l.id}>{l.customerName}</option>)}
          </select>
          <select value={followUpType} onChange={(e) => setFollowUpType(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            <option>Initial response</option>
            <option>Lead follow-up</option>
            <option>Appointment reminder</option>
            <option>Post-appointment follow-up</option>
          </select>
          <select value={channel} onChange={(e) => setChannel(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            <option value="Email (Simulated)">Email (Simulated)</option>
            <option value="SMS (Simulated)">SMS (Simulated)</option>
          </select>
          <textarea
            rows={3}
            value={messageTemplate}
            onChange={(e) => setMessageTemplate(e.target.value)}
            placeholder="Custom simulated message (optional)..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <button type="submit" className="w-full py-2 rounded-lg bg-navy-900 text-white text-sm font-medium hover:bg-navy-800">
            Schedule Task
          </button>
        </form>

        <div className="lg:col-span-2 space-y-3">
          {followUps.map((f) => (
            <div key={f.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{f.leadName}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">{f.followUpType}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-medium">{f.status}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{f.messageTemplate}</p>
                <div className="text-[11px] text-slate-400 mt-1">
                  Due: {new Date(f.dueAt).toLocaleString()} {f.executionResult ? `· ${f.executionResult}` : ""}
                </div>
              </div>
              {(f.status === "Pending" || f.status === "Scheduled") && (
                <div className="flex items-center gap-1.5">
                  <button onClick={() => runDemo(f.id)} className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-700">
                    Run Demo
                  </button>
                  <button onClick={() => updateStatus(f.id, "Completed")} className="p-1.5 rounded-lg border border-slate-200 text-emerald-600 hover:bg-emerald-50" title="Mark Complete">
                    <Check className="w-4 h-4" />
                  </button>
                  <button onClick={() => updateStatus(f.id, "Cancelled")} className="p-1.5 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50" title="Cancel">
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
