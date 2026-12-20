import assert from "node:assert/strict";
import test from "node:test";

Object.assign(process.env, { NODE_ENV: "test" });
process.env.DATABASE_PATH = ":memory:";
process.env.EMAIL_DELIVERY = "console";
process.env.ALLOWED_EMAIL_DOMAINS = "westlake.edu.cn";
process.env.ADMIN_EMAILS = "admin@westlake.edu.cn";
process.env.APP_SECRET = "test-secret-for-treehole-backend";

import {
  confirmEmailReverification,
  destroySession,
  EMAIL_REVERIFICATION_DAYS,
  getSessionUser,
  loginWithPassword,
  registerAccount,
  requestEmailReverification,
  requestPasswordReset,
  resetPasswordWithCode
} from "@/lib/server/auth";
import { closeDbForTests, getDb } from "@/lib/server/db";
import { AppError } from "@/lib/server/errors";
import {
  createCommentForUser,
  createPostForUser,
  createReportForUser,
  deleteMessageForUser,
  deleteOwnContentForUser,
  getPostDetailForUser,
  hasUnreadMessagesForUser,
  listAdminReportsForUser,
  listMessagesForUser,
  listPostsForUser,
  markAllMessagesReadForUser,
  markMessageReadForUser,
  markMessageUnreadForUser,
  moderateContentForUser,
  nextParticipantName,
  reviewReportForUser,
  setFavoriteForUser
} from "@/lib/server/forum";
import { clearMailOutboxForTests, getMailOutboxForTests } from "@/lib/server/mailer";
import { resetRateLimits } from "@/lib/server/rate-limit";

function expectCode(error: unknown, code: string) {
  return error instanceof AppError && error.code === code;
}

async function registerAndVerify(email: string, password = "correct horse battery") {
  const normalized = email.trim().toLowerCase();
  const registered = await registerAccount({ email, password, clientKey: "test" });
  assert.equal(registered.user.needsEmailVerification, true);
  assert.equal(getMailOutboxForTests().filter((item) => item.to === normalized).length, 0);
  await requestEmailReverification(registered.user.id, "test");
  const mail = [...getMailOutboxForTests()]
    .reverse()
    .find((item) => item.to === normalized && item.kind === "register");
  assert.ok(mail, `verification mail for ${normalized} should exist`);
  const confirmed = confirmEmailReverification(registered.user.id, mail.code);
  return { user: confirmed.user, token: registered.token };
}

test("self-hosted backend end-to-end", async (t) => {
  resetRateLimits();
  clearMailOutboxForTests();

  const alice = await registerAndVerify("alice@westlake.edu.cn");
  const bob = await registerAndVerify("bob@westlake.edu.cn");
  const carol = await registerAndVerify("carol@westlake.edu.cn");
  const admin = await registerAndVerify("admin@westlake.edu.cn");
  const unverified = "dave@westlake.edu.cn";

  await t.test("email normalization and one-to-one account identity", () => {
    assert.equal(alice.user.email, "alice@westlake.edu.cn");
    assert.equal(alice.user.isAdmin, false);
    assert.equal(admin.user.isAdmin, true);
    assert.notEqual(alice.user.id, bob.user.id);
  });

  await t.test("only exact Westlake email domains can register", async () => {
    for (const bad of ["someone@gmail.com", "a@evilwestlake.edu.cn", "a@sub.westlake.edu.cn", "not-an-email"]) {
      await assert.rejects(
        registerAccount({ email: bad, password: "correct horse battery", clientKey: "test-domain" }),
        (error) => expectCode(error, "EMAIL_DOMAIN_NOT_ALLOWED") || expectCode(error, "INVALID_EMAIL")
      );
    }
    await assert.rejects(
      registerAccount({ email: unverified, password: "short", clientKey: "test-password" }),
      (error) => expectCode(error, "WEAK_PASSWORD")
    );
  });

  await t.test("registration signs in without sending mail and blocks access until email verification", async () => {
    const registered = await registerAccount({ email: unverified, password: "first password 123", clientKey: "test-register" });
    assert.equal(registered.user.needsEmailVerification, true);
    assert.equal(registered.user.needsEmailReverification, false);
    assert.equal(getMailOutboxForTests().filter((item) => item.to === unverified).length, 0);
    assert.equal(getSessionUser(registered.token)?.needsEmailVerification, true);
    const unverifiedLogin = await loginWithPassword({
      email: unverified,
      password: "first password 123",
      clientKey: "test-login"
    });
    assert.equal(unverifiedLogin.user.needsEmailVerification, true);
    await requestEmailReverification(registered.user.id, "test-verify");
    const firstMail = [...getMailOutboxForTests()]
      .reverse()
      .find((item) => item.to === unverified && item.kind === "register");
    assert.ok(firstMail && /^\d{6}$/.test(firstMail.code));
    assert.throws(
      () => confirmEmailReverification(registered.user.id, firstMail.code === "000000" ? "111111" : "000000"),
      (error) => expectCode(error, "INVALID_VERIFICATION_CODE")
    );
    const verified = confirmEmailReverification(registered.user.id, firstMail.code);
    assert.equal(verified.user.email, unverified);
    assert.equal(verified.user.needsEmailVerification, false);
    assert.equal(getSessionUser(registered.token)?.needsEmailVerification, false);
    await assert.rejects(loginWithPassword({ email: "nobody@westlake.edu.cn", password: "whatever", clientKey: "test-login" }), (error) => expectCode(error, "INVALID_CREDENTIALS"));
    await assert.rejects(loginWithPassword({ email: unverified, password: "wrong password", clientKey: "test-login" }), (error) => expectCode(error, "INVALID_CREDENTIALS"));
    const loggedIn = await loginWithPassword({ email: "DAVE@westlake.edu.cn", password: "first password 123", clientKey: "test-login" });
    assert.equal(loggedIn.user.id, verified.user.id);
    assert.equal(loggedIn.user.needsEmailVerification, false);
    assert.equal(getSessionUser(loggedIn.token)?.id, verified.user.id);
    destroySession(loggedIn.token);
    assert.equal(getSessionUser(loggedIn.token), null);
    await assert.rejects(
      registerAccount({ email: unverified, password: "another password 123", clientKey: "test-register" }),
      (error) => expectCode(error, "EMAIL_TAKEN")
    );
  });

  await t.test("requesting a verification code rotates the code and preserves cooldown", async () => {
    const email = "erin@westlake.edu.cn";
    const registered = await registerAccount({ email, password: "correct horse battery", clientKey: "test-resend" });
    assert.equal(getMailOutboxForTests().filter((item) => item.to === email).length, 0);
    await requestEmailReverification(registered.user.id, "test-resend");
    const original = getMailOutboxForTests().filter((item) => item.to === email && item.kind === "register").at(-1);
    assert.ok(original);
    await assert.rejects(
      requestEmailReverification(registered.user.id, "test-resend"),
      (error) => expectCode(error, "RATE_LIMITED")
    );
    resetRateLimits();
    await requestEmailReverification(registered.user.id, "test-resend");
    const replaced = getMailOutboxForTests().filter((item) => item.to === email && item.kind === "register").at(-1);
    assert.ok(replaced);
    assert.throws(
      () => confirmEmailReverification(registered.user.id, original.code),
      (error) => expectCode(error, "INVALID_VERIFICATION_CODE")
    );
    const verified = confirmEmailReverification(registered.user.id, replaced.code);
    assert.equal(verified.user.email, email);
  });

  await t.test("registration language is stored and localizes the verification email", async () => {
    const email = "frank@westlake.edu.cn";
    const registered = await registerAccount({ email, password: "correct horse battery", language: "en", clientKey: "test-register" });
    await requestEmailReverification(registered.user.id, "test-register");
    const englishMail = getMailOutboxForTests().filter((item) => item.to === email && item.kind === "register").at(-1);
    assert.equal(englishMail?.language, "en");
    assert.match(englishMail?.subject ?? "", /verification code/);
    assert.match(englishMail?.text ?? "", /Hello,/);
    assert.match(englishMail?.text ?? "", /W-da treehole \(W大树洞\)/);
    const saved = getDb().prepare("SELECT language FROM users WHERE email = ?").get(email) as { language: string };
    assert.equal(saved.language, "en");
    const verified = confirmEmailReverification(registered.user.id, englishMail!.code);
    assert.equal(verified.user.email, email);
  });

  await t.test("password reset via email code invalidates old password and sessions", async () => {
    const email = "grace@westlake.edu.cn";
    const registered = await registerAndVerify(email, "old password 123");
    await requestPasswordReset({ email, language: "en", clientKey: "test-forgot" });
    const mail = getMailOutboxForTests().filter((item) => item.to === email && item.kind === "reset").at(-1);
    assert.ok(mail);
    assert.match(mail.subject, /password reset code/);
    assert.match(mail.text, /password reset code/i);
    await assert.rejects(
      resetPasswordWithCode({ email, code: mail.code === "000000" ? "111111" : "000000", password: "new password 456", clientKey: "test-reset" }),
      (error) => expectCode(error, "INVALID_VERIFICATION_CODE")
    );
    await resetPasswordWithCode({ email, code: mail.code, password: "new password 456", clientKey: "test-reset" });
    assert.equal(getSessionUser(registered.token), null);
    await assert.rejects(loginWithPassword({ email, password: "old password 123", clientKey: "test-login" }), (error) => expectCode(error, "INVALID_CREDENTIALS"));
    const loggedIn = await loginWithPassword({ email, password: "new password 456", clientKey: "test-login" });
    assert.equal(loggedIn.user.email, email);
    assert.equal(loggedIn.user.needsEmailReverification, false);
  });

  await t.test("stale email verification requires re-verification", async () => {
    const email = "henry@westlake.edu.cn";
    const registered = await registerAndVerify(email, "correct horse battery");
    const staleAt = new Date(Date.now() - (EMAIL_REVERIFICATION_DAYS + 1) * 24 * 60 * 60 * 1000).toISOString();
    getDb().prepare("UPDATE users SET email_verified_at = ? WHERE id = ?").run(staleAt, registered.user.id);
    assert.equal(getSessionUser(registered.token)?.needsEmailReverification, true);
    const staleLogin = await loginWithPassword({ email, password: "correct horse battery", clientKey: "test-login" });
    assert.equal(staleLogin.user.needsEmailReverification, true);
    resetRateLimits();
    await requestEmailReverification(registered.user.id, "test-reverify");
    const mail = getMailOutboxForTests().filter((item) => item.to === email && item.kind === "reverify").at(-1);
    assert.ok(mail);
    assert.match(mail.subject, /重新验证码/);
    assert.throws(
      () => confirmEmailReverification(registered.user.id, mail.code === "000000" ? "111111" : "000000"),
      (error) => expectCode(error, "INVALID_VERIFICATION_CODE")
    );
    const confirmed = confirmEmailReverification(registered.user.id, mail.code);
    assert.equal(confirmed.user.needsEmailReverification, false);
    assert.equal(getSessionUser(registered.token)?.needsEmailReverification, false);
  });

  let postId = "";
  let bobCommentId = "";
  let carolCommentId = "";
  let reportId = "";

  await t.test("posts, anonymous participant names, notifications and favorites", () => {
    assert.equal(nextParticipantName(1), "Alice");
    assert.equal(nextParticipantName(26), "Zach");
    assert.equal(nextParticipantName(27), "Angry Alice");

    const created = createPostForUser(alice.user.id, "  今天食堂的新菜怎么样？  ");
    postId = created.id;
    const all = listPostsForUser(alice.user.id, "all");
    assert.equal(all.length, 1);
    assert.equal(all[0].public_no, 100000);
    assert.equal(all[0].content, "今天食堂的新菜怎么样？");
    assert.equal(all[0].favorite_count, 1);
    assert.equal(all[0].is_favorited, true);

    const bobView = listPostsForUser(bob.user.id, "all");
    assert.equal(bobView[0].is_favorited, false);

    const bobComment = createCommentForUser(bob.user.id, postId, "看起来不错，中午去试试");
    bobCommentId = bobComment.id;
    let detail = getPostDetailForUser(bob.user.id, "100000");
    assert.ok(detail);
    assert.equal(detail.post.reply_count, 1);
    assert.equal(detail.post.favorite_count, 2);
    assert.deepEqual(detail.participants.map((p) => [p.display_name, p.sequence]), [["洞主", 0], ["Alice", 1]]);
    assert.equal(detail.comments[0].author_name, "Alice");

    let messages = listMessagesForUser(alice.user.id);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].kind, "reply");
    assert.match(messages[0].content, /树洞 #100000/);
    assert.equal(hasUnreadMessagesForUser(alice.user.id), true);

    const carolComment = createCommentForUser(carol.user.id, postId, "同意，我也去", bobCommentId);
    carolCommentId = carolComment.id;
    detail = getPostDetailForUser(carol.user.id, postId);
    assert.ok(detail);
    assert.equal(detail.post.reply_count, 2);
    assert.equal(detail.comments[1].author_name, "Bob");
    assert.equal(detail.comments[1].reply_to_sequence, 1);
    assert.equal(detail.comments[1].reply_to_author_name, "Alice");
    assert.equal(detail.comments[1].reply_to_content, "看起来不错，中午去试试");
    assert.equal(detail.comments[0].reply_to_content, null);
    assert.equal(listMessagesForUser(bob.user.id).length, 1);
    assert.equal(listMessagesForUser(alice.user.id).length, 2);

    markMessageReadForUser(alice.user.id, messages[0].id);
    assert.equal(hasUnreadMessagesForUser(alice.user.id), true);
    markAllMessagesReadForUser(alice.user.id, "other-post");
    assert.equal(hasUnreadMessagesForUser(alice.user.id), true);
    markAllMessagesReadForUser(alice.user.id, postId);
    assert.equal(hasUnreadMessagesForUser(alice.user.id), false);
    assert.equal(hasUnreadMessagesForUser(bob.user.id), true);
    markMessageUnreadForUser(alice.user.id, messages[0].id);
    assert.equal(hasUnreadMessagesForUser(alice.user.id), true);
    messages = listMessagesForUser(alice.user.id);
    const messageToDelete = messages[0];
    deleteMessageForUser(bob.user.id, messageToDelete.id);
    assert.equal(listMessagesForUser(alice.user.id).some((message) => message.id === messageToDelete.id), true);
    deleteMessageForUser(alice.user.id, messageToDelete.id);
    assert.equal(listMessagesForUser(alice.user.id).some((message) => message.id === messageToDelete.id), false);
    markAllMessagesReadForUser(alice.user.id);

    setFavoriteForUser(carol.user.id, postId, true);
    assert.equal(listPostsForUser(carol.user.id, "favorites").length, 1);
    setFavoriteForUser(carol.user.id, postId, false);
    assert.equal(listPostsForUser(carol.user.id, "favorites").length, 0);
    assert.equal(listPostsForUser(alice.user.id, "search", "新菜", "posts").length, 1);
  });

  await t.test("search covers posts and comments", () => {
    assert.equal(listPostsForUser(bob.user.id, "search", "新菜", "all").length, 1);
    assert.equal(listPostsForUser(bob.user.id, "search", "中午去试试", "all").length, 1);
    assert.equal(listPostsForUser(bob.user.id, "search", "中午去试试", "posts").length, 0);
    assert.equal(listPostsForUser(bob.user.id, "search", "100%不存在", "all").length, 0);
    assert.equal(getPostDetailForUser(bob.user.id, "not-a-post"), null);
  });

  await t.test("posts expose referenced treehole content in order", async () => {
    const second = createPostForUser(bob.user.id, "这是第二个树洞，内容会被后续帖子引用。");
    const third = createPostForUser(carol.user.id, "参考 #100000 和 #100001，重复 100000，忽略 2026、99999 和 123456。");

    const all = listPostsForUser(alice.user.id, "all");
    const secondSummary = all.find((post) => post.id === second.id);
    const thirdSummary = all.find((post) => post.id === third.id);
    assert.equal(secondSummary?.public_no, 100001);
    assert.deepEqual(secondSummary?.references, []);
    assert.equal(thirdSummary?.public_no, 100002);
    assert.deepEqual(thirdSummary?.references, [
      { public_no: 100000, content: "今天食堂的新菜怎么样？" },
      { public_no: 100001, content: "这是第二个树洞，内容会被后续帖子引用。" }
    ]);

    const detail = getPostDetailForUser(alice.user.id, "100002");
    assert.deepEqual(detail?.post.references, thirdSummary?.references);
    assert.deepEqual(listPostsForUser(carol.user.id, "favorites").find((post) => post.id === third.id)?.references, thirdSummary?.references);

    const replyWithReferences = createCommentForUser(bob.user.id, third.id, "回复里也引用 #100001 和 #100000");
    const nestedReply = createCommentForUser(alice.user.id, third.id, "回复的回复引用 #100001", replyWithReferences.id);
    const commentDetail = getPostDetailForUser(alice.user.id, "100002");
    assert.deepEqual(commentDetail?.comments[0].references, [
      { public_no: 100001, content: "这是第二个树洞，内容会被后续帖子引用。" },
      { public_no: 100000, content: "今天食堂的新菜怎么样？" }
    ]);
    assert.equal(commentDetail?.comments[0].reply_to_content, null);
    assert.equal(commentDetail?.comments[1].id, nestedReply.id);
    assert.equal(commentDetail?.comments[1].reply_to_content, "回复里也引用 #100001 和 #100000");
    assert.deepEqual(commentDetail?.comments[1].references, [
      { public_no: 100001, content: "这是第二个树洞，内容会被后续帖子引用。" }
    ]);
    assert.equal(commentDetail?.comments[0].author_sequence, 1);
    assert.equal(commentDetail?.comments[1].author_sequence, 2);
    const thirdWithReplies = listPostsForUser(alice.user.id, "all").find((post) => post.id === third.id);
    const firstDetail = getPostDetailForUser(alice.user.id, postId);
    assert.ok(firstDetail && commentDetail);
    assert.notEqual(firstDetail.comments[0].author_id, commentDetail.comments[0].author_id);
    assert.equal(commentDetail.participants[1].user_id, commentDetail.comments[0].author_id);
    assert.equal(commentDetail.post.author_id, commentDetail.participants[0].user_id);
    assert.equal(commentDetail.comments[1].author_id, "self");
    for (const payload of [firstDetail, commentDetail, listPostsForUser(alice.user.id, "all"),
      listPostsForUser(alice.user.id, "favorites"), listPostsForUser(alice.user.id, "search", "引用")]) {
      for (const account of [alice, bob, carol]) assert.ok(!JSON.stringify(payload).includes(account.user.id));
    }
    assert.deepEqual(thirdWithReplies?.reply_previews, [
      {
        id: replyWithReferences.id,
        reply_to_comment_id: null,
        sequence: 1,
        author_id: `${third.id}:1`,
        author_name: "Alice",
        author_sequence: 1,
        content: "回复里也引用 #100001 和 #100000"
      },
      {
        id: nestedReply.id,
        reply_to_comment_id: replyWithReferences.id,
        sequence: 2,
        author_id: "self",
        author_name: "Bob",
        author_sequence: 2,
        content: "回复的回复引用 #100001"
      }
    ]);

    const prematureReference = createCommentForUser(
      alice.user.id,
      third.id,
      "提前引用尚未发布的 #100003，以及当前主帖 #100002"
    );
    await new Promise((resolve) => setTimeout(resolve, 5));
    const later = createPostForUser(alice.user.id, "这是回复发布之后才出现的帖子。");
    const laterDetail = getPostDetailForUser(alice.user.id, later.id);
    assert.ok(laterDetail);
    const commentReferencingLater = createCommentForUser(
      bob.user.id,
      third.id,
      `回复里可以引用后来发布的 #${laterDetail.post.public_no}，但不能引用自己 #100002`
    );
    const detailWithLaterReference = getPostDetailForUser(alice.user.id, "100002");
    const prematureReferenceComment = detailWithLaterReference?.comments.find(
      (comment) => comment.id === prematureReference.id
    );
    assert.deepEqual(prematureReferenceComment?.references, []);
    const laterReferenceComment = detailWithLaterReference?.comments.find((comment) => comment.id === commentReferencingLater.id);
    assert.deepEqual(laterReferenceComment?.references, [
      { public_no: laterDetail.post.public_no, content: "这是回复发布之后才出现的帖子。" }
    ]);
    deleteOwnContentForUser(alice.user.id, "post", later.id);

    deleteOwnContentForUser(carol.user.id, "post", third.id);
    deleteOwnContentForUser(bob.user.id, "post", second.id);
  });

  await t.test("reports, admin review, moderation and bans", () => {
    const report = createReportForUser(bob.user.id, "comment", carolCommentId, "测试举报原因");
    reportId = report.id;
    assert.throws(() => listAdminReportsForUser(alice.user.id), (error) => expectCode(error, "NO_PERMISSION"));
    let reports = listAdminReportsForUser(admin.user.id);
    assert.equal(reports.length, 1);
    assert.equal(reports[0].comment?.id, carolCommentId);
    assert.equal(reports[0].status, "open");
    reviewReportForUser(admin.user.id, reportId, "reviewed");
    reports = listAdminReportsForUser(admin.user.id);
    assert.equal(reports[0].status, "reviewed");

    moderateContentForUser(admin.user.id, { targetType: "comment", targetId: carolCommentId, action: "fold", reason: "请文明发言" });
    let detail = getPostDetailForUser(bob.user.id, postId);
    assert.ok(detail);
    assert.equal(detail.comments.length, 2);
    assert.ok(listMessagesForUser(carol.user.id).some((message) => message.kind === "moderation"));

    moderateContentForUser(admin.user.id, { targetType: "comment", targetId: carolCommentId, action: "restore" });
    moderateContentForUser(admin.user.id, { targetType: "comment", targetId: carolCommentId, action: "delete", reason: "违规内容", banUser: true });
    assert.ok(listMessagesForUser(carol.user.id).some((message) => message.kind === "ban"));
    assert.throws(() => createPostForUser(carol.user.id, "封禁期间尝试发帖"), (error) => expectCode(error, "BANNED"));
    assert.throws(() => createCommentForUser(carol.user.id, postId, "封禁期间尝试回复"), (error) => expectCode(error, "BANNED"));
    detail = getPostDetailForUser(bob.user.id, postId);
    assert.ok(detail);
    assert.equal(detail.comments.length, 1);
  });

  await t.test("owners can delete their own content; others cannot", () => {
    assert.throws(() => deleteOwnContentForUser(bob.user.id, "post", postId), (error) => expectCode(error, "NO_PERMISSION"));
    deleteOwnContentForUser(bob.user.id, "comment", bobCommentId);
    let detail = getPostDetailForUser(alice.user.id, postId);
    assert.ok(detail);
    assert.equal(detail.post.reply_count, 0);
    assert.equal(detail.comments.length, 0);

    createCommentForUser(bob.user.id, postId, "再回复一次");
    detail = getPostDetailForUser(alice.user.id, postId);
    assert.equal(detail?.post.reply_count, 1);
    deleteOwnContentForUser(alice.user.id, "post", postId);
    assert.equal(listPostsForUser(alice.user.id, "all").length, 0);
    assert.equal(getPostDetailForUser(alice.user.id, postId), null);
    assert.throws(() => createCommentForUser(bob.user.id, postId, "帖子已删除"), (error) => expectCode(error, "NOT_FOUND"));
  });

  closeDbForTests();
});
