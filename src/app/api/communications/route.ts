import { NextRequest } from "next/server";
import { handleListCommunications } from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  return jsonResponse(
    handleListCommunications(getOrgId(req), {
      channel: sp.get("channel") || undefined,
      leadId: sp.get("leadId") || undefined,
    })
  );
}
