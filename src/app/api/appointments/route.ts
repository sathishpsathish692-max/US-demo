import { NextRequest } from "next/server";
import {
  handleBookAppointment,
  handleGetAvailableSlots,
  handleListAppointments,
  handleUpdateAppointment,
} from "@/lib/api-handlers.mjs";
import { getOrgId, jsonResponse } from "@/lib/next-route";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (sp.get("slots") === "true") {
    return jsonResponse(
      handleGetAvailableSlots(getOrgId(req), {
        date: sp.get("date") || "",
        duration: sp.get("duration") || undefined,
      })
    );
  }
  return jsonResponse(
    handleListAppointments(getOrgId(req), {
      status: sp.get("status") || undefined,
      date: sp.get("date") || undefined,
    })
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return jsonResponse(handleBookAppointment(getOrgId(req), body));
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  return jsonResponse(handleUpdateAppointment(getOrgId(req), body.id, body));
}
