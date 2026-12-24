// Papelitos game server. Every action goes through here: the function loads the
// room, applies the action with the shared engine, and commits atomically.
import { createClient } from "npm:@supabase/supabase-js@2"
import {
  apply,
  createRoom,
  GameError,
  generateRoomCode,
  privateView,
  publicView,
  secureRandom,
  type Action,
  type Ctx,
  type State,
} from "../_shared/engine.ts"

const URL = Deno.env.get("SUPABASE_URL")!
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY")!
const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false } })

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify({ ...(body as object), serverNow: Date.now() }), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  })

const ctx = (): Ctx => ({ now: Date.now(), rng: secureRandom, newId: () => crypto.randomUUID() })

function privates(prev: State | null, next: State) {
  return next.players
    .map((p) => ({ player_id: p.id, data: privateView(next, p.id) }))
    .filter((row) => !prev || JSON.stringify(privateView(prev, row.player_id)) !== JSON.stringify(row.data))
}

async function create(userId: string, settings: unknown) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateRoomCode(Math.random)
    const state = createRoom(code, userId, (settings ?? {}) as Partial<State["settings"]>, ctx())
    const { error } = await admin.from("rooms").insert({ code, public: publicView(state), version: state.version })
    if (error) {
      if (error.code === "23505") continue // code taken, try another
      throw error
    }
    const { error: e2 } = await admin.from("room_state").insert({ code, state, version: state.version })
    if (e2) throw e2
    return code
  }
  throw new GameError("no_code_available")
}

/** Saves the game's papelitos in the global word bank. Never blocks the game if it fails. */
async function recordGame(s: State) {
  try {
    const { error } = await admin.rpc("record_game", {
      p_room_code: s.code,
      p_room_created_at: s.createdAt,
      p_game_number: s.game,
      p_lang: s.settings.lang,
      p_mode: s.settings.mode ?? "classic",
      p_letter: s.settings.mode === "letter" ? s.settings.letter : null,
      p_players: s.players.length,
      p_words: s.cards.map((c) => c.text),
    })
    if (error) console.error("record_game", error)
  } catch (e) {
    console.error("record_game", e)
  }
}

/** The word filter refused something the player wrote (see the word_filter migration). */
class BlockedError extends GameError {
  constructor(readonly words: string[]) {
    super("word_blocked")
  }
}

/** What this action would put on screen in the player's own words. */
function writtenTexts(a: Action): string[] {
  if (a.type === "submitCards") return (a.texts ?? []).map(String)
  if (a.type === "tbWrite" || a.type === "categoryIdea") return a.text ? [String(a.text)] : []
  return []
}

/** Refuses offensive words. If the check itself fails, the game goes on. */
async function checkWords(s: State, action: Action) {
  const texts = writtenTexts(action).slice(0, 30).map((t) => t.trim().slice(0, 80)).filter(Boolean)
  if (!texts.length) return
  const { data, error } = await admin.rpc("check_words", { p_texts: texts, p_lang: s.settings.lang })
  if (error) return console.error("check_words", error)
  if (data?.length) throw new BlockedError(data.map((r: { blocked: string }) => r.blocked))
}

/**
 * Sends the new public view straight to every screen in the room (Realtime Broadcast, topic room-CODE).
 * Much faster than waiting for the database-change feed, which stays as the backup.
 */
function broadcastPublic(code: string, pub: unknown) {
  const send = fetch(`${URL}/realtime/v1/api/broadcast/room-${code}/events/pub`, {
    method: "POST",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ pub }),
  }).then((r) => { if (!r.ok) console.error("broadcast", r.status) }).catch((e) => console.error("broadcast", e))
  // Let the reply go out right away; the runtime keeps the function alive until the broadcast is sent.
  ;(globalThis as any).EdgeRuntime?.waitUntil?.(send)
}

/** The user id from the request's token. The platform already checked the token's signature (verify_jwt). */
function userFromToken(jwt: string): string | null {
  try {
    const part = jwt.split(".")[1]
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")))
    if (json.role !== "authenticated" || typeof json.sub !== "string") return null
    if (typeof json.exp === "number" && json.exp * 1000 < Date.now()) return null
    return json.sub
  } catch {
    return null
  }
}

/** Applies the action and returns the caller's private view, so their phone doesn't wait for Realtime. */
async function act(userId: string, code: string, action: Action | null) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, error } = await admin.from("room_state").select("state, version").eq("code", code).maybeSingle()
    if (error) throw error
    if (!data) throw new GameError("room_not_found")
    const prev = data.state as State
    if (!action) return privateView(prev, userId) // ping: checks the room exists
    const next = apply(prev, userId, action, ctx())
    if (attempt === 0) await checkWords(prev, action)
    if (next.version === prev.version) return privateView(prev, userId)
    const pubNext = publicView(next)
    const { data: ok, error: e2 } = await admin.rpc("commit_room", {
      p_code: code,
      p_old_version: data.version,
      p_state: next,
      p_public: pubNext,
      p_privates: privates(prev, next),
    })
    if (e2) throw e2
    if (ok) {
      broadcastPublic(code, pubNext)
      if (action.type === "startGame") await recordGame(next)
      return privateView(next, userId)
    }
    // Someone else committed first: reload and try again.
  }
  throw new GameError("busy")
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")
    // No call to the sign-in server on every action (it cost a network round trip each time):
    // the platform verifies the token before the request reaches this code (verify_jwt = true).
    const userId = userFromToken(jwt)
    if (!userId) return json({ error: "auth_failed" }, 401)

    const body = await req.json()
    if (body.create) return json({ code: await create(userId, body.create.settings) })

    const code = String(body.code ?? "").toUpperCase()
    if (!/^[A-Z]{4}$/.test(code)) return json({ error: "room_not_found" }, 400)
    const priv = await act(userId, code, body.ping ? null : (body.action as Action))
    return json({ ok: true, priv })
  } catch (e) {
    if (e instanceof BlockedError) return json({ error: e.code, words: e.words }, 400)
    if (e instanceof GameError) return json({ error: e.code }, 400)
    console.error(e)
    return json({ error: "server_error" }, 500)
  }
})
