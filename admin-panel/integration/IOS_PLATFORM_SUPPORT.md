# Android / iOS / Both content: status and open decisions

The admin panel is being extended so every category, template and home screen item can be shown in
**Android**, **iOS** or **Both** apps. This file records what is decided, what is not, and what must be
confirmed before the iOS app is connected.

## Decided

- Existing content is **Both**. Android keeps receiving exactly what it receives today.
- Existing Android ids (category ids, template ids, home slot keys) **never change**.
- The Android app, Android backend (`ai-photography-andro` on nyc1), its API key (`CATALOG_API_KEY`),
  its environment variables, PM2 process and deployment are **not modified**.
- The iOS backend is **not connected** yet.
- Database: `templates.platforms` and `home_slots.platforms` (migration `0005_template_home_platforms.sql`),
  the same kind of column `categories.platforms` already has (`0004`). Additive, defaults to both platforms.

## Built (branch `platform-selection`)

- Android / iOS / Both picker in the category, template and home screen item forms.
  A template can only be in apps its category is in (the picker limits the choice).
- Badges ("Android only" / "iOS only") and an "All apps / Android app / iOS app" filter on the
  Categories, Templates and Home screen pages. Reordering is off while one app is shown.
- Bulk "Set apps" for selected templates.
- "Separate copy for another app" on categories (with their templates), templates and home items.
- Admin API `/api/v1`: the platform comes from `?platform=` / `x-platform` when sent, otherwise from the key
  (`CATALOG_API_KEY` = Android, optional `CATALOG_API_KEY_IOS` = iOS). Templates and home items are filtered by
  their own platforms as well as their category's. Response format unchanged.
- Until migration 0005 is applied the API treats every template and home item as Both (same output as today);
  saving a platform in the admin needs the migration, so **apply 0005 before deploying this branch**.

## Open: id compatibility for iOS copies (NOT decided)

When Android and iOS need *different* versions of the same item (for example a different "Christmas"
category for iOS), the admin makes a separate iOS copy. What public id that copy gets is **not decided**
and must be finalised once the iOS backend details are known.

Today's uniqueness rules (unchanged; `0001_schema.sql`):

| Item | Public id | Must be unique across |
|---|---|---|
| Category | `categories.slug` | all categories (line 61) |
| Template | `templates.slug` | its category (line 112) |
| Home screen item | `home_slots.slot_key` | its group (line 147) |

So an iOS copy cannot currently reuse the Android id.

Options to decide between later:

| Option | What it means | Needs a schema change? | Risk |
|---|---|---|---|
| A. Own id per copy (for example `christmas_ios`) | The iOS app sees a different id than Android | No | Only a problem if the iOS app or its backend hardcodes or stores ids (favourites, deep links, analytics) and expects the Android ones |
| B. Same id on both platforms | `christmas` exists twice: one Android-only row, one iOS-only row | Yes: uniqueness becomes "per platform" (no overlap allowed) | Changes a constraint the Android catalog relies on; needs its own migration, backup and full Android comparison |

Questions the iOS backend details must answer before choosing:

1. Which backend and base URL the iOS app uses, and whether it has the same `/api/categories` and `/api/images` format as Android.
2. Does the iOS app or its backend **store or hardcode** category or template ids (favourites, history, deep links, push payloads, analytics, remote config)?
3. Do iOS users' saved data (for example favourites) reference ids that must keep working?
4. Does the iOS app send a platform (`x-platform` header or `?platform=`)?

Until this is decided, the "separate iOS copy" action asks the admin for the copy's id (it does not invent
one) and never touches the original item's id.

## Not connected yet

- iOS backend: gets its own key (`CATALOG_API_KEY_IOS`) and the same integration code as Android, after its details are provided and reviewed.
