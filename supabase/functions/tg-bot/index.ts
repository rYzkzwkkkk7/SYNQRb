// Minimal Deno globals for the repository's browser-app TypeScript check.
// Supabase Edge Runtime provides these at deployment time.
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

// SYNQR Telegram bot — stage 1
// Supabase Edge Function webhook. Secrets are read only from function environment.
const START_BUSINESS = /^b_([A-Za-z0-9_-]{3,64})$/;

const env = (name: string, fallback = "") => Deno.env.get(name) ?? fallback;
const site = () => env("SITE_URL", "https://synqr.ru").replace(/\/+$/, "");
const esc = (value: unknown) => String(value ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function supportRow() {
  const value = env("SUPPORT_URL");
  if (!value) return [];
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return [];
    return [[{ text: "💬 Поддержка", url: url.toString() }]];
  } catch {
    return [];
  }
}

async function telegram(method: string, body: unknown): Promise<void> {
  const token = env("TELEGRAM_BOT_TOKEN");
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    // Do not log request bodies, tokens, or Telegram response bodies.
    console.error("Telegram API request failed", method, response.status);
    throw new Error(`Telegram API ${method} failed with status ${response.status}`);
  }
  const result = await response.json().catch(() => null);
  if (!result?.ok) {
    console.error("Telegram API returned an unsuccessful result", method);
    throw new Error(`Telegram API ${method} returned ok=false`);
  }
}

async function findApprovedBusiness(slug: string): Promise<{ name: string; address: string | null } | null> {
  const baseUrl = env("SUPABASE_URL");
  const anonKey = env("SUPABASE_ANON_KEY");
  if (!baseUrl || !anonKey) throw new Error("Supabase public environment is not configured");

  const url = new URL("/rest/v1/businesses", baseUrl);
  url.searchParams.set("select", "name,address");
  url.searchParams.set("slug", `eq.${slug}`);
  url.searchParams.set("status", "eq.approved");
  url.searchParams.set("limit", "1");

  const response = await fetch(url, {
    headers: { apikey: anonKey, authorization: `Bearer ${anonKey}` },
  });
  if (!response.ok) {
    console.error("Public business lookup failed", response.status);
    throw new Error("Business lookup failed");
  }
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return { name: String(rows[0].name ?? "Бизнес"), address: rows[0].address ?? null };
}

const appButton = (url: string, text = "🚀 Открыть SYNQR"): unknown[][] =>
  [[{ text, web_app: { url } }]];

async function sendMessage(chatId: number, text: string, keyboard: unknown[][] = []): Promise<void> {
  const rows = [...keyboard, ...supportRow()];
  await telegram("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(rows.length ? { reply_markup: { inline_keyboard: rows } } : {}),
  });
}

async function onStart(chatId: number, payload: string): Promise<void> {
  const match = START_BUSINESS.exec(payload);
  if (match) {
    const slug = match[1];
    const business = await findApprovedBusiness(slug);
    if (!business) {
      await sendMessage(
        chatId,
        "Бизнес не найден или ещё не опубликован. Откройте каталог SYNQR.",
        appButton(site()),
      );
      return;
    }

    const details = business.address ? ` · ${esc(business.address)}` : "";
    await sendMessage(
      chatId,
      `🏢 <b>${esc(business.name)}</b>${details}\n\nСтраница бизнеса: услуги, цены и онлайн-запись.`,
      [
        ...appButton(`${site()}/?startapp=b_${encodeURIComponent(slug)}`, "🚀 Открыть в приложении"),
        [{ text: "🌐 Открыть страницу", url: `${site()}/#/b/${encodeURIComponent(slug)}` }],
      ],
    );
    return;
  }

  await sendMessage(
    chatId,
    "👋 Привет! Я бот <b>SYNQR</b>.\n\nОдин QR — целая бизнес-экосистема: находите бизнесы, смотрите услуги и записывайтесь онлайн.",
    appButton(site()),
  );
}

async function onHelp(chatId: number): Promise<void> {
  await sendMessage(
    chatId,
    "<b>Помощь SYNQR</b>\n/start — открыть SYNQR\n/help — эта справка\n/emojiid — получить ID Premium Emoji\n\nЧтобы узнать ID, отправьте мне Premium Emoji отдельным сообщением.",
    appButton(site()),
  );
}

async function onEmojiId(chatId: number, entities: any[] = []): Promise<void> {
  const customEmoji = entities.filter((entity) =>
    entity?.type === "custom_emoji" && typeof entity.custom_emoji_id === "string"
  );

  if (customEmoji.length === 0) {
    await sendMessage(
      chatId,
      "Отправьте мне Premium Emoji отдельным сообщением — я верну его custom_emoji_id.",
    );
    return;
  }

  const lines = customEmoji.map((entity, index) =>
    `${index + 1}. <code>${esc(entity.custom_emoji_id)}</code>`
  );
  await sendMessage(
    chatId,
    `<b>Custom Emoji ID</b>\n\n${lines.join("\n")}\n\nСкопируйте ID для набора SYNQR.`,
  );
}

async function route(update: any): Promise<void> {
  const message = update?.message;
  if (!message || message.chat?.type !== "private") return;

  // Telegram sends Premium Emoji IDs in message.entities, not in the text itself.
  const entities = Array.isArray(message.entities) ? message.entities : [];
  const [head, ...rest] = String(message.text ?? "").trim().split(/\s+/);
  const command = head.toLowerCase().replace(/@[^@]+$/, "");
  const payload = rest.join(" ").slice(0, 128);

  if (command === "/start") return onStart(message.chat.id, payload);
  if (command === "/help") return onHelp(message.chat.id);
  if (command === "/emojiid") return onEmojiId(message.chat.id, entities);
  if (entities.some((entity: any) => entity?.type === "custom_emoji")) {
    return onEmojiId(message.chat.id, entities);
  }

  if (!message.text) return;
  await sendMessage(
    message.chat.id,
    "Я понимаю команды /start, /help и /emojiid. Откройте SYNQR кнопкой ниже.",
    appButton(site()),
  );
}

export async function handler(request: Request): Promise<Response> {
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  const token = env("TELEGRAM_BOT_TOKEN");
  const secret = env("TELEGRAM_WEBHOOK_SECRET");
  if (!token || !secret) {
    console.error("Telegram bot is not configured");
    return new Response("Not configured", { status: 500 });
  }

  const supplied = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!constantTimeEqual(supplied, secret)) return new Response("Unauthorized", { status: 401 });

  let update: any;
  try {
    update = await request.json();
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  try {
    await route(update);
    return new Response("ok", { status: 200 });
  } catch (error) {
    console.error("Telegram update processing failed", error instanceof Error ? error.message : "unknown error");
    // A non-2xx response lets Telegram retry a failed update.
    return new Response("Temporary processing failure", { status: 500 });
  }
}

Deno.serve(handler);
