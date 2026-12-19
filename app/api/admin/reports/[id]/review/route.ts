import { NextRequest, NextResponse } from "next/server";
import { reviewReportForUser } from "@/lib/server/forum";
import { assertSameOrigin, errorResponse, readJson, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = requireRequestUser(request);
    const { id } = await context.params;
    const body = await readJson(request);
    return NextResponse.json(reviewReportForUser(user.id, id, body.status));
  } catch (error) {
    return errorResponse(error);
  }
}
