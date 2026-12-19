import assert from "node:assert/strict";
import test from "node:test";
import { extractReferencedPublicNos, isReferenceNumber } from "@/lib/references";

test("posts and replies cannot reference the current post itself", () => {
  assert.equal(isReferenceNumber(100000, 100000), false);
  assert.equal(isReferenceNumber(100001, 100000), false);
  assert.equal(isReferenceNumber(100000, 100001), true);
  assert.deepEqual(extractReferencedPublicNos("引用自己 #100002、前一帖 #100001、前一帖 #100001", 100002), [100001]);
});
