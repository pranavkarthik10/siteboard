# Siteboard

A draggable infinite canvas for collecting personal website inspiration.

## Run locally

```sh
npm install
npm run dev
```

Without Supabase keys, the app runs in local demo mode. Added sites and moved card positions are saved in your browser's local storage.

## Sync across devices

Create a Supabase project, then add these values to a local `.env` file:

```sh
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Create the `sites` table in Supabase:

```sql
create table public.sites (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  image text,
  description text,
  tags text[] not null default '{}',
  x integer not null default 0,
  y integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.sites enable row level security;

create policy "Anyone can read sites"
on public.sites for select
using (true);

create policy "Anyone can add sites"
on public.sites for insert
with check (true);

create policy "Anyone can move sites"
on public.sites for update
using (true)
with check (true);
```

That policy setup makes the board easy to use from any device. If you publish the board publicly and want only yourself to edit it, add Supabase auth before sharing the URL widely.
