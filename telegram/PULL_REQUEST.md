## Summary

- Adds the initial Telegram bot webhook as a Supabase Edge Function.
- Adds `/start`, `/help`, approved-business lookup and Mini App/business links.
- Adds website routing for Telegram Mini App `start_param` and `?startapp=b_<slug>`.

## Safety and scope

- Uses only `SUPABASE_ANON_KEY` for public approved-business lookup.
- Does not use `service_role` or expose secrets in source.
- Requires `TELEGRAM_WEBHOOK_SECRET` header validation.
- No database migrations, table changes, RLS changes, auth changes, booking mutations, or production deployment.
- No Telegram login, notifications, reminders, or booking actions in this stage.

## Manual setup required after review

See `telegram/README.md`. The Edge Function must be deployed and configured with Supabase Secrets; BotFather and webhook setup are also required. Do not merge or deploy production until the preview and Telegram smoke tests pass.

## Review notes

- Business lookup selects the existing `name,address` fields (not an unverified `city` field).
- Failed Telegram API sends return a webhook 500 so Telegram can retry the update.
- Optional `SUPPORT_URL` is configured through Edge Function Secrets; no hard-coded support account.
