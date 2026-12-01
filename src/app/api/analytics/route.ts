import { NextRequest } from "next/server";
import { handleGetAnalytics } from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function GET(req: NextRequest) {
  const range = req.nextUrl.searchParams.get("range") || "30d";
  return jsonResponse(handleGetAnalytics(getOrgId(req), { range }));
}
