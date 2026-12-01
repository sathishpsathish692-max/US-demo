import { NextRequest } from "next/server";
import {
  handleCreateFollowUp,
  handleListFollowUps,
  handleRunDemoFollowUp,
  handleUpdateFollowUp,
} from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  return jsonResponse(
    handleListFollowUps(getOrgId(req), {
      status: sp.get("status") || undefined,
      type: sp.get("type") || undefined,
    })
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (body.action === "run_demo") {
    return jsonResponse(handleRunDemoFollowUp(getOrgId(req), body));
  }
  return jsonResponse(handleCreateFollowUp(getOrgId(req), body));
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return jsonResponse(handleUpdateFollowUp(getOrgId(req), body.id, body));
}
