import assert from "node:assert/strict";
import test from "node:test";
import { OP_AUTHOR_TONE, replyAuthorSurface, replyAuthorTone, replyFadeFor } from "@/lib/reply-colors";

test("post authors keep the original tone while different repliers get different tones", () => {
  const postAuthor = "author-1";
  assert.equal(replyAuthorTone(postAuthor, postAuthor, 0), OP_AUTHOR_TONE);
  assert.equal(replyAuthorSurface(postAuthor, postAuthor, 0), "");
  assert.equal(replyAuthorSurface("replier-1", postAuthor, 1), "reply-tone reply-tone-0");
  const tones = Array.from({ length: 8 }, (_, index) =>
    replyAuthorTone(`replier-${index + 1}`, postAuthor, index + 1)
  );
  assert.equal(new Set(tones).size, 8);
  assert.ok(tones.every((tone) => tone !== OP_AUTHOR_TONE));
  assert.equal(replyAuthorTone("replier-1", postAuthor, 9), tones[0]);
});

test("reply strip fade follows overflow and scroll position", () => {
  assert.equal(replyFadeFor(0, 300, 300), "none");
  assert.equal(replyFadeFor(0, 500, 300), "right");
  assert.equal(replyFadeFor(100, 500, 300), "both");
  assert.equal(replyFadeFor(200, 500, 300), "left");
});
