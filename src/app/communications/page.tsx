"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { CardSkeleton, DeliveryStatusBadge, EmptyState } from "@/components/StatusBadges";
import { useToast } from "@/components/ToastProvider";
import { MessageSquare, Search, Copy, FileText, ArrowUpRight, ArrowDownLeft } from "lucide-react";

const TEMPLATES = [
  {
    name: "Fast AC Diagnostic Follow-up",
    channel: "SMS",
    body: "Hi {name}, Summit Air Solutions here! We saw your AC diagnostic request in ZIP {zip}. Our $89 diagnostic fee is waived toward any repair—want us to reserve tomorrow at 9:00 AM or 1:00 PM ET?",
  },
  {
    name: "Seasonal $129 Tune-Up Offer",
    channel: "Email",
    body: "Hi {name}, thanks for reaching out to Summit Air Solutions. Our 21-point seasonal HVAC tune-up is $129 flat rate. Reply with your preferred morning or afternoon window and we will confirm your tech!",
  },
  {
    name: "High-Value Replacement Quote",
    channel: "Email",
    body: "Hi {name}, our senior HVAC comfort advisor can visit your home for a complimentary load calculation and replacement estimate. Would tomorrow at 10:00 AM ET work for you?",
  },
];

export default function CommunicationsPage() {
  const { pushToast } = useToast();
  const [comms, setComms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [channel, setChannel] = useState("All");
  const [query, setQuery] = useState("");

  const loadComms = () => {
    setLoading(true);
    const q = channel !== "All" ? `?channel=${encodeURIComponent(channel)}` : "";
    fetch(`/api/communications${q}`)
      .then((r) => r.json())
      .then((d) => setComms(d.communications || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadComms();
  }, [channel]);

  const filtered = query.trim()
    ? comms.filter((c) => {
        const s = query.toLowerCase();
        return (
          (c.customerName || "").toLowerCase().includes(s) ||
          (c.subject || "").toLowerCase().includes(s) ||
          (c.content || "").toLowerCase().includes(s)
        );
      })
    : comms;

  function copyTemplate(tpl: (typeof TEMPLATES)[number]) {
    navigator.clipboard?.writeText(tpl.body);
    pushToast({
      kind: "success",
      title: "Template Copied",
      description: `Copied "${tpl.name}" to clipboard.`,
    });
  }

  return (
    <AppShell
      title="Communication Center"
      subtitle="Simulated Demo Timeline · Unified Email, SMS, AI Chat & Internal Note logs"
      onDemoReset={loadComms}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex gap-2 flex-wrap">
          {["All", "Email", "SMS", "AI Chat", "Internal Note"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setChannel(c)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                channel === c
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/35"
                  : "bg-slate-900/80 text-slate-400 border-slate-800 hover:text-white"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter messages..."
            className="saas-input pl-8 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          {loading ? (
            <CardSkeleton rows={5} />
          ) : filtered.length === 0 ? (
            <div className="saas-card">
              <EmptyState
                icon={MessageSquare}
                title="No communication logs match filter"
                description="Send a simulated SMS/Email from any Lead Detail page or run a demo follow-up."
              />
            </div>
          ) : (
            filtered.map((c) => (
              <div key={c.id} className="saas-card saas-card-hover p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`p-1.5 rounded-lg border ${
                        c.direction === "Inbound"
                          ? "bg-cyan-500/15 border-cyan-400/30 text-cyan-300"
                          : "bg-violet-500/15 border-violet-400/30 text-violet-300"
                      }`}
                    >
                      {c.direction === "Inbound" ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <Link
                      href={`/leads/${c.leadId}`}
                      className="text-sm font-semibold text-white hover:text-cyan-300"
                    >
                      {c.customerName}
                    </Link>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 border border-slate-700/70">
                      {c.channel}
                    </span>
                    <span className="text-xs text-slate-400">{c.direction}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <DeliveryStatusBadge status={c.deliveryStatus} />
                    <span className="font-metric text-[11px] text-slate-400">
                      {new Date(c.createdAt).toLocaleString("en-US")}
                    </span>
                  </div>
                </div>
                {c.subject && <div className="text-xs font-medium text-cyan-200">{c.subject}</div>}
                <p className="text-sm text-slate-300 leading-relaxed">{c.content}</p>
              </div>
            ))
          )}
        </div>

        {/* Message Templates Panel */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="saas-card p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-cyan-400" /> Approved HVAC Templates
            </h2>
            <p className="text-xs text-slate-400">
              One-click US HVAC outreach copy for Lead Detail &amp; Follow-up composers.
            </p>
            <div className="space-y-3">
              {TEMPLATES.map((tpl) => (
                <div key={tpl.name} className="p-3.5 rounded-xl bg-slate-950/65 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{tpl.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/25">
                      {tpl.channel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{tpl.body}</p>
                  <button
                    type="button"
                    onClick={() => copyTemplate(tpl)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
                  >
                    <Copy className="w-3 h-3" /> Copy template
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
