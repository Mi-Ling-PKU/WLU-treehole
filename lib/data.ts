import { apiRequest, postJson } from "@/lib/api";
import type { AuthUser } from "@/lib/auth-types";
import { loadAuthUser, setAuthUser } from "@/lib/auth-client";
import type {
  AdminReportRow,
  Message,
  PostDetail,
  PostSummary,
  ReportTargetType
} from "@/lib/types";

export type SearchScope = "posts" | "all";

export async function getCurrentUser(): Promise<AuthUser | null> {
  return loadAuthUser(true);
}

export async function requireCurrentUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("请先登录。");
  }
  return user;
}

export async function isCurrentUserAdmin() {
  const result = await apiRequest<{ user: AuthUser | null }>("/api/auth/me");
  return Boolean(result.user?.isAdmin);
}

export async function listPosts(mode: "all" | "favorites" | "search", query = "", searchScope: SearchScope = "all"): Promise<PostSummary[]> {
  const params = new URLSearchParams({ mode });
  if (query) {
    params.set("q", query);
  }
  if (mode === "search") {
    params.set("scope", searchScope);
  }
  const result = await apiRequest<{ posts: PostSummary[] }>(`/api/posts?${params.toString()}`);
  return result.posts;
}

export async function getPostDetail(postIdOrPublicNo: string): Promise<PostDetail | null> {
  const result = await apiRequest<{ detail: PostDetail | null }>(`/api/posts/${encodeURIComponent(postIdOrPublicNo)}`);
  return result.detail;
}

export async function createPost(content: string) {
  await postJson("/api/posts", { content });
}

export async function createComment(postId: string, content: string, replyToCommentId?: string | null): Promise<PostDetail | null> {
  const result = await postJson<{ id: string; detail: PostDetail | null }>(`/api/posts/${encodeURIComponent(postId)}/comments`, {
    content,
    replyToCommentId: replyToCommentId ?? null
  });
  return result.detail;
}

export async function setFavorite(postId: string, favorite: boolean) {
  await postJson("/api/favorites", { postId, favorite });
}

export async function createReport(targetType: ReportTargetType, targetId: string, reason: string) {
  await postJson("/api/reports", { targetType, targetId, reason });
}

export async function deleteOwnContent(targetType: ReportTargetType, targetId: string) {
  await postJson("/api/content/delete", { targetType, targetId });
}

export async function listMessages(): Promise<Message[]> {
  const result = await apiRequest<{ messages: Message[] }>("/api/messages");
  return result.messages;
}

export async function hasUnreadMessages() {
  const result = await apiRequest<{ hasUnread: boolean }>("/api/messages/unread");
  return result.hasUnread;
}

export async function markMessageRead(messageId: string) {
  await postJson(`/api/messages/${encodeURIComponent(messageId)}/read`, {});
}

export async function markAllMessagesRead() {
  await postJson("/api/messages/read-all", {});
}

export async function markMessageUnread(messageId: string) {
  await postJson(`/api/messages/${encodeURIComponent(messageId)}/unread`, {});
}

export async function deleteMessage(messageId: string) {
  await postJson(`/api/messages/${encodeURIComponent(messageId)}/delete`, {});
}

export async function listAdminReports(): Promise<AdminReportRow[]> {
  const result = await apiRequest<{ reports: AdminReportRow[] }>("/api/admin/reports");
  return result.reports;
}

export async function reviewReport(reportId: string, status: "open" | "reviewed" | "dismissed") {
  await postJson(`/api/admin/reports/${encodeURIComponent(reportId)}/review`, { status });
}

export async function moderateContent({
  targetType,
  targetId,
  action,
  reason,
  banUser
}: {
  targetType: ReportTargetType;
  targetId: string;
  action: "fold" | "delete" | "restore";
  reason?: string;
  banUser?: boolean;
}) {
  await postJson("/api/admin/moderate", { targetType, targetId, action, reason: reason ?? null, banUser: banUser ?? false });
}

export async function signOutCurrentUser() {
  try {
    await apiRequest("/api/auth/logout", { method: "POST" });
  } finally {
    setAuthUser(null);
  }
}
