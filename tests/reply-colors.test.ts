import assert from "node:assert/strict";
import test from "node:test";
import { OP_AUTHOR_TONE, replyAuthorSurface, replyAuthorTone, replyFadeFor } from "@/lib/reply-colors";

test("post authors keep the original tone while different repliers get different tones", () => {
  const postAuthor = "author-1";
  const postId = "post-1";
  assert.equal(replyAuthorTone(postId, postAuthor, postAuthor, 0), OP_AUTHOR_TONE);
  assert.equal(replyAuthorSurface(postId, postAuthor, postAuthor, 0), "");
  const tones = Array.from({ length: 8 }, (_, index) =>
    replyAuthorTone(postId, `replier-${index + 1}`, postAuthor, index + 1)
  );
  assert.equal(new Set(tones).size, 8);
  assert.ok(tones.every((tone) => tone !== OP_AUTHOR_TONE));
  assert.equal(replyAuthorTone(postId, "replier-1", postAuthor, 9), tones[0]);
});

test("the same participant can get a different tone in another post", () => {
  const postAuthor = "author-1";
  const surfaces = ["post-1", "post-2", "post-3", "post-4"].map((postId) =>
    replyAuthorSurface(postId, "replier-1", postAuthor, 1)
  );
  assert.ok(new Set(surfaces).size > 1);
});

test("rotating the tone epoch gives every participant a new color", () => {
  const before = replyAuthorSurface("post-1", "replier-1", "author-1", 1, 0);
  const after = replyAuthorSurface("post-1", "replier-1", "author-1", 1, 1);
  assert.notEqual(before, after);
});

test("reply strip fade follows overflow and scroll position", () => {
  assert.equal(replyFadeFor(0, 300, 300), "none");
  assert.equal(replyFadeFor(0, 500, 300), "right");
  assert.equal(replyFadeFor(100, 500, 300), "both");
  assert.equal(replyFadeFor(200, 500, 300), "left");
});
