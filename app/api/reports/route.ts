import { NextRequest, NextResponse } from "next/server";
import { createReportForUser } from "@/lib/server/forum";
import { assertSameOrigin, errorResponse, readJson, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = requireRequestUser(request);
    const body = await readJson(request);
    const result = createReportForUser(user.id, body.targetType, body.targetId, body.reason);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
