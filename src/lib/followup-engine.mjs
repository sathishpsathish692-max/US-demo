/**
 * Deterministic Follow-Up Workflow & US Compliance Engine
 * - Never relies solely on AI for follow-up state transitions
 * - Enforces opt-out / do-not-contact / channel consent before simulated delivery
 */
import { generateId } from "./store.mjs";
import { FOLLOWUP_STATUSES, FOLLOWUP_TYPES, sanitizeText } from "./validation.mjs";

export function listFollowUps(store, orgId, filters = {}) {
  const db = store.readRaw();
  const leadMap = new Map(db.leads.filter((l) => l.organizationId === orgId).map((l) => [l.id, l]));
  let items = db.followUps.filter((f) => f.organizationId === orgId);

  if (filters.status && filters.status !== "All") {
    items = items.filter((f) => f.status === filters.status);
  }
  if (filters.type && filters.type !== "All") {
    items = items.filter((f) => f.followUpType === filters.type);
  }

  return items
    .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))
    .map((f) => {
      const lead = leadMap.get(f.leadId);
      return {
        ...f,
        leadName: lead?.customerName || "Unknown Lead",
        leadEmail: lead?.email || null,
        leadOptedOut: Boolean(lead?.optedOut || lead?.doNotContact),
      };
    });
}

export function createFollowUp(store, orgId, payload) {
  const { leadId, followUpType, channel, dueAt, messageTemplate } = payload || {};
  if (!leadId) return { ok: false, status: 400, error: "leadId is required." };
  if (!FOLLOWUP_TYPES.includes(followUpType)) {
    return { ok: false, status: 400, error: "Invalid followUpType." };
  }

  const db = store.readRaw();
  const lead = db.leads.find((l) => l.id === leadId && l.organizationId === orgId);
  if (!lead) return { ok: false, status: 404, error: "Lead not found." };

  if (lead.optedOut || lead.doNotContact) {
    return {
      ok: false,
      status: 403,
      error: "Cannot schedule follow-up: customer has opted out or is marked Do Not Contact.",
    };
  }

  const settings = db.settings.find((s) => s.organizationId === orgId);
  const maxFollowups = settings?.followupConfig?.maxFollowupsPerLead || 4;
  const activeCount = db.followUps.filter(
    (f) => f.organizationId === orgId && f.leadId === leadId && (f.status === "Pending" || f.status === "Scheduled")
  ).length;

  if (activeCount >= maxFollowups) {
    return {
      ok: false,
      status: 400,
      error: `Maximum active follow-ups (${maxFollowups}) reached for this lead.`,
    };
  }

  const now = new Date().toISOString();
  const task = {
    id: generateId("fu"),
    organizationId: orgId,
    leadId,
    followUpType,
    channel: channel || "Email (Simulated)",
    dueAt: dueAt || new Date(Date.now() + 3600_000).toISOString(),
    status: "Scheduled",
    messageTemplate:
      sanitizeText(messageTemplate, 1000) ||
      `Hi ${lead.customerName}, following up on your ${lead.serviceRequested} enquiry with ${settings?.businessName || "Summit Air Solutions"}.`,
    executedAt: null,
    executionResult: null,
    createdAt: now,
    updatedAt: now,
  };

  db.followUps.push(task);
  store.appendAudit(db, orgId, "CREATE_FOLLOWUP", "follow_up_task", task.id, { leadId, followUpType });
  store.writeRaw(db);
  return { ok: true, status: 201, followUp: task };
}

export function updateFollowUp(store, orgId, followUpId, patch) {
  const db = store.readRaw();
  const idx = db.followUps.findIndex((f) => f.id === followUpId && f.organizationId === orgId);
  if (idx === -1) return { ok: false, status: 404, error: "Follow-up task not found." };

  if (patch.status && !FOLLOWUP_STATUSES.includes(patch.status)) {
    return { ok: false, status: 400, error: "Invalid follow-up status." };
  }
  if (patch.followUpType && !FOLLOWUP_TYPES.includes(patch.followUpType)) {
    return { ok: false, status: 400, error: "Invalid followUpType." };
  }

  const now = new Date().toISOString();
  const updated = {
    ...db.followUps[idx],
    ...patch,
    messageTemplate:
      patch.messageTemplate !== undefined
        ? sanitizeText(patch.messageTemplate, 1000)
        : db.followUps[idx].messageTemplate,
    updatedAt: now,
  };
  db.followUps[idx] = updated;
  store.appendAudit(db, orgId, "UPDATE_FOLLOWUP", "follow_up_task", followUpId, { status: updated.status });
  store.writeRaw(db);
  return { ok: true, status: 200, followUp: updated };
}

export function buildSimulatedCustomerReply(lead, outboundText = "", channel = "Email") {
  const first = (lead?.customerName || "there").split(/\s+/)[0];
  const lower = `${outboundText} ${lead?.serviceRequested || ""}`.toLowerCase();
  if (lower.includes("reminder") || lead?.status === "Appointment Booked") {
    return `Got it, thanks! I'll be home during that arrival window. — ${first}`;
  }
  if (lower.includes("tune-up") || lower.includes("129")) {
    return `Thanks for reaching out! $129 works for me—do you have a morning opening this week?`;
  }
  if (lower.includes("quote") || lower.includes("estimate") || lower.includes("replacement")) {
    return `Appreciate the quick follow-up! Can we schedule the free estimate for Friday at 10:00 AM?`;
  }
  if (channel === "SMS") {
    return `Thanks! Yes, I still need help with ${lead?.serviceRequested || "my HVAC"} in ${lead?.zipCode || "Charlotte"}. What times do you have tomorrow?`;
  }
  return `Hi Summit Air team, thanks for following up on my ${lead?.serviceRequested || "HVAC"} request! Please let me know your earliest available time slot.`;
}

export function runDemoFollowUp(store, orgId, followUpId = null, options = {}) {
  const db = store.readRaw();
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const simulateReply = options?.simulateReply !== false;
  const targets = followUpId
    ? db.followUps.filter((f) => f.id === followUpId && f.organizationId === orgId)
    : db.followUps.filter(
        (f) => f.organizationId === orgId && (f.status === "Pending" || f.status === "Scheduled")
      );

  if (targets.length === 0) {
    return { ok: false, status: 404, error: "No pending or scheduled follow-ups found to execute." };
  }

  const results = [];
  for (const task of targets) {
    const lead = db.leads.find((l) => l.id === task.leadId && l.organizationId === orgId);
    if (!lead) continue;

    // US Compliance Check
    const isSms = task.channel.toLowerCase().includes("sms");
    if (lead.optedOut || lead.doNotContact) {
      task.status = "Cancelled";
      task.executedAt = now;
      task.executionResult = "Blocked - Opted Out (US Compliance)";
      task.updatedAt = now;
      db.communications.push({
        id: generateId("comm"),
        organizationId: orgId,
        leadId: lead.id,
        channel: isSms ? "SMS" : "Email",
        direction: "Outbound",
        subject: `${task.followUpType} Blocked`,
        content: task.messageTemplate,
        deliveryStatus: "Blocked - Opted Out",
        isSimulated: true,
        createdAt: now,
      });
      results.push({ id: task.id, outcome: "blocked_opt_out" });
      continue;
    }

    if (isSms && !lead.smsConsent) {
      task.status = "Cancelled";
      task.executedAt = now;
      task.executionResult = "Blocked - No SMS Consent (TCPA Demo Guard)";
      task.updatedAt = now;
      db.communications.push({
        id: generateId("comm"),
        organizationId: orgId,
        leadId: lead.id,
        channel: "SMS",
        direction: "Outbound",
        subject: `${task.followUpType} Blocked (No SMS Consent)`,
        content: task.messageTemplate,
        deliveryStatus: "Blocked - No Consent",
        isSimulated: true,
        createdAt: now,
      });
      results.push({ id: task.id, outcome: "blocked_no_consent" });
      continue;
    }

    // Simulated execution
    task.status = "Completed";
    task.executedAt = now;
    task.executionResult = "Simulated - Demo";
    task.updatedAt = now;

    if (lead.status === "New") {
      lead.status = "Contacted";
      lead.updatedAt = now;
      if (lead.firstResponseSeconds == null) {
        lead.firstResponseSeconds = Math.max(
          15,
          Math.round((Date.now() - new Date(lead.createdAt).getTime()) / 1000)
        );
      }
    }

    const commChannel = isSms ? "SMS" : "Email";
    db.communications.push({
      id: generateId("comm"),
      organizationId: orgId,
      leadId: lead.id,
      channel: commChannel,
      direction: "Outbound",
      subject: `AI ${task.followUpType} (Simulated ${commChannel})`,
      content: task.messageTemplate,
      deliveryStatus: "Simulated - Demo",
      isSimulated: true,
      createdAt: now,
    });

    let simulatedReply = null;
    if (simulateReply && (followUpId || results.length < 2)) {
      const replyContent = buildSimulatedCustomerReply(lead, task.messageTemplate, commChannel);
      simulatedReply = {
        id: generateId("comm"),
        organizationId: orgId,
        leadId: lead.id,
        channel: commChannel,
        direction: "Inbound",
        subject: `Simulated Customer ${commChannel} Reply`,
        content: replyContent,
        deliveryStatus: "Simulated - Customer Reply",
        isSimulated: true,
        createdAt: new Date(nowMs + 1000).toISOString(),
      };
      db.communications.push(simulatedReply);
    }

    results.push({
      id: task.id,
      leadName: lead.customerName,
      channel: commChannel,
      outcome: "simulated_sent",
      simulatedReply: simulatedReply ? simulatedReply.content : null,
    });
  }

  store.appendAudit(db, orgId, "RUN_DEMO_FOLLOWUP", "follow_up_task", followUpId || "batch", {
    executedCount: results.length,
  });
  store.writeRaw(db);
  return { ok: true, status: 200, executed: results };
}
