import { NextRequest, NextResponse } from "next/server";
import { registerAccount } from "@/lib/server/auth";
import { assertSameOrigin, errorResponse, getClientKey, readJson } from "@/lib/server/http";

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
    return NextResponse.json(result, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
