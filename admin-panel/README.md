# AI Photography Admin Panel

A separate admin dashboard for the AI Photography app: Next.js 16 · TypeScript · Supabase (Postgres, Auth, Storage) · Tailwind CSS 4 · shadcn/ui · Lucide · Recharts.

It does **not** modify the existing Android app or the existing Node/MongoDB backend. The reference repository (`../backend`, `../New Json`) is only read by the one-time import script.

## What you can do

| Area | Page |
|---|---|
| Sign in, roles, audit | `/login`, **Admins & roles**, **Audit logs** |
| Overview, charts | **Dashboard** |
| Categories (unlimited, nested, reorderable, enable/publish, delete with dependency check) | **All categories**, each module page, `/categories/[id]` |
| Templates (preview upload, prompts, parameters, coin cost, drag-and-drop order, enable/publish, duplicate, move, bulk actions) | inside a category, **All templates** |
| Hairstyle, Beard, Hair colors, Fun, Cartoon, Skin, AI Photography, Top Carousel | one **module** each, generated from the database |
| Future categories / content types | **Content modules** (add a module, choose its fields, it appears in the sidebar) |
| Home / intro / premium screen content | **Home screen** |
| Files | **Media library** (upload, search, copy URL, usage-checked delete) |
| AI + credits | **AI configuration**, **Credits & tokens** |
| App info, settings | **App management**, **App settings** |
| Devices and token balances, generations | **Users & devices**, **Generation history** (need the optional MongoDB link) |
| Subscriptions & payments | explains that the existing backend has none |

Everything shown is read from the database. Nothing is hardcoded in frontend arrays or JSON files.

## Architecture and security

```
Browser ── Next.js (this app) ──┬─ Supabase Auth (cookie session, verified server-side on every request)
                                ├─ Supabase Postgres (RLS on; admins may read, writes only via service role)
                                ├─ Supabase Storage bucket "media" (public read, server-side upload)
                                └─ (optional) existing MongoDB: devices, tokens, history
Android app ── existing Node backend (unchanged) ── AILab
              └─ optional later: GET /api/v1/* of this panel (same JSON shapes) as the catalog source
```

- The **service-role key is server-only** (`import "server-only"`, never `NEXT_PUBLIC_`). The browser only ever holds the anon key and the user's session.
- Every mutation is a server action that calls `requirePermission()`, validates with **zod**, writes through the service-role client and records an **audit log** entry.
- Roles: `super_admin` (everything incl. admin accounts), `admin` (content, configuration, token adjustments, audit log), `editor` (content), `viewer` (read-only). Pages also hide controls the role cannot use.
- Uploads check the real file signature (not the client mime type), size limits (10 MB images, 50 MB video) and are stored with random names.
- Security headers are set in `next.config.ts`. The `proxy.ts` only does an optimistic redirect; authorisation happens in the data layer.

## Setup

1. **Create a Supabase project** (or run `supabase start` locally).
2. **Run the migrations** in the SQL editor, in order: `supabase/migrations/0001_schema.sql`, then `0002_seed_config.sql`. They create the tables, RLS policies, the `media` storage bucket, the atomic reorder function, and configuration defaults (module definitions, AI features, allowed values, settings). They contain no content.
3. `cp .env.example .env.local` and fill in the Supabase URL, anon key and service-role key. Set `NEXT_PUBLIC_LEGACY_MEDIA_BASE_URL` to wherever the existing backend/CDN serves `/templates`, `/Images`, `/hair/...` (or use `--upload` below).
4. `npm install`
5. **Create the first super admin:** `npm run create-admin -- you@example.com "a-long-password" "Your Name"`
6. **Import the existing catalog** (safe, read-only on the reference project, insert-only):
   - `npm run import:reference -- --dry-run` to preview the counts.
   - `npm run import:reference` imports categories, templates, prompts, hair colours and home content, keeping the original ids and order, all marked published so the catalog matches the live app.
   - add `--upload` to also copy the local images/videos into Supabase Storage. Without it, media keeps its legacy path and is served from `NEXT_PUBLIC_LEGACY_MEDIA_BASE_URL`.
   - Re-running never overwrites rows that already exist, so panel edits are safe.
7. `npm run dev` and sign in at http://localhost:3000.

Checks: `npm run typecheck`, `npm run lint`, `npm run build`.

## Using it

1. **Create a category:** Categories → New category (pick the module, name, optional parent/cover image, then switch *Published* on).
2. **Add templates:** open the category → New template → upload the preview, set the name, prompts, coin cost → Create. Toggle *Live* to publish; drag the handle to reorder.
3. A new **module** (a new kind of content) takes a minute under *Content modules*: name, which category/template fields it shows, default cost.

## Making the mobile app see the content

The mobile app keeps talking to the existing backend. To have it show admin-managed content you have two options, both outside this project:

1. **Catalog API (provided):** set `CATALOG_API_KEY`, then `GET /api/v1/categories`, `/api/v1/categories/:id`, `/api/v1/images?category=&page=&limit=` and `/api/v1/images/:id` return only published + enabled content in the same JSON shapes as the existing `/api/*` (send the key in `x-api-key`). Point the backend (or the app) at them.
2. **Backend reads Supabase:** change the backend's read layer to query these tables instead of MongoDB/JSON.

Until one of these is done, edits are saved and audited but the mobile app does not see them. The same applies to **AI configuration** and **Credits & tokens**: today the backend reads costs from its `.env` and allowed values from code.

## Known limits

- `Users & devices` / `Generation history` read the backend's MongoDB (`usages`, `generationhistories`) only when `MONGODB_URI` is set; the only write is the audited token adjustment. The backend records history only for successful hairstyle/beard requests.
- The reference app's cross-listing of the Christmas/Cinematic carousel entries under *AI Photography* (hardcoded in the backend) is not reproduced; the structure is imported as stored.
- No subscription/payment data exists in the reference backend, so that page is informational.
- Not exercised against a live Supabase project in the build environment: SQL was validated on PostgreSQL, the code on typecheck/lint/build and a runtime smoke test. Run the setup above and click through once.
