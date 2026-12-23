# WLU Treehole · W 大树洞

[访问树洞](https://wlutreehole.cn) · [本地运行](#run-locally) · [部署指南](docs/SELF_HOSTED_DEPLOYMENT.md)

W 大树洞是一个独立开发和运营的非官方校园社区。通过邮箱验证的成员可以分享课程体验、交流科研与日常生活，也可以只关注自己感兴趣的讨论。

**每个话题里，参与者都有一个固定称呼。** 发帖人显示为「洞主」，其他人依次获得 Alice、Bob 等化名。换一个帖子，称呼重新分配。同一段对话中可以认出彼此，跨帖出现的同名用户可能是不同的人。

仅通过验证的成员可以阅读帖子和回复，包括通过直接链接和 API 访问。匿名仅限于普通用户之间。站点运营者可以通过后台记录将发言关联到注册账号。

## About the project

WLU Treehole is an independently operated discussion board. It is not affiliated with the university. Members verify their email address before reading or posting. Aliases are local to each thread, and operators can link posts and replies to the accounts that created them.

### Reading and participation

- **Follow a conversation.** Reply to a post or quote a specific reply. Follow a thread to receive notifications when someone responds.
- **Connect discussions.** Reference an earlier post by its number, such as `#100000`. Search across posts and replies or limit results to posts.
- **Pick up where you left off.** Returning from a thread brings the source item back into view. The browser keeps list and search state in user-scoped session storage and clears it on sign-out.
- **Choose a reading environment.** Switch between Chinese and English, light and dark themes, accent colors and backgrounds.
- **Moderate content.** Authors can delete their posts and replies. Members can report content for review. Moderators can fold, delete or restore content and apply temporary bans.

### Live site and repository

The [live site](https://wlutreehole.cn) also supports clickable tags, link confirmation and grouped quote previews. These changes are not yet in this branch. The setup instructions below describe the code in this repository.

## Architecture

The browser UI is built with the Next.js App Router, React, TypeScript, and Tailwind CSS. Client components call JSON route handlers under `app/api/`; those handlers validate the session and same-origin request, then use the server modules in `lib/server/` to read or mutate SQLite. Nodemailer sends account emails through the configured SMTP server.

```text
app/                     pages and /api route handlers
components/              client-side interface
lib/server/              auth, forum logic, SQLite, SMTP, rate limits, HTTP helpers
lib/                     shared data access, i18n, appearance, navigation state
data/                    local SQLite database (created at runtime; not committed)
tests/                   backend and navigation-cache tests
docs/                    self-hosting guide
supabase/                historical Supabase schema files; unused at runtime
```

SQLite runs in WAL mode. The schema is created automatically when the database is first opened. The application has no separate worker or queue: request handling, email sending, and rate limiting all happen in the same Next.js process.

## Requirements

- Node.js 24.22.3 or newer (Node 24 LTS recommended), which includes `node:sqlite`
- npm
- a persistent disk for the SQLite database and its WAL files
- an SMTP server for real email delivery

## Run locally

```bash
git clone https://github.com/Mi-Ling-PKU/WLU-treehole.git
cd WLU-treehole
npm ci
cp .env.example .env.local
openssl rand -hex 32
```

Set `APP_SECRET` to the generated value in `.env.local`. Set `ALLOWED_EMAIL_DOMAINS=example.com` to try the app with `alice@example.com`. Keep `EMAIL_DELIVERY=console` for local testing. This prints verification codes to the server log instead of sending email.

```bash
npm run dev
```

Open <http://localhost:3000>. In console-email mode, the six-digit code from the registration, re-verification, or password-reset flow appears in the server output and is never returned in an API response.

## Configuration

All configuration is read from `.env.local` or the process environment.

| Variable | Purpose |
|---|---|
| `APP_SECRET` | Secret used to HMAC email codes. Use at least 32 random characters. |
| `DATABASE_PATH` | Path to the SQLite file. Relative paths resolve from the project directory. |
| `ALLOWED_EMAIL_DOMAINS` | Comma-separated exact email domains allowed to register. Subdomains are not matched by default. |
| `ADMIN_EMAILS` | Comma-separated email addresses that become admins after verifying. |
| `APP_ORIGIN` | Public origin used behind a reverse proxy, for example `https://treehole.example.com`. Leave empty when the request origin is correct. |
| `COOKIE_SECURE` | `true` for an HTTPS site; `false` only for local HTTP or an HTTP SSH-tunnel preview. |
| `EMAIL_DELIVERY` | `console` for local development or `smtp` for real delivery. When unset, development defaults to `console` and production to `smtp`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | SMTP connection and credentials. |
| `MAIL_FROM` | Sender address shown on account emails. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Public address displayed by the “Contact developer” control. Defaults to `johann_doe@163.com`. This value is embedded at build time, so rebuild after changing it. |

## Email flows

Registration creates an account and starts a session. The user then requests a six-digit email code. The server blocks access to discussions until verification succeeds. Codes expire after ten minutes. A user who has forgotten their password can request a reset code, set a new password, and sign in again; resetting invalidates all existing sessions. Users are also asked to verify their email again when their last confirmed verification is 90 days old.

SQLite stores a keyed hash of the code. Console delivery logs the code in plaintext, so use SMTP in production. The API never accepts third-party proof of ownership, raw email headers, or codes from another purpose.

For real delivery, configure SMTP:

```env
EMAIL_DELIVERY=smtp
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-password-or-token
MAIL_FROM=Treehole <no-reply@your-domain.example>
```

Configure SPF, DKIM, and DMARC for the sending domain before public use, and send a test message to a real inbox.

## Running in production

```bash
npm ci
npm run build
npm run start -- -H 127.0.0.1 -p 3000
```

Run the process as an unprivileged user, keep port 3000 bound to loopback, and put an HTTPS reverse proxy in front. Set `COOKIE_SECURE=true` and `APP_ORIGIN=https://your.domain` for a public HTTPS deployment. For an HTTP preview through an SSH tunnel, `COOKIE_SECURE=false` is intentional.

See [docs/SELF_HOSTED_DEPLOYMENT.md](docs/SELF_HOSTED_DEPLOYMENT.md) for a systemd and Nginx outline. The repository does not ship cloud deployment configuration.

Protect `.env.local`, `data/treehole.db`, its WAL files, and `APP_SECRET`. Back up the live database with `sqlite3 data/treehole.db ".backup '/path/to/backup.db'"` rather than copying only the main file from beneath a running process.

The application is designed for one Node process. Rate limits are in process memory and SQLite is local; if you run more than one process, add a shared rate-limit layer and coordinate database access.

## Privacy and safety

- The posts API checks the session and email verification on the server. A direct post URL does not grant access.
- Email domains match exactly. Allowing `example.com` does not allow `sub.example.com`.
- Passwords are hashed with scrypt. Sessions use an opaque, HTTP-only cookie with `SameSite=Lax`. SQLite stores a hash of the session token.
- Posts and replies retain account identifiers. Limit database access and explain your retention and moderation practices to members before opening registration.

## Admin setup

Set the admin addresses before starting the application, then register and verify each address normally:

```env
ADMIN_EMAILS=alice@example.com,second-admin@example.com
```

An admins record is created at verification or login. For an account that already exists, it can also be added directly:

```sql
INSERT INTO admins(user_id, created_at)
SELECT id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM users
WHERE email = 'admin@example.com'
ON CONFLICT(user_id) DO NOTHING;
```

Admins see the 审核 (Review) tab and can inspect reports, moderate content, and manage bans.

## API map

| Area | Route handlers |
|---|---|
| Authentication | `POST /api/auth/register`, `/login`, `/logout`, `/forgot-password`, `/reset-password`, `/reverify/request`, `/reverify/confirm`; `GET /api/auth/me` |
| Posts and replies | `GET/POST /api/posts`, `GET /api/posts/[id]`, `POST /api/posts/[id]/comments` |
| Interactions | `POST /api/favorites`, `/reports`, `/content/delete` |
| Messages | `GET /api/messages`, `/api/messages/unread`; `POST /api/messages/[id]/read`, `/[id]/unread`, `/[id]/delete`, `/read-all` |
| Administration | `GET /api/admin/reports`; `POST /api/admin/reports/[id]/review`, `/api/admin/moderate` |

All data routes require a current verified session unless a route is part of the signed-out registration and recovery flow.

## Development checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm test` runs the Node test suites with an in-memory SQLite database. The backend suite covers registration and sign-in, email-code flows, password reset, periodic re-verification, posts, replies, references, favorites, search, reports, moderation, and owner deletion. A separate navigation suite covers user-scoped session-storage snapshots and cache cleanup.

For interface changes, run the application and exercise the relevant flow in a browser, including both Chinese and English. The project currently uses browser automation for interactive checks rather than a component test runner.

## Historical files

The `supabase/` directory contains SQL files from an earlier deployment of the project. The current application does not read them and does not import Supabase data automatically.

## Credits

WLU Treehole is inspired by PKU Treehole culture. The implementation also acknowledges ideas and prior art from the open-source projects `xmcp/webhole` and `jimmielin/the-light`.

## Contributors

- **Codex** — AI coding agent: initial implementation and self-hosted backend work before DeepSeek Harness joined the project.
- **DeepSeek Harness** — AI coding agent: implementation, self-hosted backend migration, frontend refinement, automated tests, and deployment.
