/**
 * Analytics & Dashboard Metrics Engine
 * Computes all KPIs, conversion rates, and chart series directly from persisted application data.
 */
import { LEAD_SOURCES, LEAD_STATUSES } from "./validation.mjs";
import { getTodayInTimezone } from "./booking-engine.mjs";

export function computeAnalytics(store, orgId, range = "30d") {
  const db = store.readRaw();
  const settings = db.settings.find((s) => s.organizationId === orgId);
  const timezone = settings?.timezone || "America/New_York";
  const todayStr = getTodayInTimezone(timezone);

  let cutoff = null;
  if (range === "7d") cutoff = Date.now() - 7 * 86400_000;
  else if (range === "30d") cutoff = Date.now() - 30 * 86400_000;
  else if (range === "90d") cutoff = Date.now() - 90 * 86400_000;

  const allLeads = db.leads.filter((l) => l.organizationId === orgId);
  const leads = cutoff
    ? allLeads.filter((l) => new Date(l.createdAt).getTime() >= cutoff)
    : allLeads;

  const appointments = db.appointments.filter((a) => a.organizationId === orgId);
  const followUps = db.followUps.filter((f) => f.organizationId === orgId);

  const byStatus = {};
  for (const s of LEAD_STATUSES) byStatus[s] = 0;
  for (const l of leads) byStatus[l.status] = (byStatus[l.status] || 0) + 1;

  const bySource = {};
  for (const src of LEAD_SOURCES) bySource[src] = 0;
  for (const l of leads) bySource[l.leadSource] = (bySource[l.leadSource] || 0) + 1;

  const totalLeads = leads.length;
  const bookedOrClosed = (byStatus["Appointment Booked"] || 0) + (byStatus["Closed"] || 0);
  const conversionRate = totalLeads > 0 ? Number(((bookedOrClosed / totalLeads) * 100).toFixed(1)) : 0;
  const unconvertedLeads = leads.filter((l) => !["Appointment Booked", "Closed"].includes(l.status)).length;

  const responseTimes = leads
    .map((l) => l.firstResponseSeconds)
    .filter((v) => typeof v === "number" && v >= 0);
  const avgResponseSeconds = responseTimes.length
    ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
    : 0;

  const upcomingAppointments = appointments
    .filter((a) => (a.status === "Scheduled" || a.status === "Confirmed") && a.appointmentDate >= todayStr)
    .sort((a, b) => `${a.appointmentDate} ${a.startTime}`.localeCompare(`${b.appointmentDate} ${b.startTime}`));

  const pendingFollowUps = followUps.filter((f) => f.status === "Pending" || f.status === "Scheduled").length;
  const completedFollowUps = followUps.filter((f) => f.status === "Completed").length;
  const totalActionableFollowUps = completedFollowUps + pendingFollowUps;
  const followUpCompletionRate = totalActionableFollowUps > 0
    ? Number(((completedFollowUps / totalActionableFollowUps) * 100).toFixed(1))
    : 0;

  // Leads over time (last 14 days bucketed by YYYY-MM-DD)
  const dayBuckets = new Map();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, { date: key, leads: 0, converted: 0 });
  }
  for (const l of leads) {
    const key = l.createdAt.slice(0, 10);
    if (dayBuckets.has(key)) {
      const b = dayBuckets.get(key);
      b.leads += 1;
      if (l.status === "Appointment Booked" || l.status === "Closed") {
        b.converted += 1;
      }
    }
  }

  const leadMap = new Map(allLeads.map((l) => [l.id, l]));

  return {
    range,
    timezone,
    kpis: {
      totalLeads,
      newLeads: byStatus["New"] || 0,
      contactedLeads: byStatus["Contacted"] || 0,
      qualifiedLeads: byStatus["Qualified"] || 0,
      bookedLeads: byStatus["Appointment Booked"] || 0,
      closedLeads: byStatus["Closed"] || 0,
      lostLeads: byStatus["Lost"] || 0,
      unconvertedLeads,
      conversionRate,
      avgResponseSeconds,
      appointmentsScheduled: appointments.filter((a) => a.status === "Scheduled" || a.status === "Confirmed").length,
      appointmentsCompleted: appointments.filter((a) => a.status === "Completed").length,
      pendingFollowUps,
      completedFollowUps,
      followUpCompletionRate,
    },
    statusDistribution: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
    sourceBreakdown: Object.entries(bySource)
      .filter(([, count]) => count > 0)
      .map(([source, count]) => ({ source, count })),
    leadsOverTime: Array.from(dayBuckets.values()),
    upcomingAppointments: upcomingAppointments.slice(0, 5).map((a) => ({
      ...a,
      leadName: leadMap.get(a.leadId)?.customerName || "Unknown Lead",
    })),
    recentLeads: [...allLeads]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5),
    recentFollowUps: [...followUps]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 5)
      .map((f) => ({
        ...f,
        leadName: leadMap.get(f.leadId)?.customerName || "Unknown Lead",
      })),
  };
}
