import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const testDbPath = path.join(os.tmpdir(), `leadrescue-http-e2e-${Date.now()}.json`);
process.env.DEMO_DB_PATH = testDbPath;

const { createDemoServer } = await import("../demo-server.mjs");

let server;
let baseUrl;

test.before(async () => {
  server = createDemoServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
});

test("HTTP E2E: Health, UI HTML, Analytics, Lead CRUD, Booking, Follow-up, AI Chat, Settings & Reset", async () => {
  // 1. Health
  const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
  assert.equal(health.ok, true);

  // 2. HTML UI served cleanly with Interactive Demo Mode & quick-test prompts
  const html = await fetch(`${baseUrl}/`).then((r) => r.text());
  assert.ok(html.includes("LeadRescue AI"));
  assert.ok(html.includes("Summit Air Solutions"));
  assert.ok(html.includes("Interactive Demo Mode (Simulated AI)"));
  assert.ok(html.includes("Reset Demo"));
  assert.ok(html.includes("My AC is blowing warm air"));

  // 3. Analytics
  const analytics = await fetch(`${baseUrl}/api/analytics?range=30d`).then((r) => r.json());
  assert.ok(analytics.kpis.totalLeads >= 18);

  // 4. Create lead via Website Form endpoint
  const createRes = await fetch(`${baseUrl}/api/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customerName: "HTTP E2E Lead",
      email: "http.e2e@example.com",
      phone: "704-555-0144",
      zipCode: "28209",
      serviceRequested: "AC Repair & Diagnostics",
      leadSource: "Website Form",
      emailConsent: true,
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const leadId = created.lead.id;

  // 5. Book appointment + verify double booking returns 409
  const d = new Date();
  do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
  const weekday = d.toISOString().slice(0, 10);

  const book1 = await fetch(`${baseUrl}/api/appointments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ leadId, appointmentDate: weekday, startTime: "15:00" }),
  });
  assert.equal(book1.status, 201);

  const bookDup = await fetch(`${baseUrl}/api/appointments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ leadId, appointmentDate: weekday, startTime: "15:00" }),
  });
  assert.equal(bookDup.status, 409);

  // 6. AI Chat endpoint
  const aiRes = await fetch(`${baseUrl}/api/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Need furnace repair in 28209, I am Chris Bell, chris@example.com, urgent" }),
  });
  assert.equal(aiRes.status, 200);
  const aiData = await aiRes.json();
  assert.ok(aiData.offeredSlots.length > 0);

  // 7. Settings persistence & Demo Reset
  const patchSet = await fetch(`${baseUrl}/api/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ appointmentDurationMinutes: 30 }),
  });
  assert.equal(patchSet.status, 200);

  const resetRes = await fetch(`${baseUrl}/api/demo/reset`, { method: "POST" });
  assert.equal(resetRes.status, 200);

  const afterReset = await fetch(`${baseUrl}/api/settings`).then((r) => r.json());
  assert.equal(afterReset.settings.appointmentDurationMinutes, 60);
});
