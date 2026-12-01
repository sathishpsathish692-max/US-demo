/**
 * AI Lead Assistant Engine (Summit Air Solutions — HVAC)
 * - Runs a smart, context-aware rule-based AI engine in Demo Mode or when OPENAI_API_KEY is absent
 * - Uses OpenAI API only when OPENAI_API_KEY is configured and DEMO_MODE is not "true"
 * - Never invents unconfirmed bookings; always books deterministically against the demo store
 */
import { generateId } from "./store.mjs";
import { bookAppointment, getAvailableSlots, getTodayInTimezone } from "./booking-engine.mjs";
import {
  formatTime12h,
  formatUSPhone,
  isValidEmail,
  isValidPhone,
  isValidUSZip,
  sanitizeText,
} from "./validation.mjs";

function nextBusinessDates(count = 5, startOffset = 1) {
  const dates = [];
  const base = new Date();
  for (let i = startOffset; i <= 10 && dates.length < count; i++) {
    const d = new Date(base);
    d.setDate(d.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${day}`);
  }
  return dates;
}

function formatSlotLabel(slot) {
  const [y, m, d] = slot.date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayLabel = dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${dayLabel} at ${formatTime12h(slot.startTime)} ET`;
}

function extractEntities(text, services) {
  const extracted = {};
  const lower = text.toLowerCase();

  // ZIP code
  const zipMatch = text.match(/\b(\d{5})\b/);
  if (zipMatch) extracted.zipCode = zipMatch[1];

  // Email
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) extracted.email = emailMatch[0];

  // Phone (normalize to +1 (XXX) XXX-XXXX when US 10/11-digit)
  const phoneMatch = text.match(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  if (phoneMatch) extracted.phone = formatUSPhone(phoneMatch[0]);

  // Urgency
  if (/(urgent|emergency|asap|right now|tonight|today|no heat|no ac|broken|leaking|flooding|warm air|not cooling|tripping)/i.test(lower)) {
    extracted.urgency = "Urgent";
  } else if (/(soon|this week|tomorrow)/i.test(lower)) {
    extracted.urgency = "High";
  } else if (/(flexible|whenever|next week|routine|tune-?up|maintenance)/i.test(lower)) {
    extracted.urgency = "Standard";
  }

  // Service matching
  if (/(warm air|not cooling|no ac|ac\b|air conditioning|cooling|refrigerant|freon|condenser|frozen coil)/i.test(lower)) {
    extracted.serviceRequested = "AC Repair & Diagnostics";
  } else if (/(furnace|no heat|heating|boiler|pilot|heat pump)/i.test(lower)) {
    extracted.serviceRequested = "Furnace & Heating Repair";
  } else if (/(tune-?up|maintenance|checkup|21-point)/i.test(lower)) {
    extracted.serviceRequested = "Seasonal HVAC Tune-Up";
  } else if (/(replace|new system|new unit|installation estimate|full system)/i.test(lower)) {
    extracted.serviceRequested = "New System Replacement Estimate";
  } else if (/(thermostat|ecobee|nest)/i.test(lower)) {
    extracted.serviceRequested = "Smart Thermostat Installation";
  } else if (/(duct|air quality|filter|dust|iaq)/i.test(lower)) {
    extracted.serviceRequested = "Indoor Air Quality & Duct Inspection";
  } else {
    for (const srv of services) {
      const words = srv.name.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      if (words.some((w) => lower.includes(w))) {
        extracted.serviceRequested = srv.name;
        break;
      }
    }
  }

  // Name heuristic ("my name is X", "I'm X", or leading "Alex Rivera, ...")
  const nameMatch = text.match(/(?:my name is|i am|i'm|this is|name:\s*)\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
  if (nameMatch && nameMatch[1]) {
    const candidate = nameMatch[1].trim();
    if (!/(urgent|calling|looking|needing|having|booking|interested|trying|asking)/i.test(candidate)) {
      extracted.customerName = candidate
        .split(/\s+/)
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join(" ");
    }
  } else {
    const commaNameMatch = text.match(/^([A-Z][a-z]{1,20}\s+[A-Z][a-z]{1,20})\s*,/);
    if (commaNameMatch && commaNameMatch[1]) {
      extracted.customerName = commaNameMatch[1].trim();
    }
  }

  // Preferred time heuristic
  const timeMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  if (timeMatch) {
    extracted.preferredTime = timeMatch[1].toUpperCase();
  } else if (/(tomorrow)/i.test(lower)) {
    extracted.preferredTime = lower.includes("afternoon") ? "Tomorrow afternoon" : "Tomorrow morning";
  } else if (/(morning|afternoon)/i.test(lower)) {
    extracted.preferredTime = lower.includes("morning") ? "Morning" : "Afternoon";
  }

  return extracted;
}

function detectIntents(text) {
  const lower = text.toLowerCase();
  return {
    pricing: /\b(price|pricing|cost|how much|fee|fees|estimate|quote|rate|rates|charge|charges|financing|expensive)\b/i.test(lower),
    general: /\b(hour|hours|open|closed|service area|areas|zip|zips|charlotte|warranty|warranties|guarantee|licensed|insured|address|location|24\/7)\b/i.test(lower),
    scheduling: /\b(book|schedule|appointment|slot|slots|available|availability|tomorrow|today|technician|tech|visit|reserve|reschedule)\b/i.test(lower),
    repair: /\b(ac|air conditioning|warm air|not cooling|cool|furnace|heat|heating|no heat|thermostat|refrigerant|freon|leak|leaking|frozen|ice|coil|noise|rattling|humming|breaker|short cycling|broken|emergency|urgent|issue|problem)\b/i.test(lower),
    affirmative: /^(?:yes|yep|yeah|sure|ok|okay|confirm|book it|lock it in|sounds good|please do)\b/i.test(lower.trim()),
  };
}

function getCandidateSlots(store, orgId, maxSlots = 3, preferTomorrow = false) {
  const candidates = [];
  const dates = nextBusinessDates(6, preferTomorrow ? 1 : 1);
  for (const d of dates) {
    const res = getAvailableSlots(store, orgId, d);
    if (res.slots && res.slots.length > 0) {
      // Pick spread-out morning & afternoon slots for better demo variety
      const picked = res.slots.length > 3
        ? [res.slots[0], res.slots[1], res.slots[Math.min(4, res.slots.length - 1)]]
        : res.slots;
      for (const s of picked) {
        candidates.push(s);
        if (candidates.length >= maxSlots) return candidates;
      }
    }
  }
  return candidates;
}

function matchSelectedSlot(cleanMessage, offered) {
  if (!offered || offered.length === 0) return null;
  const lower = cleanMessage.toLowerCase();

  const slotNumMatch = cleanMessage.match(/\b(?:option|slot|#)?\s*([1-4])\b/i);
  if (slotNumMatch) {
    const idx = Number(slotNumMatch[1]) - 1;
    if (offered[idx]) return offered[idx];
  }

  const ordinalMap = { first: 0, second: 1, third: 2, fourth: 3 };
  for (const [word, idx] of Object.entries(ordinalMap)) {
    if (new RegExp(`\\b${word}\\b`, "i").test(lower) && offered[idx]) {
      return offered[idx];
    }
  }

  // Match 12-hour or 24-hour time
  for (const s of offered) {
    const t12 = formatTime12h(s.startTime).toLowerCase();
    const t12Compact = t12.replace(/\s+/g, "");
    const hourOnly = t12.replace(":00", "");
    const hourCompact = hourOnly.replace(/\s+/g, "");
    if (
      cleanMessage.includes(s.startTime) ||
      lower.includes(t12) ||
      lower.includes(t12Compact) ||
      lower.includes(hourOnly) ||
      lower.includes(hourCompact) ||
      cleanMessage.includes(s.date)
    ) {
      return s;
    }
  }

  return null;
}

function buildPricingReply(text, fields, openSlots) {
  const lower = text.toLowerCase();
  const slotPreview = openSlots.length > 0
    ? ` We even have open slots starting ${formatSlotLabel(openSlots[0])}. Would you like to book one or share your 5-digit ZIP code?`
    : " Share your 5-digit ZIP code and preferred time if you'd like to schedule!";

  if (/(tune-?up|maintenance|checkup)/i.test(lower) || fields.serviceRequested === "Seasonal HVAC Tune-Up") {
    return (
      "Our 21-point Seasonal HVAC Tune-Up is a flat $129 (includes coil cleaning, refrigerant pressure check, electrical safety test, and airflow inspection). " +
      "For repairs, our diagnostic visit is $89—and we waive/credit the $89 toward your repair if you move forward." +
      slotPreview
    );
  }
  if (/(replace|new system|install|quote)/i.test(lower) || fields.serviceRequested === "New System Replacement Estimate") {
    return (
      "In-home New System Replacement Estimates (including a full Manual J load calculation) are 100% FREE. " +
      "Most full residential HVAC installations in Greater Charlotte range from $5,800 to $11,500 depending on tonnage and SEER2 efficiency, with 0% APR financing options available." +
      slotPreview
    );
  }
  if (/(thermostat|ecobee|nest)/i.test(lower) || fields.serviceRequested === "Smart Thermostat Installation") {
    return (
      "Smart Thermostat Installation (including C-wire verification & Wi-Fi setup) is $175 for labor if you have the unit, or $295–$425 bundled with a new Ecobee or Nest thermostat." +
      slotPreview
    );
  }
  return (
    "Here is Summit Air Solutions' transparent USD pricing: " +
    "• $89 Diagnostic Fee (waived/credited toward any approved repair) " +
    "• $129 Seasonal 21-Point Tune-Up " +
    "• $185–$650 Typical AC & Furnace Repairs " +
    "• FREE In-Home Replacement Quotes ($5,800–$11,500 full systems). " +
    slotPreview
  );
}

function buildGeneralReply(settings, fields) {
  const zips = (settings.serviceZipCodes || []).slice(0, 6).join(", ");
  return (
    `Thanks for reaching out to ${settings.businessName}! I'm our 24/7 AI receptionist. ` +
    `Our standard service hours are Mon–Fri 8:00 AM–6:00 PM ET and Sat 9:00 AM–2:00 PM ET, with 24/7 emergency dispatch for no-AC or no-heat situations. ` +
    `We serve Greater Charlotte, NC (ZIP codes ${zips}, and surrounding areas), and every repair includes a 1-year workmanship warranty (up to 10-year parts warranty on new systems). ` +
    (fields.zipCode ? "" : "How can I help today—need a repair, $129 tune-up, pricing info, or to book a technician?")
  );
}

async function tryOpenAIResponse({ settings, services, collected, messages, availableSlots, userMessage }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || process.env.DEMO_MODE === "true") return null;

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const systemPrompt = [
    settings.aiInstructions,
    `Business: ${settings.businessName} (${settings.timezone}).`,
    `Supported Services: ${services.map((s) => s.name).join(", ")}.`,
    `Serviceable ZIP Codes: ${settings.serviceZipCodes.join(", ")}.`,
    `Currently collected fields: ${JSON.stringify(collected)}.`,
    `Real open appointment slots: ${JSON.stringify(availableSlots)}.`,
    "STRICT RULES:",
    "- Never invent prices, guarantees, discounts, or technical diagnoses.",
    "- Never claim an appointment is booked unless it is already confirmed in the system.",
    "- Use USD ($) and 12-hour AM/PM US times.",
    "- Keep responses concise (2-4 sentences).",
  ].join("\n");

  const payload = {
    model,
    temperature: 0.4,
    max_tokens: 260,
    messages: [
      { role: "system", content: systemPrompt },
      ...messages.slice(-8).map((m) => ({
        role: m.role === "customer" ? "user" : "assistant",
        content: m.content,
      })),
      { role: "user", content: userMessage },
    ],
  };

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    return reply ? { reply, engine: "openai", model } : null;
  } catch {
    return null;
  }
}

export async function processAIChatTurn(store, orgId, { conversationId, leadId, message }) {
  const cleanMessage = sanitizeText(message, 1500);
  if (!cleanMessage) {
    return { ok: false, status: 400, error: "Message cannot be empty." };
  }

  const db = store.readRaw();
  const settings = db.settings.find((s) => s.organizationId === orgId);
  const services = db.services.filter((s) => s.organizationId === orgId && s.isActive);
  if (!settings) return { ok: false, status: 404, error: "Business settings not found." };

  let conv = conversationId
    ? db.conversations.find((c) => c.id === conversationId && c.organizationId === orgId)
    : null;

  const now = new Date().toISOString();
  if (!conv) {
    conv = {
      id: generateId("conv"),
      organizationId: orgId,
      leadId: leadId || null,
      channel: "ai_chat",
      status: "active",
      collectedFields: {},
      offeredSlots: [],
      pendingSlot: null,
      createdAt: now,
      updatedAt: now,
    };
    if (leadId) {
      const linkedLead = db.leads.find((l) => l.id === leadId && l.organizationId === orgId);
      if (linkedLead) {
        conv.collectedFields = {
          customerName: linkedLead.customerName,
          email: linkedLead.email,
          phone: linkedLead.phone,
          zipCode: linkedLead.zipCode,
          serviceRequested: linkedLead.serviceRequested,
          urgency: linkedLead.priority,
          preferredTime: linkedLead.preferredAppointmentTime,
        };
      }
    }
    db.conversations.push(conv);
  }

  // Record customer message
  const userMsgRecord = {
    id: generateId("msg"),
    organizationId: orgId,
    conversationId: conv.id,
    role: "customer",
    content: cleanMessage,
    engine: "human",
    createdAt: now,
  };
  db.messages.push(userMsgRecord);

  // Extract entities & intents
  const extracted = extractEntities(cleanMessage, services);
  const intents = detectIntents(cleanMessage);
  const fields = { ...conv.collectedFields, ...extracted };

  // Check if user selected an offered slot or confirmed a pending slot
  const offered = conv.offeredSlots || [];
  let selectedSlot = matchSelectedSlot(cleanMessage, offered);
  if (!selectedSlot && conv.pendingSlot) {
    selectedSlot = conv.pendingSlot;
  } else if (!selectedSlot && intents.affirmative && offered.length === 1) {
    selectedSlot = offered[0];
  }

  // If user selected a slot without explicitly naming a service yet, default gracefully for booking
  if (selectedSlot && !fields.serviceRequested) {
    fields.serviceRequested = "AC Repair & Diagnostics";
  }

  // Upsert lead once we have name + contact + service
  let activeLead = conv.leadId
    ? db.leads.find((l) => l.id === conv.leadId && l.organizationId === orgId)
    : null;

  const hasContact = isValidEmail(fields.email) || isValidPhone(fields.phone);
  const inServiceArea = isValidUSZip(fields.zipCode) && settings.serviceZipCodes.includes(fields.zipCode);

  if (!activeLead && fields.customerName && hasContact && fields.serviceRequested) {
    store.writeRaw(db);
    activeLead = store.createLead(orgId, {
      customerName: fields.customerName,
      email: fields.email || null,
      phone: fields.phone || null,
      zipCode: fields.zipCode || null,
      serviceRequested: fields.serviceRequested,
      issueDescription: cleanMessage,
      leadSource: "AI Chat Widget",
      priority: fields.urgency === "Urgent" ? "Urgent" : fields.urgency === "High" ? "High" : "Medium",
      preferredAppointmentTime: fields.preferredTime || (selectedSlot ? formatSlotLabel(selectedSlot) : null),
      emailConsent: Boolean(fields.email),
      smsConsent: Boolean(fields.phone),
      consentSource: "AI Chat Widget",
    });
    const refreshedDb = store.readRaw();
    const convRef = refreshedDb.conversations.find((c) => c.id === conv.id);
    if (convRef) convRef.leadId = activeLead.id;
    store.writeRaw(refreshedDb);
  } else {
    store.writeRaw(db);
  }

  // Attempt deterministic booking when slot + lead + service area are ready
  let bookedAppointment = null;
  let bookingError = null;
  if (selectedSlot && activeLead && inServiceArea) {
    const bookRes = bookAppointment(store, orgId, {
      leadId: activeLead.id,
      serviceType: fields.serviceRequested || activeLead.serviceRequested,
      appointmentDate: selectedSlot.date,
      startTime: selectedSlot.startTime,
      notes: `Booked via AI Lead Assistant (${fields.urgency || "Standard"} priority)`,
    });
    if (bookRes.ok) {
      bookedAppointment = bookRes.appointment;
      conv.pendingSlot = null;
    } else {
      bookingError = bookRes.error;
      conv.pendingSlot = null;
    }
  } else if (selectedSlot) {
    conv.pendingSlot = selectedSlot;
  }

  // Open slots (3 US slots for clean presentation)
  const preferTomorrow = /tomorrow/i.test(cleanMessage);
  const openSlots = getCandidateSlots(store, orgId, 3, preferTomorrow);
  let fallbackReply = "";

  if (bookedAppointment) {
    fallbackReply =
      `You're all set! Your ${bookedAppointment.serviceType} appointment with ${settings.businessName} is confirmed for ` +
      `${formatSlotLabel({ date: bookedAppointment.appointmentDate, startTime: bookedAppointment.startTime })}. ` +
      `Your lead status is now Appointment Booked, and a confirmation has been logged to your timeline.`;
    conv.status = "booked";
  } else if (fields.zipCode && !inServiceArea) {
    fallbackReply =
      `Thank you for contacting ${settings.businessName}. Unfortunately, ZIP code ${fields.zipCode} is outside our Greater Charlotte service area ` +
      `(${settings.serviceZipCodes.slice(0, 5).join(", ")}...). Would you like us to note your details in case we expand?`;
    conv.status = "closed";
  } else if (conv.pendingSlot && (!fields.customerName || !hasContact || !fields.zipCode)) {
    const missing = [];
    if (!fields.customerName) missing.push("full name");
    if (!hasContact) missing.push("phone number or email");
    if (!fields.zipCode) missing.push("5-digit Charlotte ZIP code");
    fallbackReply =
      `I've held ${formatSlotLabel(conv.pendingSlot)} for you! To lock in that appointment, please share your ${missing.join(", ")} ` +
      `(for example: "Alex Rivera, (704) 555-0199, 28209").`;
  } else if (intents.pricing && !selectedSlot) {
    fallbackReply = buildPricingReply(cleanMessage, fields, openSlots);
    if (openSlots.length > 0) conv.offeredSlots = openSlots;
  } else if (intents.general && !intents.repair && !intents.scheduling) {
    fallbackReply = buildGeneralReply(settings, fields);
  } else if (bookingError) {
    const slotList = openSlots.map((s, i) => `${i + 1}) ${formatSlotLabel(s)}`).join(" · ");
    fallbackReply =
      `That window just filled up (${bookingError}). Here are our next open times: ${slotList}. ` +
      `Reply with 1, 2, or 3 to book one of these!`;
    conv.offeredSlots = openSlots;
  } else if (intents.scheduling && (!fields.customerName || !hasContact || !fields.zipCode)) {
    const slotList = openSlots.map((s, i) => `${i + 1}) ${formatSlotLabel(s)}`).join(" · ");
    conv.offeredSlots = openSlots;
    fallbackReply =
      openSlots.length > 0
        ? `I'd be happy to get a technician out to you! Here are our next available ${settings.appointmentDurationMinutes}-minute windows: ${slotList}. ` +
          `Reply with a slot number (1–${openSlots.length}) or time, plus your 5-digit ZIP code, name, and phone/email so I can confirm it.`
        : `All upcoming demo windows are currently full, but share your name, phone/email, and ZIP code and dispatch will prioritize your request.`;
  } else if (!fields.serviceRequested) {
    fallbackReply =
      `Welcome to ${settings.businessName}! I'm our 24/7 AI assistant. Are you dealing with an AC or heating repair, looking for a $129 seasonal tune-up, or wanting a free replacement quote? ` +
      `Share what's going on and your 5-digit ZIP code to get started.`;
  } else if (!fields.zipCode) {
    const repairIntro = intents.repair
      ? `Sorry to hear about the issue—we can get a NATE-certified tech out fast (our $89 diagnostic fee is waived/credited toward any repair). `
      : `Got it—${fields.serviceRequested}. `;
    fallbackReply =
      `${repairIntro}To check technician availability, what is your 5-digit ZIP code, how urgent is this, and do you prefer morning or afternoon?`;
  } else if (!fields.customerName || !hasContact) {
    const missing = [];
    if (!fields.customerName) missing.push("your full name");
    if (!hasContact) missing.push("a US phone number or email");
    fallbackReply =
      `Great news—we service ZIP ${fields.zipCode} for ${fields.serviceRequested}! ` +
      `To pull up available technician slots and qualify your request, could you share ${missing.join(" and ")}` +
      `${fields.preferredTime ? "" : " (and your preferred time window)"}?`;
  } else if (!fields.urgency && !intents.scheduling) {
    fallbackReply =
      `Thanks, ${fields.customerName}! Is this an urgent issue (such as no AC or no heat right now), or is your timing flexible? ` +
      (openSlots.length > 0 ? `We have openings starting ${formatSlotLabel(openSlots[0])}.` : "");
    if (openSlots.length > 0) conv.offeredSlots = openSlots;
  } else if (openSlots.length > 0) {
    const slotList = openSlots.map((s, i) => `${i + 1}) ${formatSlotLabel(s)}`).join(" · ");
    fallbackReply =
      `You're qualified for ${fields.serviceRequested} in ${fields.zipCode}! Here are 3 open ${settings.appointmentDurationMinutes}-minute arrival windows: ` +
      `${slotList}. Reply with 1, 2, or 3 (or a time like "${formatTime12h(openSlots[0].startTime)}") to confirm your booking.`;
    conv.offeredSlots = openSlots;
    conv.status = "qualified";
  } else {
    fallbackReply =
      `Thanks, ${fields.customerName}. All upcoming demo slots are currently full, but our Charlotte dispatch team has your request and will follow up shortly.`;
  }

  // Try OpenAI ONLY if explicitly configured and DEMO_MODE is not forced
  const isDemoMode = process.env.DEMO_MODE === "true" || !process.env.OPENAI_API_KEY;
  const history = store.readRaw().messages.filter((m) => m.conversationId === conv.id);
  let finalReply = fallbackReply;
  let engineUsed = "simulated_fallback";

  if (!isDemoMode && !bookedAppointment) {
    const aiRes = await tryOpenAIResponse({
      settings,
      services,
      collected: fields,
      messages: history,
      availableSlots: openSlots,
      userMessage: cleanMessage,
    });
    if (aiRes) {
      finalReply = aiRes.reply;
      engineUsed = "openai";
    }
  }

  // Persist assistant message & updated conversation state
  const latestDb = store.readRaw();
  const cIdx = latestDb.conversations.findIndex((c) => c.id === conv.id);
  if (cIdx !== -1) {
    latestDb.conversations[cIdx].collectedFields = fields;
    latestDb.conversations[cIdx].offeredSlots = conv.offeredSlots || [];
    latestDb.conversations[cIdx].pendingSlot = conv.pendingSlot || null;
    latestDb.conversations[cIdx].status = conv.status;
    latestDb.conversations[cIdx].updatedAt = new Date().toISOString();
  }
  const assistantMsg = {
    id: generateId("msg"),
    organizationId: orgId,
    conversationId: conv.id,
    role: "assistant",
    content: finalReply,
    engine: engineUsed,
    createdAt: new Date().toISOString(),
  };
  latestDb.messages.push(assistantMsg);

  if (activeLead) {
    latestDb.communications.push({
      id: generateId("comm"),
      organizationId: orgId,
      leadId: activeLead.id,
      channel: "AI Chat",
      direction: "Outbound",
      subject: "AI Lead Assistant Reply",
      content: finalReply,
      deliveryStatus: "Simulated - Demo",
      isSimulated: true,
      createdAt: new Date().toISOString(),
    });
  }

  store.writeRaw(latestDb);

  return {
    ok: true,
    status: 200,
    demoMode: isDemoMode,
    conversationId: conv.id,
    leadId: activeLead?.id || conv.leadId || null,
    leadStatus: bookedAppointment ? "Appointment Booked" : activeLead?.status || null,
    engine: engineUsed,
    reply: finalReply,
    collectedFields: fields,
    offeredSlots: (conv.offeredSlots || []).map((s) => ({
      ...s,
      displayTime: formatTime12h(s.startTime),
      displayLabel: formatSlotLabel(s),
    })),
    bookedAppointment: bookedAppointment
      ? {
          ...bookedAppointment,
          displayStartTime: formatTime12h(bookedAppointment.startTime),
          displayEndTime: formatTime12h(bookedAppointment.endTime),
        }
      : null,
    todayTimezone: getTodayInTimezone(settings.timezone),
  };
}
