/**
 * Server-Side Input Validation, Sanitization & Rate Limiting
 */

export const LEAD_STATUSES = [
  "New",
  "Contacted",
  "Qualified",
  "Appointment Booked",
  "Closed",
  "Lost",
];

export const LEAD_SOURCES = [
  "Website Form",
  "AI Chat Widget",
  "Phone Enquiry",
  "Google Business",
  "Referral",
  "Manual Entry",
];

export const PRIORITIES = ["Low", "Medium", "High", "Urgent"];

export const APPOINTMENT_STATUSES = [
  "Scheduled",
  "Confirmed",
  "Completed",
  "Cancelled",
  "No-show",
];

export const FOLLOWUP_TYPES = [
  "Initial response",
  "Lead follow-up",
  "Appointment reminder",
  "Post-appointment follow-up",
];

export const FOLLOWUP_STATUSES = ["Pending", "Scheduled", "Completed", "Cancelled"];

export function sanitizeText(value, maxLength = 1000) {
  if (typeof value !== "string") return "";
  return value
    .replace(/<[^>]*>?/gm, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function isValidEmail(email) {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim());
}

export function isValidUSZip(zip) {
  if (!zip) return false;
  return /^\d{5}$/.test(String(zip).trim());
}

export function isValidPhone(phone) {
  if (!phone) return false;
  const digits = String(phone).replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

export function formatUSPhone(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, "");
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (national.length === 10) {
    return `+1 (${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
  }
  return String(phone).trim();
}

export function formatTime12h(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return String(hhmm || "");
  const [hStr, mStr] = String(hhmm).trim().split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function isValidTimeHHMM(time) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(time || "").trim());
}

export function isValidDateYYYYMMDD(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || "").trim())) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateCreateLeadInput(body) {
  const errors = [];
  const customerName = sanitizeText(body?.customerName, 120);
  const email = sanitizeText(body?.email, 160);
  const phone = sanitizeText(body?.phone, 40);
  const zipCode = sanitizeText(body?.zipCode, 10);
  const serviceRequested = sanitizeText(body?.serviceRequested, 140);
  const issueDescription = sanitizeText(body?.issueDescription, 2000);
  const preferredAppointmentTime = sanitizeText(body?.preferredAppointmentTime, 120);
  const leadSource = LEAD_SOURCES.includes(body?.leadSource) ? body.leadSource : "Website Form";
  const priority = PRIORITIES.includes(body?.priority) ? body.priority : "Medium";

  if (!customerName || customerName.length < 2) {
    errors.push("Customer name must be at least 2 characters.");
  }
  if (!email && !phone) {
    errors.push("Provide at least an email address or phone number.");
  }
  if (email && !isValidEmail(email)) {
    errors.push("Email address format is invalid.");
  }
  if (phone && !isValidPhone(phone)) {
    errors.push("Phone number must contain at least 10 digits.");
  }
  if (zipCode && !isValidUSZip(zipCode)) {
    errors.push("ZIP code must be a valid 5-digit US ZIP code.");
  }
  if (!serviceRequested) {
    errors.push("Service requested is required.");
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      customerName,
      email: email || null,
      phone: phone || null,
      zipCode: zipCode || null,
      cityState: sanitizeText(body?.cityState, 100) || null,
      serviceRequested,
      issueDescription: issueDescription || null,
      leadSource,
      priority,
      preferredAppointmentTime: preferredAppointmentTime || null,
      emailConsent: Boolean(body?.emailConsent),
      smsConsent: Boolean(body?.smsConsent),
      consentSource: sanitizeText(body?.consentSource, 120) || leadSource,
    },
  };
}

// Simple sliding-window in-memory rate limiter for AI endpoints
const rateLimitBuckets = new Map();

export function checkRateLimit(key, maxPerMinute = 30) {
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (rateLimitBuckets.get(key) || []).filter((ts) => ts > windowStart);
  if (timestamps.length >= maxPerMinute) {
    return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil((timestamps[0] + 60_000 - now) / 1000) };
  }
  timestamps.push(now);
  rateLimitBuckets.set(key, timestamps);
  return { allowed: true, remaining: maxPerMinute - timestamps.length, retryAfterSeconds: 0 };
}
