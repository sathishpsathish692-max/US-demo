"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  MessageCircle,
  X,
  Send,
  ArrowRight,
  RotateCcw,
  Wind,
  CheckCircle2,
} from "lucide-react";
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

  const [chatOpen, setChatOpen] = useState(false);
  const [chatConvId, setChatConvId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatTyping, setChatTyping] = useState(false);
  const [offeredSlots, setOfferedSlots] = useState<OfferedSlot[]>([]);
  const [chatMessages, setChatMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! Welcome to Summit Air Solutions. Need AC/heating repair, a $129 tune-up, or to book a tech tomorrow? Try a quick prompt below!",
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
      if (!res.ok) setError(d.error || "Please check your details and try again.");
      else setSubmittedLead(d.lead);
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
    setChatMessages([{ role: "assistant", content: "Demo reset! How can Summit Air Solutions help you today?" }]);
  }

  return (
    <div className="min-h-dvh bg-[#050914] text-slate-100">
      {/* Top Demo Strip */}
      <div className="bg-amber-500/10 border-b border-amber-500/25 px-4 py-2.5 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span>Customer-Facing Intake Site · Summit Air Solutions</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            Interactive Demo Mode (Simulated AI)
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-400/35 text-amber-200 font-medium hover:bg-slate-800"
          >
            <RotateCcw className="w-3 h-3" /> Reset Demo
          </button>
          <Link href="/" className="font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1">
            Open Operations Dashboard <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Header */}
      <header className="border-b border-slate-800/80 bg-[#070d1b]/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <Wind className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-white">Summit Air Solutions</div>
              <div className="text-xs text-slate-400">Heating · Cooling · Air Quality · Charlotte, NC</div>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5 font-metric text-slate-300">
              <Phone className="w-4 h-4 text-cyan-400" /> +1 (704) 555-0190
            </span>
            <a href="#enquiry" className="saas-btn-primary text-xs">Request Service</a>
          </div>
        </div>
      </header>

      {/* Hero + Enquiry Intake */}
      <section className="py-12 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" /> NATE-Certified HVAC Dispatch · 24/7 AI Receptionist
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight tracking-tight">
              Fast, Reliable Heating &amp; Cooling Service Across Greater Charlotte
            </h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Submit a live service request to test LeadRescue AI&apos;s automated capture &amp; follow-up pipeline, or chat with our 24/7 AI receptionist for instant slot booking.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="#enquiry" className="saas-btn-primary">Book Service Online</a>
              <button type="button" onClick={() => setChatOpen(true)} className="saas-btn-secondary">
                <MessageCircle className="w-4 h-4 text-cyan-400" /> Chat with AI Assistant
              </button>
            </div>
          </div>

          <div id="enquiry" className="lg:col-span-6 saas-card p-6">
            <h2 className="font-display text-lg font-bold text-white mb-1">Request HVAC Service</h2>
            <p className="text-xs text-slate-400 mb-4">Creates a live demo lead in LeadRescue AI</p>

            {submittedLead ? (
              <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-100 text-sm space-y-3">
                <div className="font-display font-semibold flex items-center gap-2 text-emerald-300">
                  <CheckCircle2 className="w-5 h-5" /> Enquiry Logged in LeadRescue AI
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Thank you, {submittedLead.customerName}. Your request for {submittedLead.serviceRequested} is now active in the Lead Inbox with a welcome follow-up queued.
                </p>
                <div className="flex gap-3 pt-1">
                  <Link href={`/leads/${submittedLead.id}`} className="saas-btn-primary text-xs">
                    Inspect Lead in Dashboard
                  </Link>
                  <button type="button" onClick={() => setSubmittedLead(null)} className="saas-btn-secondary text-xs">
                    Submit Another
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnquiry} className="space-y-3">
                {error && <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs">{error}</div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input required placeholder="Full Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="saas-input" />
                  <input required placeholder="5-Digit ZIP Code *" value={form.zipCode} onChange={(e) => setForm({ ...form, zipCode: e.target.value })} className="saas-input" />
                  <input type="email" required placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="saas-input" />
                  <input required placeholder="Phone (+1 704-555-0199) *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="saas-input" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select value={form.serviceRequested} onChange={(e) => setForm({ ...form, serviceRequested: e.target.value })} className="saas-input">
                    <option>AC Repair & Diagnostics</option>
                    <option>Furnace & Heating Repair</option>
                    <option>Seasonal HVAC Tune-Up</option>
                    <option>New System Replacement Estimate</option>
                    <option>Smart Thermostat Installation</option>
                    <option>Indoor Air Quality & Duct Inspection</option>
                  </select>
                  <input placeholder="Preferred Appointment Time" value={form.preferredAppointmentTime} onChange={(e) => setForm({ ...form, preferredAppointmentTime: e.target.value })} className="saas-input" />
                </div>
                <textarea rows={2} placeholder="Describe your HVAC issue..." value={form.issueDescription} onChange={(e) => setForm({ ...form, issueDescription: e.target.value })} className="saas-input" />
                <label className="flex items-start gap-2 text-[11px] text-slate-300">
                  <input type="checkbox" checked={form.emailConsent} onChange={(e) => setForm({ ...form, emailConsent: e.target.checked })} className="mt-0.5 accent-cyan-400" />
                  <span>I consent to receive simulated email updates about this service request.</span>
                </label>
                <label className="flex items-start gap-2 text-[11px] text-slate-300">
                  <input type="checkbox" checked={form.smsConsent} onChange={(e) => setForm({ ...form, smsConsent: e.target.checked })} className="mt-0.5 accent-cyan-400" />
                  <span>I consent to simulated SMS appointment updates (Demo Mode).</span>
                </label>
                <button type="submit" disabled={submitting} className="saas-btn-primary w-full">
                  {submitting ? "Submitting..." : "Submit Service Request"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Transparent USD Service Tiers */}
      <section className="max-w-6xl mx-auto px-4 pb-16 grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { title: "AC & Heat Pump Repair", price: "$89 Diagnostic", desc: "Waived toward approved repair. Diagnostics & repair for central cooling systems." },
          { title: "Furnace & Heating Service", price: "24/7 Dispatch", desc: "Priority diagnostics for gas furnaces, electric heat strips, and blowers." },
          { title: "Seasonal Tune-Ups & Quotes", price: "$129 Tune-Up", desc: "21-point seasonal maintenance checkup and FREE replacement load quotes." },
        ].map((s) => (
          <div key={s.title} className="saas-card saas-card-hover p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-semibold text-white text-sm">{s.title}</h3>
              <span className="font-metric text-xs px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/25">
                {s.price}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-slate-800/80 bg-[#070d1b] py-6 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-cyan-400" /> 4120 South Blvd, Suite 210, Charlotte, NC 28209</div>
          <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-cyan-400" /> dispatch@summitairsolutions.example.com</div>
        </div>
      </footer>

      {/* Floating AI Widget */}
      {!chatOpen ? (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          className="fixed bottom-5 right-5 h-12 px-5 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-slate-950 font-semibold shadow-2xl flex items-center gap-2 text-sm hover:from-cyan-400 hover:to-sky-400 transition-all z-40"
        >
          <MessageCircle className="w-4 h-4" /> Chat with Summit Air AI
        </button>
      ) : (
        <div className="fixed bottom-5 right-5 w-[calc(100vw-2rem)] sm:w-96 bg-[#0b1324] rounded-2xl shadow-2xl border border-slate-700/80 flex flex-col h-[520px] z-50 overflow-hidden">
          <div className="px-4 py-3 bg-[#070d1b] border-b border-slate-800 text-white flex items-center justify-between">
            <span className="font-display text-sm font-semibold">Summit Air AI Assistant (24/7)</span>
            <button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat" className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs">
            {chatMessages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "customer" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-xl leading-relaxed ${
                    m.role === "customer"
                      ? "bg-cyan-500/20 border border-cyan-400/35 text-white"
                      : "bg-slate-900 border border-slate-800 text-slate-200"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {chatTyping && (
              <div className="flex justify-start">
                <div className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-cyan-200 inline-flex items-center gap-1.5">
                  <span className="inline-flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:300ms]" />
                  </span>
                  Summit Air AI is typing...
                </div>
              </div>
            )}
          </div>

          {offeredSlots.length > 0 && (
            <div className="px-3 py-2 border-t border-cyan-500/20 bg-cyan-500/8 flex flex-wrap gap-1.5">
              {offeredSlots.map((s, idx) => (
                <button
                  key={`${s.date}-${s.startTime}`}
                  type="button"
                  disabled={chatTyping}
                  onClick={() => runChatTurn(String(idx + 1))}
                  className="text-[11px] font-metric px-2.5 py-0.5 rounded-full bg-slate-900 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/20"
                >
                  {idx + 1}) {s.displayLabel || `${s.date} ${s.displayTime || s.startTime}`}
                </button>
              ))}
            </div>
          )}

          <div className="px-3 py-2 border-t border-slate-800 bg-slate-950/70 flex flex-wrap gap-1">
            {QUICK_TEST_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={chatTyping}
                onClick={() => runChatTurn(prompt)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-cyan-200 hover:border-cyan-400/45"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={sendChat} className="p-2.5 border-t border-slate-800 flex gap-2 bg-slate-900/60">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type your message..."
              className="saas-input py-1.5 text-xs flex-1"
            />
            <button type="submit" disabled={chatTyping} className="saas-btn-primary px-3 py-1.5">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
