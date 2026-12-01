"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { MessageSquare } from "lucide-react";

export default function CommunicationsPage() {
  const [comms, setComms] = useState<any[]>([]);
  const [channel, setChannel] = useState("All");

  useEffect(() => {
    const q = channel !== "All" ? `?channel=${encodeURIComponent(channel)}` : "";
    fetch(`/api/communications${q}`)
      .then((r) => r.json())
      .then((d) => setComms(d.communications || []));
  }, [channel]);

  return (
    <AppShell
      title="Communication Center"
      subtitle="Simulated Demo Timeline · All Email, SMS, AI Chat, and Internal Note logs"
    >
      <div className="flex gap-2 mb-5 flex-wrap">
        {["All", "Email", "SMS", "AI Chat", "Internal Note"].map((c) => (
          <button
            key={c}
            onClick={() => setChannel(c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              channel === c ? "bg-navy-900 text-white border-navy-900" : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {comms.map((c) => (
          <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-sky-600" />
                <span className="text-sm font-semibold text-slate-900">{c.customerName}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">{c.channel}</span>
                <span className="text-xs text-slate-500">{c.direction}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                  c.deliveryStatus.includes("Blocked") ? "bg-red-50 text-red-700" :
                  c.deliveryStatus.includes("Reply") ? "bg-emerald-50 text-emerald-700" :
                  "bg-amber-50 text-amber-800"
                }`}>
                  {c.deliveryStatus}
                </span>
                <span className="text-xs text-slate-400">{new Date(c.createdAt).toLocaleString("en-US")}</span>
              </div>
            </div>
            {c.subject && <div className="text-xs font-medium text-slate-700 mb-1">{c.subject}</div>}
            <p className="text-sm text-slate-600">{c.content}</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
