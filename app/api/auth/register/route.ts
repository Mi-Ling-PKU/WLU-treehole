import { NextRequest, NextResponse } from "next/server";
import { registerAccount } from "@/lib/server/auth";
import { assertSameOrigin, errorResponse, getClientKey, readJson, setSessionCookie } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const result = await registerAccount({
      email: body.email,
      password: body.password,
      language: body.language,
      clientKey: getClientKey(request)
    });
    const response = NextResponse.json({ user: result.user }, { status: 201 });
    setSessionCookie(response, result.token);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
