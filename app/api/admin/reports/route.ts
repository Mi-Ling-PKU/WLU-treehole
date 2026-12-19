import { NextRequest, NextResponse } from "next/server";
import { listAdminReportsForUser } from "@/lib/server/forum";
import { errorResponse, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = requireRequestUser(request);
    return NextResponse.json({ reports: listAdminReportsForUser(user.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
