"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import {
  Bot,
  Send,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  CalendarCheck,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { formatTime12h, QUICK_TEST_PROMPTS } from "@/lib/format-us";

interface ChatMsg {
  role: "customer" | "assistant";
  content: string;
  engine?: string;
  isError?: boolean;
}

interface OfferedSlot {
  date: string;
  startTime: string;
  displayLabel?: string;
  displayTime?: string;
}

export default function AIAssistantPage() {
  const { pushToast } = useToast();
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm the Summit Air Solutions 24/7 AI receptionist. Ask about HVAC repairs, USD pricing, hours, or click a quick prompt below to test instant slot booking!",
      engine: "simulated_fallback",
    },
  ]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [leadStatus, setLeadStatus] = useState<string | null>(null);
  const [bookedAppt, setBookedAppt] = useState<any>(null);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [collected, setCollected] = useState<Record<string, unknown>>({});
  const [offeredSlots, setOfferedSlots] = useState<OfferedSlot[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  async function runTurn(text: string) {
    if (!text.trim() || sending) return;
    const clean = text.trim();
    setErrorMsg(null);
    setMessages((prev) => [...prev, { role: "customer", content: clean }]);
    setSending(true);
    const startedAt = Date.now();

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: clean }),
      });
      const data = await res.json();
      const targetDelay = 650 + Math.floor(Math.random() * 250);
      const remaining = Math.max(0, targetDelay - (Date.now() - startedAt));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));

      if (!res.ok) {
        const err = data.error || "Unable to reach AI responder.";
        setErrorMsg(err);
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: err, isError: true },
        ]);
        return;
      }

      if (data.conversationId) setConversationId(data.conversationId);
      if (data.leadId) setLeadId(data.leadId);
      if (data.leadStatus) setLeadStatus(data.leadStatus);
      if (data.collectedFields) setCollected(data.collectedFields);
      if (data.bookedAppointment) {
        setBookedAppt(data.bookedAppointment);
        setOfferedSlots([]);
        pushToast({
          kind: "success",
          title: "Appointment Booked by AI",
          description: `${data.bookedAppointment.appointmentDate} at ${formatTime12h(data.bookedAppointment.startTime)} ET`,
        });
      } else {
        setOfferedSlots(data.offeredSlots || []);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "How else can Summit Air Solutions help today?",
          engine: data.engine,
        },
      ]);
    } catch {
      setErrorMsg("Network error communicating with /api/ai/chat.");
    } finally {
      setSending(false);
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput("");
    await runTurn(text);
  }

  function resetChat() {
    setConversationId(null);
    setLeadId(null);
    setLeadStatus(null);
    setBookedAppt(null);
    setErrorMsg(null);
    setCollected({});
    setOfferedSlots([]);
    setMessages([
      {
        role: "assistant",
        content:
          "Started a fresh simulated customer session. How can Summit Air Solutions help you today?",
        engine: "simulated_fallback",
      },
    ]);
  }

  return (
    <AppShell
      title="AI Lead Assistant"
      subtitle="Interactive customer qualification, USD pricing & deterministic slot booking workspace"
      onDemoReset={resetChat}
      actions={
        <button type="button" onClick={resetChat} className="saas-btn-secondary text-xs">
          <RotateCcw className="w-3.5 h-3.5 text-cyan-400" /> New Chat Session
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Conversation Workspace */}
        <div className="lg:col-span-8 saas-card flex flex-col h-[640px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/80 bg-slate-900/60 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <div className="font-display text-sm font-semibold text-white">
                  Summit Air AI Receptionist
                </div>
                <div className="text-[11px] text-slate-400">
                  Simulated US HVAC Copilot · 12-hour AM/PM slot reservation
                </div>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-metric bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              Online 24/7
            </span>
          </div>

          {errorMsg && (
            <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "customer" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === "customer"
                      ? "bg-gradient-to-br from-cyan-500/25 to-sky-600/20 text-white border border-cyan-400/35"
                      : m.isError
                        ? "bg-rose-500/15 text-rose-200 border border-rose-500/35"
                        : "bg-slate-900/90 text-slate-100 border border-slate-800"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.engine && (
                    <div className="text-[10px] font-metric text-slate-400 mt-1.5">
                      engine: {m.engine}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-2.5 text-xs bg-slate-900/90 text-cyan-200 border border-slate-800 inline-flex items-center gap-2.5">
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
            <div className="px-4 py-2.5 border-t border-cyan-500/20 bg-cyan-500/8 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-cyan-200">Pick open slot:</span>
              {offeredSlots.map((s, idx) => (
                <button
                  key={`${s.date}-${s.startTime}`}
                  type="button"
                  disabled={sending}
                  onClick={() => runTurn(String(idx + 1))}
                  className="text-[11px] font-metric px-3 py-1 rounded-full bg-slate-900 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/20 transition-colors"
                >
                  {idx + 1}) {s.displayLabel || `${s.date} ${s.displayTime || s.startTime}`}
                </button>
              ))}
            </div>
          )}

          {/* Suggested Prompt Chips */}
          <div className="px-4 py-2.5 border-t border-slate-800/80 bg-slate-950/60 flex flex-wrap gap-1.5">
            {QUICK_TEST_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => runTurn(prompt)}
                className="text-[11px] px-3 py-1 rounded-full bg-slate-900 border border-slate-700/80 text-cyan-200 hover:border-cyan-400/50 hover:bg-cyan-500/10 transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={sendMessage} className="p-3.5 border-t border-slate-800/80 bg-slate-900/50 flex gap-2.5">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Try a prompt above or: "Furnace repair in 28209, Alex Rivera, +1 (704) 555-0199"'
              className="saas-input flex-1"
            />
            <button type="submit" disabled={sending} className="saas-btn-primary shrink-0">
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>

        {/* Right Context & Qualification Inspector */}
        <div className="lg:col-span-4 space-y-5">
          <div className="saas-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-violet-400" /> Live Qualification State
              </h2>
              {leadStatus && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-200 border border-violet-400/30">
                  {leadStatus}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Extracts HVAC intent, 5-digit ZIP service eligibility, contact details, and schedules open technician windows.
            </p>

            <div className="space-y-2 text-xs">
              {Object.keys(collected).length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-slate-500 text-center">
                  No qualification fields extracted yet. Send a message or click a prompt chip.
                </div>
              ) : (
                Object.entries(collected).map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/65 border border-slate-800/80"
                  >
                    <span className="text-slate-400 font-metric">{k}</span>
                    <span className="font-medium text-cyan-200 truncate">{String(v)}</span>
                  </div>
                ))
              )}
            </div>

            {leadId && (
              <Link
                href={`/leads/${leadId}`}
                className="saas-btn-secondary w-full text-xs"
              >
                Open Linked Lead Record <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {bookedAppt && (
            <div className="saas-card p-5 border-emerald-500/35 bg-emerald-500/8 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-display font-semibold">
                <CalendarCheck className="w-4 h-4" /> Appointment Confirmed
              </div>
              <div className="text-xs text-slate-200">{bookedAppt.serviceType}</div>
              <div className="font-metric text-xs text-emerald-200">
                {bookedAppt.appointmentDate} · {formatTime12h(bookedAppt.startTime)} ET
              </div>
              <Link href="/calendar" className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline pt-1">
                View on Calendar <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          )}

          <div className="saas-card p-5 space-y-3">
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-400">
              1-Click Full Booking Scenario
            </h3>
            <button
              type="button"
              disabled={sending}
              onClick={() => runTurn("My furnace stopped working in 28209, I am Samira Patel, samira@example.com, urgent")}
              className="w-full text-left p-3 rounded-xl bg-slate-950/65 border border-slate-800 hover:border-cyan-400/40 text-xs text-slate-300 space-y-1 transition-colors"
            >
              <div className="font-semibold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" /> Simulate Emergency Intake
              </div>
              <p className="text-[11px] text-slate-400">
                Qualifies ZIP 28209 + offers open slots immediately.
              </p>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
