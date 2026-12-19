# Free Treehole

Free Treehole is an anonymous community board for verified members of a campus community. Users sign in with a university email address, publish posts, reply under per-thread aliases, follow discussions, search public conversations, and report content to moderators.

The whole application runs as one self-hosted Next.js process. Data lives in a local SQLite file and email is delivered through SMTP. No cloud database, managed backend, or third-party application service is required at runtime.

## What the application includes

### Accounts and email

- Registration is restricted to the exact domains configured in `ALLOWED_EMAIL_DOMAINS`.
- Passwords are stored as salted `scrypt` hashes. Sessions use an opaque, HTTP-only cookie; only a SHA-256 hash of the session token is stored in the database.
- Registration signs the account in without sending a code. After accepting the User Notice, the account must confirm its email address with a six-digit code before entering the site. Codes expire after ten minutes and allow at most five attempts.
- Forgot-password uses the same email-code flow. Completing a reset replaces the password, invalidates existing sessions, and refreshes the account's email-verification timestamp.
- Every three months, signed-in users must verify their email again before continuing. The check is enforced by protected API routes as well as by the interface.
- Verification emails, password-reset emails, and interface messages are generated in Chinese or English according to the user's selected language.
- Rate limits cover login, registration, email verification, and password reset. They are held in process memory, which matches the single-process SQLite deployment model.

### Community

- The feed opens a dedicated page for each post at `/post/[id]`. Both UUIDs and public post numbers are accepted in the URL.
- Public post numbers begin at `100000` and increase from there.
- Replies use stable per-thread aliases. The original poster is shown as 洞主; other participants receive names such as Alice, Bob, and Carol.
- A reply can address another reply. The addressed reply is always quoted above the response. Replies can also refer to other posts by number; referenced posts are shown in an expandable quoted-content block.
- Users can follow posts, receive reply notifications, search posts and replies, and mark messages as read or unread.
- Reports enter an admin review queue. Admins can fold, delete, restore content, resolve reports, and apply temporary bans.
- Authors can delete their own posts and replies.

### Interface and reading state

- The interface supports Chinese and English. The language selector appears on every signed-out screen and in settings.
- New users read and accept the User Notice before registration. The same notice remains available from settings.
- Settings cover language, light/dark theme, accent colors, the starry or solid background, background dimming, custom images, account recovery, and the developer contact email.
- Returning to the feed, favorites, or messages places the source post or message at the top of the viewport. Returning from a reference restores the source post. List state and search query are retained, as is each reply row's horizontal position; navigation state is scoped to the signed-in user in `sessionStorage` and cleared on sign-out.
- Returning to a list uses cached content. A new list is fetched on an explicit refresh, a search change, or after publishing or deleting content. Refreshing is available from the Square tab when already at the top, and by pull-to-refresh on touch devices.

## How it is put together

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
npm ci
cp .env.example .env.local
openssl rand -hex 32
```

Set `APP_SECRET` to the generated value in `.env.local`. For local development, the defaults in `.env.example` are enough; `EMAIL_DELIVERY=console` prints verification codes to the server log instead of sending email.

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

Registration creates a pending account and emails a six-digit code. Verifying the code activates the account and creates a session. A user who has forgotten their password can request a reset code, set a new password, and sign in again; resetting invalidates all existing sessions. Users are also asked to verify their email again when their last confirmed verification is 90 days old.

The code is stored only as an HMAC, not as plaintext. The API never accepts third-party proof of ownership, raw email headers, or codes from another purpose.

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

- Public pages expose per-thread aliases, not email addresses. Account data remains available to the operator: the User Notice explains that developers and administrators can access user records, posts, replies, and other stored data for operation, maintenance, security, and community management.
- `ALLOWED_EMAIL_DOMAINS` is an exact suffix check after email normalization; `evil-westlake.edu.cn` and `sub.westlake.edu.cn` do not match `westlake.edu.cn`.
- Mutating API requests reject cross-site browser origins. Session cookies are `HttpOnly` and `SameSite=Lax`.
- Verification codes and account records are kept local to the deployment. Rate-limit values protect interactive endpoints from repeated attempts.
- The admin area is available only to addresses added through `ADMIN_EMAILS` (after registration and verification) or inserted into the `admins` table.

## Admin setup

Set the admin addresses before starting the application, then register and verify each address normally:

```env
ADMIN_EMAILS=alice@westlake.edu.cn,second-admin@westlake.edu.cn
```

An admins record is created at verification or login. For an account that already exists, it can also be added directly:

```sql
INSERT INTO admins(user_id, created_at)
SELECT id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM users
WHERE email = 'admin@westlake.edu.cn'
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

Free Treehole is inspired by PKU Treehole culture. The implementation also acknowledges ideas and prior art from the open-source projects `xmcp/webhole` and `jimmielin/the-light`.

## Contributors

- **Codex** — AI coding agent: initial implementation and self-hosted backend work before DeepSeek Harness joined the project.
- **DeepSeek Harness** — AI coding agent: implementation, self-hosted backend migration, frontend refinement, automated tests, and deployment.
