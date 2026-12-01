/**
 * Shared Request Handlers for LeadRescue AI
 * Used by both Next.js App Router API routes and the zero-dependency demo-server.mjs.
 */
import { getStore, generateId } from "./store.mjs";
import { DEFAULT_ORG_ID } from "./seed-data.mjs";
import {
  LEAD_STATUSES,
  PRIORITIES,
  checkRateLimit,
  sanitizeText,
  validateCreateLeadInput,
} from "./validation.mjs";
import {
  bookAppointment,
  getAvailableSlots,
  listAppointments,
  updateAppointment,
} from "./booking-engine.mjs";
import {
  buildSimulatedCustomerReply,
  createFollowUp,
  listFollowUps,
  runDemoFollowUp,
  updateFollowUp,
} from "./followup-engine.mjs";
import { processAIChatTurn } from "./ai-engine.mjs";
import { computeAnalytics } from "./analytics-engine.mjs";

export function resolveOrgId(headers = {}) {
  const headerOrg = headers["x-organization-id"] || headers["X-Organization-Id"];
  return sanitizeText(headerOrg, 80) || process.env.DEFAULT_ORGANIZATION_ID || DEFAULT_ORG_ID;
}

export function handleHealth() {
  const isDemoMode =
    process.env.DEMO_MODE === "true" ||
    process.env.NEXT_PUBLIC_DEMO_MODE !== "false" ||
    !process.env.OPENAI_API_KEY;
  return {
    status: 200,
    body: {
      ok: true,
      service: "LeadRescue AI",
      demoMode: isDemoMode,
      aiEngine: !isDemoMode && process.env.OPENAI_API_KEY ? "openai" : "simulated_fallback",
      timestamp: new Date().toISOString(),
    },
  };
}

export function handleGetAnalytics(orgId, query = {}) {
  const range = ["7d", "30d", "90d", "all"].includes(query.range) ? query.range : "30d";
  return { status: 200, body: computeAnalytics(getStore(), orgId, range) };
}

export function handleListLeads(orgId, query = {}) {
  const leads = getStore().listLeads(orgId, query);
  return { status: 200, body: { leads } };
}

export function handleCreateLead(orgId, body) {
  const validation = validateCreateLeadInput(body);
  if (!validation.valid) {
    return { status: 400, body: { error: validation.errors.join(" "), errors: validation.errors } };
  }
  const store = getStore();
  const duplicate = store.findDuplicateLead(orgId, validation.data);
  if (duplicate && !body?.allowDuplicate) {
    return {
      status: 409,
      body: {
        error: `A lead with matching email or phone already exists (${duplicate.customerName}, ${duplicate.id}).`,
        duplicateLeadId: duplicate.id,
      },
    };
  }

  const lead = store.createLead(orgId, validation.data);

  // Schedule deterministic initial response follow-up & log initial simulated communication
  const settings = store.getSettings(orgId);
  const welcomeMsg = `Hi ${lead.customerName}, thanks for contacting ${settings?.businessName || "Summit Air Solutions"} about ${lead.serviceRequested}${lead.zipCode ? ` in ZIP ${lead.zipCode}` : ""}. Our team is reviewing your request now.`;

  if (lead.email && lead.emailConsent) {
    store.logCommunication(orgId, {
      leadId: lead.id,
      channel: "Email",
      direction: "Outbound",
      subject: `${settings?.businessName || "Summit Air Solutions"} — We received your request`,
      content: welcomeMsg,
      deliveryStatus: "Simulated - Demo",
    });
  }

  createFollowUp(store, orgId, {
    leadId: lead.id,
    followUpType: "Initial response",
    channel: "Email (Simulated)",
    dueAt: new Date(Date.now() + 5 * 60_000).toISOString(),
    messageTemplate: welcomeMsg,
  });

  return { status: 201, body: { lead, isDemo: true } };
}

export function handleGetLeadDetail(orgId, leadId) {
  const detail = getStore().getLeadDetail(orgId, leadId);
  if (!detail) return { status: 404, body: { error: "Lead not found." } };
  return { status: 200, body: detail };
}

export function handleUpdateLead(orgId, leadId, body) {
  const patch = {};
  if (body.customerName !== undefined) {
    const clean = sanitizeText(body.customerName, 120);
    if (clean.length < 2) return { status: 400, body: { error: "Customer name too short." } };
    patch.customerName = clean;
  }
  if (body.status !== undefined) {
    if (!LEAD_STATUSES.includes(body.status)) return { status: 400, body: { error: "Invalid lead status." } };
    patch.status = body.status;
  }
  if (body.priority !== undefined) {
    if (!PRIORITIES.includes(body.priority)) return { status: 400, body: { error: "Invalid priority." } };
    patch.priority = body.priority;
  }
  if (body.email !== undefined) patch.email = sanitizeText(body.email, 160) || null;
  if (body.phone !== undefined) patch.phone = sanitizeText(body.phone, 40) || null;
  if (body.zipCode !== undefined) patch.zipCode = sanitizeText(body.zipCode, 10) || null;
  if (body.serviceRequested !== undefined) patch.serviceRequested = sanitizeText(body.serviceRequested, 140);
  if (body.issueDescription !== undefined) patch.issueDescription = sanitizeText(body.issueDescription, 2000);
  if (body.preferredAppointmentTime !== undefined) {
    patch.preferredAppointmentTime = sanitizeText(body.preferredAppointmentTime, 120);
  }
  if (body.optedOut !== undefined) patch.optedOut = Boolean(body.optedOut);
  if (body.doNotContact !== undefined) patch.doNotContact = Boolean(body.doNotContact);
  if (body.emailConsent !== undefined) patch.emailConsent = Boolean(body.emailConsent);

  const updated = getStore().updateLead(orgId, leadId, patch);
  if (!updated) return { status: 404, body: { error: "Lead not found." } };
  return { status: 200, body: { lead: updated } };
}

export function handleDeleteLead(orgId, leadId) {
  const deleted = getStore().deleteLead(orgId, leadId);
  if (!deleted) return { status: 404, body: { error: "Lead not found." } };
  return { status: 200, body: { ok: true, deletedId: leadId } };
}

export function handleAddLeadNote(orgId, leadId, body) {
  const content = sanitizeText(body?.content, 1500);
  if (!content) return { status: 400, body: { error: "Note content is required." } };
  const note = getStore().addNote(orgId, leadId, {
    authorName: sanitizeText(body?.authorName, 80) || "Dispatcher (Demo)",
    content,
  });
  if (!note) return { status: 404, body: { error: "Lead not found." } };
  return { status: 201, body: { note } };
}

export function handleSimulateContactLead(orgId, leadId, body) {
  const store = getStore();
  const detail = store.getLeadDetail(orgId, leadId);
  if (!detail) return { status: 404, body: { error: "Lead not found." } };
  const lead = detail.lead;
  const channel = body?.channel === "SMS" ? "SMS" : "Email";
  let content = sanitizeText(body?.content, 1500);
  if (!content && body?.autoGenerate) {
    content =
      channel === "SMS"
        ? `Hi ${lead.customerName}, Summit Air Solutions here! Following up on your ${lead.serviceRequested} request in ZIP ${lead.zipCode || "Charlotte"}. Would you like us to reserve an arrival window tomorrow?`
        : `Hi ${lead.customerName}, thanks for contacting Summit Air Solutions regarding your ${lead.serviceRequested} request in ${lead.zipCode || "Charlotte, NC"}. We have technicians available tomorrow—reply with your preferred AM/PM window and we'll lock it in!`;
  }
  if (!content) return { status: 400, body: { error: "Message content is required." } };

  if (lead.optedOut || lead.doNotContact) {
    const blocked = store.logCommunication(orgId, {
      leadId,
      channel,
      direction: "Outbound",
      subject: sanitizeText(body?.subject, 160) || `${channel} Blocked (Opted Out)`,
      content,
      deliveryStatus: "Blocked - Opted Out",
    });
    return { status: 403, body: { error: "Customer has opted out / Do Not Contact.", communication: blocked } };
  }

  if (channel === "SMS" && !lead.smsConsent) {
    const blocked = store.logCommunication(orgId, {
      leadId,
      channel: "SMS",
      direction: "Outbound",
      subject: "SMS Blocked (No TCPA Consent in Demo)",
      content,
      deliveryStatus: "Blocked - No Consent",
    });
    return { status: 403, body: { error: "SMS is disabled without explicit SMS consent (US TCPA Demo Guard).", communication: blocked } };
  }

  const comm = store.logCommunication(orgId, {
    leadId,
    channel,
    direction: "Outbound",
    subject: sanitizeText(body?.subject, 160) || `AI ${channel} Outreach — Summit Air Solutions (Simulated)`,
    content,
    deliveryStatus: "Simulated - Demo",
  });

  let simulatedReply = null;
  if (body?.simulateReply !== false) {
    const replyContent = buildSimulatedCustomerReply(lead, content, channel);
    simulatedReply = store.logCommunication(orgId, {
      leadId,
      channel,
      direction: "Inbound",
      subject: `Simulated Customer ${channel} Reply`,
      content: replyContent,
      deliveryStatus: "Simulated - Customer Reply",
    });
  }

  if (lead.status === "New") {
    store.updateLead(orgId, leadId, {
      status: "Contacted",
      firstResponseSeconds:
        lead.firstResponseSeconds ??
        Math.max(15, Math.round((Date.now() - new Date(lead.createdAt).getTime()) / 1000)),
    });
  }

  return { status: 201, body: { communication: comm, simulatedReply, simulated: true } };
}

export function handleListAppointments(orgId, query = {}) {
  const appointments = listAppointments(getStore(), orgId, query);
  return { status: 200, body: { appointments } };
}

export function handleGetAvailableSlots(orgId, query = {}) {
  const res = getAvailableSlots(getStore(), orgId, query.date, query.duration);
  if (res.error) return { status: 400, body: res };
  return { status: 200, body: res };
}

export function handleBookAppointment(orgId, body) {
  const res = bookAppointment(getStore(), orgId, body);
  return { status: res.status, body: res.ok ? { appointment: res.appointment } : { error: res.error } };
}

export function handleUpdateAppointment(orgId, appointmentId, body) {
  const res = updateAppointment(getStore(), orgId, appointmentId, body);
  return { status: res.status, body: res.ok ? { appointment: res.appointment } : { error: res.error } };
}

export function handleListFollowUps(orgId, query = {}) {
  return { status: 200, body: { followUps: listFollowUps(getStore(), orgId, query) } };
}

export function handleCreateFollowUp(orgId, body) {
  const res = createFollowUp(getStore(), orgId, body);
  return { status: res.status, body: res.ok ? { followUp: res.followUp } : { error: res.error } };
}

export function handleUpdateFollowUp(orgId, followUpId, body) {
  const res = updateFollowUp(getStore(), orgId, followUpId, body);
  return { status: res.status, body: res.ok ? { followUp: res.followUp } : { error: res.error } };
}

export function handleRunDemoFollowUp(orgId, body = {}) {
  const res = runDemoFollowUp(getStore(), orgId, body?.followUpId || null, {
    simulateReply: body?.simulateReply !== false,
  });
  return { status: res.status, body: res.ok ? { executed: res.executed } : { error: res.error } };
}

export function handleListCommunications(orgId, query = {}) {
  return { status: 200, body: { communications: getStore().listCommunications(orgId, query) } };
}

export async function handleAIChat(orgId, body, clientIp = "127.0.0.1") {
  const maxPerMin = Number(process.env.AI_RATE_LIMIT_MAX_PER_MINUTE || 30);
  const limit = checkRateLimit(`${orgId}:${clientIp}`, maxPerMin);
  if (!limit.allowed) {
    return {
      status: 429,
      body: { error: `Rate limit exceeded. Try again in ${limit.retryAfterSeconds}s.` },
    };
  }
  const res = await processAIChatTurn(getStore(), orgId, body || {});
  return { status: res.status, body: res };
}

export function handleGetSettings(orgId) {
  const store = getStore();
  return {
    status: 200,
    body: {
      settings: store.getSettings(orgId),
      services: store.getServices(orgId),
    },
  };
}

export function handleUpdateSettings(orgId, body) {
  const store = getStore();
  const patch = {};
  if (body.businessName !== undefined) patch.businessName = sanitizeText(body.businessName, 140);
  if (body.businessEmail !== undefined) patch.businessEmail = sanitizeText(body.businessEmail, 160);
  if (body.businessPhone !== undefined) patch.businessPhone = sanitizeText(body.businessPhone, 40);
  if (body.businessAddress !== undefined) patch.businessAddress = sanitizeText(body.businessAddress, 240);
  if (Array.isArray(body.serviceZipCodes)) {
    patch.serviceZipCodes = body.serviceZipCodes
      .map((z) => sanitizeText(String(z), 10))
      .filter((z) => /^\d{5}$/.test(z));
  }
  if (body.timezone !== undefined) patch.timezone = sanitizeText(body.timezone, 80);
  if (body.businessHours !== undefined) patch.businessHours = body.businessHours;
  if (body.appointmentDurationMinutes !== undefined) {
    const dur = Number(body.appointmentDurationMinutes);
    if (dur < 15 || dur > 240) {
      return { status: 400, body: { error: "Appointment duration must be between 15 and 240 minutes." } };
    }
    patch.appointmentDurationMinutes = dur;
  }
  if (body.followupConfig !== undefined) patch.followupConfig = body.followupConfig;
  if (body.aiInstructions !== undefined) patch.aiInstructions = sanitizeText(body.aiInstructions, 2000);
  if (body.demoMode !== undefined) patch.demoMode = Boolean(body.demoMode);

  const settings = store.updateSettings(orgId, patch);
  let services = store.getServices(orgId);
  if (Array.isArray(body.services)) {
    services = store.updateServices(
      orgId,
      body.services.map((s) => ({
        id: s.id || generateId("srv"),
        organizationId: orgId,
        name: sanitizeText(s.name, 120),
        category: sanitizeText(s.category || "General", 60),
        description: sanitizeText(s.description || "", 300),
        defaultDurationMinutes: Number(s.defaultDurationMinutes || 60),
        isEmergencyEligible: Boolean(s.isEmergencyEligible),
        isActive: s.isActive !== false,
      }))
    );
  }
  return { status: 200, body: { settings, services } };
}

export function handleResetDemo(orgId) {
  const fresh = getStore().resetDemoData(orgId);
  return {
    status: 200,
    body: {
      ok: true,
      message: "Demo data reset to initial Summit Air Solutions state.",
      leadCount: fresh.leads.length,
      appointmentCount: fresh.appointments.length,
    },
  };
}
