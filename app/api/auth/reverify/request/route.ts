import { NextRequest, NextResponse } from "next/server";
import { requestEmailReverification } from "@/lib/server/auth";
import { Errors } from "@/lib/server/errors";
import { assertSameOrigin, errorResponse, getClientKey, getRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = getRequestUser(request);
    if (!user) {
      throw Errors.authRequired();
    }
    const result = await requestEmailReverification(user.id, getClientKey(request));
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
