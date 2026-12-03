"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { CardSkeleton, DeliveryStatusBadge, LeadStatusBadge, PriorityBadge } from "@/components/StatusBadges";
import { useToast } from "@/components/ToastProvider";
import {
  ArrowLeft,
  CalendarPlus,
  Mail,
  StickyNote,
  Repeat,
  ShieldAlert,
  Sparkles,
  Phone,
  MapPin,
} from "lucide-react";
import { formatTime12h, formatUsd } from "@/lib/format-us";

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const leadId = params.id;
  const { pushToast } = useToast();

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [contactMsg, setContactMsg] = useState("");
  const [contactChannel, setContactChannel] = useState<"Email" | "SMS">("Email");
  const [simulateReply, setSimulateReply] = useState(true);
  const [apptDate, setApptDate] = useState("");
  const [apptTime, setApptTime] = useState("10:00");
  const [availableSlots, setAvailableSlots] = useState<{ startTime: string; endTime: string }[]>([]);
  const [feedback, setFeedback] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  const loadDetail = useCallback(() => {
    fetch(`/api/leads/${leadId}`)
      .then((r) => r.json())
      .then((d) => setDetail(d))
      .finally(() => setLoading(false));
  }, [leadId]);

  useEffect(() => {
    loadDetail();
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
    setApptDate(tomorrow);
  }, [loadDetail]);

  useEffect(() => {
    if (!apptDate) return;
    fetch(`/api/appointments?slots=1&date=${encodeURIComponent(apptDate)}`)
      .then((r) => r.json())
      .then((d) => setAvailableSlots(d.slots || []))
      .catch(() => setAvailableSlots([]));
  }, [apptDate]);

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "note", content: noteText }),
    });
    if (res.ok) {
      setNoteText("");
      pushToast({ kind: "success", title: "Note Added", description: "Saved to dispatcher log." });
      loadDetail();
    }
  }

  async function sendSimulatedContact(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "contact",
        channel: contactChannel,
        content: contactMsg,
        simulateReply,
      }),
    });
    const d = await res.json();
    const text = res.ok
      ? `Simulated ${contactChannel} dispatched${d.simulatedReply ? " + customer reply logged" : ""}.`
      : d.error;
    setFeedback({ kind: res.ok ? "info" : "error", text });
    pushToast({
      kind: res.ok ? "success" : "warning",
      title: res.ok ? `Simulated ${contactChannel} Sent` : `${contactChannel} Blocked`,
      description: text,
    });
    if (res.ok) setContactMsg("");
    loadDetail();
  }

  function autoFillOutreach() {
    if (!detail?.lead) return;
    const l = detail.lead;
    setContactMsg(
      `Hi ${l.customerName}, Summit Air Solutions here! Following up on your ${l.serviceRequested} request in ZIP ${l.zipCode || "Charlotte"}. We have open technician slots tomorrow at 9:00 AM or 1:00 PM ET—would you like us to reserve one?`
    );
  }

  async function bookAppt(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadId,
        serviceType: detail.lead.serviceRequested,
        appointmentDate: apptDate,
        startTime: apptTime,
      }),
    });
    const d = await res.json();
    const msg = res.ok ? `Appointment booked for ${apptDate} at ${formatTime12h(apptTime)} ET.` : d.error;
    setFeedback({ kind: res.ok ? "info" : "error", text: msg });
    pushToast({
      kind: res.ok ? "success" : "error",
      title: res.ok ? "Appointment Confirmed" : "Booking Conflict",
      description: msg,
    });
    loadDetail();
  }

  async function scheduleFollowUp() {
    setFeedback(null);
    const res = await fetch("/api/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadId,
        followUpType: "Lead follow-up",
        channel: "Email (Simulated)",
      }),
    });
    const d = await res.json();
    if (res.ok) {
      pushToast({ kind: "success", title: "Follow-up Scheduled", description: "Added to pending queue." });
    } else {
      setFeedback({ kind: "error", text: d.error });
    }
    loadDetail();
  }

  async function toggleOptOut() {
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optedOut: !detail.lead.optedOut }),
    });
    if (res.ok) {
      pushToast({
        kind: "info",
        title: detail.lead.optedOut ? "Contact Restored" : "Marked Opted Out",
        description: detail.lead.optedOut
          ? "Simulated outreach unlocked."
          : "Pending follow-ups cancelled; TCPA/DNC guard active.",
      });
      loadDetail();
    }
  }

  async function updateStatus(nextStatus: string) {
    await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    loadDetail();
  }

  if (loading) {
    return (
      <AppShell title="Lead Profile">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <CardSkeleton rows={5} />
          <div className="lg:col-span-2"><CardSkeleton rows={6} /></div>
        </div>
      </AppShell>
    );
  }

  if (!detail?.lead) {
    return (
      <AppShell title="Lead Not Found">
        <div className="saas-card p-6 text-sm text-slate-300 flex items-center justify-between">
          <span>This demo lead could not be found.</span>
          <Link href="/leads" className="saas-btn-secondary text-xs">Back to Lead Inbox</Link>
        </div>
      </AppShell>
    );
  }

  const { lead, notes, appointments, followUps, communications, messages } = detail;

  return (
    <AppShell
      title={lead.customerName}
      subtitle={`${lead.serviceRequested} · Est. ${formatUsd(lead.estimatedValueUsd)} · Score ${lead.qualificationScore}/100`}
      onDemoReset={loadDetail}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={lead.status}
            onChange={(e) => updateStatus(e.target.value)}
            className="saas-input w-auto py-1.5 text-xs"
          >
            {["New", "Contacted", "Qualified", "Appointment Booked", "Closed", "Lost"].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={toggleOptOut}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              lead.optedOut
                ? "bg-rose-500/15 text-rose-200 border-rose-500/35 hover:bg-rose-500/25"
                : "bg-slate-900 text-slate-300 border-slate-700 hover:text-white"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            {lead.optedOut ? "Opted Out (Restore)" : "Opt-Out / DNC"}
          </button>
        </div>
      }
    >
      <div className="mb-4 flex items-center justify-between">
        <Link href="/leads" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-300">
          <ArrowLeft className="w-4 h-4" /> Back to Lead Inbox
        </Link>
        <div className="flex items-center gap-2">
          <PriorityBadge priority={lead.priority} />
          <LeadStatusBadge status={lead.status} />
        </div>
      </div>

      {feedback && (
        <div
          className={`mb-4 p-3 rounded-xl border text-xs ${
            feedback.kind === "error"
              ? "bg-rose-500/10 border-rose-500/35 text-rose-200"
              : "bg-cyan-500/10 border-cyan-400/30 text-cyan-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          <div className="saas-card p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white">Qualification &amp; Contact</h2>
              <span className="font-metric px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/25">
                {lead.qualificationScore}/100
              </span>
            </div>
            <div className="space-y-2 text-slate-300">
              <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /> {lead.email || "—"}</div>
              <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /> {lead.phone || "—"}</div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-slate-400" /> ZIP {lead.zipCode || "—"} ({lead.cityState || "Charlotte, NC"})
              </div>
            </div>
            <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-slate-400">
              <div>Source: <span className="text-slate-200">{lead.leadSource}</span></div>
              <div>Est. Job Value: <span className="font-metric text-emerald-300 font-semibold">{formatUsd(lead.estimatedValueUsd)}</span></div>
              <div>SMS Consent: <span className={lead.smsConsent ? "text-emerald-300" : "text-amber-300"}>{lead.smsConsent ? "Verified (Demo)" : "Not Opted In"}</span></div>
              <div className="pt-1 text-slate-300 leading-relaxed">{lead.issueDescription || "No issue summary provided."}</div>
            </div>
          </div>

          <form onSubmit={bookAppt} className="saas-card p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
              <CalendarPlus className="w-4 h-4 text-cyan-400" /> Book Appointment
            </h2>
            <input type="date" value={apptDate} onChange={(e) => setApptDate(e.target.value)} className="saas-input" required />
            <input type="time" value={apptTime} onChange={(e) => setApptTime(e.target.value)} className="saas-input" required />
            {availableSlots.length > 0 && (
              <div>
                <div className="text-[11px] text-slate-400 mb-1.5">Open ET slots for {apptDate}:</div>
                <div className="flex flex-wrap gap-1.5">
                  {availableSlots.slice(0, 6).map((s) => (
                    <button
                      key={s.startTime}
                      type="button"
                      onClick={() => setApptTime(s.startTime)}
                      className={`text-[11px] font-metric px-2 py-1 rounded-md border transition-colors ${
                        apptTime === s.startTime
                          ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                          : "bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      {formatTime12h(s.startTime)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <button type="submit" className="saas-btn-primary w-full">
              Confirm Booking
            </button>
          </form>

          <div className="saas-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                <Repeat className="w-4 h-4 text-cyan-400" /> Follow-up Tasks ({followUps.length})
              </h2>
              <button type="button" onClick={scheduleFollowUp} className="text-xs font-medium text-cyan-300 hover:underline">
                + Schedule
              </button>
            </div>
            {followUps.length === 0 ? (
              <p className="text-xs text-slate-400">No follow-up tasks scheduled yet.</p>
            ) : (
              followUps.map((f: any) => (
                <div key={f.id} className="p-3 rounded-xl bg-slate-950/65 border border-slate-800/80 text-xs space-y-1">
                  <div className="font-medium text-white">{f.followUpType} · {f.status}</div>
                  <div className="text-slate-400 leading-relaxed">{f.messageTemplate}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={sendSimulatedContact} className="saas-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-cyan-400" /> Contact Lead (Simulated AI Outreach)
              </h2>
              <div className="flex items-center gap-2">
                <select
                  value={contactChannel}
                  onChange={(e) => setContactChannel(e.target.value === "SMS" ? "SMS" : "Email")}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-100"
                >
                  <option value="Email">Email (Simulated)</option>
                  <option value="SMS">SMS (Simulated)</option>
                </select>
                <button type="button" onClick={autoFillOutreach} className="saas-btn-secondary py-1 px-2.5 text-xs">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Auto-fill AI Message
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={contactMsg}
              onChange={(e) => setContactMsg(e.target.value)}
              placeholder="Write a simulated outreach message or click Auto-fill AI Message..."
              className="saas-input"
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={simulateReply}
                  onChange={(e) => setSimulateReply(e.target.checked)}
                  className="accent-cyan-400"
                />
                Simulate realistic customer reply in timeline
              </label>
              <button type="submit" className="saas-btn-primary text-xs">
                Send Simulated {contactChannel}
              </button>
            </div>
          </form>

          <form onSubmit={addNote} className="saas-card p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
              <StickyNote className="w-4 h-4 text-amber-400" /> Internal Dispatcher Notes ({notes.length})
            </h2>
            <div className="flex gap-2">
              <input
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add internal dispatcher note..."
                className="saas-input flex-1"
              />
              <button type="submit" className="saas-btn-secondary shrink-0">Add Note</button>
            </div>
            <div className="space-y-2">
              {notes.map((n: any) => (
                <div key={n.id} className="p-3 rounded-xl bg-amber-500/8 border border-amber-500/20 text-xs">
                  <div className="font-medium text-amber-200">{n.authorName} · {new Date(n.createdAt).toLocaleString("en-US")}</div>
                  <div className="text-slate-200 mt-1">{n.content}</div>
                </div>
              ))}
            </div>
          </form>

          <div className="saas-card p-5">
            <h2 className="font-display text-sm font-semibold text-white mb-3">Communication &amp; AI Timeline</h2>
            <div className="space-y-3">
              {communications.length === 0 ? (
                <p className="text-xs text-slate-400">No simulated communications logged yet.</p>
              ) : (
                communications.map((c: any) => (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-xl border text-xs ${
                      c.direction === "Inbound"
                        ? "bg-cyan-500/8 border-cyan-400/25"
                        : "bg-slate-950/65 border-slate-800/80"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-white">
                      <span>{c.channel} ({c.direction}) — {c.subject}</span>
                      <DeliveryStatusBadge status={c.deliveryStatus} />
                    </div>
                    <p className="text-slate-300 mt-1.5 leading-relaxed">{c.content}</p>
                  </div>
                ))
              )}

              {messages.length > 0 && (
                <div className="pt-3 border-t border-slate-800/80">
                  <div className="text-xs font-semibold text-slate-300 mb-2">AI Conversation History</div>
                  <div className="space-y-1.5">
                    {messages.map((m: any) => (
                      <div key={m.id} className="text-xs py-1 px-2.5 rounded-lg bg-slate-950/50">
                        <span className="font-metric font-semibold uppercase text-cyan-300">{m.role}: </span>
                        <span className="text-slate-200">{m.content}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="saas-card p-5">
            <h2 className="font-display text-sm font-semibold text-white mb-3">Appointments ({appointments.length})</h2>
            {appointments.length === 0 ? (
              <p className="text-xs text-slate-400">No appointments booked yet.</p>
            ) : (
              <div className="space-y-2">
                {appointments.map((a: any) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl border border-slate-800 bg-slate-950/65 text-xs flex justify-between items-center"
                  >
                    <div>
                      <div className="font-semibold text-white">{a.serviceType}</div>
                      <div className="font-metric text-slate-400 mt-0.5">
                        {a.appointmentDate} · {formatTime12h(a.startTime)}–{formatTime12h(a.endTime)} ET
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-medium">
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
