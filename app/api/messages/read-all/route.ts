import { NextRequest, NextResponse } from "next/server";
import { markAllMessagesReadForUser } from "@/lib/server/forum";
import { assertSameOrigin, errorResponse, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = requireRequestUser(request);
    return NextResponse.json(markAllMessagesReadForUser(user.id, request.nextUrl.searchParams.get("postId")));
  } catch (error) {
    return errorResponse(error);
  }
}
