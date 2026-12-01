"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { ArrowLeft, CalendarPlus, Mail, StickyNote, Repeat, ShieldAlert } from "lucide-react";
import { formatTime12h, formatUsd } from "@/lib/format-us";

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const leadId = params.id;
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [contactMsg, setContactMsg] = useState("");
  const [contactChannel, setContactChannel] = useState<"Email" | "SMS">("Email");
  const [simulateReply, setSimulateReply] = useState(true);
  const [apptDate, setApptDate] = useState("");
  const [apptTime, setApptTime] = useState("10:00");
  const [feedback, setFeedback] = useState<string | null>(null);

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

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    await fetch(`/api/leads/${leadId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "note", content: noteText }),
    });
    setNoteText("");
    loadDetail();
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
    setFeedback(
      res.ok
        ? `Simulated ${contactChannel} sent${d.simulatedReply ? " + customer reply logged" : ""}.`
        : d.error
    );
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
    setFeedback(res.ok ? `Appointment booked for ${apptDate} at ${formatTime12h(apptTime)} ET.` : d.error);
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
    setFeedback(res.ok ? "Follow-up task scheduled." : d.error);
    loadDetail();
  }

  async function toggleOptOut() {
    await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optedOut: !detail.lead.optedOut }),
    });
    loadDetail();
  }

  if (loading || !detail?.lead) {
    return (
      <AppShell title="Lead Details">
        <div className="p-6 bg-white rounded-xl border border-slate-200 text-sm text-slate-500">
          {loading ? "Loading lead details..." : "Lead not found."}
        </div>
      </AppShell>
    );
  }

  const { lead, notes, appointments, followUps, communications, messages } = detail;

  return (
    <AppShell title={lead.customerName} subtitle={`${lead.serviceRequested} · Status: ${lead.status}`}>
      <div className="mb-4 flex items-center justify-between">
        <Link href="/leads" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4" /> Back to Lead Inbox
        </Link>
        <button
          onClick={toggleOptOut}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
            lead.optedOut ? "bg-red-50 text-red-700 border-red-200" : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          {lead.optedOut ? "Opted Out (Click to Restore)" : "Mark Opt-Out / Do Not Contact"}
        </button>
      </div>

      {feedback && (
        <div className="mb-4 p-3 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-sm">{feedback}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 text-sm">
            <h2 className="font-semibold text-slate-900 mb-2">Customer & Qualification</h2>
            <div><span className="text-slate-500">Email:</span> {lead.email || "—"}</div>
            <div><span className="text-slate-500">Phone:</span> {lead.phone || "—"}</div>
            <div><span className="text-slate-500">ZIP Code:</span> {lead.zipCode || "—"} ({lead.cityState || "Greater Charlotte, NC"})</div>
            <div><span className="text-slate-500">Source:</span> {lead.leadSource}</div>
            <div><span className="text-slate-500">Priority:</span> {lead.priority}</div>
            <div><span className="text-slate-500">Est. Job Value:</span> {formatUsd(lead.estimatedValueUsd)}</div>
            <div><span className="text-slate-500">Qualification Score:</span> {lead.qualificationScore}/100</div>
            <div><span className="text-slate-500">Issue:</span> {lead.issueDescription || "—"}</div>
          </div>

          <form onSubmit={bookAppt} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <CalendarPlus className="w-4 h-4 text-sky-600" /> Book Appointment
            </h2>
            <input type="date" value={apptDate} onChange={(e) => setApptDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
            <input type="time" value={apptTime} onChange={(e) => setApptTime(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" required />
            <button type="submit" className="w-full py-2 rounded-lg bg-navy-900 text-white text-sm font-medium hover:bg-navy-800">
              Confirm Booking
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Repeat className="w-4 h-4 text-sky-600" /> Follow-up Tasks ({followUps.length})
              </h2>
              <button onClick={scheduleFollowUp} className="text-xs font-medium text-sky-600 hover:underline">
                + Schedule
              </button>
            </div>
            {followUps.map((f: any) => (
              <div key={f.id} className="p-2.5 bg-slate-50 rounded-lg text-xs">
                <div className="font-medium text-slate-800">{f.followUpType} · {f.status}</div>
                <div className="text-slate-500 mt-0.5">{f.messageTemplate}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={sendSimulatedContact} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-sky-600" /> Contact Lead (Simulated AI Outreach)
              </h2>
              <div className="flex items-center gap-2">
                <select
                  value={contactChannel}
                  onChange={(e) => setContactChannel(e.target.value === "SMS" ? "SMS" : "Email")}
                  className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white"
                >
                  <option value="Email">Email (Simulated)</option>
                  <option value="SMS">SMS (Simulated)</option>
                </select>
                <button
                  type="button"
                  onClick={autoFillOutreach}
                  className="text-xs px-2.5 py-1 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Auto-fill AI Message
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              value={contactMsg}
              onChange={(e) => setContactMsg(e.target.value)}
              placeholder="Write a simulated outreach message or click Auto-fill AI Message..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={simulateReply}
                  onChange={(e) => setSimulateReply(e.target.checked)}
                />
                Simulate realistic customer reply in timeline
              </label>
              <button type="submit" className="px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700">
                Send Simulated {contactChannel}
              </button>
            </div>
          </form>

          <form onSubmit={addNote} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <StickyNote className="w-4 h-4 text-amber-500" /> Internal Notes ({notes.length})
            </h2>
            <div className="flex gap-2">
              <input
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add internal dispatcher note..."
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium">Add Note</button>
            </div>
            <div className="space-y-2">
              {notes.map((n: any) => (
                <div key={n.id} className="p-3 rounded-lg bg-amber-50/60 border border-amber-200/70 text-xs">
                  <div className="font-medium text-slate-800">{n.authorName} · {new Date(n.createdAt).toLocaleString()}</div>
                  <div className="text-slate-700 mt-1">{n.content}</div>
                </div>
              ))}
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Communication & AI Timeline</h2>
            <div className="space-y-3">
              {communications.map((c: any) => (
                <div key={c.id} className={`p-3 rounded-lg border border-slate-200 text-xs ${c.direction === "Inbound" ? "bg-sky-50/50" : "bg-white"}`}>
                  <div className="flex justify-between font-medium text-slate-800">
                    <span>{c.channel} ({c.direction}) — {c.subject}</span>
                    <span className={`px-2 py-0.5 rounded ${
                      c.deliveryStatus.includes("Blocked") ? "bg-red-50 text-red-700" :
                      c.deliveryStatus.includes("Reply") ? "bg-emerald-50 text-emerald-700" :
                      "bg-slate-100 text-slate-600"
                    }`}>{c.deliveryStatus}</span>
                  </div>
                  <p className="text-slate-600 mt-1">{c.content}</p>
                </div>
              ))}
              {messages.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-700 mb-2">AI Conversation History</div>
                  {messages.map((m: any) => (
                    <div key={m.id} className="text-xs py-1">
                      <span className="font-semibold uppercase text-slate-500">{m.role}: </span>
                      <span className="text-slate-800">{m.content}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-2">Appointments ({appointments.length})</h2>
            {appointments.length === 0 ? (
              <p className="text-xs text-slate-500">No appointments booked yet.</p>
            ) : (
              appointments.map((a: any) => (
                <div key={a.id} className="p-3 rounded-lg border border-slate-200 text-xs flex justify-between items-center mb-2">
                  <div>
                    <div className="font-semibold text-slate-900">{a.serviceType}</div>
                    <div className="text-slate-500">{a.appointmentDate} · {formatTime12h(a.startTime)}–{formatTime12h(a.endTime)} ET</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-medium">{a.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
