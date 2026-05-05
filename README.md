# Siteboard

A quiet infinite canvas for collecting personal website inspiration.

## Run locally

```sh
npm install
npm run dev
```

Paste a URL into the link field and the app will try to populate the title, tags, and screenshot automatically. Cards and positions are saved in browser local storage.

## Storage note

This version intentionally has no database dependency. That keeps the UI and deployment simple, but browser local storage is per device.

For cross-device editing without Supabase, the next best step is a small hosted JSON write target:

- GitHub-backed storage: write `sites.json` through the GitHub API using a private token on a tiny serverless function.
- Netlify Blobs or Vercel KV: simpler hosted key/value storage with a tiny API endpoint.
- A private gist: easy for one-user tools, but still needs a protected token outside the browser.

Any of those keeps the app lightweight while avoiding a full app database.
