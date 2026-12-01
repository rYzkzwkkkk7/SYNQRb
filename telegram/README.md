# SYNQR × Telegram — stage 1

This branch adds a minimal Telegram bot webhook and support for opening a business page from Telegram Mini App start parameters.

## Scope

- `/start` and `/help` commands.
- Open SYNQR button.
- `/start b_<slug>` lookup for approved businesses.
- Business name/address display and links to the business page / Mini App.
- Telegram webhook secret validation.
- Mini App routing: `start_param` or `?startapp=b_<slug>` opens `#/b/<slug>`.

No database migrations, table changes, RLS changes, auth changes, booking mutations, or production deployment are included.

## Required Supabase Edge Function secrets

In Supabase Dashboard → Edge Functions → Secrets:

- `TELEGRAM_BOT_TOKEN` — token from BotFather.
- `TELEGRAM_WEBHOOK_SECRET` — random 32+ character string using only letters, digits, underscore or hyphen.
- `SUPPORT_URL` — optional HTTPS support link. If omitted, no support button is shown.
- `SITE_URL` — optional; defaults to `https://synqr.ru`.

Supabase supplies `SUPABASE_URL` and `SUPABASE_ANON_KEY` to Edge Functions. Do not add a service-role key.

## Deploy the function (manual, after review)

1. Supabase Dashboard → Edge Functions → create function named `tg-bot` using the file `supabase/functions/tg-bot/index.ts`.
2. Turn off **Verify JWT** for this function. Telegram does not send a Supabase JWT; the webhook is protected by Telegram's secret header.
3. Deploy the function.
4. Add the secrets above. Never paste the bot token into GitHub, source code, or chat.

Function URL:

`https://bcneflgeixaplpogdsme.supabase.co/functions/v1/tg-bot`

## BotFather setup

1. Send `/newbot`, choose a display name and a username ending in `bot`.
2. Send `/setcommands`, choose the bot, then enter:

   ```
   start - Открыть SYNQR
   help - Помощь
   ```

3. Configure the Menu Button URL as `https://synqr.ru`.
4. Create a Mini App using `/newapp`, choose the bot and set Web App URL to `https://synqr.ru`. Remember the short app name for direct links:
   `https://t.me/<bot_username>/<app_short_name>?startapp=b_<business_slug>`.

## Register the webhook

Call Telegram's `setWebhook` API once, using the function URL and the exact same `TELEGRAM_WEBHOOK_SECRET` value:

```
https://api.telegram.org/bot< BOT_TOKEN >/setWebhook?url=https%3A%2F%2Fbcneflgeixaplpogdsme.supabase.co%2Ffunctions%2Fv1%2Ftg-bot&secret_token=<WEBHOOK_SECRET>&allowed_updates=%5B%22message%22%5D
```

Replace the placeholders; remove spaces around the bot token placeholder. The response should contain `"ok":true`.

Then check:

```
https://api.telegram.org/bot< BOT_TOKEN >/getWebhookInfo
```

Do not share either URL. The bot token appears in the URL and browser history. Clear browser history after setup; if the token may have been exposed, revoke it with BotFather `/revoke`, update `TELEGRAM_BOT_TOKEN` in Supabase Secrets, and register the webhook again.

## Smoke test

1. Open the bot in Telegram and send `/start`.
2. Confirm the button opens `https://synqr.ru` inside Telegram.
3. Send `/help`.
4. Send `/start b_<real-approved-business-slug>`; the bot should show the business name and address.
5. Open the Mini App with a valid `startapp=b_<slug>` deep link and confirm it routes to `#/b/<slug>`.
6. Open `https://synqr.ru` normally and confirm the home page still opens.

## Important limitations

- Telegram login/account linking is not implemented.
- Notifications and reminders are not implemented.
- The bot cannot create, confirm, cancel, or modify bookings.
- The Mini App still uses the website's existing email/password authentication.
- This PR does not deploy to production or apply database changes.
