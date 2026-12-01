import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return reply(401, { error: "Требуется авторизация" });

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !serviceKey || !anonKey) return reply(500, { error: "Server auth is not configured" });

    const caller = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user) return reply(401, { error: "Недействительная сессия" });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError || profile?.role !== "OWNER") return reply(403, { error: "Доступ только владельцу SYNQR" });

    const body = await req.json().catch(() => ({}));
    const role = body?.role;
    if (role !== "CLIENT" && role !== "BUSINESS") return reply(400, { error: "Недопустимый тестовый профиль" });

    const email = role === "CLIENT" ? "client-test@synqr.invalid" : "business-test@synqr.invalid";
    const name = role === "CLIENT" ? "Тестовый клиент" : "Тестовый предприниматель";
    const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listed.error) return reply(500, { error: "Не удалось проверить тестовые аккаунты" });

    let target = listed.data.users.find((u) => u.email?.toLowerCase() === email);
    if (target && target.user_metadata?.synqr_test_account !== true) {
      return reply(409, { error: "Тестовый email уже занят обычным аккаунтом. Обратитесь к владельцу проекта." });
    }

    const password = `SYNQR-${crypto.randomUUID()}-A9!`;
    if (!target) {
      const created = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name, role, synqr_test_account: true },
      });
      if (created.error || !created.data.user) return reply(500, { error: created.error?.message || "Не удалось создать тестовый аккаунт" });
      target = created.data.user;
    } else {
      const updated = await admin.auth.admin.updateUserById(target.id, {
        password,
        email_confirm: true,
        user_metadata: { ...target.user_metadata, name, role, synqr_test_account: true },
      });
      if (updated.error) return reply(500, { error: "Не удалось подготовить тестовый вход" });
      target = updated.data.user;
    }

    const { error: roleError } = await admin.from("profiles").upsert({
      id: target.id, email, full_name: name, role,
    }, { onConflict: "id" });
    if (roleError) return reply(500, { error: "Не удалось подготовить профиль тестового пользователя" });

    if (role === "BUSINESS") {
      const { data: existingBiz, error: bizReadError } = await admin.from("businesses")
        .select("id").eq("owner_id", target.id).limit(1).maybeSingle();
      if (bizReadError) return reply(500, { error: "Не удалось проверить тестовый бизнес" });
      if (!existingBiz) {
        const { error: seedError } = await admin.rpc("create_owner_test_business", { p_owner: target.id });
        if (seedError) return reply(500, { error: seedError.message || "Не удалось создать тестовый бизнес" });
      }
    }

    return reply(200, { email, password, role, name });
  } catch (error) {
    console.error("owner-test-accounts failed", error);
    return reply(500, { error: "Внутренняя ошибка при подготовке тестового аккаунта" });
  }
});
