export type Language = "zh" | "en";

export const LANGUAGE_STORAGE_KEY = "language";

const en: Record<string, string> = {
  "W大树洞": "W-da treehole (W大树洞)",
  "加载中...": "Loading...",
  "加载失败，请重试。": "Failed to load. Please try again.",
  "操作失败，请重试。": "Action failed. Please try again.",
  "打开失败，请重试。": "Couldn't open it. Please try again.",
  "返回广场": "Back to Home",
  "返回关注": "Back to Following",
  "返回消息": "Back to messages",
  "返回上一帖": "Back to the previous post",
  "返回上一页": "Back to the previous page",
  "返回#{number}": "Back to #{number}",
  "刷新": "Refresh",
  "刷新中...": "Refreshing...",
  "下拉刷新": "Pull to refresh",
  "松开刷新": "Release to refresh",
  "关闭": "Close",
  "取消": "Cancel",
  "提交": "Submit",
  "退出": "Log out",
  "未登录": "Not signed in",

  "登录后继续": "Sign in to continue",
  "登录 / 注册": "Sign in / Register",
  "登录": "Sign in",
  "注册": "Register",
  "继续": "Continue",
  "我已阅读并同意上述用户须知": "I have read and agree to the User Notice.",
  "返回修改": "Back to edit",
  "忘记密码？": "Forgot password?",
  "重置密码": "Reset password",
  "输入注册邮箱，我们会发送验证码。": "Enter your registered email and we'll send you a code.",
  "发送验证码": "Send code",
  "发送中...": "Sending...",
  "重置中...": "Resetting...",
  "如果该邮箱已注册，验证码已发送。": "If this email is registered, a code has been sent.",
  "新密码": "New password",
  "密码已重置，请使用新密码登录。": "Password reset. Please sign in with your new password.",
  "我们将向 {email} 发送验证码。": "We'll send a verification code to {email}.",
  "密码已重置，请重新登录。": "Password reset. Please sign in again.",
  "返回登录": "Back to sign in",
  "重新验证邮箱": "Verify your email again",
  "完成邮箱验证后即可进入 W大树洞。": "Verify your email to continue into W-da treehole.",
  "为了保障账号安全，每 3 个月需要重新验证一次邮箱。": "For account security, please verify your email again every 3 months.",
  "验证并继续": "Verify and continue",
  "联系开发者": "Contact developer",
  "用户须知": "User Notice",
  "页面不存在": "Page not found",
  "验证邮箱": "Verify email",
  "仅限 @westlake.edu.cn 邮箱，邮箱不会公开。": "For @westlake.edu.cn emails only. Your email is never shown publicly.",
  "验证码已发送，10 分钟内有效。": "Code sent. It expires in 10 minutes.",
  "验证码已发送至 {email}": "Code sent to {email}",
  "如果该邮箱等待验证，新的验证码已发送。": "If this email is awaiting verification, a new code has been sent.",
  "验证码": "Verification code",
  "6 位数字": "6-digit code",
  "验证中...": "Verifying...",
  "验证": "Verify",
  "重新发送": "Resend",
  "更换邮箱": "Change email",
  "邮箱": "Email",
  "密码": "Password",
  "至少 8 位": "At least 8 characters",
  "提交中...": "Submitting...",
  "暂时无法完成操作，请稍后再试。": "Something went wrong. Please try again.",
  "暂时无法发送验证码，请稍后再试。": "Couldn't send the code. Please try again.",
  "语言/Language": "Language",
  "中文": "中文",
  "English": "English",

  "广场": "Home",
  "关注": "Following",
  "消息": "Messages",
  "审核": "Review",
  "设置": "Settings",
  "有新消息": "New messages",

  "写新树洞": "New post",
  "发布树洞": "Publish post",
  "新树洞": "New post",
  "搜索内容或#ID": "Search posts or #ID",
  "搜索": "Search",
  "搜索设置": "Search options",
  "搜索树洞": "Search posts",
  "搜索树洞和回复": "Search posts and replies",
  "清除搜索：{query}": "Clear search: {query}",
  "还没有关注": "No followed posts yet",
  "还没有内容": "No posts yet",
  "{count} 条回复": "{count} replies",
  "1 条回复": "1 reply",
  "已折叠": "Folded",
  "已关注": "Following",
  "洞主": "OP",

  "课程": "Courses",
  "科研": "Research",
  "就业": "Careers",
  "二手市场": "Marketplace",
  "失物招领": "Lost & Found",
  "写点内容再发布。": "Write something first.",
  "已发布。": "Published.",
  "发布失败，请重试。": "Couldn't publish. Please try again.",
  "标签": "Tags",
  "添加标签": "Add tag",
  "树洞内容": "Post content",
  "写点什么...": "Say something...",
  "发布": "Publish",

  "选择一条树洞": "Select a post",
  "没有找到这个树洞": "Post not found",
  "回复": "Reply",
  "写回复": "Write a reply",
  "顺序": "Oldest first",
  "逆序": "Newest first",
  "还没有回复": "No replies yet",
  "写点内容再回复。": "Write something first.",
  "已回复。": "Replied.",
  "回复失败，请重试。": "Couldn't reply. Please try again.",
  "回复 {author} #{sequence}": "Replying to {author} #{sequence}",
  "回应这个树洞": "Write a reply...",
  "查看被回复的评论：{author} #{sequence}": "View quoted reply: {author} #{sequence}",
  "未知用户": "Unknown user",
  "Unknown": "Unknown",
  "引用的回复已删除": "The quoted reply was deleted.",
  "收起引用内容": "Hide quoted posts",
  "显示引用内容": "Show quoted posts",

  "删除失败，请重试。": "Couldn't delete. Please try again.",
  "再次点击确认删除": "Click again to confirm deletion",
  "删除": "Delete",
  "确认删除": "Confirm delete",
  "请填写原因。": "Please give a reason.",
  "已收到举报。": "Report submitted.",
  "提交失败，请重试。": "Couldn't submit. Please try again.",
  "举报": "Report",
  "举报原因": "Reason",

  "星蓝": "Star Blue",
  "青绿": "Teal",
  "琥珀": "Amber",
  "玫红": "Rose",
  "石墨": "Graphite",
  "墨黑": "Ink",
  "深海": "Deep Sea",
  "松绿": "Pine",
  "暮紫": "Plum",
  "暖棕": "Warm Umber",
  "请选择图片文件。": "Please select an image file.",
  "暂时无法读取这张图片。": "Couldn't read this image.",
  "背景已更新。": "Background updated.",
  "图片太大，无法保存在浏览器中。": "Image is too large to save in this browser.",
  "已恢复默认。": "Restored defaults.",
  "主题": "Theme",
  "白天": "Light",
  "黑夜": "Dark",
  "颜色": "Color",
  "自定义颜色": "Custom color",
  "背景": "Background",
  "{color}纯色": "{color} solid",
  "{color}纯色背景": "{color} solid background",
  "自定义纯色": "Custom solid",
  "自定义纯色背景": "Custom solid background",
  "背景暗度": "Background dimming",
  "选择图片": "Choose image",
  "恢复默认": "Reset to default",

  "全部已读": "Mark all read",
  "还没有消息": "No messages yet",
  "未读": "Unread",
  "查看树洞": "View post",
  "标记已读": "Mark read",
  "设为未读": "Mark unread",

  "内容违反社区规则，账号已被暂时限制。": "This content violates community rules, and the account has been temporarily restricted.",
  "内容已由站点管理者处理。": "This content was handled by a moderator.",
  "内容审核": "Moderation",
  "仅管理员可访问": "Admins only",
  "暂无举报": "No reports",
  "树洞": "Post",
  "待处理": "Open",
  "已处理": "Reviewed",
  "已忽略": "Dismissed",
  "状态：{status}": "Status: {status}",
  "作者 ID：{id}": "Author ID: {id}",
  "目标内容不存在或已删除。": "The reported content no longer exists or was deleted.",
  "折叠": "Fold",
  "恢复": "Restore",
  "删除并限制 7 天": "Delete & suspend 7 days",
  "标记已处理": "Mark reviewed",
  "忽略": "Dismiss",

  "切换到白天模式": "Switch to light mode",
  "切换到黑夜模式": "Switch to dark mode",
  "白天模式": "Light mode",
  "黑夜模式": "Dark mode"
};

export function translate(lang: Language, key: string, vars?: Record<string, string | number>) {
  let text = lang === "en" ? en[key] ?? key : key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

export function getStoredLanguage(): Language {
  if (typeof window === "undefined") {
    return "zh";
  }
  return window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === "en" ? "en" : "zh";
}

const errorMessagesEn: Record<string, string> = {
  AUTH_REQUIRED: "Please sign in first.",
  INVALID_CREDENTIALS: "Incorrect email or password.",
  EMAIL_NOT_VERIFIED: "Please verify your email before signing in.",
  EMAIL_VERIFICATION_REQUIRED: "Please verify your email before continuing.",
  EMAIL_REVERIFICATION_REQUIRED: "Please verify your email again before continuing.",
  EMAIL_TAKEN: "This email is already registered. You can sign in instead.",
  INVALID_EMAIL: "Please enter a valid university email address.",
  EMAIL_DOMAIN_NOT_ALLOWED: "Only an official Westlake University email address can be used.",
  WEAK_PASSWORD: "Password must be between 8 and 128 characters.",
  INVALID_VERIFICATION_CODE: "The verification code is incorrect or has expired. Please request a new one.",
  ALREADY_VERIFIED: "This email is already verified. You can sign in.",
  RATE_LIMITED: "Too many attempts. Please try again later.",
  BANNED: "Your account is temporarily restricted from posting or replying.",
  NO_PERMISSION: "You don't have permission to do that.",
  NOT_FOUND: "The content doesn't exist or is no longer available.",
  INVALID_INPUT: "The submitted information is invalid.",
  INVALID_CONTENT: "Content length is invalid.",
  MAIL_NOT_CONFIGURED: "Email delivery is not configured. Please contact the site administrator.",
  INTERNAL_ERROR: "Something went wrong on the server. Please try again later.",
  CSRF_REJECTED: "Request origin not allowed.",
  NETWORK_ERROR: "Network error. Please check your connection and try again.",
  REQUEST_FAILED: "Something went wrong. Please try again."
};

export function translateApiError(code: string | undefined, fallback: string | undefined, lang: Language) {
  if (lang === "en") {
    return errorMessagesEn[code || ""] || fallback || errorMessagesEn.REQUEST_FAILED;
  }
  return fallback || "暂时无法完成操作，请稍后再试。";
}

const serverTitlesEn: Record<string, string> = {
  "你的树洞有新回复": "New reply to your treehole",
  "你的回复有新回应": "New response to your reply",
  "有一条内容被处理": "A post or reply was moderated",
  "账号已被暂时限制": "Your account has been temporarily restricted"
};

export function localizeServerMessage<T extends { title: string; content: string }>(message: T, lang: Language): T {
  if (lang !== "en") {
    return message;
  }
  const title = serverTitlesEn[message.title] ?? message.title;
  let content = message.content;
  const ownPost = /^有人回复了你的树洞 #(\d+)：([\s\S]*)$/.exec(content);
  const ownReply = /^有人回复了你在树洞 #(\d+) 中的回复：([\s\S]*)$/.exec(content);
  if (ownPost) {
    content = `Someone replied to your treehole #${ownPost[1]}: ${ownPost[2]}`;
  } else if (ownReply) {
    content = `Someone replied to your reply in treehole #${ownReply[1]}: ${ownReply[2]}`;
  }
  return { ...message, title, content };
}
