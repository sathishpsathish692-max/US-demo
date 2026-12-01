"use client";

import React, { useEffect, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import { Bot, Send, RotateCcw } from "lucide-react";
import { QUICK_TEST_PROMPTS } from "@/lib/format-us";

interface ChatMsg {
  role: "customer" | "assistant";
  content: string;
  engine?: string;
}

interface OfferedSlot {
  date: string;
  startTime: string;
  displayLabel?: string;
  displayTime?: string;
}

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm the Summit Air Solutions 24/7 AI receptionist. Ask about HVAC repairs, pricing, hours, or click a quick prompt below to test instant booking!",
      engine: "simulated_fallback",
    },
  ]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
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

      if (data.conversationId) setConversationId(data.conversationId);
      if (data.collectedFields) setCollected(data.collectedFields);
      setOfferedSlots(data.bookedAppointment ? [] : data.offeredSlots || []);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || data.error || "Unable to process message.",
          engine: data.engine,
        },
      ]);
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
      subtitle="Interactive customer qualification, USD pricing & deterministic booking simulator"
      onDemoReset={resetChat}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 flex flex-col h-[600px]">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Bot className="w-4 h-4 text-sky-600" /> Summit Air AI Receptionist (Simulated)
            </div>
            <button onClick={resetChat} className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900">
              <RotateCcw className="w-3.5 h-3.5" /> New Session
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "customer" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                    m.role === "customer"
                      ? "bg-navy-900 text-white"
                      : "bg-slate-100 text-slate-900 border border-slate-200"
                  }`}
                >
                  <p>{m.content}</p>
                  {m.engine && (
                    <div className="text-[10px] text-slate-500 mt-1">Engine: {m.engine}</div>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-xl px-4 py-2.5 text-xs bg-slate-100 text-slate-500 border border-slate-200 inline-flex items-center gap-2">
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
            <div className="px-3 py-2 border-t border-sky-100 bg-sky-50/70 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-sky-800 mr-1">Quick pick slot:</span>
              {offeredSlots.map((s, idx) => (
                <button
                  key={`${s.date}-${s.startTime}`}
                  type="button"
                  disabled={sending}
                  onClick={() => runTurn(String(idx + 1))}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-sky-200 text-sky-700 hover:bg-sky-100 font-medium"
                >
                  {idx + 1}) {s.displayLabel || `${s.date} ${s.displayTime || s.startTime}`}
                </button>
              ))}
            </div>
          )}

          <div className="px-3 py-2 border-t border-slate-100 bg-slate-50 flex flex-wrap gap-1.5">
            {QUICK_TEST_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => runTurn(prompt)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700 hover:bg-sky-100 font-medium"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={sendMessage} className="p-3 border-t border-slate-200 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Try a chip above or: "My furnace is broken in 28209, Alex Rivera, +1 (704) 555-0199"'
              className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 disabled:opacity-50"
            >
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Qualification State</h2>
          <p className="text-xs text-slate-500">
            The AI assistant collects fields and books real open technician slots in 12-hour AM/PM format.
          </p>
          <div className="space-y-2 text-xs">
            {Object.keys(collected).length === 0 ? (
              <div className="text-slate-400">No fields extracted yet.</div>
            ) : (
              Object.entries(collected).map(([k, v]) => (
                <div key={k} className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">{k}</span>
                  <span className="font-medium text-slate-800">{String(v)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
