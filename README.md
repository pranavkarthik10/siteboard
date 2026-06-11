# Siteboard

A quiet infinite canvas for collecting personal website inspiration.

Public visitors can browse the board. Only the admin can add, edit, delete, or reposition cards.

## Run locally

Terminal 1 — API (Cloudflare Pages Functions + KV):

```sh
npm install
cp .dev.vars.example .dev.vars
# Edit .dev.vars with ADMIN_PASSWORD and SESSION_SECRET

# Create KV namespaces and paste IDs into wrangler.toml:
npx wrangler kv namespace create BOARD
npx wrangler kv namespace create BOARD --preview

npm run dev:api
```

Terminal 2 — frontend (proxies `/api` to port 8788):

```sh
npm run dev
```

Paste a URL into the link field and the app will try to populate the title, tags, and screenshot automatically.

## Deploy to Cloudflare Pages

1. Push this repo to GitHub.
2. In Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → connect the repo.
3. Build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Create a KV namespace named `siteboard-board`.
5. In the Pages project → **Settings** → **Functions** → add KV binding:
   - Variable name: `BOARD`
   - KV namespace: `siteboard-board`
6. Add environment variables (Production + Preview):
   - `ADMIN_PASSWORD` — your admin password
   - `SESSION_SECRET` — long random string (32+ characters)
7. **Custom domains** → add `sites.pranavkarthik.com` (DNS must be on Cloudflare).
8. Deploy.

Or deploy from CLI after updating `wrangler.toml` with your KV namespace IDs:

```sh
npm run deploy
```

## Import an existing local board

From browser DevTools on your old local install:

```js
copy(localStorage.getItem('siteboard.sites.v2'))
```

Save to `sites.json`, then either:

- Log in on the hosted site and click **Import** (if legacy data exists in that browser), or
- Run the import script:

```sh
npm run import-board -- sites.json https://sites.pranavkarthik.com your-password
```

## API

| Method | Route | Auth | Purpose |
|--------|-------|------|---------|
| `GET` | `/api/board` | Public | Fetch board |
| `PUT` | `/api/board` | Admin | Save board |
| `POST` | `/api/auth/login` | Public | Start admin session |
| `POST` | `/api/auth/logout` | Admin | End session |
| `GET` | `/api/auth/me` | Public | `{ admin: boolean }` |
