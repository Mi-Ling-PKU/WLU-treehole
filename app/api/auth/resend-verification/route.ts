import { NextRequest, NextResponse } from "next/server";
import { resendVerificationCode } from "@/lib/server/auth";
import { assertSameOrigin, errorResponse, getClientKey, readJson } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const result = await resendVerificationCode({
      email: body.email,
      language: body.language,
      clientKey: getClientKey(request)
    });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
