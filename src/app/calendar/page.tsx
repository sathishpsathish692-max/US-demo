"use client";

import React, { useCallback, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Calendar as CalendarIcon, List, Plus } from "lucide-react";
import { formatTime12h } from "@/lib/format-us";

export default function CalendarPage() {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [view, setView] = useState<"list" | "calendar">("list");
  const [leadId, setLeadId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(() => {
    fetch("/api/appointments").then((r) => r.json()).then((d) => setAppointments(d.appointments || []));
    fetch("/api/leads").then((r) => r.json()).then((d) => {
      const list = d.leads || [];
      setLeads(list);
      if (!leadId && list.length > 0) setLeadId(list[0].id);
    });
  }, [leadId]);

  useEffect(() => {
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
    setDate(tomorrow);
    loadData();
  }, [loadData]);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, appointmentDate: date, startTime: time }),
    });
    const d = await res.json();
    setFeedback(res.ok ? `Booked ${d.appointment.appointmentDate} at ${formatTime12h(d.appointment.startTime)} ET.` : d.error);
    loadData();
  }

  async function updateStatus(id: string, status: string) {
    await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    loadData();
  }

  return (
    <AppShell title="Appointment Calendar" subtitle="Internal Demo Calendar · Configured Timezone: America/New_York (Google Calendar not connected)">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button onClick={() => setView("list")} className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 ${view === "list" ? "bg-navy-900 text-white" : "text-slate-600"}`}>
            <List className="w-3.5 h-3.5" /> List View
          </button>
          <button onClick={() => setView("calendar")} className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 ${view === "calendar" ? "bg-navy-900 text-white" : "text-slate-600"}`}>
            <CalendarIcon className="w-3.5 h-3.5" /> Schedule Grid
          </button>
        </div>
        <span className="text-xs text-slate-500">Double-booking & business-hours protection active</span>
      </div>

      {feedback && (
        <div className="mb-4 p-3 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-sm">{feedback}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleBook} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-sky-600" /> Book Appointment
          </h2>
          <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            {leads.map((l) => <option key={l.id} value={l.id}>{l.customerName} ({l.serviceRequested})</option>)}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
          <button type="submit" className="w-full py-2 rounded-lg bg-navy-900 text-white text-sm font-medium hover:bg-navy-800">
            Schedule Appointment
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="space-y-3">
            {appointments.map((a) => (
              <div key={a.id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{a.leadName} — {a.serviceType}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{a.appointmentDate} · {formatTime12h(a.startTime)}–{formatTime12h(a.endTime)} ET</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium">{a.status}</span>
                  <select
                    value={a.status}
                    onChange={(e) => updateStatus(a.id, e.target.value)}
                    className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white"
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="No-show">No-show</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
