import { NextRequest, NextResponse } from "next/server";
import { getPostDetailForUser } from "@/lib/server/forum";
import { errorResponse, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = requireRequestUser(request);
    const { id } = await context.params;
    const detail = getPostDetailForUser(user.id, id);
    return NextResponse.json({ detail }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
