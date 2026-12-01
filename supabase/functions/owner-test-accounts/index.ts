import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: cors });

function serviceKey() {
  const packed = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (packed) {
    try {
      const keys = JSON.parse(packed);
      if (typeof keys.default === "string" && keys.default) return keys.default;
    } catch { /* legacy environment fallback */ }
  }
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  throw new Error("Supabase service key is not configured");
}
function makePassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(36));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "") + "aA7!";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  try {
    const url = Deno.env.get("SUPABASE_URL");
    if (!url) throw new Error("Supabase URL is not configured");
    const key = serviceKey();
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return reply(401, { error: "Требуется авторизация" });

    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return reply(401, { error: "Недействительная сессия. Войдите заново." });

    const { data: owner, error: ownerError } = await admin.from("profiles")
      .select("role").eq("id", auth.user.id).maybeSingle();
    if (ownerError) throw ownerError;
    if (owner?.role !== "OWNER") return reply(403, { error: "Доступ только владельцу SYNQR" });

    const body = await req.json().catch(() => ({}));
    const role = body?.role;
    if (role !== "CLIENT" && role !== "BUSINESS") return reply(400, { error: "Разрешены только CLIENT и BUSINESS" });

    const type = role === "CLIENT" ? "client" : "business";
    const email = `synqr.owner-test-${type}-${auth.user.id}@example.com`;
    const name = role === "CLIENT" ? "Тестовый клиент" : "Тестовый предприниматель";
    const { data: listed, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listError) throw listError;
    let target = listed.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    const password = makePassword();

    if (target) {
      const { data, error } = await admin.auth.admin.updateUserById(target.id, {
        password, email_confirm: true, user_metadata: { name, role, synqr_test_account: true },
      });
      if (error) throw error;
      target = data.user;
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { name, role, synqr_test_account: true },
      });
      if (error) throw error;
      target = data.user;
    }

    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("role").eq("id", target.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role !== role) {
      return reply(500, { error: "Не удалось подтвердить обычную роль тестового профиля. Вход отменён." });
    }

    const { error: permissionError } = await admin.from("admin_permissions").delete().eq("user_id", target.id);
    if (permissionError) throw permissionError;

    if (role === "BUSINESS") {
      const { data: business, error: businessError } = await admin.from("businesses")
        .select("id").eq("owner_id", target.id).limit(1).maybeSingle();
      if (businessError) throw businessError;
      if (!business) {
        const { error } = await admin.rpc("create_owner_test_business", { p_owner: target.id });
        if (error) throw error;
      }
    }
    return reply(200, { email, password, role, name });
  } catch (error) {
    console.error("owner-test-accounts failed", error);
    return reply(500, { error: error instanceof Error ? error.message : "Внутренняя ошибка" });
  }
});
