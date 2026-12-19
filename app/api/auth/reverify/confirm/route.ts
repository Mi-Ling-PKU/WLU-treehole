import { NextRequest, NextResponse } from "next/server";
import { confirmEmailReverification } from "@/lib/server/auth";
import { Errors } from "@/lib/server/errors";
import { assertSameOrigin, errorResponse, getRequestUser, readJson } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = getRequestUser(request);
    if (!user) {
      throw Errors.authRequired();
    }
    const body = await readJson(request);
    const result = confirmEmailReverification(user.id, body.code);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
