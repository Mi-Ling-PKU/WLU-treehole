import crypto from "node:crypto";
import type {
  AdminReportRow,
  Comment,
  CommentView,
  ContentStatus,
  Message,
  Participant,
  Post,
  PostDetail,
  PostReference,
  PostReplyPreview,
  PostSummary,
  Report
} from "@/lib/types";
import { extractReferencedPublicNos, FIRST_POST_PUBLIC_NO } from "@/lib/references";
import { getDb, nowIso, transaction } from "./db";
import { Errors } from "./errors";

export const POST_PAGE_SIZE = 40;
export type SearchScope = "posts" | "all";
const MAX_POST_LENGTH = 5000;
const MAX_COMMENT_LENGTH = 2000;
const MAX_REPORT_REASON_LENGTH = 500;

type AdminReportPost = NonNullable<AdminReportRow["post"]>;
type AdminReportComment = NonNullable<AdminReportRow["comment"]>;

function isAdmin(userId: string) {
  return Boolean(getDb().prepare("SELECT 1 AS ok FROM admins WHERE user_id = ?").get(userId));
}

function requireAdmin(userId: string) {
  if (!isAdmin(userId)) {
    throw Errors.noPermission();
  }
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function cleanContent(value: unknown, maxLength: number, label: string) {
  if (typeof value !== "string") {
    throw Errors.contentLength();
  }
  const content = value.trim();
  if (content.length === 0 || content.length > maxLength) {
    throw new Error(label);
  }
  return content;
}

function assertNotBanned(userId: string) {
  const ban = getDb()
    .prepare('SELECT "until", reason FROM bans WHERE user_id = ? AND "until" > ? ORDER BY "until" DESC LIMIT 1')
    .get(userId, nowIso()) as { until: string; reason: string } | undefined;
  if (ban) {
    throw Errors.banned(ban.until, ban.reason);
  }
}

export function nextParticipantName(indexValue: number) {
  const names = [
    "Alice", "Bob", "Carol", "Dave", "Eve", "Francis", "Grace", "Hans",
    "Isabella", "Jason", "Kate", "Louis", "Margaret", "Nathan", "Olivia",
    "Paul", "Queen", "Richard", "Susan", "Thomas", "Uma", "Vivian",
    "Winnie", "Xander", "Yasmine", "Zach"
  ];
  const modifiers = [
    "Angry", "Baby", "Crazy", "Diligent", "Excited", "Fat", "Greedy",
    "Hungry", "Interesting", "Jolly", "Kind", "Little", "Magic", "Naïve",
    "Old", "PKU", "Quiet", "Rich", "Superman", "THU", "Undefined",
    "Valuable", "Wifeless", "Xenial", "Young", "Zombie"
  ];
  const i = Math.max(indexValue - 1, 0);
  const round = Math.floor(i / 26);
  if (round === 0) {
    return names[i % 26];
  }
  if (round - 1 < modifiers.length) {
    return `${modifiers[round - 1]} ${names[i % 26]}`;
  }
  return `You Win ${i}`;
}

function placeholders(items: unknown[]) {
  return items.map(() => "?").join(", ");
}

// Public author fields are thread-local labels, never database account IDs.
function publicAuthor(postId: string, sequence: number, author: string, viewer: string) {
  return author === viewer ? "self" : `${postId}:${sequence}`;
}

function withFavoriteState(posts: Post[], userId: string): PostSummary[] {
  if (posts.length === 0) {
    return [];
  }
  const ids = posts.map((post) => post.id);
  const rows = getDb()
    .prepare(`SELECT post_id FROM favorites WHERE user_id = ? AND post_id IN (${placeholders(ids)})`)
    .all(userId, ...ids) as Array<{ post_id: string }>;
  const favoriteIds = new Set(rows.map((row) => row.post_id));
  return withReplyPreviews(
    withReferences(posts).map((post) => ({
      ...post,
      author_id: publicAuthor(post.id, 0, post.author_id, userId),
      is_favorited: favoriteIds.has(post.id)
    })),
    userId
  );
}

function withReplyPreviews(posts: PostSummary[], userId: string): PostSummary[] {
  if (posts.length === 0) {
    return posts;
  }
  const db = getDb();
  const postIds = posts.map((post) => post.id);
  const commentRows = db
    .prepare(
      `SELECT id, post_id, sequence, author_id, content, reply_to_comment_id FROM comments
       WHERE post_id IN (${placeholders(postIds)}) AND status <> 'deleted'
       ORDER BY post_id ASC, sequence ASC`
    )
    .all(...postIds) as Array<Pick<PostReplyPreview, "reply_to_comment_id" | "id" | "sequence" | "author_id" | "content"> & { post_id: string }>;
  const participantRows = db
    .prepare(
      `SELECT post_id, user_id, display_name, sequence FROM post_participants
       WHERE post_id IN (${placeholders(postIds)})`
    )
    .all(...postIds) as Array<{ post_id: string; user_id: string; display_name: string; sequence: number }>;
  const participantByKey = new Map(
    participantRows.map((row) => [`${row.post_id}\u0000${row.user_id}`, row] as const)
  );
  const repliesByPost = new Map<string, PostReplyPreview[]>();
  for (const comment of commentRows) {
    const participant = participantByKey.get(`${comment.post_id}\u0000${comment.author_id}`);
    const list = repliesByPost.get(comment.post_id) ?? [];
    list.push({
      id: comment.id,
      reply_to_comment_id: comment.reply_to_comment_id,
      sequence: comment.sequence,
      author_id: publicAuthor(comment.post_id, participant?.sequence ?? -1, comment.author_id, userId),
      author_name: participant?.display_name ?? "Unknown",
      author_sequence: participant?.sequence ?? 0,
      content: comment.content
    });
    repliesByPost.set(comment.post_id, list);
  }
  return posts.map((post) => ({ ...post, reply_previews: repliesByPost.get(post.id) ?? [] }));
}

function withReferences(posts: Post[]): PostSummary[] {
  const refsByPost = new Map<string, number[]>();
  const referencedNos = new Set<number>();
  for (const post of posts) {
    const numbers = extractReferencedPublicNos(post.content, post.public_no, post.public_no);
    refsByPost.set(post.id, numbers);
    for (const number of numbers) {
      referencedNos.add(number);
    }
  }

  const contentByNo = new Map<number, string>();
  if (referencedNos.size > 0) {
    const numbers = Array.from(referencedNos);
    for (let index = 0; index < numbers.length; index += 400) {
      const chunk = numbers.slice(index, index + 400);
      const rows = getDb()
        .prepare(`SELECT public_no, content FROM posts WHERE public_no IN (${placeholders(chunk)}) AND status <> 'deleted'`)
        .all(...chunk) as Array<{ public_no: number; content: string }>;
      for (const row of rows) {
        contentByNo.set(row.public_no, row.content);
      }
    }
  }

  return posts.map((post) => {
    const references: PostReference[] = [];
    for (const publicNo of refsByPost.get(post.id) ?? []) {
      const content = contentByNo.get(publicNo);
      if (content !== undefined) {
        references.push({ public_no: publicNo, content });
      }
    }
    return { ...post, is_favorited: false, references, reply_previews: [] };
  });
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

function prioritizePinnedPost(pinnedPost: Post | null, posts: Post[]) {
  if (!pinnedPost) {
    return posts;
  }
  return [pinnedPost, ...posts.filter((post) => post.id !== pinnedPost.id)];
}

export function listPostsForUser(userId: string, mode: "all" | "favorites" | "search", query = "", searchScope: SearchScope = "all"): PostSummary[] {
  const db = getDb();

  if (mode === "favorites") {
    const rows = db
      .prepare(
        `SELECT posts.* FROM favorites
         JOIN posts ON posts.id = favorites.post_id
         WHERE favorites.user_id = ? AND posts.status <> 'deleted'
         ORDER BY favorites.created_at DESC
         LIMIT ?`
      )
      .all(userId, POST_PAGE_SIZE) as unknown as Post[];
    return withFavoriteState(rows, userId);
  }

  if (mode === "search" && query.trim()) {
    return searchPostsForUser(userId, query.trim(), searchScope);
  }

  const posts = db
    .prepare("SELECT * FROM posts WHERE status <> 'deleted' ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(POST_PAGE_SIZE) as unknown as Post[];
  return withFavoriteState(posts, userId);
}

function searchPostsForUser(userId: string, query: string, searchScope: SearchScope): PostSummary[] {
  const db = getDb();
  const like = `%${escapeLike(query)}%`;
  const pinnedPublicNo = /^\d+$/.test(query) ? Number(query) : null;
  let pinnedPost: Post | null = null;

  if (pinnedPublicNo !== null && Number.isSafeInteger(pinnedPublicNo)) {
    pinnedPost =
      (db.prepare("SELECT * FROM posts WHERE public_no = ? AND status <> 'deleted'").get(pinnedPublicNo) as Post | undefined) ?? null;
  }

  const directPosts = db
    .prepare("SELECT * FROM posts WHERE status <> 'deleted' AND content LIKE ? ESCAPE '\\' ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(like, POST_PAGE_SIZE) as unknown as Post[];

  if (searchScope === "posts") {
    return withFavoriteState(prioritizePinnedPost(pinnedPost, directPosts), userId);
  }

  const commentMatches = db
    .prepare("SELECT post_id FROM comments WHERE status <> 'deleted' AND content LIKE ? ESCAPE '\\' LIMIT ?")
    .all(like, POST_PAGE_SIZE) as Array<{ post_id: string }>;

  const directIds = new Set(directPosts.map((post) => post.id));
  const commentPostIds = Array.from(new Set(commentMatches.map((row) => row.post_id))).filter((id) => !directIds.has(id));

  let commentPosts: Post[] = [];
  if (commentPostIds.length > 0) {
    commentPosts = db
      .prepare(`SELECT * FROM posts WHERE id IN (${placeholders(commentPostIds)}) AND status <> 'deleted'`)
      .all(...commentPostIds) as unknown as Post[];
  }

  const posts = prioritizePinnedPost(pinnedPost, [...directPosts, ...commentPosts])
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, POST_PAGE_SIZE);
  const ordered = pinnedPost ? [pinnedPost, ...posts.filter((post) => post.id !== pinnedPost.id)] : posts;
  return withFavoriteState(ordered, userId);
}

export function getPostDetailForUser(userId: string, postIdOrPublicNo: string): PostDetail | null {
  const db = getDb();
  const uuid = isUuid(postIdOrPublicNo);
  const numeric = !uuid && /^\d+$/.test(postIdOrPublicNo) ? Number(postIdOrPublicNo) : null;
  if (!uuid && (numeric === null || !Number.isSafeInteger(numeric))) {
    return null;
  }

  const post = (
    uuid
      ? db.prepare("SELECT * FROM posts WHERE id = ? AND status <> 'deleted'").get(postIdOrPublicNo)
      : db.prepare("SELECT * FROM posts WHERE public_no = ? AND status <> 'deleted'").get(numeric)
  ) as Post | undefined;
  if (!post) {
    return null;
  }

  const comments = db
    .prepare("SELECT * FROM comments WHERE post_id = ? AND status <> 'deleted' ORDER BY sequence ASC")
    .all(post.id) as unknown as Comment[];
  const participants = db
    .prepare("SELECT * FROM post_participants WHERE post_id = ? ORDER BY sequence ASC")
    .all(post.id) as unknown as Participant[];
  const nameByUser = new Map(participants.map((participant) => [participant.user_id, participant.display_name]));
  const sequenceByUser = new Map(participants.map((participant) => [participant.user_id, participant.sequence]));
  const commentsById = new Map(comments.map((comment) => [comment.id, comment]));
  const [postSummary] = withFavoriteState([post], userId);

  const referencedNosByComment = new Map<string, number[]>();
  const allReferencedNos = new Set<number>();
  for (const comment of comments) {
    const numbers = extractReferencedPublicNos(comment.content, post.public_no, post.public_no, true);
    referencedNosByComment.set(comment.id, numbers);
    for (const number of numbers) {
      allReferencedNos.add(number);
    }
  }
  const referencedPostsByNo = new Map<number, { content: string; created_at: string }>();
  if (allReferencedNos.size > 0) {
    const numbers = Array.from(allReferencedNos);
    for (let index = 0; index < numbers.length; index += 400) {
      const chunk = numbers.slice(index, index + 400);
      const rows = db
        .prepare(
          `SELECT public_no, content, created_at FROM posts WHERE public_no IN (${placeholders(chunk)}) AND status <> 'deleted'`
        )
        .all(...chunk) as Array<{ public_no: number; content: string; created_at: string }>;
      for (const row of rows) {
        referencedPostsByNo.set(row.public_no, { content: row.content, created_at: row.created_at });
      }
    }
  }

  const commentViews: CommentView[] = comments.map((comment) => {
    const replied = comment.reply_to_comment_id ? commentsById.get(comment.reply_to_comment_id) : null;
    const references: PostReference[] = [];
    for (const publicNo of referencedNosByComment.get(comment.id) ?? []) {
      const referencedPost = referencedPostsByNo.get(publicNo);
      if (referencedPost && referencedPost.created_at <= comment.created_at) {
        references.push({ public_no: publicNo, content: referencedPost.content });
      }
    }
    return {
      ...comment,
      author_id: publicAuthor(post.id, sequenceByUser.get(comment.author_id) ?? -1, comment.author_id, userId),
      author_name: nameByUser.get(comment.author_id) ?? "Unknown",
      author_sequence: sequenceByUser.get(comment.author_id) ?? 0,
      reply_to_sequence: replied?.sequence ?? null,
      reply_to_author_name: replied ? nameByUser.get(replied.author_id) ?? null : null,
      reply_to_content: replied?.content ?? null,
      references
    };
  });

  return {
    post: postSummary,
    participants: participants.map((participant) => ({
      ...participant,
      user_id: publicAuthor(post.id, participant.sequence, participant.user_id, userId)
    })),
    comments: commentViews
  };
}

export function createPostForUser(userId: string, rawContent: unknown) {
  let content: string;
  try {
    content = cleanContent(rawContent, MAX_POST_LENGTH, "INVALID_CONTENT");
  } catch {
    throw Errors.contentLength();
  }
  const db = getDb();
  return transaction(() => {
    assertNotBanned(userId);
    const now = nowIso();
    db.prepare("INSERT INTO profiles(user_id, created_at) VALUES(?, ?) ON CONFLICT(user_id) DO NOTHING").run(userId, now);
    const next = db.prepare("SELECT COALESCE(MAX(public_no), 0) + 1 AS next FROM posts").get() as { next: number };
    const publicNo = Math.max(FIRST_POST_PUBLIC_NO, next.next);
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO posts(id, public_no, author_id, content, status, reply_count, favorite_count, report_count, created_at, updated_at)
       VALUES(?, ?, ?, ?, 'active', 0, 0, 0, ?, ?)`
    ).run(id, publicNo, userId, content, now, now);
    db.prepare("INSERT INTO post_participants(post_id, user_id, display_name, sequence, created_at) VALUES(?, ?, '洞主', 0, ?)").run(id, userId, now);
    db.prepare("INSERT INTO favorites(user_id, post_id, created_at) VALUES(?, ?, ?) ON CONFLICT(user_id, post_id) DO NOTHING").run(userId, id, now);
    refreshFavoriteCount(id);
    return { id };
  });
}

function refreshFavoriteCount(postId: string) {
  getDb()
    .prepare("UPDATE posts SET favorite_count = (SELECT COUNT(*) FROM favorites WHERE post_id = posts.id), updated_at = ? WHERE id = ?")
    .run(nowIso(), postId);
}

export function createCommentForUser(userId: string, postId: unknown, rawContent: unknown, replyToCommentId?: unknown) {
  if (typeof postId !== "string" || !isUuid(postId)) {
    throw Errors.notFound();
  }
  let content: string;
  try {
    content = cleanContent(rawContent, MAX_COMMENT_LENGTH, "INVALID_CONTENT");
  } catch {
    throw Errors.contentLength();
  }
  const replyId = typeof replyToCommentId === "string" && replyToCommentId.length > 0 ? replyToCommentId : null;
  if (replyId && !isUuid(replyId)) {
    throw Errors.notFound();
  }

  const db = getDb();
  return transaction(() => {
    assertNotBanned(userId);
    const now = nowIso();
    const post = db.prepare("SELECT author_id, public_no FROM posts WHERE id = ? AND status <> 'deleted'").get(postId) as
      | { author_id: string; public_no: number }
      | undefined;
    if (!post) {
      throw Errors.notFound();
    }

    let parentAuthor: string | null = null;
    if (replyId) {
      const parent = db.prepare("SELECT author_id FROM comments WHERE id = ? AND post_id = ? AND status <> 'deleted'").get(replyId, postId) as
        | { author_id: string }
        | undefined;
      if (!parent) {
        throw Errors.notFound();
      }
      parentAuthor = parent.author_id;
    }

    const existingParticipant = db.prepare("SELECT 1 AS ok FROM post_participants WHERE post_id = ? AND user_id = ?").get(postId, userId);
    if (!existingParticipant) {
      const seqRow = db.prepare("SELECT COALESCE(MAX(sequence), 0) + 1 AS next FROM post_participants WHERE post_id = ?").get(postId) as { next: number };
      db.prepare("INSERT INTO post_participants(post_id, user_id, display_name, sequence, created_at) VALUES(?, ?, ?, ?, ?)").run(
        postId,
        userId,
        nextParticipantName(seqRow.next),
        seqRow.next,
        now
      );
    }

    const commentSeq = db.prepare("SELECT COALESCE(MAX(sequence), 0) + 1 AS next FROM comments WHERE post_id = ?").get(postId) as { next: number };
    const commentId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO comments(id, post_id, sequence, author_id, reply_to_comment_id, content, status, report_count, created_at, updated_at)
       VALUES(?, ?, ?, ?, ?, ?, 'active', 0, ?, ?)`
    ).run(commentId, postId, commentSeq.next, userId, replyId, content, now, now);
    db.prepare("UPDATE posts SET reply_count = reply_count + 1, updated_at = ? WHERE id = ?").run(now, postId);
    db.prepare("INSERT INTO favorites(user_id, post_id, created_at) VALUES(?, ?, ?) ON CONFLICT(user_id, post_id) DO NOTHING").run(userId, postId, now);
    refreshFavoriteCount(postId);

    const summary = content.slice(0, 10) + (content.length > 10 ? "..." : "");
    if (post.author_id !== userId) {
      db.prepare("INSERT INTO messages(id, user_id, kind, title, content, post_id, comment_id, created_at) VALUES(?, ?, 'reply', ?, ?, ?, ?, ?)").run(
        crypto.randomUUID(),
        post.author_id,
        "你的树洞有新回复",
        `有人回复了你的树洞 #${post.public_no}：${summary}`,
        postId,
        commentId,
        now
      );
    }
    if (parentAuthor && parentAuthor !== userId && parentAuthor !== post.author_id) {
      db.prepare("INSERT INTO messages(id, user_id, kind, title, content, post_id, comment_id, created_at) VALUES(?, ?, 'reply', ?, ?, ?, ?, ?)").run(
        crypto.randomUUID(),
        parentAuthor,
        "你的回复有新回应",
        `有人回复了你在树洞 #${post.public_no} 中的回复：${summary}`,
        postId,
        commentId,
        now
      );
    }
    return { id: commentId };
  });
}

export function setFavoriteForUser(userId: string, postId: unknown, favorite: unknown) {
  if (typeof postId !== "string" || !isUuid(postId)) {
    throw Errors.notFound();
  }
  const db = getDb();
  transaction(() => {
    const now = nowIso();
    if (Boolean(favorite)) {
      db.prepare(
        `INSERT INTO favorites(user_id, post_id, created_at)
         SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM posts WHERE id = ? AND status <> 'deleted')
         ON CONFLICT(user_id, post_id) DO NOTHING`
      ).run(userId, postId, now, postId);
    } else {
      db.prepare("DELETE FROM favorites WHERE user_id = ? AND post_id = ?").run(userId, postId);
    }
    refreshFavoriteCount(postId);
  });
  return { ok: true };
}

export function createReportForUser(userId: string, targetType: unknown, targetId: unknown, rawReason: unknown) {
  if (targetType !== "post" && targetType !== "comment") {
    throw Errors.invalidInput("举报对象不正确。");
  }
  if (typeof targetId !== "string" || !isUuid(targetId)) {
    throw Errors.notFound();
  }
  const reason = typeof rawReason === "string" ? rawReason.trim() : "";
  if (reason.length === 0 || reason.length > MAX_REPORT_REASON_LENGTH) {
    throw Errors.invalidInput("请填写举报原因，且不要超过 500 字。");
  }
  const db = getDb();
  return transaction(() => {
    if (targetType === "post") {
      const exists = db.prepare("SELECT 1 AS ok FROM posts WHERE id = ? AND status <> 'deleted'").get(targetId);
      if (!exists) {
        throw Errors.notFound();
      }
      db.prepare("UPDATE posts SET report_count = report_count + 1, updated_at = ? WHERE id = ?").run(nowIso(), targetId);
    } else {
      const exists = db.prepare("SELECT 1 AS ok FROM comments WHERE id = ? AND status <> 'deleted'").get(targetId);
      if (!exists) {
        throw Errors.notFound();
      }
      db.prepare("UPDATE comments SET report_count = report_count + 1, updated_at = ? WHERE id = ?").run(nowIso(), targetId);
    }
    const id = crypto.randomUUID();
    const now = nowIso();
    db.prepare("INSERT INTO reports(id, target_type, target_id, user_id, reason, status, created_at, updated_at) VALUES(?, ?, ?, ?, ?, 'open', ?, ?)").run(
      id,
      targetType,
      targetId,
      userId,
      reason,
      now,
      now
    );
    return { id };
  });
}

export function deleteOwnContentForUser(userId: string, targetType: unknown, targetId: unknown) {
  if (targetType !== "post" && targetType !== "comment") {
    throw Errors.invalidInput("操作对象不正确。");
  }
  if (typeof targetId !== "string" || !isUuid(targetId)) {
    throw Errors.noPermission();
  }
  const db = getDb();
  transaction(() => {
    const now = nowIso();
    if (targetType === "post") {
      const result = db
        .prepare("UPDATE posts SET status = 'deleted', updated_at = ? WHERE id = ? AND author_id = ? AND status <> 'deleted'")
        .run(now, targetId, userId);
      if (Number(result.changes) === 0) {
        throw Errors.noPermission();
      }
    } else {
      const row = db.prepare("SELECT post_id FROM comments WHERE id = ? AND author_id = ? AND status <> 'deleted'").get(targetId, userId) as
        | { post_id: string }
        | undefined;
      if (!row) {
        throw Errors.noPermission();
      }
      db.prepare("UPDATE comments SET status = 'deleted', updated_at = ? WHERE id = ?").run(now, targetId);
      db.prepare("UPDATE posts SET reply_count = MAX(reply_count - 1, 0), updated_at = ? WHERE id = ?").run(now, row.post_id);
    }
  });
  return { ok: true };
}

export function listMessagesForUser(userId: string): Message[] {
  return getDb()
    .prepare("SELECT * FROM messages WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 80")
    .all(userId) as unknown as Message[];
}

export function hasUnreadMessagesForUser(userId: string) {
  return Boolean(getDb().prepare("SELECT 1 AS ok FROM messages WHERE user_id = ? AND read_at IS NULL LIMIT 1").get(userId));
}

export function markMessageReadForUser(userId: string, messageId: unknown) {
  if (typeof messageId !== "string") {
    return { ok: true };
  }
  getDb().prepare("UPDATE messages SET read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?").run(nowIso(), messageId, userId);
  return { ok: true };
}

export function markAllMessagesReadForUser(userId: string, postId: string | null = null) {
  if (postId !== null) {
    getDb().prepare("UPDATE messages SET read_at = ? WHERE user_id = ? AND post_id = ? AND read_at IS NULL")
      .run(nowIso(), userId, postId);
    return { ok: true };
  }
  getDb().prepare("UPDATE messages SET read_at = COALESCE(read_at, ?) WHERE user_id = ? AND read_at IS NULL").run(nowIso(), userId);
  return { ok: true };
}

export function markMessageUnreadForUser(userId: string, messageId: unknown) {
  if (typeof messageId !== "string") {
    return { ok: true };
  }
  getDb().prepare("UPDATE messages SET read_at = NULL WHERE id = ? AND user_id = ?").run(messageId, userId);
  return { ok: true };
}

export function deleteMessageForUser(userId: string, messageId: unknown) {
  if (typeof messageId !== "string") {
    return { ok: true };
  }
  getDb().prepare("DELETE FROM messages WHERE id = ? AND user_id = ?").run(messageId, userId);
  return { ok: true };
}

export function listAdminReportsForUser(actorId: string): AdminReportRow[] {
  requireAdmin(actorId);
  const db = getDb();
  const reports = db.prepare("SELECT * FROM reports ORDER BY created_at DESC, id DESC LIMIT 100").all() as unknown as Report[];
  const postIds = Array.from(new Set(reports.filter((report) => report.target_type === "post").map((report) => report.target_id)));
  const commentIds = Array.from(new Set(reports.filter((report) => report.target_type === "comment").map((report) => report.target_id)));
  const posts = postIds.length
    ? (db.prepare(`SELECT id, public_no, author_id, content, status, created_at FROM posts WHERE id IN (${placeholders(postIds)})`).all(...postIds) as unknown as AdminReportPost[])
    : [];
  const comments = commentIds.length
    ? (db
        .prepare(`SELECT id, post_id, sequence, author_id, content, status, created_at FROM comments WHERE id IN (${placeholders(commentIds)})`)
        .all(...commentIds) as unknown as AdminReportComment[])
    : [];
  const postsById = new Map(posts.map((post) => [post.id, post]));
  const commentsById = new Map(comments.map((comment) => [comment.id, comment]));
  return reports.map((report) => ({
    ...report,
    post: report.target_type === "post" ? postsById.get(report.target_id) ?? null : null,
    comment: report.target_type === "comment" ? commentsById.get(report.target_id) ?? null : null
  }));
}

export function reviewReportForUser(actorId: string, reportId: unknown, status: unknown) {
  requireAdmin(actorId);
  if (typeof reportId !== "string" || !isUuid(reportId)) {
    throw Errors.notFound();
  }
  if (status !== "open" && status !== "reviewed" && status !== "dismissed") {
    throw Errors.invalidInput("审核状态不正确。");
  }
  const db = getDb();
  transaction(() => {
    const now = nowIso();
    db.prepare("UPDATE reports SET status = ?, updated_at = ? WHERE id = ?").run(status, now, reportId);
    db.prepare("INSERT INTO moderation_actions(id, target_type, target_id, action, actor_id, created_at) VALUES(?, 'report', ?, ?, ?, ?)").run(
      crypto.randomUUID(),
      reportId,
      `review:${status}`,
      actorId,
      now
    );
  });
  return { ok: true };
}

export function moderateContentForUser(
  actorId: string,
  input: { targetType: unknown; targetId: unknown; action: unknown; reason?: unknown; banUser?: unknown }
) {
  requireAdmin(actorId);
  const { targetType, targetId, action } = input;
  if (targetType !== "post" && targetType !== "comment") {
    throw Errors.invalidInput("处理对象不正确。");
  }
  if (typeof targetId !== "string" || !isUuid(targetId)) {
    throw Errors.notFound();
  }
  const statusByAction: Record<string, ContentStatus> = { fold: "folded", delete: "deleted", restore: "active" };
  const nextStatus = typeof action === "string" ? statusByAction[action] : undefined;
  if (!nextStatus) {
    throw Errors.invalidInput("处理动作不正确。");
  }
  const reason = typeof input.reason === "string" && input.reason.trim() ? input.reason.trim().slice(0, 500) : null;
  const banUser = Boolean(input.banUser);
  const db = getDb();

  transaction(() => {
    const now = nowIso();
    const table = targetType === "post" ? "posts" : "comments";
    const target = db
      .prepare(targetType === "comment" ? "SELECT author_id, post_id, status FROM comments WHERE id = ?" : "SELECT author_id, status FROM posts WHERE id = ?")
      .get(targetId) as { author_id: string; status: ContentStatus; post_id?: string } | undefined;
    if (!target) {
      throw Errors.notFound();
    }
    db.prepare(`UPDATE ${table} SET status = ?, updated_at = ? WHERE id = ?`).run(nextStatus, now, targetId);
    if (targetType === "comment" && target.post_id) {
      // Keep the denormalized reply counter consistent when moderation hides/restores a reply.
      if (target.status !== "deleted" && nextStatus === "deleted") {
        db.prepare("UPDATE posts SET reply_count = MAX(reply_count - 1, 0), updated_at = ? WHERE id = ?").run(now, target.post_id);
      } else if (target.status === "deleted" && nextStatus !== "deleted") {
        db.prepare("UPDATE posts SET reply_count = reply_count + 1, updated_at = ? WHERE id = ?").run(now, target.post_id);
      }
    }
    db.prepare("INSERT INTO moderation_actions(id, target_type, target_id, action, reason, actor_id, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)").run(
      crypto.randomUUID(),
      targetType,
      targetId,
      String(action),
      reason,
      actorId,
      now
    );
    db.prepare("INSERT INTO messages(id, user_id, kind, title, content, created_at) VALUES(?, ?, 'moderation', ?, ?, ?)").run(
      crypto.randomUUID(),
      target.author_id,
      "有一条内容被处理",
      reason || "你的内容已被站点管理者处理。",
      now
    );
    if (banUser) {
      const until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare('INSERT INTO bans(id, user_id, post_id, comment_id, "until", reason, created_by, created_at) VALUES(?, ?, ?, ?, ?, ?, ?, ?)').run(
        crypto.randomUUID(),
        target.author_id,
        targetType === "post" ? targetId : null,
        targetType === "comment" ? targetId : null,
        until,
        reason || "违反社区规则",
        actorId,
        now
      );
      db.prepare("INSERT INTO messages(id, user_id, kind, title, content, created_at) VALUES(?, ?, 'ban', ?, ?, ?)").run(
        crypto.randomUUID(),
        target.author_id,
        "账号已被暂时限制",
        reason || "你暂时不能发布或回复。",
        now
      );
    }
  });
  return { ok: true };
}
