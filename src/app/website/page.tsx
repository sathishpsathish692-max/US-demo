"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Phone, Mail, MapPin, ShieldCheck, MessageCircle, X, Send, ArrowRight, RotateCcw } from "lucide-react";
import { QUICK_TEST_PROMPTS } from "@/lib/format-us";

interface OfferedSlot {
  date: string;
  startTime: string;
  displayLabel?: string;
  displayTime?: string;
}

export default function SummitAirWebsitePage() {
  const [form, setForm] = useState({
    customerName: "",
    email: "",
    phone: "",
    zipCode: "",
    serviceRequested: "AC Repair & Diagnostics",
    issueDescription: "",
    preferredAppointmentTime: "Tomorrow Morning",
    emailConsent: true,
    smsConsent: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedLead, setSubmittedLead] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Floating AI Chat Widget
  const [chatOpen, setChatOpen] = useState(false);
  const [chatConvId, setChatConvId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatTyping, setChatTyping] = useState(false);
  const [offeredSlots, setOfferedSlots] = useState<OfferedSlot[]>([]);
  const [chatMessages, setChatMessages] = useState([
    {
      role: "assistant",
      content: "Hi! Welcome to Summit Air Solutions. Need AC/heating repair, a $129 tune-up, or to book a tech tomorrow? Try a quick prompt below!",
    },
  ]);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatTyping, chatOpen]);

  async function handleEnquiry(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          leadSource: "Website Form",
          consentSource: "Summit Air Customer Website Form",
          allowDuplicate: true,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Please check your details and try again.");
      } else {
        setSubmittedLead(d.lead);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function runChatTurn(text: string) {
    if (!text.trim() || chatTyping) return;
    const clean = text.trim();
    setChatMessages((p) => [...p, { role: "customer", content: clean }]);
    setChatTyping(true);
    const startedAt = Date.now();

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: chatConvId, message: clean }),
      });
      const d = await res.json();
      const targetDelay = 650 + Math.floor(Math.random() * 250);
      const remaining = Math.max(0, targetDelay - (Date.now() - startedAt));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));

      if (d.conversationId) setChatConvId(d.conversationId);
      setOfferedSlots(d.bookedAppointment ? [] : d.offeredSlots || []);
      setChatMessages((p) => [...p, { role: "assistant", content: d.reply || d.error || "Unable to reply." }]);
    } finally {
      setChatTyping(false);
    }
  }

  async function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatInput.trim() || chatTyping) return;
    const text = chatInput.trim();
    setChatInput("");
    await runChatTurn(text);
  }

  async function handleResetDemo() {
    await fetch("/api/demo/reset", { method: "POST" });
    setSubmittedLead(null);
    setChatConvId(null);
    setOfferedSlots([]);
    setChatMessages([
      {
        role: "assistant",
        content: "Demo reset! How can Summit Air Solutions help you today?",
      },
    ]);
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Demo Banner */}
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span>Customer-Facing Demo Website · Summit Air Solutions</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 font-medium">
            Interactive Demo Mode (Simulated AI)
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleResetDemo} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-amber-300 text-amber-900 font-medium hover:bg-amber-100">
            <RotateCcw className="w-3 h-3" /> Reset Demo
          </button>
          <Link href="/" className="font-semibold text-navy-900 hover:underline inline-flex items-center gap-1">
            Go to LeadRescue AI Dashboard <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Navbar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <div className="text-lg font-bold text-navy-900">Summit Air Solutions</div>
            <div className="text-xs text-slate-500">Heating · Cooling · Indoor Air Quality · Charlotte, NC</div>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-sm text-slate-700">
            <span className="inline-flex items-center gap-1"><Phone className="w-4 h-4 text-sky-600" /> +1 (704) 555-0190</span>
            <a href="#enquiry" className="px-4 py-2 rounded-lg bg-navy-900 text-white font-medium hover:bg-navy-800">
              Request Service
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-navy-900 text-white py-14 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 text-xs font-medium mb-4">
              <ShieldCheck className="w-3.5 h-3.5" /> Licensed & Insured HVAC Specialists
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Fast, Reliable Heating & Cooling Service Across Greater Charlotte
            </h1>
            <p className="mt-4 text-slate-300 text-sm sm:text-base">
              Whether your AC stopped cooling or your furnace needs a seasonal checkup, submit an enquiry below or chat with our 24/7 AI receptionist.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#enquiry" className="px-5 py-2.5 rounded-lg bg-sky-500 text-white font-medium text-sm hover:bg-sky-600">
                Book Service Online
              </a>
              <button onClick={() => setChatOpen(true)} className="px-5 py-2.5 rounded-lg bg-white/10 text-white font-medium text-sm hover:bg-white/20">
                Chat with AI Assistant
              </button>
            </div>
          </div>

          {/* Service Enquiry Form */}
          <div id="enquiry" className="bg-white text-slate-900 rounded-2xl p-6 shadow-xl">
            <h2 className="text-lg font-bold mb-1">Request HVAC Service</h2>
            <p className="text-xs text-slate-500 mb-4">Creates a live demo lead in LeadRescue AI</p>

            {submittedLead ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm space-y-2">
                <div className="font-semibold">Enquiry Received!</div>
                <p>
                  Thank you, {submittedLead.customerName}. Your request for {submittedLead.serviceRequested} has been logged in LeadRescue AI.
                </p>
                <div className="flex gap-3 pt-2">
                  <Link href={`/leads/${submittedLead.id}`} className="text-xs font-semibold text-navy-900 underline">
                    View Lead in Dashboard
                  </Link>
                  <button onClick={() => setSubmittedLead(null)} className="text-xs text-slate-600 underline">
                    Submit Another
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnquiry} className="space-y-3">
                {error && <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs">{error}</div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input required placeholder="Full Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input required placeholder="5-Digit ZIP Code *" value={form.zipCode} onChange={(e) => setForm({ ...form, zipCode: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input type="email" required placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                  <input required placeholder="Phone (+1 704-555-0199) *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select value={form.serviceRequested} onChange={(e) => setForm({ ...form, serviceRequested: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    <option>AC Repair & Diagnostics</option>
                    <option>Furnace & Heating Repair</option>
                    <option>Seasonal HVAC Tune-Up</option>
                    <option>New System Replacement Estimate</option>
                    <option>Smart Thermostat Installation</option>
                    <option>Indoor Air Quality & Duct Inspection</option>
                  </select>
                  <input placeholder="Preferred Appointment Time" value={form.preferredAppointmentTime} onChange={(e) => setForm({ ...form, preferredAppointmentTime: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
                <textarea rows={2} placeholder="Describe your HVAC issue..." value={form.issueDescription} onChange={(e) => setForm({ ...form, issueDescription: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                <label className="flex items-start gap-2 text-[11px] text-slate-600">
                  <input type="checkbox" checked={form.emailConsent} onChange={(e) => setForm({ ...form, emailConsent: e.target.checked })} className="mt-0.5" />
                  <span>I consent to receive simulated email updates about this service request.</span>
                </label>
                <label className="flex items-start gap-2 text-[11px] text-slate-600">
                  <input type="checkbox" checked={form.smsConsent} onChange={(e) => setForm({ ...form, smsConsent: e.target.checked })} className="mt-0.5" />
                  <span>I consent to simulated SMS appointment updates (Demo Mode).</span>
                </label>
                <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800">
                  {submitting ? "Submitting..." : "Submit Service Request"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Services & Contact */}
      <section className="max-w-6xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { title: "AC & Heat Pump Repair", desc: "$89 diagnostic fee (waived with repair). Diagnostics & repair for central cooling systems." },
          { title: "Furnace & Heating Service", desc: "24/7 emergency dispatch for gas furnaces, electric heat strips, and blowers." },
          { title: "Seasonal Tune-Ups & Quotes", desc: "$129 21-point seasonal tune-ups and FREE in-home replacement quotes." },
        ].map((s) => (
          <div key={s.title} className="p-5 rounded-xl border border-slate-200">
            <h3 className="font-semibold text-slate-900 mb-1.5">{s.title}</h3>
            <p className="text-sm text-slate-600">{s.desc}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-slate-200 bg-slate-50 py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-sky-600" /> 4120 South Blvd, Suite 210, Charlotte, NC 28209</div>
          <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-sky-600" /> dispatch@summitairsolutions.example.com</div>
        </div>
      </footer>

      {/* Floating AI Chat Widget */}
      {!chatOpen ? (
        <button
          onClick={() => setChatOpen(true)}
          className="fixed bottom-5 right-5 h-12 px-4 rounded-full bg-navy-900 text-white shadow-lg flex items-center gap-2 text-sm font-medium hover:bg-navy-800"
        >
          <MessageCircle className="w-4 h-4 text-sky-400" /> Chat with Summit Air
        </button>
      ) : (
        <div className="fixed bottom-5 right-5 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col h-[500px] z-50">
          <div className="px-4 py-3 bg-navy-900 text-white rounded-t-2xl flex items-center justify-between">
            <span className="text-sm font-semibold">Summit Air AI Assistant (24/7)</span>
            <button onClick={() => setChatOpen(false)} aria-label="Close chat"><X className="w-4 h-4" /></button>
          </div>
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {chatMessages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "customer" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[82%] px-3 py-2 rounded-xl ${m.role === "customer" ? "bg-navy-900 text-white" : "bg-slate-100 text-slate-800"}`}>
                  {m.content}
                </div>
              </div>
            ))}
            {chatTyping && (
              <div className="flex justify-start">
                <div className="px-3 py-2 rounded-xl bg-slate-100 text-slate-500 inline-flex items-center gap-1.5">
                  <span className="inline-flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-600 animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-600 animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-600 animate-bounce [animation-delay:300ms]" />
                  </span>
                  Summit Air AI is typing...
                </div>
              </div>
            )}
          </div>

          {offeredSlots.length > 0 && (
            <div className="px-2.5 py-1.5 border-t border-sky-100 bg-sky-50 flex flex-wrap gap-1">
              {offeredSlots.map((s, idx) => (
                <button
                  key={`${s.date}-${s.startTime}`}
                  type="button"
                  disabled={chatTyping}
                  onClick={() => runChatTurn(String(idx + 1))}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-sky-200 text-sky-700 hover:bg-sky-100 font-medium"
                >
                  {idx + 1}) {s.displayLabel || `${s.date} ${s.displayTime || s.startTime}`}
                </button>
              ))}
            </div>
          )}

          <div className="px-2.5 py-2 border-t border-slate-100 bg-slate-50 flex flex-wrap gap-1">
            {QUICK_TEST_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={chatTyping}
                onClick={() => runChatTurn(prompt)}
                className="text-[11px] px-2 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700 hover:bg-sky-100 font-medium"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={sendChat} className="p-2.5 border-t border-slate-200 flex gap-2">
            <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Type your message..." className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg" />
            <button type="submit" disabled={chatTyping} className="p-2 rounded-lg bg-sky-600 text-white disabled:opacity-50"><Send className="w-3.5 h-3.5" /></button>
          </form>
        </div>
      )}
    </div>
  );
}
