"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { formatTime12h, formatUsd } from "@/lib/format-us";
import { Search, Plus, Trash2, ExternalLink } from "lucide-react";

interface Lead {
  id: string;
  customerName: string;
  email: string | null;
  phone: string | null;
  zipCode: string | null;
  serviceRequested: string;
  leadSource: string;
  status: string;
  priority: string;
  estimatedValueUsd?: number;
  createdAt: string;
  latestAppointment?: { appointmentDate: string; startTime: string; status: string } | null;
}

const STATUSES = ["All", "New", "Contacted", "Qualified", "Appointment Booked", "Closed", "Lost"];
const SOURCES = ["All", "Website Form", "AI Chat Widget", "Phone Enquiry", "Google Business", "Referral", "Manual Entry"];
const PRIORITIES = ["All", "Low", "Medium", "High", "Urgent"];

export default function LeadInboxPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [source, setSource] = useState("All");
  const [priority, setPriority] = useState("All");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    customerName: "",
    email: "",
    phone: "",
    zipCode: "",
    serviceRequested: "AC Repair & Diagnostics",
    priority: "Medium",
    issueDescription: "",
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadLeads = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (status !== "All") params.set("status", status);
    if (source !== "All") params.set("source", source);
    if (priority !== "All") params.set("priority", priority);
    if (search.trim()) params.set("search", search.trim());

    fetch(`/api/leads?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setLeads(d.leads || []))
      .finally(() => setLoading(false));
  }, [status, source, priority, search]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, leadSource: "Manual Entry", emailConsent: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || "Failed to create lead.");
      return;
    }
    setShowCreate(false);
    setForm({
      customerName: "",
      email: "",
      phone: "",
      zipCode: "",
      serviceRequested: "AC Repair & Diagnostics",
      priority: "Medium",
      issueDescription: "",
    });
    loadLeads();
  }

  async function handleStatusChange(id: string, nextStatus: string) {
    await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    loadLeads();
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete demo lead "${name}"? This cannot be undone.`)) return;
    await fetch(`/api/leads/${id}`, { method: "DELETE" });
    loadLeads();
  }

  return (
    <AppShell title="Lead Inbox" subtitle="Search, filter, qualify, and manage incoming service leads">
      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-5 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone, ZIP, service..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            {STATUSES.map((s) => <option key={s} value={s}>Status: {s}</option>)}
          </select>
          <select value={source} onChange={(e) => setSource(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            {SOURCES.map((s) => <option key={s} value={s}>Source: {s}</option>)}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            {PRIORITIES.map((p) => <option key={p} value={p}>Priority: {p}</option>)}
          </select>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-medium hover:bg-navy-800"
        >
          <Plus className="w-4 h-4" /> Add Demo Lead
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-200 p-5 mb-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">New Manual Demo Lead</h2>
            {feedback && <span className="text-xs text-red-600">{feedback}</span>}
          </div>
          <input required placeholder="Customer Name *" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          <input placeholder="Phone (e.g. 704-555-0192)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          <input placeholder="5-Digit ZIP (e.g. 28209)" value={form.zipCode} onChange={(e) => setForm({ ...form, zipCode: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          <select value={form.serviceRequested} onChange={(e) => setForm({ ...form, serviceRequested: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            <option>AC Repair & Diagnostics</option>
            <option>Furnace & Heating Repair</option>
            <option>Seasonal HVAC Tune-Up</option>
            <option>New System Replacement Estimate</option>
            <option>Smart Thermostat Installation</option>
            <option>Indoor Air Quality & Duct Inspection</option>
          </select>
          <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
            <option>Low</option>
            <option>Medium</option>
            <option>High</option>
            <option>Urgent</option>
          </select>
          <input placeholder="Issue description..." value={form.issueDescription} onChange={(e) => setForm({ ...form, issueDescription: e.target.value })} className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg">Cancel</button>
            <button type="submit" className="px-4 py-2 text-sm bg-sky-600 text-white rounded-lg font-medium hover:bg-sky-700">Create Lead</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">Service & ZIP</th>
              <th className="py-3 px-4">Source</th>
              <th className="py-3 px-4">Priority</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Appointment</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading leads...</td></tr>
            ) : leads.length === 0 ? (
              <tr><td colSpan={7} className="py-8 text-center text-slate-500">No leads match your filters.</td></tr>
            ) : (
              leads.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <Link href={`/leads/${l.id}`} className="font-medium text-slate-900 hover:text-sky-600">
                      {l.customerName}
                    </Link>
                    <div className="text-xs text-slate-500">{l.email || l.phone || "No contact"}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-slate-800">{l.serviceRequested}</div>
                    <div className="text-xs text-slate-500">ZIP: {l.zipCode || "—"} · Est. {formatUsd(l.estimatedValueUsd)}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{l.leadSource}</td>
                  <td className="py-3 px-4">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      l.priority === "Urgent" ? "bg-red-100 text-red-700" :
                      l.priority === "High" ? "bg-amber-100 text-amber-800" :
                      "bg-slate-100 text-slate-700"
                    }`}>
                      {l.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={l.status}
                      onChange={(e) => handleStatusChange(l.id, e.target.value)}
                      className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white"
                    >
                      {STATUSES.filter((s) => s !== "All").map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {l.latestAppointment ? `${l.latestAppointment.appointmentDate} ${formatTime12h(l.latestAppointment.startTime)}` : "Not booked"}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <Link href={`/leads/${l.id}`} className="inline-flex items-center text-xs font-medium text-sky-600 hover:underline">
                      Open <ExternalLink className="w-3 h-3 ml-1" />
                    </Link>
                    <button onClick={() => handleDelete(l.id, l.customerName)} className="text-slate-400 hover:text-red-600" aria-label="Delete lead">
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
