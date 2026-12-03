/**
 * Analytics & Dashboard Metrics Engine
 * Computes all KPIs, conversion rates, revenue attribution, AI operational insights,
 * and chart series directly from persisted application data.
 */
import { LEAD_SOURCES, LEAD_STATUSES } from "./validation.mjs";
import { getTodayInTimezone } from "./booking-engine.mjs";

export function computeAnalytics(store, orgId, range = "30d") {
  const db = store.readRaw();
  const settings = db.settings.find((s) => s.organizationId === orgId);
  const services = db.services.filter((s) => s.organizationId === orgId);
  const timezone = settings?.timezone || "America/New_York";
  const todayStr = getTodayInTimezone(timezone);

  const serviceValueMap = new Map(
    services.map((s) => [String(s.name || "").toLowerCase(), Number(s.estimatedValueUsd || 285)])
  );
  const getLeadValue = (lead) => {
    if (typeof lead.estimatedValueUsd === "number" && !Number.isNaN(lead.estimatedValueUsd)) {
      return lead.estimatedValueUsd;
    }
    return serviceValueMap.get(String(lead.serviceRequested || "").toLowerCase()) || 285;
  };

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
  const conversations = db.conversations.filter((c) => c.organizationId === orgId);
  const convLeadIds = new Set(conversations.map((c) => c.leadId).filter(Boolean));

  const byStatus = {};
  for (const s of LEAD_STATUSES) byStatus[s] = 0;
  for (const l of leads) byStatus[l.status] = (byStatus[l.status] || 0) + 1;

  const bySource = {};
  for (const src of LEAD_SOURCES) {
    bySource[src] = { count: 0, converted: 0, revenueUsd: 0 };
  }
  for (const l of leads) {
    if (!bySource[l.leadSource]) {
      bySource[l.leadSource] = { count: 0, converted: 0, revenueUsd: 0 };
    }
    bySource[l.leadSource].count += 1;
    const isConv = l.status === "Appointment Booked" || l.status === "Closed";
    if (isConv) {
      bySource[l.leadSource].converted += 1;
      bySource[l.leadSource].revenueUsd += getLeadValue(l);
    }
  }

  const totalLeads = leads.length;
  const bookedOrClosedLeads = leads.filter(
    (l) => l.status === "Appointment Booked" || l.status === "Closed"
  );
  const bookedOrClosed = bookedOrClosedLeads.length;
  const recoveredLeads = leads.filter((l) =>
    ["Qualified", "Appointment Booked", "Closed"].includes(l.status)
  ).length;
  const activePipelineLeads = leads.filter((l) =>
    ["New", "Contacted", "Qualified"].includes(l.status)
  );
  const revenueRecoveredUsd = bookedOrClosedLeads.reduce((sum, l) => sum + getLeadValue(l), 0);
  const pipelineValueUsd = activePipelineLeads.reduce((sum, l) => sum + getLeadValue(l), 0);
  const avgDealValueUsd =
    totalLeads > 0 ? Math.round(leads.reduce((sum, l) => sum + getLeadValue(l), 0) / totalLeads) : 0;
  const aiAssistedLeads = leads.filter(
    (l) => l.leadSource === "AI Chat Widget" || convLeadIds.has(l.id)
  ).length;

  const conversionRate = totalLeads > 0 ? Number(((bookedOrClosed / totalLeads) * 100).toFixed(1)) : 0;
  const unconvertedLeads = leads.filter(
    (l) => !["Appointment Booked", "Closed"].includes(l.status)
  ).length;

  const responseTimes = leads
    .map((l) => l.firstResponseSeconds)
    .filter((v) => typeof v === "number" && v >= 0);
  const avgResponseSeconds = responseTimes.length
    ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
    : 0;

  const upcomingAppointments = appointments
    .filter((a) => (a.status === "Scheduled" || a.status === "Confirmed") && a.appointmentDate >= todayStr)
    .sort((a, b) => `${a.appointmentDate} ${a.startTime}`.localeCompare(`${b.appointmentDate} ${b.startTime}`));

  const pendingFollowUpRows = followUps.filter(
    (f) => f.status === "Pending" || f.status === "Scheduled"
  );
  const pendingFollowUps = pendingFollowUpRows.length;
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
    dayBuckets.set(key, { date: key, leads: 0, converted: 0, revenueUsd: 0 });
  }
  for (const l of leads) {
    const key = l.createdAt.slice(0, 10);
    if (dayBuckets.has(key)) {
      const b = dayBuckets.get(key);
      b.leads += 1;
      if (l.status === "Appointment Booked" || l.status === "Closed") {
        b.converted += 1;
        b.revenueUsd += getLeadValue(l);
      }
    }
  }

  const leadMap = new Map(allLeads.map((l) => [l.id, l]));

  const sourceBreakdown = Object.entries(bySource)
    .filter(([, metrics]) => metrics.count > 0)
    .map(([source, metrics]) => ({
      source,
      count: metrics.count,
      converted: metrics.converted,
      revenueUsd: metrics.revenueUsd,
    }))
    .sort((a, b) => b.count - a.count);

  const engagedCount =
    (byStatus["Contacted"] || 0) +
    (byStatus["Qualified"] || 0) +
    (byStatus["Appointment Booked"] || 0) +
    (byStatus["Closed"] || 0);
  const qualifiedStageCount =
    (byStatus["Qualified"] || 0) +
    (byStatus["Appointment Booked"] || 0) +
    (byStatus["Closed"] || 0);

  const conversionFunnel = [
    { stage: "Captured", count: totalLeads, pct: 100 },
    {
      stage: "Contacted+",
      count: engagedCount,
      pct: totalLeads > 0 ? Math.round((engagedCount / totalLeads) * 100) : 0,
    },
    {
      stage: "Qualified+",
      count: qualifiedStageCount,
      pct: totalLeads > 0 ? Math.round((qualifiedStageCount / totalLeads) * 100) : 0,
    },
    {
      stage: "Booked / Closed",
      count: bookedOrClosed,
      pct: totalLeads > 0 ? Math.round((bookedOrClosed / totalLeads) * 100) : 0,
    },
  ];

  // Operational AI insights derived strictly from persisted leads & follow-ups
  const highValueUnconverted = [...activePipelineLeads]
    .filter((l) => !l.optedOut && !l.doNotContact)
    .sort((a, b) => getLeadValue(b) - getLeadValue(a))[0];

  const urgentNewLeads = leads.filter(
    (l) => l.status === "New" && (l.priority === "Urgent" || l.priority === "High") && !l.optedOut
  );

  const topRevenueSource = [...sourceBreakdown].sort((a, b) => b.revenueUsd - a.revenueUsd)[0];

  const aiInsights = {
    summary: `${bookedOrClosed} of ${totalLeads} leads converted (${conversionRate}%), representing $${revenueRecoveredUsd.toLocaleString("en-US")} in estimated booked/closed HVAC value and $${pipelineValueUsd.toLocaleString("en-US")} still open in active pipeline.`,
    items: [
      highValueUnconverted
        ? {
            id: "insight_high_value",
            kind: "high_value",
            title: "High-Value Opportunity Detected",
            description: `${highValueUnconverted.customerName} (${highValueUnconverted.serviceRequested}) carries ~$${getLeadValue(highValueUnconverted).toLocaleString("en-US")} est. value and is currently ${highValueUnconverted.status}.`,
            leadId: highValueUnconverted.id,
            actionLabel: "Inspect Lead",
            href: `/leads/${highValueUnconverted.id}`,
          }
        : null,
      urgentNewLeads.length > 0
        ? {
            id: "insight_urgent_uncontacted",
            kind: "missed_opportunity",
            title: `${urgentNewLeads.length} Urgent/High Priority Lead${urgentNewLeads.length > 1 ? "s" : ""} Awaiting First Touch`,
            description: `${urgentNewLeads[0].customerName} (${urgentNewLeads[0].serviceRequested}${urgentNewLeads[0].zipCode ? ` · ZIP ${urgentNewLeads[0].zipCode}` : ""}) is still in New status.`,
            leadId: urgentNewLeads[0].id,
            actionLabel: "Respond Now",
            href: `/leads/${urgentNewLeads[0].id}`,
          }
        : null,
      pendingFollowUps > 0
        ? {
            id: "insight_followup_queue",
            kind: "followup",
            title: `${pendingFollowUps} Automated Follow-Up Task${pendingFollowUps > 1 ? "s" : ""} Queued`,
            description: `Run simulated outreach to advance contacted leads and keep sub-${Math.max(1, avgResponseSeconds)}s demo speed-to-lead.`,
            leadId: pendingFollowUpRows[0]?.leadId || null,
            actionLabel: "Open Queue",
            href: "/followups",
          }
        : null,
      topRevenueSource
        ? {
            id: "insight_top_source",
            kind: "channel",
            title: `Top Revenue Channel: ${topRevenueSource.source}`,
            description: `${topRevenueSource.converted} converted lead${topRevenueSource.converted === 1 ? "" : "s"} totaling ~$${topRevenueSource.revenueUsd.toLocaleString("en-US")} estimated value.`,
            leadId: null,
            actionLabel: "View Funnel",
            href: "/analytics",
          }
        : null,
    ].filter(Boolean),
  };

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
      recoveredLeads,
      unconvertedLeads,
      conversionRate,
      avgResponseSeconds,
      revenueRecoveredUsd,
      pipelineValueUsd,
      avgDealValueUsd,
      aiAssistedLeads,
      appointmentsScheduled: appointments.filter((a) => a.status === "Scheduled" || a.status === "Confirmed").length,
      appointmentsCompleted: appointments.filter((a) => a.status === "Completed").length,
      pendingFollowUps,
      completedFollowUps,
      followUpCompletionRate,
    },
    statusDistribution: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
    sourceBreakdown,
    conversionFunnel,
    aiInsights,
    leadsOverTime: Array.from(dayBuckets.values()),
    upcomingAppointments: upcomingAppointments.slice(0, 6).map((a) => ({
      ...a,
      leadName: leadMap.get(a.leadId)?.customerName || "Unknown Lead",
      zipCode: leadMap.get(a.leadId)?.zipCode || null,
    })),
    recentLeads: [...allLeads]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 6),
    recentFollowUps: [...followUps]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 6)
      .map((f) => ({
        ...f,
        leadName: leadMap.get(f.leadId)?.customerName || "Unknown Lead",
        priority: leadMap.get(f.leadId)?.priority || "Medium",
      })),
  };
}
