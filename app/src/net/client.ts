import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import {
  apply,
  createRoom,
  firstLetter,
  GameError,
  normalizeWord,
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
import { PRESET_CATEGORY_LISTS, SUGGESTIONS } from "../data/suggestions"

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
  /** "Me dá uma ideia": random suggestions in the room's language (and letter, in letter mode). */
  suggest(opts: SuggestOpts): Promise<string[]>
  /** Word ranking for the end of the game: the top words plus where this game's papelitos stand. */
  ranking(opts: RankingOpts): Promise<RankRow[]>
}

export interface RankingOpts {
  lang: "pt" | "en" | null
  search?: string
  limit: number
  /** Papelitos whose position we want even if they're not in the top. */
  texts?: string[]
}

export interface RankRow {
  rank: number
  display: string
  lang: "pt" | "en"
  games: number
  norm: string
  inTop: boolean
}

/** Public word ranking from the global word bank (no room needed). */
export async function fetchRanking(o: RankingOpts): Promise<RankRow[]> {
  const { data, error } = await supabase().rpc("word_ranking", {
    p_lang: o.lang, p_search: o.search ?? null, p_limit: o.limit, p_texts: o.texts ?? null,
  })
  if (error) throw new ClientError("ranking_failed")
  return (data as { rank: number; display: string; lang: "pt" | "en"; games_count: number; norm: string; in_top: boolean }[]).map((r) => ({
    rank: Number(r.rank), display: r.display, lang: r.lang, games: r.games_count, norm: r.norm, inTop: r.in_top,
  }))
}

/** Demo: a made-up ranking from the suggestion list, with this game's papelitos mixed in. */
export function rankingLocal(o: RankingOpts): RankRow[] {
  const lang = o.lang ?? "pt"
  const words = new Map<string, { display: string; games: number }>()
  SUGGESTIONS[lang].slice(0, 60).forEach((s, i) => words.set(normalizeWord(s.text), { display: s.text, games: Math.max(1, 40 - Math.floor(i * 0.7)) }))
  ;(o.texts ?? []).forEach((t, i) => {
    const n = normalizeWord(t)
    const w = words.get(n)
    words.set(n, { display: w?.display ?? t, games: (w?.games ?? 0) + 1 + ((i * 7) % 23) })
  })
  const sorted = [...words.entries()].sort((a, b) => b[1].games - a[1].games)
  const wanted = new Set((o.texts ?? []).map(normalizeWord))
  const rows: RankRow[] = []
  let rank = 0
  sorted.forEach(([norm, w], i) => {
    if (i === 0 || w.games !== sorted[i - 1][1].games) rank = i + 1
    const inTop = i < o.limit
    if (inTop || wanted.has(norm)) rows.push({ rank, display: w.display, lang, games: w.games, norm, inTop })
  })
  return rows
}

export interface SuggestOpts {
  lang: "pt" | "en"
  letter: string | null
  /** Category mode: a ready-made category key (suggestions come only from that theme). */
  category?: string | null
  count: number
  /** Already shown or typed by this player. */
  exclude: string[]
}

/** Local pool (demo, and fallback if the server can't be reached). */
export function suggestLocal(opts: SuggestOpts, taken: string[] = []): string[] {
  const skip = new Set(opts.exclude.concat(taken).map(normalizeWord))
  const theme = opts.category ? PRESET_CATEGORY_LISTS[opts.category]?.[opts.lang] ?? "-" : null
  const pool = SUGGESTIONS[opts.lang].filter(
    (s) => !skip.has(normalizeWord(s.text)) && (!opts.letter || firstLetter(s.text) === opts.letter) && (!theme || s.category === theme)
  )
  const out: string[] = []
  while (out.length < opts.count && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].text)
  return out
}

export class ClientError extends Error {
  code: string
  /** word_blocked: the texts the filter refused. */
  words: string[]
  constructor(code: string, words: string[] = []) {
    super(code)
    this.code = code
    this.words = words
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
      suggest: async (o) => suggestLocal(o, this.state.cards.map((c) => c.text)),
      ranking: async (o) => rankingLocal(o),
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
let bestRtt = Infinity
let sampledAt = 0
/**
 * Server clock. The offset is only as good as the round trip is short: a slow reply (a server waking
 * up) can be off by seconds. So keep the fastest sample, and refresh it every few minutes.
 */
export function sampleClock(serverNow: number, t0: number, t1: number) {
  const rtt = t1 - t0
  if (rtt > bestRtt * 1.2 && t1 - sampledAt < 5 * 60_000) return
  bestRtt = rtt
  sampledAt = t1
  serverOffset = serverNow - (t0 + t1) / 2
}
export const clockOffset = () => serverOffset

async function callGame(body: Record<string, unknown>): Promise<any> {
  const t0 = Date.now()
  const { data, error } = await supabase().functions.invoke("game", { body })
  const t1 = Date.now()
  if (error) {
    let code = "network"
    let words: string[] = []
    try {
      const ctx = (error as any).context
      if (ctx?.json) {
        const reply = await ctx.json()
        code = reply.error ?? code
        words = reply.words ?? []
      }
    } catch {
      /* keep generic code */
    }
    throw new ClientError(code, words)
  }
  if (data?.serverNow) sampleClock(data.serverNow, t0, t1)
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
  // Check the room exists before showing anything (a wrong code would otherwise load forever).
  // Other failures (network) don't stop us: the screen keeps retrying through Realtime.
  try {
    await callGame({ code, ping: true })
  } catch (e) {
    if (e instanceof ClientError && e.code === "room_not_found") throw e
  }
  // Private views can arrive from an action's response or from Realtime; keep the newest.
  const privListeners = new Set<(p: PrivateView) => void>()
  const pushPriv = (p: PrivateView | undefined) => p && privListeners.forEach((l) => l(p))
  return {
    me,
    offset: () => serverOffset,
    ranking: (o) => fetchRanking(o),
    suggest: async (o) => {
      // Category mode: only the theme's part of the suggestion list (p_category = its name there).
      const theme = o.category ? PRESET_CATEGORY_LISTS[o.category]?.[o.lang] ?? null : null
      const { data, error } = await client.rpc("suggest_words", {
        p_lang: o.lang, p_letter: o.letter, p_code: code, p_count: o.count, p_exclude: o.exclude,
        ...(theme ? { p_category: theme } : {}),
      })
      if (error || !Array.isArray(data)) return suggestLocal(o)
      return (data as { text: string }[]).map((r) => r.text)
    },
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
      let live = false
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
          live = status === "SUBSCRIBED"
          if (live) load()
        })
      // Fast path: the server broadcasts each new public view to the room right after saving it.
      // The database-change feed above stays as the backup (versions keep the newest).
      const fast = client
        .channel(`room-${code}`)
        .on("broadcast", { event: "pub" }, ({ payload }) => payload?.pub && setPub(payload.pub as PublicView))
        .subscribe()
      // Re-sync when the phone wakes up or the tab comes back.
      const onVisible = () => document.visibilityState === "visible" && load()
      document.addEventListener("visibilitychange", onVisible)
      addEventListener("online", onVisible)
      // While the live connection is down, ask every few seconds instead of standing still.
      const poll = setInterval(() => { if (!live) onVisible() }, 6000)
      callGame({ code, ping: true }).then((d) => pushPriv(d?.priv)).catch(() => {})
      return () => {
        privListeners.delete(setPriv)
        document.removeEventListener("visibilitychange", onVisible)
        removeEventListener("online", onVisible)
        clearInterval(poll)
        client.removeChannel(channel)
        client.removeChannel(fast)
      }
    },
    send: async (action) => {
      const data = await callGame({ code, action })
      pushPriv(data?.priv)
    },
  }
}
