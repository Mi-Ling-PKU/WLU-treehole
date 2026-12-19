import { NextRequest, NextResponse } from "next/server";
import { createCommentForUser, getPostDetailForUser } from "@/lib/server/forum";
import { assertSameOrigin, errorResponse, readJson, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = requireRequestUser(request);
    const { id } = await context.params;
    const body = await readJson(request);
    const result = createCommentForUser(user.id, id, body.content, body.replyToCommentId);
    const detail = getPostDetailForUser(user.id, id);
    return NextResponse.json({ ...result, detail }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
