# Database-free operation and safe reactivation

## Current application

- Public knowledge pages use the five published records in `src/lib/wissen/static-articles.ts`, preserving their text, IDs and original modification dates. The sitemap reads that registry too.
- Public page counters do not contact Cloud. Platform visitor analytics and privacy-safe error reporting remain separate.
- The operator URL remains unlinked and noindex and displays an inactive notice. Its original role-checked console is preserved in `src/components/admin/AdminConsole.tsx`, outside the active import graph. Existing Cloud data, roles and schema are not deleted.
- `src/start.ts` deliberately omits the Cloud bearer middleware, retaining error and CSRF middleware.
- Telegram uses the linked connector gateway, not the original bot token or Muqaranati webhook. No webhook registration, polling, or public-channel destination was changed.
- Set server-only `RECHNIK_TELEGRAM_CHAT_ID` to a numeric private operator chat ID, then publish. Until configured, notifications fail visibly and offer email; email links open the visitor's mail app, not an automatic mail delivery service.
- The public notification limit is **best effort per Worker isolate**: one request per second and ten per minute. It is not a distributed rate limit and cannot guarantee spam prevention across isolates. Trap/timing values are client claims, not authentication. No IP tracking is added.
- No invoice-file processing depends on Cloud. Telegram sends only voluntary feedback or tariff-interest fields, never generator state or invoice files.

## Pause safely

1. Publish and verify the database-independent version **before** pausing Cloud. The previously published app still depends on Cloud for content and notifications.
2. Pause via the Lovable Cloud pause action, never Remove database. Confirm success; a code change alone does not pause billing/compute.
3. Public hosting and Telegram server calls still incur their normal usage. Pausing Cloud is not a claim of zero total hosting cost.

## Reactivate deliberately

1. Resume Lovable Cloud and confirm health before accessing stored records.
2. Restore the preserved `AdminConsole` as the operator route component; keep noindex and the existing login/`has_role()` checks. Do not add signup or grant a new role.
3. Restore bearer middleware only for functions requiring a Cloud session. Keep CSRF/error handling.
4. Decide explicitly whether public content should remain static or return to CMS reads. Static articles do not automatically mirror later database edits. Compare modification dates before any synchronisation; do not overwrite either copy blindly.
5. If restoring database feedback/counters, change privacy text and tests in the same release. Existing rows are historical only; Telegram messages are not mirrored into Cloud.
6. Test signed-in administration and public pages, publish, and verify before claiming restoration complete.

## Verified scope

Unit tests cover payload allowlists, length and personal-data rejection, per-isolate limits, pricing values, static lookup and provider failure/success contracts. Browser tests cover actual articles, real 404s, sitemap and notification failure/fallback. Real Telegram delivery is pending the operator's private destination; no test message is sent to a public deals channel.