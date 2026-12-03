"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { CardSkeleton, EmptyState } from "@/components/StatusBadges";
import { useToast } from "@/components/ToastProvider";
import { Calendar as CalendarIcon, List, Plus, Clock, ShieldCheck } from "lucide-react";
import { formatTime12h } from "@/lib/format-us";

export default function CalendarPage() {
  const { pushToast } = useToast();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"list" | "calendar">("calendar");
  const [leadId, setLeadId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [availableSlots, setAvailableSlots] = useState<{ startTime: string; endTime: string }[]>([]);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const loadData = useCallback(() => {
    Promise.all([
      fetch("/api/appointments").then((r) => r.json()),
      fetch("/api/leads").then((r) => r.json()),
    ])
      .then(([apptData, leadData]) => {
        setAppointments(apptData.appointments || []);
        const list = leadData.leads || [];
        setLeads(list);
        if (!leadId && list.length > 0) setLeadId(list[0].id);
      })
      .finally(() => setLoading(false));
  }, [leadId]);

  useEffect(() => {
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
    setDate(tomorrow);
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!date) return;
    fetch(`/api/appointments?slots=1&date=${encodeURIComponent(date)}`)
      .then((r) => r.json())
      .then((d) => setAvailableSlots(d.slots || []))
      .catch(() => setAvailableSlots([]));
  }, [date, appointments.length]);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, appointmentDate: date, startTime: time }),
    });
    const d = await res.json();
    const text = res.ok
      ? `Booked ${d.appointment.appointmentDate} at ${formatTime12h(d.appointment.startTime)} ET.`
      : d.error;
    setFeedback({ kind: res.ok ? "ok" : "err", text });
    pushToast({
      kind: res.ok ? "success" : "error",
      title: res.ok ? "Appointment Scheduled" : "Scheduling Conflict",
      description: text,
    });
    loadData();
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      pushToast({ kind: "info", title: "Status Updated", description: `Marked ${status}.` });
      loadData();
    }
  }

  // Group appointments by date for Schedule Grid view
  const groupedByDate = appointments.reduce<Record<string, any[]>>((acc, appt) => {
    acc[appt.appointmentDate] = acc[appt.appointmentDate] || [];
    acc[appt.appointmentDate].push(appt);
    return acc;
  }, {});
  const sortedDates = Object.keys(groupedByDate).sort();

  const statusTone = (status: string) => {
    if (status === "Confirmed" || status === "Completed")
      return "bg-emerald-500/15 text-emerald-300 border-emerald-400/30";
    if (status === "Cancelled" || status === "No-show")
      return "bg-rose-500/15 text-rose-300 border-rose-400/30";
    return "bg-cyan-500/15 text-cyan-300 border-cyan-400/30";
  };

  return (
    <AppShell
      title="Appointment Calendar"
      subtitle="Internal Demo Dispatch Calendar · America/New_York (Google Calendar not connected)"
      onDemoReset={loadData}
      actions={
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => setView("calendar")}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors ${
              view === "calendar"
                ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5" /> Schedule Grid
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors ${
              view === "list"
                ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <List className="w-3.5 h-3.5" /> List View
          </button>
        </div>
      }
    >
      {feedback && (
        <div
          className={`mb-5 p-3 rounded-xl border text-xs ${
            feedback.kind === "err"
              ? "bg-rose-500/10 border-rose-500/35 text-rose-200"
              : "bg-cyan-500/10 border-cyan-400/30 text-cyan-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Booking Interface */}
        <form onSubmit={handleBook} className="lg:col-span-4 saas-card p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-cyan-400" /> Schedule Appointment
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" /> Conflict Guard
            </span>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Lead / Customer</label>
            <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className="saas-input">
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.customerName} ({l.serviceRequested})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="saas-input" required />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Start Time (ET)</label>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="saas-input" required />
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-400 mb-1.5 flex items-center gap-1">
              <Clock className="w-3 h-3 text-cyan-400" /> Available Business-Hours Slots ({date}):
            </div>
            {availableSlots.length === 0 ? (
              <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5">
                No open slots (outside hours or fully booked).
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {availableSlots.slice(0, 8).map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    onClick={() => setTime(s.startTime)}
                    className={`text-[11px] font-metric px-2.5 py-1 rounded-lg border transition-colors ${
                      time === s.startTime
                        ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                        : "bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    {formatTime12h(s.startTime)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button type="submit" className="saas-btn-primary w-full">
            Confirm Appointment
          </button>
        </form>

        {/* Appointments Display */}
        <div className="lg:col-span-8">
          {loading ? (
            <CardSkeleton rows={5} />
          ) : appointments.length === 0 ? (
            <div className="saas-card">
              <EmptyState
                icon={CalendarIcon}
                title="No appointments scheduled"
                description="Use the scheduler on the left or test the AI Lead Assistant to book a slot."
              />
            </div>
          ) : view === "calendar" ? (
            <div className="space-y-4">
              {sortedDates.map((day) => (
                <div key={day} className="saas-card p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                    <div className="font-display text-sm font-semibold text-white font-metric">{day}</div>
                    <span className="text-[11px] text-slate-400">
                      {groupedByDate[day].length} dispatch block{groupedByDate[day].length > 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {groupedByDate[day].map((a) => (
                      <div
                        key={a.id}
                        className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <Link href={`/leads/${a.leadId}`} className="text-sm font-semibold text-white hover:text-cyan-300 truncate">
                              {a.leadName}
                            </Link>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${statusTone(a.status)}`}>
                              {a.status}
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 mt-1">{a.serviceType}</div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                          <span className="font-metric text-xs text-cyan-300">
                            {formatTime12h(a.startTime)} – {formatTime12h(a.endTime)} ET
                          </span>
                          <select
                            value={a.status}
                            onChange={(e) => updateStatus(a.id, e.target.value)}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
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
              ))}
            </div>
          ) : (
            <div className="saas-card p-5 space-y-3">
              {appointments.map((a) => (
                <div
                  key={a.id}
                  className="p-4 rounded-xl border border-slate-800 bg-slate-950/65 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <Link href={`/leads/${a.leadId}`} className="text-sm font-semibold text-white hover:text-cyan-300">
                      {a.leadName} — {a.serviceType}
                    </Link>
                    <div className="font-metric text-xs text-slate-400 mt-1">
                      {a.appointmentDate} · {formatTime12h(a.startTime)}–{formatTime12h(a.endTime)} ET
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${statusTone(a.status)}`}>
                      {a.status}
                    </span>
                    <select
                      value={a.status}
                      onChange={(e) => updateStatus(a.id, e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-100"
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
          )}
        </div>
      </div>
    </AppShell>
  );
}
