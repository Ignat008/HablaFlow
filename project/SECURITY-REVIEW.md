# Security Review Summary

## Reviewed

The React/Vite frontend and local Express/SQLite backend were reviewed and tested in the local development environment.

| # | Severity | File | Lines | Finding | Confidence |
|---|----------|------|-------|---------|------------|
| 1 | 🟠 HIGH | server.mjs | 258-297, 363-378 | Password-reset tokens were exposed in JSON in development mode, allowing unauthenticated account takeover if the API was reachable. | 8/10 |
| 2 | 🟡 MEDIUM | vite.config.ts | sensitive resource middleware | The first sensitive-resource middleware blocked all `/data/` paths, including legitimate `/src/data/*` frontend modules. This caused a browser white screen. | 10/10 |
| 3 | 🟡 MEDIUM | server.mjs | startup | Production startup did not previously fail safely when HTTPS base URL or SMTP delivery was not configured. | 9/10 |
| 4 | ⚪ LOW | public/_headers, vercel.json | CSP | Static hosting headers still referenced removed Supabase/Turnstile services and needed stale configuration cleanup. | 8/10 |

## Fixed

- Reset and verification tokens are no longer returned by API responses.
- Development mail tokens are written only to the protected local `data/mail-outbox` directory.
- Production requires an HTTPS `APP_BASE_URL` and SMTP configuration.
- Login, registration, and general API rate limits were added.
- Mutating API requests require an allowed Origin and CSRF token.
- Sessions use HttpOnly, SameSite=Strict cookies.
- Passwords use bcrypt with cost factor 12.
- Private progress, chat, sessions, and account data are scoped to the server-authenticated user.
- Sensitive frontend paths now return 404.
- CSP, frame protection, referrer policy, permissions policy, and content sniffing protection were configured.
- The sensitive-resource middleware now blocks only root-level `.env`, `.git`, `data`, SQLite, and `server.mjs` paths.

## Verified

- Frontend build: passed.
- TypeScript typecheck: passed.
- Browser page load: passed.
- Browser console: no current application errors.
- Sensitive path checks: 404 for `.env`, `.git`, SQLite, data, and backend files.
- Forbidden cross-origin mutations: 403.
- Signup/forgot responses: no verification or reset tokens.
- Runtime dependency audit: 0 production vulnerabilities.
- Test users, progress, sessions, chat rows, and mail outbox: cleaned.

## HTTPS

No trusted public TLS certificate or production DNS/domain is available in this local environment. Local HTTP is used for development. The backend supports TLS certificate/key paths and refuses production startup without an HTTPS `APP_BASE_URL`.

## Remaining

- A real domain and DNS provider are required.
- A trusted TLS certificate and renewal process are required.
- Production SMTP credentials are required for email verification and password reset.
- Cloudflare WAF/DDoS configuration requires account and DNS access.
- Production database deployment and backups require infrastructure credentials.
