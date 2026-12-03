"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { ConfirmDialog, ModalDialog } from "@/components/ConfirmDialog";
import { CardSkeleton, EmptyState, LeadStatusBadge, PriorityBadge } from "@/components/StatusBadges";
import { useToast } from "@/components/ToastProvider";
import { formatTime12h, formatUsd } from "@/lib/format-us";
import { Search, Plus, Trash2, ExternalLink, Inbox } from "lucide-react";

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
  qualificationScore?: number;
  estimatedValueUsd?: number;
  createdAt: string;
  latestAppointment?: { appointmentDate: string; startTime: string; status: string } | null;
}

const STATUSES = ["All", "New", "Contacted", "Qualified", "Appointment Booked", "Closed", "Lost"];
const SOURCES = ["All", "Website Form", "AI Chat Widget", "Phone Enquiry", "Google Business", "Referral", "Manual Entry"];
const PRIORITIES = ["All", "Low", "Medium", "High", "Urgent"];

function LeadInboxContent() {
  const searchParams = useSearchParams();
  const { pushToast } = useToast();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [source, setSource] = useState("All");
  const [priority, setPriority] = useState("All");

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    customerName: "",
    email: "",
    phone: "",
    zipCode: "",
    serviceRequested: "AC Repair & Diagnostics",
    priority: "Medium",
    issueDescription: "",
  });

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (searchParams.get("create") === "1") {
      setCreateOpen(true);
    }
  }, [searchParams]);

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
      .catch(() => pushToast({ kind: "error", title: "Load Error", description: "Unable to load leads." }))
      .finally(() => setLoading(false));
  }, [status, source, priority, search, pushToast]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, leadSource: "Manual Entry", emailConsent: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to create lead.");
        return;
      }
      setCreateOpen(false);
      setForm({
        customerName: "",
        email: "",
        phone: "",
        zipCode: "",
        serviceRequested: "AC Repair & Diagnostics",
        priority: "Medium",
        issueDescription: "",
      });
      pushToast({
        kind: "success",
        title: "Lead Created",
        description: `${data.lead.customerName} added to pipeline.`,
      });
      loadLeads();
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: string) {
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      pushToast({ kind: "info", title: "Status Updated", description: `Lead moved to ${nextStatus}.` });
      loadLeads();
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/leads/${deleteTarget.id}`, { method: "DELETE" });
      if (res.ok) {
        pushToast({
          kind: "success",
          title: "Lead Deleted",
          description: `Removed "${deleteTarget.name}" from demo store.`,
        });
        setDeleteTarget(null);
        loadLeads();
      }
    } finally {
      setDeleting(false);
    }
  }

  const pipelineTotal = leads.reduce((sum, l) => sum + Number(l.estimatedValueUsd || 0), 0);
  const urgentHighCount = leads.filter((l) => l.priority === "Urgent" || l.priority === "High").length;
  const bookedCount = leads.filter((l) => l.status === "Appointment Booked" || l.status === "Closed").length;

  return (
    <AppShell
      title="Lead Inbox"
      subtitle="Search, filter, qualify, and manage incoming US HVAC service leads"
      onDemoReset={loadLeads}
      actions={
        <button type="button" onClick={() => setCreateOpen(true)} className="saas-btn-primary text-xs">
          <Plus className="w-4 h-4" /> Add Demo Lead
        </button>
      }
    >
      {/* Pipeline Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="saas-card px-4 py-3">
          <div className="text-[11px] text-slate-400">Matching Leads</div>
          <div className="font-metric text-xl font-bold text-white mt-0.5">{leads.length}</div>
        </div>
        <div className="saas-card px-4 py-3">
          <div className="text-[11px] text-slate-400">Est. Pipeline Value</div>
          <div className="font-metric text-xl font-bold text-cyan-300 mt-0.5">{formatUsd(pipelineTotal)}</div>
        </div>
        <div className="saas-card px-4 py-3">
          <div className="text-[11px] text-slate-400">Urgent / High Priority</div>
          <div className="font-metric text-xl font-bold text-amber-300 mt-0.5">{urgentHighCount}</div>
        </div>
        <div className="saas-card px-4 py-3">
          <div className="text-[11px] text-slate-400">Booked / Closed</div>
          <div className="font-metric text-xl font-bold text-emerald-300 mt-0.5">{bookedCount}</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="saas-card p-4 mb-5 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone, ZIP, service..."
              className="saas-input pl-9"
            />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="saas-input w-auto min-w-[140px]">
            {STATUSES.map((s) => (
              <option key={s} value={s}>Status: {s}</option>
            ))}
          </select>
          <select value={source} onChange={(e) => setSource(e.target.value)} className="saas-input w-auto min-w-[150px]">
            {SOURCES.map((s) => (
              <option key={s} value={s}>Source: {s}</option>
            ))}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} className="saas-input w-auto min-w-[130px]">
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>Priority: {p}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Data View */}
      {loading ? (
        <CardSkeleton rows={6} />
      ) : leads.length === 0 ? (
        <div className="saas-card">
          <EmptyState
            icon={Inbox}
            title="No leads match current filters"
            description="Try clearing search or filter dropdowns, or add a new demo lead."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatus("All");
                  setSource("All");
                  setPriority("All");
                }}
                className="saas-btn-secondary text-xs"
              >
                Reset Filters
              </button>
            }
          />
        </div>
      ) : (
        <>
          {/* Desktop / Tablet Semantic Table */}
          <div className="hidden md:block saas-card overflow-hidden">
            <div className="responsive-table-wrap" tabIndex={0} role="region" aria-label="Lead inbox table">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Service &amp; Value</th>
                    <th className="py-3.5 px-4">Source</th>
                    <th className="py-3.5 px-4">Priority</th>
                    <th className="py-3.5 px-4">Score</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Appointment</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {leads.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-800/35 transition-colors">
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/leads/${l.id}`}
                          className="font-semibold text-white hover:text-cyan-300 transition-colors"
                        >
                          {l.customerName}
                        </Link>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {l.email || l.phone || "No contact"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-200 font-medium">{l.serviceRequested}</div>
                        <div className="text-xs text-slate-400 font-metric mt-0.5">
                          ZIP {l.zipCode || "—"} · {formatUsd(l.estimatedValueUsd)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300">{l.leadSource}</td>
                      <td className="py-3.5 px-4">
                        <PriorityBadge priority={l.priority} />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 min-w-[78px]">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400"
                              style={{ width: `${Math.min(100, l.qualificationScore || 65)}%` }}
                            />
                          </div>
                          <span className="font-metric text-[11px] text-slate-300">
                            {l.qualificationScore ?? "—"}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={l.status}
                          onChange={(e) => handleStatusChange(l.id, e.target.value)}
                          aria-label={`Change status for ${l.customerName}`}
                          className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                        >
                          {STATUSES.filter((s) => s !== "All").map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-metric text-slate-300 whitespace-nowrap">
                        {l.latestAppointment
                          ? `${l.latestAppointment.appointmentDate} ${formatTime12h(l.latestAppointment.startTime)}`
                          : "Unscheduled"}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2.5">
                        <Link
                          href={`/leads/${l.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id: l.id, name: l.customerName })}
                          className="text-slate-500 hover:text-rose-400 transition-colors"
                          aria-label={`Delete ${l.customerName}`}
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card Layout */}
          <div className="md:hidden space-y-3">
            {leads.map((l) => (
              <div key={l.id} className="saas-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/leads/${l.id}`} className="font-semibold text-white text-sm block truncate">
                      {l.customerName}
                    </Link>
                    <div className="text-xs text-slate-400 truncate">
                      {l.serviceRequested} · {formatUsd(l.estimatedValueUsd)}
                    </div>
                  </div>
                  <PriorityBadge priority={l.priority} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>{l.email || l.phone || "No contact"}</span>
                  <LeadStatusBadge status={l.status} />
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <select
                    value={l.status}
                    onChange={(e) => handleStatusChange(l.id, e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    {STATUSES.filter((s) => s !== "All").map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-3">
                    <Link href={`/leads/${l.id}`} className="text-xs font-medium text-cyan-300">
                      Open Detail
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: l.id, name: l.customerName })}
                      className="text-rose-400 p-1"
                      aria-label={`Delete ${l.customerName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Quick Create Lead Modal */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Manual Demo Lead"
        subtitle="Creates a persisted HVAC lead with automatic welcome follow-up"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Customer Name *</label>
              <input
                required
                autoFocus
                placeholder="Jordan Taylor"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">5-Digit ZIP Code</label>
              <input
                placeholder="28209"
                value={form.zipCode}
                onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Email</label>
              <input
                type="email"
                placeholder="jordan@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Phone</label>
              <input
                placeholder="+1 (704) 555-0192"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">HVAC Service</label>
              <select
                value={form.serviceRequested}
                onChange={(e) => setForm({ ...form, serviceRequested: e.target.value })}
                className="saas-input"
              >
                <option>AC Repair & Diagnostics</option>
                <option>Furnace & Heating Repair</option>
                <option>Seasonal HVAC Tune-Up</option>
                <option>New System Replacement Estimate</option>
                <option>Smart Thermostat Installation</option>
                <option>Indoor Air Quality & Duct Inspection</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="saas-input"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
                <option>Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Issue Description</label>
            <textarea
              rows={2}
              placeholder="Describe cooling/heating symptoms or homeowner request..."
              value={form.issueDescription}
              onChange={(e) => setForm({ ...form, issueDescription: e.target.value })}
              className="saas-input"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="saas-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={creating} className="saas-btn-primary">
              {creating ? "Creating..." : "Create Lead"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        danger
        title="Delete Demo Lead?"
        description={`Are you sure you want to delete "${deleteTarget?.name || ""}"? Related simulated records will also be removed until you reset demo data.`}
        confirmLabel="Delete Lead"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </AppShell>
  );
}

export default function LeadInboxPage() {
  return (
    <Suspense fallback={<AppShell title="Lead Inbox"><CardSkeleton rows={5} /></AppShell>}>
      <LeadInboxContent />
    </Suspense>
  );
}
