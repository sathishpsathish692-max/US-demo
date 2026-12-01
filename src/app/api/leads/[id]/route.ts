import { NextRequest } from "next/server";
import {
  handleAddLeadNote,
  handleDeleteLead,
  handleGetLeadDetail,
  handleSimulateContactLead,
  handleUpdateLead,
} from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return jsonResponse(handleGetLeadDetail(getOrgId(req), params.id));
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  return jsonResponse(handleUpdateLead(getOrgId(req), params.id, body));
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  return jsonResponse(handleDeleteLead(getOrgId(req), params.id));
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  if (body.action === "note") {
    return jsonResponse(handleAddLeadNote(getOrgId(req), params.id, body));
  }
  if (body.action === "contact") {
    return jsonResponse(handleSimulateContactLead(getOrgId(req), params.id, body));
  }
  return jsonResponse({ status: 400, body: { error: "Unsupported action." } });
}
