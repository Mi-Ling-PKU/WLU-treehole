import { NextRequest, NextResponse } from "next/server";
import { markMessageReadForUser } from "@/lib/server/forum";
import { assertSameOrigin, errorResponse, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = requireRequestUser(request);
    const { id } = await context.params;
    return NextResponse.json(markMessageReadForUser(user.id, id));
  } catch (error) {
    return errorResponse(error);
  }
}
