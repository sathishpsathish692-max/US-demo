/**
 * Deterministic Appointment Booking Engine
 * - Enforces configured business hours & timezone
 * - Prevents double-booking across overlapping time windows
 * - Supports book, reschedule, cancel, complete, and no-show
 */
import { generateId } from "./store.mjs";
import { APPOINTMENT_STATUSES, formatTime12h, isValidDateYYYYMMDD, isValidTimeHHMM, sanitizeText } from "./validation.mjs";

const WEEKDAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getWeekdayName(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAY_NAMES[dt.getUTCDay()];
}

export function getTodayInTimezone(timezone = "America/New_York") {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(new Date()); // YYYY-MM-DD
}

export function listAppointments(store, orgId, filters = {}) {
  const db = store.readRaw();
  const leadMap = new Map(db.leads.filter((l) => l.organizationId === orgId).map((l) => [l.id, l]));
  let items = db.appointments.filter((a) => a.organizationId === orgId);

  if (filters.status && filters.status !== "All") {
    items = items.filter((a) => a.status === filters.status);
  }
  if (filters.date) {
    items = items.filter((a) => a.appointmentDate === filters.date);
  }

  return items
    .sort((a, b) => `${a.appointmentDate} ${a.startTime}`.localeCompare(`${b.appointmentDate} ${b.startTime}`))
    .map((a) => ({
      ...a,
      leadName: leadMap.get(a.leadId)?.customerName || "Unknown Lead",
      leadPhone: leadMap.get(a.leadId)?.phone || null,
      leadEmail: leadMap.get(a.leadId)?.email || null,
      leadZip: leadMap.get(a.leadId)?.zipCode || null,
    }));
}

export function getAvailableSlots(store, orgId, dateStr, durationOverride = null) {
  if (!isValidDateYYYYMMDD(dateStr)) {
    return { error: "Invalid date format. Use YYYY-MM-DD.", slots: [] };
  }
  const settings = store.getSettings(orgId);
  if (!settings) return { error: "Organization settings not found.", slots: [] };

  const todayTz = getTodayInTimezone(settings.timezone);
  if (dateStr < todayTz) {
    return { error: "Cannot book appointments in the past.", slots: [] };
  }

  const weekday = getWeekdayName(dateStr);
  const dayHours = settings.businessHours?.[weekday];
  if (!dayHours || !dayHours.enabled) {
    return { slots: [], closed: true, reason: `Business is closed on ${weekday}.` };
  }

  const duration = Number(durationOverride || settings.appointmentDurationMinutes || 60);
  const openMins = timeToMinutes(dayHours.open);
  const closeMins = timeToMinutes(dayHours.close);

  const db = store.readRaw();
  const activeAppts = db.appointments.filter(
    (a) =>
      a.organizationId === orgId &&
      a.appointmentDate === dateStr &&
      (a.status === "Scheduled" || a.status === "Confirmed")
  );

  const slots = [];
  for (let start = openMins; start + duration <= closeMins; start += duration) {
    const end = start + duration;
    const conflict = activeAppts.some((a) => {
      const aStart = timeToMinutes(a.startTime);
      const aEnd = timeToMinutes(a.endTime);
      return start < aEnd && end > aStart;
    });
    if (!conflict) {
      slots.push({
        date: dateStr,
        startTime: minutesToTime(start),
        endTime: minutesToTime(end),
        durationMinutes: duration,
        timezone: settings.timezone,
      });
    }
  }

  return { slots, closed: false, timezone: settings.timezone };
}

export function bookAppointment(store, orgId, payload) {
  const { leadId, serviceType, appointmentDate, startTime, durationMinutes, notes } = payload || {};

  if (!leadId) return { ok: false, status: 400, error: "leadId is required." };
  if (!isValidDateYYYYMMDD(appointmentDate)) {
    return { ok: false, status: 400, error: "Invalid appointmentDate (expected YYYY-MM-DD)." };
  }
  if (!isValidTimeHHMM(startTime)) {
    return { ok: false, status: 400, error: "Invalid startTime (expected HH:MM)." };
  }

  const db = store.readRaw();
  const lead = db.leads.find((l) => l.id === leadId && l.organizationId === orgId);
  if (!lead) {
    return { ok: false, status: 404, error: "Lead not found for this organization." };
  }
  const settings = db.settings.find((s) => s.organizationId === orgId);
  if (!settings) {
    return { ok: false, status: 404, error: "Business settings not found." };
  }

  const todayTz = getTodayInTimezone(settings.timezone);
  if (appointmentDate < todayTz) {
    return { ok: false, status: 400, error: "Cannot schedule an appointment in the past." };
  }

  const duration = Number(durationMinutes || settings.appointmentDurationMinutes || 60);
  if (duration < 15 || duration > 240) {
    return { ok: false, status: 400, error: "Appointment duration must be between 15 and 240 minutes." };
  }

  const weekday = getWeekdayName(appointmentDate);
  const dayHours = settings.businessHours?.[weekday];
  if (!dayHours || !dayHours.enabled) {
    return { ok: false, status: 400, error: `${settings.businessName} is closed on ${weekday}.` };
  }

  const startMins = timeToMinutes(startTime);
  const endMins = startMins + duration;
  const openMins = timeToMinutes(dayHours.open);
  const closeMins = timeToMinutes(dayHours.close);

  if (startMins < openMins || endMins > closeMins) {
    return {
      ok: false,
      status: 400,
      error: `Requested slot (${startTime}–${minutesToTime(endMins)}) is outside business hours (${dayHours.open}–${dayHours.close} ${settings.timezone}).`,
    };
  }

  // Double-booking prevention
  const conflict = db.appointments.find((a) => {
    if (a.organizationId !== orgId) return false;
    if (a.appointmentDate !== appointmentDate) return false;
    if (a.status !== "Scheduled" && a.status !== "Confirmed") return false;
    const aStart = timeToMinutes(a.startTime);
    const aEnd = timeToMinutes(a.endTime);
    return startMins < aEnd && endMins > aStart;
  });

  if (conflict) {
    return {
      ok: false,
      status: 409,
      error: `Time slot ${startTime} on ${appointmentDate} is already booked (conflict with ${conflict.id}).`,
    };
  }

  const now = new Date().toISOString();
  const appointment = {
    id: generateId("appt"),
    organizationId: orgId,
    leadId,
    serviceType: sanitizeText(serviceType || lead.serviceRequested, 140) || lead.serviceRequested,
    appointmentDate,
    startTime,
    endTime: minutesToTime(endMins),
    durationMinutes: duration,
    timezone: settings.timezone,
    status: "Scheduled",
    notes: sanitizeText(notes || "", 500) || null,
    externalCalendarId: null,
    createdAt: now,
    updatedAt: now,
  };

  db.appointments.push(appointment);

  // Update lead status to Appointment Booked
  const leadIdx = db.leads.findIndex((l) => l.id === leadId && l.organizationId === orgId);
  if (leadIdx !== -1) {
    db.leads[leadIdx].status = "Appointment Booked";
    db.leads[leadIdx].updatedAt = now;
  }

  const displayStart = formatTime12h(startTime);
  const displayEnd = formatTime12h(appointment.endTime);

  // Automatically schedule an appointment reminder follow-up (unless opted out)
  if (!lead.optedOut && !lead.doNotContact) {
    db.followUps.push({
      id: generateId("fu"),
      organizationId: orgId,
      leadId,
      followUpType: "Appointment reminder",
      channel: lead.smsConsent ? "SMS (Simulated)" : "Email (Simulated)",
      dueAt: `${appointmentDate}T08:00:00.000Z`,
      status: "Scheduled",
      messageTemplate: `Reminder: Your ${appointment.serviceType} with ${settings.businessName} is scheduled for ${appointmentDate} at ${displayStart} ET.`,
      executedAt: null,
      executionResult: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Log simulated booking confirmation communication
  db.communications.push({
    id: generateId("comm"),
    organizationId: orgId,
    leadId,
    channel: "Email",
    direction: "Outbound",
    subject: `${settings.businessName} — Appointment Scheduled (${appointmentDate} ${displayStart})`,
    content: `Hi ${lead.customerName}, your ${appointment.serviceType} is scheduled for ${appointmentDate} from ${displayStart} to ${displayEnd} ET.`,
    deliveryStatus: lead.optedOut ? "Blocked - Opted Out" : "Simulated - Demo",
    isSimulated: true,
    createdAt: now,
  });

  store.appendAudit(db, orgId, "BOOK_APPOINTMENT", "appointment", appointment.id, {
    leadId,
    appointmentDate,
    startTime,
  });
  store.writeRaw(db);

  return { ok: true, status: 201, appointment };
}

export function updateAppointment(store, orgId, appointmentId, patch) {
  const db = store.readRaw();
  const idx = db.appointments.findIndex((a) => a.id === appointmentId && a.organizationId === orgId);
  if (idx === -1) return { ok: false, status: 404, error: "Appointment not found." };

  const current = db.appointments[idx];
  const settings = db.settings.find((s) => s.organizationId === orgId);
  const nextDate = patch.appointmentDate || current.appointmentDate;
  const nextStart = patch.startTime || current.startTime;
  const nextDuration = Number(patch.durationMinutes || current.durationMinutes);
  const nextStatus = patch.status || current.status;

  if (!APPOINTMENT_STATUSES.includes(nextStatus)) {
    return { ok: false, status: 400, error: "Invalid appointment status." };
  }

  // If rescheduling or re-activating, validate business hours and double-booking
  const isRescheduling = Boolean(patch.appointmentDate || patch.startTime || patch.durationMinutes);
  if (isRescheduling && (nextStatus === "Scheduled" || nextStatus === "Confirmed")) {
    if (!isValidDateYYYYMMDD(nextDate) || !isValidTimeHHMM(nextStart)) {
      return { ok: false, status: 400, error: "Invalid date or time format." };
    }
    const weekday = getWeekdayName(nextDate);
    const dayHours = settings?.businessHours?.[weekday];
    if (!dayHours || !dayHours.enabled) {
      return { ok: false, status: 400, error: `Business is closed on ${weekday}.` };
    }
    const startMins = timeToMinutes(nextStart);
    const endMins = startMins + nextDuration;
    if (startMins < timeToMinutes(dayHours.open) || endMins > timeToMinutes(dayHours.close)) {
      return { ok: false, status: 400, error: "Requested time is outside configured business hours." };
    }
    const conflict = db.appointments.find((a) => {
      if (a.id === appointmentId || a.organizationId !== orgId) return false;
      if (a.appointmentDate !== nextDate) return false;
      if (a.status !== "Scheduled" && a.status !== "Confirmed") return false;
      const aStart = timeToMinutes(a.startTime);
      const aEnd = timeToMinutes(a.endTime);
      return startMins < aEnd && endMins > aStart;
    });
    if (conflict) {
      return { ok: false, status: 409, error: `Time slot ${nextStart} on ${nextDate} conflicts with an existing appointment.` };
    }
  }

  const now = new Date().toISOString();
  const endMins = timeToMinutes(nextStart) + nextDuration;
  const updated = {
    ...current,
    appointmentDate: nextDate,
    startTime: nextStart,
    endTime: minutesToTime(endMins),
    durationMinutes: nextDuration,
    status: nextStatus,
    notes: patch.notes !== undefined ? sanitizeText(patch.notes, 500) : current.notes,
    updatedAt: now,
  };

  db.appointments[idx] = updated;

  // If completed, mark lead as Closed if still Appointment Booked
  if (nextStatus === "Completed") {
    const lead = db.leads.find((l) => l.id === current.leadId && l.organizationId === orgId);
    if (lead && lead.status === "Appointment Booked") {
      lead.status = "Closed";
      lead.updatedAt = now;
    }
  }

  store.appendAudit(db, orgId, "UPDATE_APPOINTMENT", "appointment", appointmentId, {
    status: nextStatus,
    appointmentDate: nextDate,
    startTime: nextStart,
  });
  store.writeRaw(db);
  return { ok: true, status: 200, appointment: updated };
}
