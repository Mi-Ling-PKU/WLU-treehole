import { NextRequest, NextResponse } from "next/server";
import { moderateContentForUser } from "@/lib/server/forum";
import { assertSameOrigin, errorResponse, readJson, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = requireRequestUser(request);
    const body = await readJson(request);
    return NextResponse.json(
      moderateContentForUser(user.id, {
        targetType: body.targetType,
        targetId: body.targetId,
        action: body.action,
        reason: body.reason,
        banUser: body.banUser
      })
    );
  } catch (error) {
    return errorResponse(error);
  }
}
