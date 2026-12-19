import { NextRequest, NextResponse } from "next/server";
import { deleteOwnContentForUser } from "@/lib/server/forum";
import { assertSameOrigin, errorResponse, readJson, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = requireRequestUser(request);
    const body = await readJson(request);
    return NextResponse.json(deleteOwnContentForUser(user.id, body.targetType, body.targetId));
  } catch (error) {
    return errorResponse(error);
  }
}
