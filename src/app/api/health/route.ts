import { handleHealth } from "@/lib/api-handlers.mjs";
import { jsonResponse } from "@/lib/next-route";

export async function GET() {
  return jsonResponse(handleHealth());
}
