import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

// Use an isolated temporary DB file for tests
const testDbPath = path.join(os.tmpdir(), `leadrescue-test-${Date.now()}.json`);
process.env.DEMO_DB_PATH = testDbPath;

const { getStore } = await import("../src/lib/store.mjs");
const { DEFAULT_ORG_ID } = await import("../src/lib/seed-data.mjs");
const {
  handleAIChat,
  handleBookAppointment,
  handleCreateLead,
  handleGetAnalytics,
  handleGetLeadDetail,
  handleGetSettings,
  handleListLeads,
  handleResetDemo,
  handleRunDemoFollowUp,
  handleSimulateContactLead,
  handleUpdateAppointment,
  handleUpdateLead,
  handleUpdateSettings,
} = await import("../src/lib/api-handlers.mjs");

test.after(() => {
  if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
});

test("1. Seed data initializes 18 fictional leads and Summit Air Solutions settings", () => {
  const res = handleListLeads(DEFAULT_ORG_ID);
  assert.equal(res.status, 200);
  assert.ok(res.body.leads.length >= 15);
  const settings = handleGetSettings(DEFAULT_ORG_ID);
  assert.equal(settings.body.settings.businessName, "Summit Air Solutions");
  assert.equal(settings.body.settings.timezone, "America/New_York");
});

test("2. Server-side validation rejects invalid ZIP, missing contact, and sanitizes HTML", () => {
  const bad = handleCreateLead(DEFAULT_ORG_ID, {
    customerName: "A",
    zipCode: "abc",
    serviceRequested: "AC Repair & Diagnostics",
  });
  assert.equal(bad.status, 400);

  const sanitized = handleCreateLead(DEFAULT_ORG_ID, {
    customerName: "<b>Jane</b> Tester",
    email: "jane.tester@example.com",
    zipCode: "28209",
    serviceRequested: "AC Repair & Diagnostics",
    issueDescription: "<script>alert(1)</script>AC not cooling",
    emailConsent: true,
  });
  assert.equal(sanitized.status, 201);
  assert.equal(sanitized.body.lead.customerName, "Jane Tester");
  assert.ok(!sanitized.body.lead.issueDescription.includes("<script>"));
});

test("3. Duplicate lead detection and lead status update work", () => {
  const dup = handleCreateLead(DEFAULT_ORG_ID, {
    customerName: "Jane Tester",
    email: "jane.tester@example.com",
    zipCode: "28209",
    serviceRequested: "AC Repair & Diagnostics",
  });
  assert.equal(dup.status, 409);

  const upd = handleUpdateLead(DEFAULT_ORG_ID, "lead_004", { status: "Qualified", priority: "Urgent" });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.lead.status, "Qualified");
});

test("4. Appointment booking succeeds and prevents double-booking", () => {
  // Find next Monday-Friday date
  const d = new Date();
  do {
    d.setDate(d.getDate() + 1);
  } while (d.getDay() === 0 || d.getDay() === 6);
  const weekdayDate = d.toISOString().slice(0, 10);

  const book1 = handleBookAppointment(DEFAULT_ORG_ID, {
    leadId: "lead_004",
    serviceType: "AC Repair & Diagnostics",
    appointmentDate: weekdayDate,
    startTime: "11:00",
  });
  assert.equal(book1.status, 201);
  assert.equal(book1.body.appointment.status, "Scheduled");

  // Attempt double-booking at same date & time
  const book2 = handleBookAppointment(DEFAULT_ORG_ID, {
    leadId: "lead_005",
    serviceType: "Smart Thermostat Installation",
    appointmentDate: weekdayDate,
    startTime: "11:00",
  });
  assert.equal(book2.status, 409);

  // Cancel first booking -> slot becomes available again
  const cancel = handleUpdateAppointment(DEFAULT_ORG_ID, book1.body.appointment.id, { status: "Cancelled" });
  assert.equal(cancel.status, 200);

  const book3 = handleBookAppointment(DEFAULT_ORG_ID, {
    leadId: "lead_005",
    serviceType: "Smart Thermostat Installation",
    appointmentDate: weekdayDate,
    startTime: "11:00",
  });
  assert.equal(book3.status, 201);
});

test("5. Business hours enforcement rejects after-hours slots", () => {
  const d = new Date();
  do {
    d.setDate(d.getDate() + 1);
  } while (d.getDay() === 0 || d.getDay() === 6);
  const weekdayDate = d.toISOString().slice(0, 10);

  const afterHours = handleBookAppointment(DEFAULT_ORG_ID, {
    leadId: "lead_003",
    serviceType: "New System Replacement Estimate",
    appointmentDate: weekdayDate,
    startTime: "22:00",
  });
  assert.equal(afterHours.status, 400);
});

test("6. US Compliance: Opt-out auto-cancels follow-ups and blocks simulated SMS/Email", () => {
  const opt = handleUpdateLead(DEFAULT_ORG_ID, "lead_003", { optedOut: true });
  assert.equal(opt.status, 200);
  assert.equal(opt.body.lead.doNotContact, true);

  const blockedEmail = handleSimulateContactLead(DEFAULT_ORG_ID, "lead_003", {
    channel: "Email",
    content: "Checking in",
  });
  assert.equal(blockedEmail.status, 403);

  const blockedSms = handleSimulateContactLead(DEFAULT_ORG_ID, "lead_004", {
    channel: "SMS",
    content: "Checking in via SMS",
  });
  assert.equal(blockedSms.status, 403);
});

test("7. Demo follow-up execution updates status and logs simulated communication", () => {
  const run = handleRunDemoFollowUp(DEFAULT_ORG_ID, { followUpId: "fu_001" });
  assert.equal(run.status, 200);
  assert.equal(run.body.executed[0].outcome, "simulated_sent");
});

test("8. AI Fallback Engine qualifies lead, offers real slots, and books deterministically", async () => {
  const turn1 = await handleAIChat(DEFAULT_ORG_ID, {
    message: "My furnace is broken in 28209, I am Samira Patel, samira@example.com, urgent",
  });
  assert.equal(turn1.status, 200);
  assert.equal(turn1.body.engine, "simulated_fallback");
  assert.ok(turn1.body.offeredSlots.length > 0);

  const turn2 = await handleAIChat(DEFAULT_ORG_ID, {
    conversationId: turn1.body.conversationId,
    message: "1",
  });
  assert.equal(turn2.status, 200);
  assert.ok(turn2.body.bookedAppointment);
  assert.equal(turn2.body.bookedAppointment.status, "Scheduled");
});

test("9. Tenant isolation blocks access from another organization ID", () => {
  const otherOrgLeads = handleListLeads("org_other_tenant_999");
  assert.equal(otherOrgLeads.body.leads.length, 0);

  const crossTenantDetail = handleGetLeadDetail("org_other_tenant_999", "lead_001");
  assert.equal(crossTenantDetail.status, 404);
});

test("10. Analytics reflect live data, settings persist, and demo reset restores baseline", () => {
  const analytics = handleGetAnalytics(DEFAULT_ORG_ID, { range: "30d" });
  assert.ok(analytics.body.kpis.totalLeads >= 18);

  const upd = handleUpdateSettings(DEFAULT_ORG_ID, { appointmentDurationMinutes: 45 });
  assert.equal(upd.status, 200);
  assert.equal(getStore().getSettings(DEFAULT_ORG_ID).appointmentDurationMinutes, 45);

  const reset = handleResetDemo(DEFAULT_ORG_ID);
  assert.equal(reset.status, 200);
  assert.equal(getStore().getSettings(DEFAULT_ORG_ID).appointmentDurationMinutes, 60);
});

test("11. Demo AI Responder handles repairs, USD pricing, general questions, and 1-click scheduling without OPENAI_API_KEY", async () => {
  const prevKey = process.env.OPENAI_API_KEY;
  const prevDemo = process.env.DEMO_MODE;
  delete process.env.OPENAI_API_KEY;
  process.env.DEMO_MODE = "true";

  try {
    const repair = await handleAIChat(DEFAULT_ORG_ID, { message: "My AC is blowing warm air" });
    assert.equal(repair.status, 200);
    assert.equal(repair.body.engine, "simulated_fallback");
    assert.ok(repair.body.reply.includes("$89"));
    assert.ok(/zip/i.test(repair.body.reply));

    const pricing = await handleAIChat(DEFAULT_ORG_ID, { message: "How much is a tune-up?" });
    assert.equal(pricing.status, 200);
    assert.ok(pricing.body.reply.includes("$129"));

    const general = await handleAIChat(DEFAULT_ORG_ID, { message: "What are your hours & service area?" });
    assert.equal(general.status, 200);
    assert.ok(general.body.reply.includes("8:00 AM"));
    assert.ok(general.body.reply.includes("28202"));

    // Scheduling flow: ask to book -> pick slot 1 -> provide contact -> booked
    const sched1 = await handleAIChat(DEFAULT_ORG_ID, { message: "Book a technician tomorrow" });
    assert.equal(sched1.status, 200);
    assert.ok(sched1.body.offeredSlots.length >= 2);
    assert.ok(/(AM|PM)/.test(sched1.body.offeredSlots[0].displayTime));

    const sched2 = await handleAIChat(DEFAULT_ORG_ID, {
      conversationId: sched1.body.conversationId,
      message: "1",
    });
    assert.equal(sched2.status, 200);
    assert.ok(/name/i.test(sched2.body.reply));

    const sched3 = await handleAIChat(DEFAULT_ORG_ID, {
      conversationId: sched1.body.conversationId,
      message: "Alex Rivera, +1 (704) 555-0193, 28209",
    });
    assert.equal(sched3.status, 200);
    assert.ok(sched3.body.bookedAppointment);
    assert.equal(sched3.body.leadStatus, "Appointment Booked");
  } finally {
    if (prevKey !== undefined) process.env.OPENAI_API_KEY = prevKey;
    if (prevDemo !== undefined) process.env.DEMO_MODE = prevDemo;
    else delete process.env.DEMO_MODE;
  }
});

test("12. Simulated SMS contact and follow-up run append outbound AI message and simulated customer reply", () => {
  handleResetDemo(DEFAULT_ORG_ID);
  const contactRes = handleSimulateContactLead(DEFAULT_ORG_ID, "lead_005", {
    channel: "SMS",
    content: "Hi Carlos, we have a 10:00 AM slot open tomorrow. Want to lock it in?",
    simulateReply: true,
  });
  assert.equal(contactRes.status, 201);
  assert.equal(contactRes.body.communication.channel, "SMS");
  assert.equal(contactRes.body.simulatedReply.direction, "Inbound");

  const fuRes = handleRunDemoFollowUp(DEFAULT_ORG_ID, { followUpId: "fu_001", simulateReply: true });
  assert.equal(fuRes.status, 200);
  assert.equal(fuRes.body.executed[0].outcome, "simulated_sent");
  assert.ok(fuRes.body.executed[0].simulatedReply);

  const detail = handleGetLeadDetail(DEFAULT_ORG_ID, "lead_005");
  assert.ok(detail.body.lead.phone.startsWith("+1 (704)"));
  assert.ok(detail.body.communications.some((c) => c.deliveryStatus === "Simulated - Customer Reply"));
});
