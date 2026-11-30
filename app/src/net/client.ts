import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import {
  apply,
  createRoom,
  GameError,
  privateView,
  publicView,
  secureRandom,
  newTiebreak,
  type Action,
  type Ctx,
  type PrivateView,
  type PublicView,
  type Settings,
  type State,
} from "../../../supabase/functions/_shared/engine"

export interface Snapshot {
  pub: PublicView | null
  priv: PrivateView | null
}

/** One screen's connection to a room: the TV or a player's phone. */
export interface GameConn {
  me: string
  /** serverTime - localTime, in ms. */
  offset(): number
  subscribe(cb: (s: Snapshot) => void): () => void
  send(action: Action): Promise<void>
}

export class ClientError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

const uuid = () => crypto.randomUUID()

// ---------------- Demo: everything runs in this browser tab ----------------

export class LocalHub {
  state: State
  private listeners = new Set<() => void>()
  constructor(settings: Partial<Settings>) {
    this.state = createRoom("DEMO", "tv", settings, this.ctx())
  }
  private ctx(): Ctx {
    return { now: Date.now(), rng: secureRandom, newId: uuid }
  }
  dispatch(actor: string, action: Action) {
    try {
      this.state = apply(this.state, actor, action, this.ctx())
    } catch (e) {
      if (e instanceof GameError) throw new ClientError(e.code)
      throw e
    }
    this.listeners.forEach((l) => l())
  }
  /** Demo only: jump straight to a tie-break. */
  forceTie() {
    const s = structuredClone(this.state)
    s.scores = [7, 7]
    s.turn = null
    s.phase = "tiebreak"
    s.tiebreak = newTiebreak(1, secureRandom)
    s.version += 1
    this.state = s
    this.listeners.forEach((l) => l())
  }
  conn(actor: string): GameConn {
    return {
      me: actor,
      offset: () => 0,
      subscribe: (cb) => {
        const emit = () =>
          cb({
            pub: publicView(this.state),
            priv: actor === "tv" ? null : privateView(this.state, actor),
          })
        emit()
        this.listeners.add(emit)
        return () => this.listeners.delete(emit)
      },
      send: async (a) => this.dispatch(actor, a),
    }
  }
}

// ---------------- Online: Supabase is the authority ----------------

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const onlineAvailable = Boolean(SUPABASE_URL && SUPABASE_KEY)

let sb: SupabaseClient | null = null
export function supabase(): SupabaseClient {
  if (!sb) sb = createClient(SUPABASE_URL!, SUPABASE_KEY!)
  return sb
}

async function ensureUser(): Promise<string> {
  const client = supabase()
  const { data } = await client.auth.getSession()
  if (data.session?.user) return data.session.user.id
  const { data: signed, error } = await client.auth.signInAnonymously()
  if (error || !signed.user) throw new ClientError("auth_failed")
  return signed.user.id
}

let serverOffset = 0

async function callGame(body: Record<string, unknown>): Promise<any> {
  const t0 = Date.now()
  const { data, error } = await supabase().functions.invoke("game", { body })
  const t1 = Date.now()
  if (error) {
    let code = "network"
    try {
      const ctx = (error as any).context
      if (ctx?.json) code = (await ctx.json()).error ?? code
    } catch {
      /* keep generic code */
    }
    throw new ClientError(code)
  }
  if (data?.serverNow) serverOffset = data.serverNow - (t0 + t1) / 2
  if (data?.error) throw new ClientError(data.error)
  return data
}

export async function createOnlineRoom(settings: Partial<Settings>): Promise<string> {
  await ensureUser()
  const data = await callGame({ create: { settings } })
  return data.code as string
}

export async function connectOnline(code: string): Promise<GameConn> {
  const me = await ensureUser()
  const client = supabase()
  // Private views can arrive from an action's response or from Realtime; keep the newest.
  const privListeners = new Set<(p: PrivateView) => void>()
  const pushPriv = (p: PrivateView | undefined) => p && privListeners.forEach((l) => l(p))
  return {
    me,
    offset: () => serverOffset,
    subscribe: (cb) => {
      let snap: Snapshot = { pub: null, priv: null }
      let pubVersion = -1
      let privVersion = -1
      const emit = () => cb({ ...snap })
      const setPriv = (priv: PrivateView) => {
        if ((priv.version ?? 0) < privVersion) return
        privVersion = priv.version ?? 0
        snap = { ...snap, priv }
        emit()
      }
      privListeners.add(setPriv)
      const setPub = (pub: PublicView) => {
        if (pub.version < pubVersion) return
        pubVersion = pub.version
        snap = { ...snap, pub }
        emit()
      }
      const load = async () => {
        const [{ data: room }, { data: priv }] = await Promise.all([
          client.from("rooms").select("public").eq("code", code).maybeSingle(),
          client.from("room_private").select("data").eq("code", code).eq("player_id", me).maybeSingle(),
        ])
        if (room) setPub(room.public as PublicView)
        if (priv) setPriv(priv.data as PrivateView)
      }
      const channel = client
        .channel(`room-${code}-${me}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `code=eq.${code}` }, (p) =>
          setPub((p.new as any).public)
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "room_private", filter: `code=eq.${code}` },
          (p) => {
            const row = p.new as any
            if (row?.player_id !== me) return
            setPriv(row.data)
          }
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") load()
        })
      // Re-sync when the phone wakes up or the tab comes back.
      const onVisible = () => document.visibilityState === "visible" && load()
      document.addEventListener("visibilitychange", onVisible)
      callGame({ code, ping: true }).then((d) => pushPriv(d?.priv)).catch(() => {})
      return () => {
        privListeners.delete(setPriv)
        document.removeEventListener("visibilitychange", onVisible)
        client.removeChannel(channel)
      }
    },
    send: async (action) => {
      const data = await callGame({ code, action })
      pushPriv(data?.priv)
    },
  }
}
