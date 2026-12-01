import { NextRequest } from "next/server";
import { handleAIChat } from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const result = await handleAIChat(getOrgId(req), body, ip);
  return jsonResponse(result);
}
