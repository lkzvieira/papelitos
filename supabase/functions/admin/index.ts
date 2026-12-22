// Papelitos admin actions that need the service role: create and remove admins.
// The caller must be signed in and listed in public.admins.
import { createClient } from "npm:@supabase/supabase-js@2"

const URL = Deno.env.get("SUPABASE_URL")!
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY")!
const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false } })

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } })

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The token was already validated by getUser; this only reads its level. */
function assuranceLevel(jwt: string): string {
  try {
    return JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal ?? "aal1"
  } catch {
    return "aal1"
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")
    const { data: auth, error: authError } = await admin.auth.getUser(jwt)
    if (authError || !auth.user || auth.user.is_anonymous) return json({ error: "auth_failed" }, 401)
    const me = auth.user.id
    const { data: isAdmin } = await admin.from("admins").select("user_id").eq("user_id", me).maybeSingle()
    if (!isAdmin) return json({ error: "not_admin" }, 403)
    // Two-step sign-in on: the password alone is not enough (same rule as is_admin() in the database).
    const twoStep = (auth.user.factors ?? []).some((f) => f.status === "verified")
    if (twoStep && assuranceLevel(jwt) !== "aal2") return json({ error: "not_admin" }, 403)

    const body = await req.json()

    if (body.action === "create") {
      const email = String(body.email ?? "").trim().toLowerCase()
      const password = String(body.password ?? "")
      if (!EMAIL.test(email)) return json({ error: "bad_email" }, 400)
      if (password.length < 12) return json({ error: "short_password" }, 400)

      await admin.from("admin_invites").upsert({ email, created_at: new Date().toISOString() })
      const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
      await admin.from("admin_invites").delete().eq("email", email)
      if (error || !created.user) {
        const taken = error?.message?.toLowerCase().includes("already")
        return json({ error: taken ? "email_taken" : "create_failed", detail: error?.message }, 400)
      }
      const userId = created.user.id

      const { error: e2 } = await admin.from("admins").upsert({ user_id: userId, email })
      if (e2) return json({ error: "create_failed", detail: e2.message }, 500)
      return json({ ok: true })
    }

    if (body.action === "remove") {
      const target = String(body.userId ?? "")
      if (target === me) return json({ error: "cant_remove_self" }, 400)
      const { data: isTarget } = await admin.from("admins").select("user_id").eq("user_id", target).maybeSingle()
      if (!isTarget) return json({ error: "not_found" }, 404)
      const { count } = await admin.from("admins").select("user_id", { count: "exact", head: true })
      if ((count ?? 0) <= 1) return json({ error: "last_admin" }, 400)
      await admin.from("admins").delete().eq("user_id", target)
      // The account only existed to be an admin: delete it so it can't sign in anymore.
      await admin.auth.admin.deleteUser(target)
      return json({ ok: true })
    }

    return json({ error: "unknown_action" }, 400)
  } catch (e) {
    console.error(e)
    return json({ error: "server_error" }, 500)
  }
})
