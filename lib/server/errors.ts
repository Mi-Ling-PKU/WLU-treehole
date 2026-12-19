export class AppError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export const Errors = {
  authRequired: () => new AppError("AUTH_REQUIRED", "请先登录。", 401),
  invalidCredentials: () => new AppError("INVALID_CREDENTIALS", "邮箱或密码不正确。", 401),
  emailNotVerified: () =>
    new AppError("EMAIL_NOT_VERIFIED", "请先完成邮箱验证，再登录。", 403),
  emailVerificationRequired: () =>
    new AppError("EMAIL_VERIFICATION_REQUIRED", "请先完成邮箱验证。", 403),
  emailReverificationRequired: () =>
    new AppError("EMAIL_REVERIFICATION_REQUIRED", "请先重新验证邮箱。", 403),
  emailTaken: () => new AppError("EMAIL_TAKEN", "这个邮箱已经注册过，可以直接登录。", 409),
  invalidEmail: () =>
    new AppError("INVALID_EMAIL", "请填写有效的西湖大学邮箱。", 400),
  emailDomainNotAllowed: () =>
    new AppError("EMAIL_DOMAIN_NOT_ALLOWED", "仅允许使用西湖大学官方邮箱注册。", 400),
  weakPassword: () =>
    new AppError("WEAK_PASSWORD", "密码至少需要 8 位，且不能超过 128 位。", 400),
  invalidVerificationCode: () =>
    new AppError("INVALID_VERIFICATION_CODE", "验证码不正确或已过期，请重新获取。", 400),
  alreadyVerified: () =>
    new AppError("ALREADY_VERIFIED", "这个邮箱已经验证过了，可以直接登录。", 400),
  rateLimited: (message = "操作有点频繁，请稍后再试。") =>
    new AppError("RATE_LIMITED", message, 429),
  banned: (until: string, reason: string) =>
    new AppError("BANNED", `账号暂时不能发布或回复，解除时间：${until}。原因：${reason}`, 403),
  noPermission: () => new AppError("NO_PERMISSION", "你没有权限进行这个操作。", 403),
  notFound: () => new AppError("NOT_FOUND", "内容不存在或已不可见。", 404),
  invalidInput: (message = "提交的内容不符合要求。") =>
    new AppError("INVALID_INPUT", message, 400),
  contentLength: () => new AppError("INVALID_CONTENT", "内容长度不符合要求。", 400),
  mailNotConfigured: () =>
    new AppError("MAIL_NOT_CONFIGURED", "邮件服务尚未配置，请联系站点管理员。", 500),
  internal: () => new AppError("INTERNAL_ERROR", "服务器暂时出了点问题，请稍后再试。", 500)
} as const;
