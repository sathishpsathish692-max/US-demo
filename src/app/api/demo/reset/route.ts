import { NextRequest } from "next/server";
import { handleResetDemo } from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function POST(req: NextRequest) {
  return jsonResponse(handleResetDemo(getOrgId(req)));
}
