/**
 * LeadRescue AI — Zero-Dependency Local Full-Stack Demo Server
 * Runs on Node.js 18+ without external npm packages so the demo can be launched
 * and tested end-to-end in offline environments.
 * Production Vercel deployment uses Next.js App Router (src/app/) + Supabase.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { URL, pathToFileURL } from "node:url";
import {
  handleAIChat,
  handleAddLeadNote,
  handleBookAppointment,
  handleCreateFollowUp,
  handleCreateLead,
  handleDeleteLead,
  handleGetAnalytics,
  handleGetAvailableSlots,
  handleGetLeadDetail,
  handleGetSettings,
  handleHealth,
  handleListAppointments,
  handleListCommunications,
  handleListFollowUps,
  handleListLeads,
  handleResetDemo,
  handleRunDemoFollowUp,
  handleSimulateContactLead,
  handleUpdateAppointment,
  handleUpdateFollowUp,
  handleUpdateLead,
  handleUpdateSettings,
  resolveOrgId,
} from "./src/lib/api-handlers.mjs";

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_HTML = path.join(process.cwd(), "public", "demo.html");

function sendJson(res, result) {
  res.writeHead(result.status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(result.body));
}

async function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

export function createDemoServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;
    const method = req.method || "GET";
    const orgId = resolveOrgId(req.headers);
    const query = Object.fromEntries(reqUrl.searchParams.entries());

    try {
      // API Routes
      if (pathname === "/api/health" && method === "GET") {
        return sendJson(res, handleHealth());
      }
      if (pathname === "/api/analytics" && method === "GET") {
        return sendJson(res, handleGetAnalytics(orgId, query));
      }
      if (pathname === "/api/leads" && method === "GET") {
        return sendJson(res, handleListLeads(orgId, query));
      }
      if (pathname === "/api/leads" && method === "POST") {
        const body = await readJsonBody(req);
        return sendJson(res, handleCreateLead(orgId, body));
      }
      const leadMatch = pathname.match(/^\/api\/leads\/([^/]+)$/);
      if (leadMatch) {
        const leadId = decodeURIComponent(leadMatch[1]);
        if (method === "GET") return sendJson(res, handleGetLeadDetail(orgId, leadId));
        if (method === "PATCH") {
          const body = await readJsonBody(req);
          return sendJson(res, handleUpdateLead(orgId, leadId, body));
        }
        if (method === "DELETE") return sendJson(res, handleDeleteLead(orgId, leadId));
        if (method === "POST") {
          const body = await readJsonBody(req);
          if (body.action === "note") return sendJson(res, handleAddLeadNote(orgId, leadId, body));
          if (body.action === "contact") return sendJson(res, handleSimulateContactLead(orgId, leadId, body));
          return sendJson(res, { status: 400, body: { error: "Unsupported action." } });
        }
      }
      if (pathname === "/api/appointments" && method === "GET") {
        if (query.slots === "true") return sendJson(res, handleGetAvailableSlots(orgId, query));
        return sendJson(res, handleListAppointments(orgId, query));
      }
      if (pathname === "/api/appointments" && method === "POST") {
        const body = await readJsonBody(req);
        return sendJson(res, handleBookAppointment(orgId, body));
      }
      if (pathname === "/api/appointments" && method === "PATCH") {
        const body = await readJsonBody(req);
        return sendJson(res, handleUpdateAppointment(orgId, body.id, body));
      }
      if (pathname === "/api/followups" && method === "GET") {
        return sendJson(res, handleListFollowUps(orgId, query));
      }
      if (pathname === "/api/followups" && method === "POST") {
        const body = await readJsonBody(req);
        if (body.action === "run_demo") return sendJson(res, handleRunDemoFollowUp(orgId, body));
        return sendJson(res, handleCreateFollowUp(orgId, body));
      }
      if (pathname === "/api/followups" && method === "PATCH") {
        const body = await readJsonBody(req);
        return sendJson(res, handleUpdateFollowUp(orgId, body.id, body));
      }
      if (pathname === "/api/communications" && method === "GET") {
        return sendJson(res, handleListCommunications(orgId, query));
      }
      if (pathname === "/api/ai/chat" && method === "POST") {
        const body = await readJsonBody(req);
        const ip = req.socket?.remoteAddress || "127.0.0.1";
        const result = await handleAIChat(orgId, body, ip);
        return sendJson(res, result);
      }
      if (pathname === "/api/settings" && method === "GET") {
        return sendJson(res, handleGetSettings(orgId));
      }
      if (pathname === "/api/settings" && method === "PATCH") {
        const body = await readJsonBody(req);
        return sendJson(res, handleUpdateSettings(orgId, body));
      }
      if (pathname === "/api/demo/reset" && method === "POST") {
        return sendJson(res, handleResetDemo(orgId));
      }

      // Serve SPA UI for all non-API routes
      if (!pathname.startsWith("/api/")) {
        const html = fs.readFileSync(PUBLIC_HTML, "utf8");
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(html);
      }

      return sendJson(res, { status: 404, body: { error: "API route not found." } });
    } catch (err) {
      return sendJson(res, {
        status: 500,
        body: { error: "Internal server error", detail: err?.message || "Unknown error" },
      });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const server = createDemoServer();
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`LeadRescue AI demo server running at http://127.0.0.1:${PORT}`);
  });
}
