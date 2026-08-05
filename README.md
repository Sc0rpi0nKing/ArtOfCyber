# ArtOfCyber — LinkedIn Marketing Manager

A full-stack app for managing LinkedIn marketing activity from one dashboard:

- **Post marketing content** — compose, save as draft, schedule, or publish immediately (text, link previews, images).
- **Send messages** — start new LinkedIn conversations from the app.
- **Reply to messages** — view synced conversations and reply from a single inbox.

Built on LinkedIn's official REST APIs (OAuth 2.0 / OpenID Connect + the Posts API). See
[Messaging API access](#messaging-api-access-required) below — it's the one part of this
app that needs LinkedIn's approval, not just your own setup.

## Architecture

```
backend/    Node.js + Express API, SQLite (via Prisma), node-cron scheduler
frontend/   React + Vite single-page app
```

- `backend/src/services/linkedin.service.js` — thin client over LinkedIn's OAuth, Posts, and Messaging endpoints.
- `backend/src/services/publisher.service.js` — shared logic to publish a post (used by both the "publish now" route and the scheduler).
- `backend/src/jobs/scheduler.js` — cron job (every minute) that publishes due `SCHEDULED` posts.
- OAuth tokens are encrypted at rest with AES-256-GCM (`backend/src/services/crypto.service.js`) before being stored in SQLite.

## Setup

### 1. Create a LinkedIn app

1. Go to https://www.linkedin.com/developers/apps and create an app (requires an associated LinkedIn Company Page).
2. Under **Products**, request:
   - **Sign In with LinkedIn using OpenID Connect** (grants `openid profile email`)
   - **Share on LinkedIn** (grants `w_member_social`, needed to publish posts)
3. Under **Auth**, add an authorized redirect URL: `http://localhost:4000/api/auth/linkedin/callback`
4. Copy the **Client ID** and **Client Secret**.

### 2. Configure environment variables

```bash
cd backend
cp .env.example .env
```

Fill in `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET`, and generate secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # TOKEN_ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"      # SESSION_SECRET
```

### 3. Install dependencies and set up the database

```bash
npm install                       # installs both workspaces
npm run prisma:generate
npm run prisma:migrate -- --name init
```

### 4. Run it

```bash
npm run dev:backend      # http://localhost:4000
npm run dev:frontend     # http://localhost:5173
```

Open http://localhost:5173, sign in with LinkedIn, and start posting.

## Messaging API access (required for messages)

**Reading and sending LinkedIn messages is not available to standard developer
apps.** LinkedIn only grants Messaging API scopes to apps approved as a **Marketing
Developer Platform** or **Talent Solutions** partner — there's no self-serve way to
get this in the Developer Portal.

This app's messaging routes (`backend/src/routes/messages.routes.js`) call LinkedIn's
documented Conversations API shape, so they'll work as-is *if* your app has that
partnership. Without it, LinkedIn returns `403 Forbidden`, which the API surfaces as a
clear error message instead of failing silently — the UI still lets you see and reply
to conversations that were created through the app itself (stored locally), it just
can't sync with LinkedIn's inbox until that access is granted.

If you need messaging today, options are:
- Apply for LinkedIn Marketing Developer Platform / Talent Solutions partnership.
- Use the app only for content posting/scheduling until that access comes through.

## Content posting notes

- Images are uploaded via LinkedIn's Images API (`initializeUpload` + binary `PUT`) before being referenced in the post.
- A post can have an image **or** a link preview, not both (LinkedIn's Posts API restriction).
- Scheduled posts are picked up by a cron job that runs every minute; a post's status moves `SCHEDULED → PUBLISHED` (or `FAILED` with the LinkedIn error message attached) automatically.

## Known `npm audit` findings

`npm audit` flags a few advisories in `react-router` and `vite`/`esbuild`. They apply to
React Router's SSR/RSC/data-router "framework mode" and to Vite's dev server accepting
cross-origin requests — this app only uses classic client-side `BrowserRouter`/`Routes`
(no loaders, actions, RSC, or SSR) and runs Vite only as a local dev server, so none of
those advisories are reachable here. Re-run `npm audit` before using this in a context
that does adopt those features.

## Security notes

- LinkedIn OAuth access/refresh tokens are encrypted at rest (AES-256-GCM) using `TOKEN_ENCRYPTION_KEY`.
- Sessions are cookie-based (`express-session`); set `NODE_ENV=production` behind HTTPS to enable secure cookies.
- Uploaded images are validated by MIME type and size-capped at 8 MB.
