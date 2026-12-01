import { NextRequest } from "next/server";
import { handleGetSettings, handleUpdateSettings } from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function GET(req: NextRequest) {
  return jsonResponse(handleGetSettings(getOrgId(req)));
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return jsonResponse(handleUpdateSettings(getOrgId(req), body));
}
