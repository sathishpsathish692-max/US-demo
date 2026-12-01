import { NextRequest } from "next/server";
import { handleCreateLead, handleListLeads } from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  return jsonResponse(
    handleListLeads(getOrgId(req), {
      status: sp.get("status") || undefined,
      source: sp.get("source") || undefined,
      priority: sp.get("priority") || undefined,
      search: sp.get("search") || undefined,
    })
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return jsonResponse(handleCreateLead(getOrgId(req), body));
}
