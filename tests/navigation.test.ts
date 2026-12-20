import assert from "node:assert/strict";
import test from "node:test";

class MemoryStorage {
  private values = new Map<string, string>();
  get length() {
    return this.values.size;
  }
  key(index: number) {
    return Array.from(this.values.keys())[index] ?? null;
  }
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
  clear() {
    this.values.clear();
  }
}

const storage = new MemoryStorage();
Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: {
    sessionStorage: storage,
    location: { origin: "http://localhost", pathname: "/" },
    scrollY: 0
  }
});

import {
  clearNavigationCache,
  consumeBoardSearchReset,
  markBoardSearchReset,
  readBoardSnapshot,
  readMessagesSnapshot,
  readReturnAnchor,
  readReturnOrigin,
  removeBoardSnapshotPost,
  rememberReturnOrigin,
  saveBoardSnapshot,
  saveMessagesSnapshot,
  saveReturnAnchor,
  syncBoardSnapshotPost
} from "@/lib/navigation";
import type { PostSummary } from "@/lib/types";

test("navigation snapshots are isolated by user id", () => {
  storage.clear();
  saveBoardSnapshot("alice", "all", {
    query: "引用",
    activeQuery: "引用",
    searchScope: "all",
    posts: [{ id: "p1" }] as never
  });
  saveMessagesSnapshot("alice", []);
  rememberReturnOrigin("alice", "/post/100003", { href: "/messages", labelKey: "返回消息" });

  assert.equal(readBoardSnapshot("alice", "all")?.query, "引用");
  assert.equal(readBoardSnapshot("bob", "all"), null);
  assert.equal(readBoardSnapshot("bob", "favorites"), null);
  assert.equal(readMessagesSnapshot("bob"), null);
  assert.equal(readReturnOrigin("bob", "/post/100003"), null);
  assert.equal(readReturnOrigin("alice", "/post/100003")?.href, "/messages");
  assert.ok(storage.length > 0);
});

test("return anchors are scoped to the user and current history entry", () => {
  storage.clear();
  saveReturnAnchor("alice", "post-1");
  assert.equal(readReturnAnchor("alice"), "post-1");
  assert.equal(readReturnAnchor("bob"), null);
  clearNavigationCache();
  assert.equal(readReturnAnchor("alice"), null);
});

test("board search reset requests are scoped and consumed once", () => {
  storage.clear();
  markBoardSearchReset("alice");
  assert.equal(consumeBoardSearchReset("alice", "all"), true);
  assert.equal(consumeBoardSearchReset("alice", "all"), false);
  assert.equal(consumeBoardSearchReset("alice", "favorites"), true);
  assert.equal(consumeBoardSearchReset("bob", "all"), false);
  clearNavigationCache();
  markBoardSearchReset("alice");
  clearNavigationCache();
  assert.equal(consumeBoardSearchReset("alice", "all"), false);
});

test("detail updates sync both board snapshots", () => {
  storage.clear();
  const basePost = {
    id: "p1",
    public_no: 100000,
    author_id: "author",
    content: "test",
    status: "active",
    tag: null,
    reply_count: 0,
    favorite_count: 1,
    report_count: 0,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    is_favorited: true,
    references: [],
    reply_previews: []
  } as PostSummary;
  saveBoardSnapshot("alice", "all", { query: "", activeQuery: "", searchScope: "all", posts: [basePost] });
  saveBoardSnapshot("alice", "favorites", { query: "", activeQuery: "", searchScope: "all", posts: [basePost] });

  const withReply = {
    ...basePost,
    is_favorited: false,
    favorite_count: 0,
    reply_count: 1,
    reply_previews: [{ id: "c1", reply_to_comment_id: null, sequence: 1, author_id: "bob", author_name: "Bob", author_sequence: 2, content: "回复" }]
  };
  syncBoardSnapshotPost("alice", withReply);
  assert.equal(readBoardSnapshot("alice", "all")?.posts[0].reply_count, 1);
  assert.equal(readBoardSnapshot("alice", "all")?.posts[0].is_favorited, false);
  assert.deepEqual(readBoardSnapshot("alice", "favorites")?.posts, []);

  syncBoardSnapshotPost("alice", { ...withReply, is_favorited: true, favorite_count: 1 });
  assert.equal(readBoardSnapshot("alice", "favorites")?.posts[0].id, "p1");

  removeBoardSnapshotPost("alice", "p1");
  assert.deepEqual(readBoardSnapshot("alice", "all")?.posts, []);
  assert.deepEqual(readBoardSnapshot("alice", "favorites")?.posts, []);
});

test("clearNavigationCache removes user navigation data but keeps drafts", () => {
  storage.clear();
  saveBoardSnapshot("alice", "favorites", {
    query: "",
    activeQuery: "",
    searchScope: "all",
    posts: []
  });
  saveMessagesSnapshot("alice", []);
  rememberReturnOrigin("alice", "/post/1", { href: "/", labelKey: "返回广场" });
  storage.setItem("treehole:draft:new-post", "尚未提交的草稿");
  storage.setItem("unrelated", "keep");

  clearNavigationCache();

  assert.equal(readBoardSnapshot("alice", "favorites"), null);
  assert.equal(readMessagesSnapshot("alice"), null);
  assert.equal(readReturnOrigin("alice", "/post/1"), null);
  assert.equal(storage.getItem("treehole:draft:new-post"), "尚未提交的草稿");
  assert.equal(storage.getItem("unrelated"), "keep");
});
