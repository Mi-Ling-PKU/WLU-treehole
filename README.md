# Free Treehole（自托管后端版）

Free Treehole is an anonymous community board inspired by campus treehole culture. Users register with a verified university email address, publish posts, reply anonymously, follow discussions, receive reply notifications, search public conversations, and report content to moderators.

This repository now runs as a **single self-hosted Next.js application**. It no longer uses Supabase Cloud, Vercel, or Cloudflare Workers.

## Features

- Email/password registration restricted to exact allowed domains (default `@westlake.edu.cn`).
- 6-digit email verification code before an account becomes active; passwords use salted `scrypt`.
- HTTP-only opaque session cookie backed by a local session table (only a SHA-256 hash of the token is stored).
- Logged-in community feed for browsing, publishing, replying, and following posts.
- Per-post anonymous identities: the post author is shown as `洞主`; other participants receive stable names such as Alice, Bob, Carol, and later prefixed names.
- Dedicated post pages at `/post/[id]`, supporting both UUIDs and public post numbers such as `/post/1`.
- Followed-post view, reply notifications, unread message controls, and search across posts and replies.
- Report and moderation workflow for admins, including fold/delete/restore and temporary bans.
- Dark/light theme toggle, with dark mode as the default.

## Tech Stack

- Next.js (App Router route handlers) + React + TypeScript
- Tailwind CSS
- Node.js built-in `node:sqlite` (SQLite file database)
- Nodemailer for SMTP verification mail
- No external database or cloud SDK is required at runtime.

## Requirements

- Node.js 24.22.3 or newer (recommended: Node 24 LTS). `node:sqlite` is built into this runtime.
- npm
- A single persistent disk for the SQLite file and its WAL files.

## Local Setup

```bash
npm ci
cp .env.example .env.local
```

Edit `.env.local` at minimum:

```env
APP_SECRET=replace-with-openssl-rand-hex-32
DATABASE_PATH=./data/treehole.db
ALLOWED_EMAIL_DOMAINS=westlake.edu.cn
ADMIN_EMAILS=your-name@westlake.edu.cn
EMAIL_DELIVERY=console
COOKIE_SECURE=false
```

Generate a secret:

```bash
openssl rand -hex 32
```

The SQLite schema is created automatically on first request. Start development:

```bash
npm run dev
```

Open `http://localhost:3000`. In `EMAIL_DELIVERY=console` mode the 6-digit code is printed in the server log and never returned to the browser. Use this only for local development or a private preview.

## Email Verification

Registration is a two-step flow:

1. `POST /api/auth/register` with the university email and a password of at least 8 characters. The server creates a pending account and stores only an HMAC hash of the verification code, valid for 10 minutes with at most 5 attempts.
2. `POST /api/auth/verify-email` with the 6-digit code from the mailbox. The account is marked verified and a session cookie is issued.

To send real email later, switch to SMTP:

```env
EMAIL_DELIVERY=smtp
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-password-or-token
MAIL_FROM=Treehole <no-reply@your-domain.example>
```

Before sending bulk mail, configure SPF, DKIM, and DMARC for the sending domain and send a test message to a real university inbox. If `EMAIL_DELIVERY` is omitted in production, the app defaults to `smtp` and reports a configuration error when SMTP variables are missing.

The code is never sent to the browser and the API never accepts third-party password-reset emails or raw mail headers as proof of ownership.

## Admin Setup

Set `ADMIN_EMAILS` in `.env.local`, for example:

```env
ADMIN_EMAILS=alice@westlake.edu.cn,second-admin@westlake.edu.cn
```

Register and verify that email normally; the account is inserted into the `admins` table on verification or login. Admins then see the 审核 entry and can review reports and moderate content. Existing admins can also be managed directly in SQLite:

```sql
INSERT INTO admins(user_id, created_at)
SELECT id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now') FROM users WHERE email = 'admin@westlake.edu.cn'
ON CONFLICT(user_id) DO NOTHING;
```

## Security Notes

- `ALLOWED_EMAIL_DOMAINS` is matched against the exact domain after normalizing the email to lowercase. `evil-westlake.edu.cn` and `sub.westlake.edu.cn` are rejected unless explicitly listed.
- Login, registration, verification code sending, and code attempts are rate-limited. The default limiter is in-process, which fits one self-hosted Node process; add a shared limit at Nginx if scaling out.
- Mutating API requests reject cross-site browser origins. Cookies are `HttpOnly` and `SameSite=Lax`; set `COOKIE_SECURE=true` when served over HTTPS.
- The public pages show only anonymous per-post names and never expose emails. Email addresses and password hashes stay in the local database.
- Run the app as an unprivileged user. Protect `.env.local`, `data/treehole.db`, and `APP_SECRET`; do not commit them.
- SQLite runs in WAL mode. Back up with `sqlite3 data/treehole.db ".backup '/path/to/backup.db'"` instead of copying only the main file while the app is running.

## Production on Your Own Server

```bash
npm ci
npm run build
npm run start -- -H 127.0.0.1 -p 3000
```

Run it under systemd or pm2, put Nginx with HTTPS in front, and keep port 3000 bound to loopback. For previews through an SSH tunnel over HTTP, set `COOKIE_SECURE=false`; for a public HTTPS domain, set `COOKIE_SECURE=true` and `APP_ORIGIN=https://your.domain`.

This repository ships no cloud deployment configuration. See [docs/SELF_HOSTED_DEPLOYMENT.md](docs/SELF_HOSTED_DEPLOYMENT.md) for a systemd/Nginx example.

## API Overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/resend-verification`, `POST /api/auth/verify-email`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Posts | `GET/POST /api/posts`, `GET /api/posts/[id]`, `POST /api/posts/[id]/comments` |
| Interactions | `POST /api/favorites`, `POST /api/reports`, `POST /api/content/delete` |
| Messages | `GET /api/messages`, `GET /api/messages/unread`, `POST /api/messages/[id]/read`, `POST /api/messages/[id]/unread`, `POST /api/messages/read-all` |
| Admin | `GET /api/admin/reports`, `POST /api/admin/reports/[id]/review`, `POST /api/admin/moderate` |

Old Supabase SQL files are kept under `supabase/` only as historical reference; the application no longer reads them and does not import existing Supabase data automatically.

## Common Commands

```bash
npm run dev          # development server
npm run typecheck    # TypeScript check
npm run lint         # ESLint
npm test             # backend integration tests (in-memory SQLite)
npm run build        # production build
npm run start        # production server
```

## Credits

Free Treehole is inspired by PKU Treehole culture. The implementation also acknowledges ideas and prior art from the open-source projects `xmcp/webhole` and `jimmielin/the-light`.

## Contributors

- **DeepSeek Harness** — AI coding agent: implementation, self-hosted backend migration, frontend refinement, automated tests, and deployment.
