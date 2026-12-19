import { NextRequest, NextResponse } from "next/server";
import { resetPasswordWithCode } from "@/lib/server/auth";
import { assertSameOrigin, errorResponse, getClientKey, readJson } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const result = await resetPasswordWithCode({
      email: body.email,
      code: body.code,
      password: body.password,
      clientKey: getClientKey(request)
    });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
