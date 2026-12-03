"use client";

import React, { useCallback, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CardSkeleton } from "@/components/StatusBadges";
import { useToast } from "@/components/ToastProvider";
import { Save, RotateCcw, AlertTriangle, Building2, Wrench, ShieldCheck, Cpu } from "lucide-react";

export default function SettingsPage() {
  const { pushToast } = useToast();
  const [settings, setSettings] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [zipText, setZipText] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadSettings = useCallback(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        setSettings(d.settings);
        setServices(d.services || []);
        setZipText((d.settings?.serviceZipCodes || []).join(", "));
      });
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const serviceZipCodes = zipText
        .split(",")
        .map((z) => z.trim())
        .filter((z) => /^\d{5}$/.test(z));

      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, serviceZipCodes, services }),
      });
      const d = await res.json();
      if (res.ok) {
        setSettings(d.settings);
        setServices(d.services || services);
        pushToast({
          kind: "success",
          title: "Settings Saved",
          description: "Business profile, service catalog, and AI instructions persisted.",
        });
      } else {
        pushToast({ kind: "error", title: "Validation Error", description: d.error || "Failed to save settings." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function executeReset() {
    setResetting(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const d = await res.json();
      if (res.ok) {
        setConfirmReset(false);
        pushToast({
          kind: "success",
          title: "Demo Reset Complete",
          description: d.message || "Restored initial Summit Air Solutions dataset.",
        });
        loadSettings();
      }
    } finally {
      setResetting(false);
    }
  }

  if (!settings) {
    return (
      <AppShell title="Business Settings">
        <CardSkeleton rows={6} />
      </AppShell>
    );
  }

  const integrations = [
    { name: "AI Receptionist Engine", status: "Simulated Fallback Active", mode: "Local Rule-Based Engine" },
    { name: "SMS Dispatch (Twilio)", status: settings.smsEnabled ? "Configured" : "Simulated Demo Mode", mode: "No external webhook" },
    { name: "Email Delivery", status: settings.emailEnabled ? "Configured" : "Simulated Demo Mode", mode: "Logged locally" },
    { name: "Google Calendar Sync", status: settings.googleCalendarConnected ? "Connected" : "Internal Calendar Only", mode: "Not connected" },
  ];

  return (
    <AppShell
      title="Business Settings"
      subtitle="Configure Summit Air Solutions profile, HVAC services, AI instructions, and simulation preferences"
      onDemoReset={loadSettings}
    >
      <form onSubmit={handleSave} className="space-y-6 mb-6">
        {/* Business Profile Card */}
        <div className="saas-card p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
            <Building2 className="w-4 h-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Business Profile &amp; Scheduling</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Business Name</label>
              <input
                value={settings.businessName}
                onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Business Email</label>
              <input
                value={settings.businessEmail}
                onChange={(e) => setSettings({ ...settings, businessEmail: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Business Phone</label>
              <input
                value={settings.businessPhone}
                onChange={(e) => setSettings({ ...settings, businessPhone: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Business Address</label>
              <input
                value={settings.businessAddress}
                onChange={(e) => setSettings({ ...settings, businessAddress: e.target.value })}
                className="saas-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Timezone</label>
              <select
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="saas-input"
              >
                <option value="America/New_York">America/New_York (Eastern)</option>
                <option value="America/Chicago">America/Chicago (Central)</option>
                <option value="America/Denver">America/Denver (Mountain)</option>
                <option value="America/Los_Angeles">America/Los_Angeles (Pacific)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Appointment Duration (Minutes)</label>
              <input
                type="number"
                min={15}
                max={240}
                value={settings.appointmentDurationMinutes}
                onChange={(e) =>
                  setSettings({ ...settings, appointmentDurationMinutes: Number(e.target.value) })
                }
                className="saas-input font-metric"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Service ZIP Codes (comma-separated 5-digit US ZIPs)
            </label>
            <input value={zipText} onChange={(e) => setZipText(e.target.value)} className="saas-input font-metric" />
          </div>
        </div>

        {/* Service Catalog Card */}
        <div className="saas-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
            <Wrench className="w-4 h-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">HVAC Service Catalog</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {services.map((srv, idx) => (
              <div key={srv.id || idx} className="p-3.5 rounded-xl bg-slate-950/65 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{srv.name}</span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={srv.isActive !== false}
                      onChange={(e) => {
                        const next = [...services];
                        next[idx] = { ...srv, isActive: e.target.checked };
                        setServices(next);
                      }}
                      className="accent-cyan-400"
                    />
                    Active
                  </label>
                </div>
                <div className="text-[11px] text-slate-400">{srv.description}</div>
                <div className="flex items-center justify-between text-[11px] font-metric text-cyan-300">
                  <span>{srv.category}</span>
                  <span>{srv.defaultDurationMinutes} min</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Instructions & Demo Preferences */}
        <div className="saas-card p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
            <Cpu className="w-4 h-4 text-violet-400" />
            <h2 className="font-display text-sm font-semibold text-white">AI Assistant &amp; Compliance Rules</h2>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">AI Assistant System Instructions</label>
            <textarea
              rows={3}
              value={settings.aiInstructions}
              onChange={(e) => setSettings({ ...settings, aiInstructions: e.target.value })}
              className="saas-input"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-200">
              <input
                type="checkbox"
                checked={settings.demoMode}
                onChange={(e) => setSettings({ ...settings, demoMode: e.target.checked })}
                className="accent-cyan-400"
              />
              Demo Simulation Mode (Keep external SMS/Email/Calendar disabled)
            </label>
            <button type="submit" disabled={saving} className="saas-btn-primary">
              <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>
      </form>

      {/* Integration Status Matrix */}
      <div className="saas-card p-6 mb-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <h2 className="font-display text-sm font-semibold text-white">Integration &amp; Simulation Status</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {integrations.map((item) => (
            <div key={item.name} className="p-3.5 rounded-xl bg-slate-950/65 border border-slate-800 space-y-1">
              <div className="text-xs font-semibold text-white">{item.name}</div>
              <div className="text-[11px] font-medium text-amber-300">{item.status}</div>
              <div className="text-[11px] text-slate-500">{item.mode}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Reset Demo Environment */}
      <div className="saas-card border-amber-500/35 bg-amber-500/5 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-display text-sm font-semibold text-amber-200">Reset Demo Environment</h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Restores all 18 fictional leads, appointments, follow-ups, communications, and settings to the Summit Air Solutions baseline.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-semibold hover:bg-amber-300 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
        </button>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset Demo Environment?"
        description="Resetting demo data will erase any leads, appointments, notes, and settings modifications created during testing and restore the initial 18-lead Summit Air Solutions dataset."
        confirmLabel="Confirm Reset"
        busy={resetting}
        onCancel={() => setConfirmReset(false)}
        onConfirm={executeReset}
      />
    </AppShell>
  );
}
