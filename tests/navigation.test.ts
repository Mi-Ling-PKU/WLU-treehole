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
  readBoardSnapshot,
  readMessagesSnapshot,
  readReturnAnchor,
  readReturnOrigin,
  readScrollPosition,
  rememberReturnOrigin,
  saveBoardSnapshot,
  saveMessagesSnapshot,
  saveReturnAnchor,
  saveScrollPosition
} from "@/lib/navigation";

test("navigation snapshots are isolated by user id", () => {
  storage.clear();
  saveBoardSnapshot("alice", "all", {
    query: "引用",
    activeQuery: "引用",
    searchScope: "all",
    posts: [{ id: "p1" }] as never
  });
  saveMessagesSnapshot("alice", [], 80);
  saveScrollPosition("alice", "board:all", 420);
  rememberReturnOrigin("alice", "/post/100003", { href: "/messages", labelKey: "返回消息" });

  assert.equal(readBoardSnapshot("alice", "all")?.query, "引用");
  assert.equal(readBoardSnapshot("bob", "all"), null);
  assert.equal(readBoardSnapshot("bob", "favorites"), null);
  assert.equal(readMessagesSnapshot("bob"), null);
  assert.equal(readScrollPosition("bob", "board:all"), null);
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

test("clearNavigationCache removes user navigation data but keeps drafts", () => {
  storage.clear();
  saveBoardSnapshot("alice", "favorites", {
    query: "",
    activeQuery: "",
    searchScope: "all",
    posts: []
  });
  saveMessagesSnapshot("alice", [], 0);
  saveScrollPosition("alice", "messages", 10);
  rememberReturnOrigin("alice", "/post/1", { href: "/", labelKey: "返回广场" });
  storage.setItem("treehole:draft:new-post", "尚未提交的草稿");
  storage.setItem("unrelated", "keep");

  clearNavigationCache();

  assert.equal(readBoardSnapshot("alice", "favorites"), null);
  assert.equal(readMessagesSnapshot("alice"), null);
  assert.equal(readScrollPosition("alice", "messages"), null);
  assert.equal(readReturnOrigin("alice", "/post/1"), null);
  assert.equal(storage.getItem("treehole:draft:new-post"), "尚未提交的草稿");
  assert.equal(storage.getItem("unrelated"), "keep");
});
