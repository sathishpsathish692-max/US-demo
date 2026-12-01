import { NextRequest, NextResponse } from "next/server";
import { resolveOrgId } from "./api-handlers.mjs";

export function getOrgId(req: NextRequest): string {
  const headersObj: Record<string, string> = {};
  req.headers.forEach((v, k) => {
    headersObj[k] = v;
  });
  return resolveOrgId(headersObj);
}

export function jsonResponse(result: { status: number; body: unknown }) {
  return NextResponse.json(result.body, { status: result.status });
}
