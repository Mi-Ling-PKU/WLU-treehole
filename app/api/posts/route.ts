import { NextRequest, NextResponse } from "next/server";
import { createPostForUser, listPostsForUser, type SearchScope } from "@/lib/server/forum";
import { assertSameOrigin, errorResponse, readJson, requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = requireRequestUser(request);
    const searchParams = request.nextUrl.searchParams;
    const rawMode = searchParams.get("mode") || "all";
    const mode = rawMode === "favorites" || rawMode === "search" ? rawMode : "all";
    const scope: SearchScope = searchParams.get("scope") === "posts" ? "posts" : "all";
    const posts = listPostsForUser(user.id, mode, searchParams.get("q") || "", scope);
    return NextResponse.json({ posts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = requireRequestUser(request);
    const body = await readJson(request);
    const result = createPostForUser(user.id, body.content);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
