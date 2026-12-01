"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Save, RotateCcw, AlertTriangle } from "lucide-react";

export default function SettingsPage() {
  const [settings, setSettings] = useState<any>(null);
  const [zipText, setZipText] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        setSettings(d.settings);
        setZipText((d.settings?.serviceZipCodes || []).join(", "));
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const serviceZipCodes = zipText
      .split(",")
      .map((z) => z.trim())
      .filter((z) => /^\d{5}$/.test(z));

    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...settings, serviceZipCodes }),
    });
    const d = await res.json();
    if (res.ok) {
      setSettings(d.settings);
      setFeedback("Business settings saved and persisted.");
    } else {
      setFeedback(d.error || "Failed to save settings.");
    }
  }

  async function handleDemoReset() {
    const confirmed = window.confirm(
      "WARNING: Resetting demo data will permanently erase any leads, appointments, notes, and settings changes you created and restore the initial Summit Air Solutions demo dataset. Continue?"
    );
    if (!confirmed) return;
    const res = await fetch("/api/demo/reset", { method: "POST" });
    const d = await res.json();
    setFeedback(d.message || "Demo data reset.");
    const refreshed = await fetch("/api/settings").then((r) => r.json());
    setSettings(refreshed.settings);
    setZipText((refreshed.settings?.serviceZipCodes || []).join(", "));
  }

  if (!settings) {
    return (
      <AppShell title="Business Settings">
        <div className="p-6 bg-white rounded-xl border border-slate-200 text-sm text-slate-500">Loading settings...</div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Business Settings" subtitle="Configure business profile, service area, hours, AI assistant rules, and demo mode">
      {feedback && (
        <div className="mb-4 p-3 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-sm">{feedback}</div>
      )}

      <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 p-6 space-y-5 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Business Name</label>
            <input value={settings.businessName} onChange={(e) => setSettings({ ...settings, businessName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Business Email</label>
            <input value={settings.businessEmail} onChange={(e) => setSettings({ ...settings, businessEmail: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Business Phone</label>
            <input value={settings.businessPhone} onChange={(e) => setSettings({ ...settings, businessPhone: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Business Address</label>
            <input value={settings.businessAddress} onChange={(e) => setSettings({ ...settings, businessAddress: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Timezone</label>
            <select value={settings.timezone} onChange={(e) => setSettings({ ...settings, timezone: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
              <option value="America/New_York">America/New_York (Eastern)</option>
              <option value="America/Chicago">America/Chicago (Central)</option>
              <option value="America/Denver">America/Denver (Mountain)</option>
              <option value="America/Los_Angeles">America/Los_Angeles (Pacific)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Appointment Duration (Minutes)</label>
            <input type="number" min={15} max={240} value={settings.appointmentDurationMinutes} onChange={(e) => setSettings({ ...settings, appointmentDurationMinutes: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Service ZIP Codes (comma-separated 5-digit US ZIPs)</label>
          <input value={zipText} onChange={(e) => setZipText(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">AI Assistant Instructions</label>
          <textarea rows={3} value={settings.aiInstructions} onChange={(e) => setSettings({ ...settings, aiInstructions: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        </div>

        <div className="flex items-center justify-between pt-2">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={settings.demoMode} onChange={(e) => setSettings({ ...settings, demoMode: e.target.checked })} />
            Demo Simulation Mode (Disable real SMS/Email/Calendar writes)
          </label>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-medium hover:bg-navy-800">
            <Save className="w-4 h-4" /> Save Settings
          </button>
        </div>
      </form>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-amber-950">Reset Demo Environment</h3>
            <p className="text-xs text-amber-800 mt-0.5">
              Restores all 18 fictional leads, appointments, follow-ups, and settings to the initial Summit Air Solutions baseline.
            </p>
          </div>
        </div>
        <button onClick={handleDemoReset} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700">
          <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
        </button>
      </div>
    </AppShell>
  );
}
