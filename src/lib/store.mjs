/**
 * Tenant-Aware Persistent Demo Store (JSON-backed with atomic writes)
 * Mirrors the Supabase PostgreSQL schema for zero-dependency offline demo & testing.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { createInitialSeedData, DEFAULT_ORG_ID } from "./seed-data.mjs";
import { formatUSPhone } from "./validation.mjs";

const DEFAULT_DB_PATH =
  process.env.DEMO_DB_PATH ||
  (process.env.VERCEL
    ? path.join(os.tmpdir(), "leadrescue-demo-db.json")
    : path.join(process.cwd(), "data", "demo-db.json"));

export function generateId(prefix) {
  return `${prefix}_${crypto.randomBytes(5).toString("hex")}`;
}

export class DemoStore {
  constructor(dbPath = DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
    this.memoryFallback = null;
    this.ensureInitialized();
  }

  ensureInitialized() {
    if (this.memoryFallback) return;
    try {
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (!fs.existsSync(this.dbPath)) {
        const initial = createInitialSeedData(DEFAULT_ORG_ID);
        this.writeRaw(initial);
      }
    } catch {
      this.memoryFallback = createInitialSeedData(DEFAULT_ORG_ID);
    }
  }

  readRaw() {
    this.ensureInitialized();
    if (this.memoryFallback) {
      return JSON.parse(JSON.stringify(this.memoryFallback));
    }
    const raw = fs.readFileSync(this.dbPath, "utf8");
    return JSON.parse(raw);
  }

  writeRaw(data) {
    if (this.memoryFallback) {
      this.memoryFallback = JSON.parse(JSON.stringify(data));
      return;
    }
    let tmpPath = null;
    try {
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      tmpPath = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
      fs.renameSync(tmpPath, this.dbPath);
    } catch {
      if (tmpPath && fs.existsSync(tmpPath)) {
        try { fs.unlinkSync(tmpPath); } catch {}
      }
      this.memoryFallback = JSON.parse(JSON.stringify(data));
    }
  }

  resetDemoData(orgId = DEFAULT_ORG_ID) {
    const fresh = createInitialSeedData(orgId);
    this.writeRaw(fresh);
    return fresh;
  }

  getSettings(orgId = DEFAULT_ORG_ID) {
    const db = this.readRaw();
    return db.settings.find((s) => s.organizationId === orgId) || null;
  }

  updateSettings(orgId = DEFAULT_ORG_ID, patch) {
    const db = this.readRaw();
    const idx = db.settings.findIndex((s) => s.organizationId === orgId);
    if (idx === -1) return null;
    const updated = {
      ...db.settings[idx],
      ...patch,
      organizationId: orgId,
      updatedAt: new Date().toISOString(),
    };
    db.settings[idx] = updated;
    this.appendAudit(db, orgId, "UPDATE_SETTINGS", "business_settings", orgId, { keys: Object.keys(patch) });
    this.writeRaw(db);
    return updated;
  }

  getServices(orgId = DEFAULT_ORG_ID) {
    const db = this.readRaw();
    return db.services.filter((s) => s.organizationId === orgId);
  }

  updateServices(orgId = DEFAULT_ORG_ID, servicesList) {
    const db = this.readRaw();
    db.services = db.services.filter((s) => s.organizationId !== orgId).concat(
      servicesList.map((s) => ({ ...s, organizationId: orgId }))
    );
    this.writeRaw(db);
    return this.getServices(orgId);
  }

  listLeads(orgId = DEFAULT_ORG_ID, filters = {}) {
    const db = this.readRaw();
    let results = db.leads.filter((l) => l.organizationId === orgId);

    if (filters.status && filters.status !== "All") {
      results = results.filter((l) => l.status === filters.status);
    }
    if (filters.source && filters.source !== "All") {
      results = results.filter((l) => l.leadSource === filters.source);
    }
    if (filters.priority && filters.priority !== "All") {
      results = results.filter((l) => l.priority === filters.priority);
    }
    if (filters.search) {
      const q = String(filters.search).toLowerCase();
      results = results.filter(
        (l) =>
          (l.customerName || "").toLowerCase().includes(q) ||
          (l.email || "").toLowerCase().includes(q) ||
          (l.phone || "").toLowerCase().includes(q) ||
          (l.zipCode || "").toLowerCase().includes(q) ||
          (l.serviceRequested || "").toLowerCase().includes(q)
      );
    }

    // Attach latest appointment summary for Lead Inbox
    const apptsByLead = new Map();
    for (const a of db.appointments.filter((a) => a.organizationId === orgId)) {
      const existing = apptsByLead.get(a.leadId);
      if (!existing || a.appointmentDate > existing.appointmentDate) {
        apptsByLead.set(a.leadId, a);
      }
    }

    return results
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((l) => ({
        ...l,
        latestAppointment: apptsByLead.get(l.id) || null,
      }));
  }

  getLeadDetail(orgId = DEFAULT_ORG_ID, leadId) {
    const db = this.readRaw();
    const lead = db.leads.find((l) => l.id === leadId && l.organizationId === orgId);
    if (!lead) return null;
    const notes = db.notes
      .filter((n) => n.leadId === leadId && n.organizationId === orgId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const appointments = db.appointments
      .filter((a) => a.leadId === leadId && a.organizationId === orgId)
      .sort((a, b) => `${b.appointmentDate} ${b.startTime}`.localeCompare(`${a.appointmentDate} ${a.startTime}`));
    const followUps = db.followUps
      .filter((f) => f.leadId === leadId && f.organizationId === orgId)
      .sort((a, b) => new Date(b.dueAt) - new Date(a.dueAt));
    const communications = db.communications
      .filter((c) => c.leadId === leadId && c.organizationId === orgId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const conversations = db.conversations.filter(
      (c) => c.leadId === leadId && c.organizationId === orgId
    );
    const convIds = new Set(conversations.map((c) => c.id));
    const messages = db.messages
      .filter((m) => convIds.has(m.conversationId) && m.organizationId === orgId)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    return { lead, notes, appointments, followUps, communications, conversations, messages };
  }

  findDuplicateLead(orgId, { email, phone }) {
    const db = this.readRaw();
    return db.leads.find((l) => {
      if (l.organizationId !== orgId) return false;
      if (email && l.email && l.email.toLowerCase() === email.toLowerCase()) return true;
      if (phone && l.phone) {
        const d1 = phone.replace(/\D/g, "");
        const d2 = l.phone.replace(/\D/g, "");
        if (d1.length >= 10 && d1 === d2) return true;
      }
      return false;
    }) || null;
  }

  createLead(orgId = DEFAULT_ORG_ID, input) {
    const db = this.readRaw();
    const settings = db.settings.find((s) => s.organizationId === orgId);
    const services = db.services.filter((s) => s.organizationId === orgId && s.isActive);

    const inServiceArea = input.zipCode && settings
      ? settings.serviceZipCodes.includes(input.zipCode)
      : false;
    const matchedService = services.find(
      (s) => s.name.toLowerCase() === (input.serviceRequested || "").toLowerCase()
    );
    const serviceSupported = Boolean(matchedService);
    const hasContact = Boolean(input.email || input.phone);
    let score = 30;
    if (inServiceArea) score += 30;
    if (serviceSupported) score += 20;
    if (hasContact) score += 10;
    if (input.priority === "Urgent" || input.priority === "High") score += 10;

    const now = new Date().toISOString();
    const lead = {
      id: generateId("lead"),
      organizationId: orgId,
      customerName: input.customerName,
      email: input.email || null,
      phone: input.phone ? formatUSPhone(input.phone) : null,
      zipCode: input.zipCode || null,
      cityState: input.cityState || (inServiceArea ? "Charlotte, NC" : null),
      serviceRequested: input.serviceRequested,
      issueDescription: input.issueDescription || null,
      leadSource: input.leadSource || "Website Form",
      status: "New",
      priority: input.priority || "Medium",
      estimatedValueUsd: input.estimatedValueUsd || matchedService?.estimatedValueUsd || 285,
      qualificationScore: Math.min(100, score),
      qualificationDetails: {
        inServiceArea,
        serviceSupported,
        urgency: input.priority || "Medium",
        hasContact,
      },
      preferredAppointmentTime: input.preferredAppointmentTime || null,
      emailConsent: Boolean(input.emailConsent),
      smsConsent: Boolean(input.smsConsent),
      consentTimestamp: input.emailConsent || input.smsConsent ? now : null,
      consentSource: input.consentSource || input.leadSource || "Website Form",
      optedOut: false,
      doNotContact: false,
      optedOutAt: null,
      firstResponseSeconds: null,
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    };

    db.leads.push(lead);
    this.appendAudit(db, orgId, "CREATE_LEAD", "lead", lead.id, {
      source: lead.leadSource,
      zipCode: lead.zipCode,
    });
    this.writeRaw(db);
    return lead;
  }

  updateLead(orgId = DEFAULT_ORG_ID, leadId, patch) {
    const db = this.readRaw();
    const idx = db.leads.findIndex((l) => l.id === leadId && l.organizationId === orgId);
    if (idx === -1) return null;
    const now = new Date().toISOString();
    const prev = db.leads[idx];
    const updated = {
      ...prev,
      ...patch,
      id: prev.id,
      organizationId: orgId,
      updatedAt: now,
    };
    if (patch.optedOut === true && !prev.optedOut) {
      updated.optedOutAt = now;
      updated.doNotContact = true;
      // Auto-cancel active follow-ups on opt-out (US Compliance)
      for (const fu of db.followUps) {
        if (
          fu.leadId === leadId &&
          fu.organizationId === orgId &&
          (fu.status === "Pending" || fu.status === "Scheduled")
        ) {
          fu.status = "Cancelled";
          fu.executionResult = "Auto-cancelled due to customer opt-out";
          fu.updatedAt = now;
        }
      }
    }
    db.leads[idx] = updated;
    this.appendAudit(db, orgId, "UPDATE_LEAD", "lead", leadId, { fields: Object.keys(patch) });
    this.writeRaw(db);
    return updated;
  }

  deleteLead(orgId = DEFAULT_ORG_ID, leadId) {
    const db = this.readRaw();
    const exists = db.leads.some((l) => l.id === leadId && l.organizationId === orgId);
    if (!exists) return false;
    db.leads = db.leads.filter((l) => !(l.id === leadId && l.organizationId === orgId));
    db.notes = db.notes.filter((n) => !(n.leadId === leadId && n.organizationId === orgId));
    db.appointments = db.appointments.filter((a) => !(a.leadId === leadId && a.organizationId === orgId));
    db.followUps = db.followUps.filter((f) => !(f.leadId === leadId && f.organizationId === orgId));
    db.communications = db.communications.filter((c) => !(c.leadId === leadId && c.organizationId === orgId));
    this.appendAudit(db, orgId, "DELETE_LEAD", "lead", leadId, {});
    this.writeRaw(db);
    return true;
  }

  addNote(orgId = DEFAULT_ORG_ID, leadId, { authorName = "Dispatcher (Demo)", content }) {
    const db = this.readRaw();
    const lead = db.leads.find((l) => l.id === leadId && l.organizationId === orgId);
    if (!lead) return null;
    const now = new Date().toISOString();
    const note = {
      id: generateId("note"),
      organizationId: orgId,
      leadId,
      authorName,
      content,
      createdAt: now,
    };
    db.notes.push(note);
    db.communications.push({
      id: generateId("comm"),
      organizationId: orgId,
      leadId,
      channel: "Internal Note",
      direction: "Internal",
      subject: "Internal Note Added",
      content,
      deliveryStatus: "Simulated - Demo",
      isSimulated: true,
      createdAt: now,
    });
    this.writeRaw(db);
    return note;
  }

  deleteNote(orgId = DEFAULT_ORG_ID, noteId) {
    const db = this.readRaw();
    const before = db.notes.length;
    db.notes = db.notes.filter((n) => !(n.id === noteId && n.organizationId === orgId));
    if (db.notes.length === before) return false;
    this.writeRaw(db);
    return true;
  }

  listCommunications(orgId = DEFAULT_ORG_ID, filters = {}) {
    const db = this.readRaw();
    const leadMap = new Map(db.leads.filter((l) => l.organizationId === orgId).map((l) => [l.id, l]));
    let items = db.communications.filter((c) => c.organizationId === orgId);
    if (filters.channel && filters.channel !== "All") {
      items = items.filter((c) => c.channel === filters.channel);
    }
    if (filters.leadId) {
      items = items.filter((c) => c.leadId === filters.leadId);
    }
    return items
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((c) => ({
        ...c,
        customerName: leadMap.get(c.leadId)?.customerName || "Unknown Lead",
      }));
  }

  logCommunication(orgId = DEFAULT_ORG_ID, comm) {
    const db = this.readRaw();
    const record = {
      id: generateId("comm"),
      organizationId: orgId,
      leadId: comm.leadId,
      channel: comm.channel,
      direction: comm.direction || "Outbound",
      subject: comm.subject || null,
      content: comm.content,
      deliveryStatus: comm.deliveryStatus || "Simulated - Demo",
      isSimulated: true,
      createdAt: new Date().toISOString(),
    };
    db.communications.push(record);
    this.writeRaw(db);
    return record;
  }

  appendAudit(db, orgId, action, entityType, entityId, details = {}) {
    db.auditEvents.push({
      id: generateId("aud"),
      organizationId: orgId,
      actor: "demo_operator",
      action,
      entityType,
      entityId,
      details,
      createdAt: new Date().toISOString(),
    });
  }
}

export function getStore() {
  if (!globalThis.__leadrescueSharedStore) {
    globalThis.__leadrescueSharedStore = new DemoStore();
  }
  return globalThis.__leadrescueSharedStore;
}
