// Papelitos game engine. Pure and side-effect free: the server runs it as the
// single source of truth, and the demo mode runs the same code in the browser.
// No imports so it works unchanged in Deno (Supabase Edge Functions) and Vite.

export type RoundKey = "descrever" | "umaPalavra" | "mimica" | "barulho"
export const DEFAULT_ROUNDS: RoundKey[] = ["descrever", "mimica", "umaPalavra", "barulho"]

export type Phase =
  | "lobby"
  | "writing"
  | "teams"
  | "turnReady"
  | "turnActive"
  | "review"
  | "ended"

export type Team = 0 | 1
export type Lang = "pt" | "en"

export interface Settings {
  cardsPerPlayer: number
  secondsPerTurn: number
  lang: Lang
}

export const DEFAULT_SETTINGS: Settings = { cardsPerPlayer: 4, secondsPerTurn: 60, lang: "pt" }
export const LIMITS = {
  cardsPerPlayer: { min: 1, max: 10 },
  secondsPerTurn: { min: 20, max: 180 },
  minPlayers: 4,
  maxPlayers: 20,
  nameMax: 20,
  cardMax: 60,
  // A leftover shorter than this is not worth carrying into the next round.
  minCarryOverMs: 3000,
  // Tolerance for clock skew when the client reports the timer ran out.
  timeUpToleranceMs: 750,
}

export interface Player {
  id: string
  name: string
  avatar: string
  team: Team | null
  seq: number
}

export interface Card {
  id: string
  text: string
  authorId: string
}

export interface Turn {
  playerId: string
  team: Team
  durationMs: number
  startedAt: number | null
  endsAt: number | null
  /** hand[0] is the current card, hand[1] the parked (skipped) one. */
  hand: string[]
  /** Cards marked correct during this turn, not yet committed. */
  guessed: string[]
  /** Review decisions: cardId -> counts as correct. */
  review: Record<string, boolean>
  endReason: "time" | "bowlEmpty" | null
  remainingMs: number
  /** True when this turn continues a previous turn into a new round. */
  carriedOver: boolean
  /** Number of correct/skip/swap actions applied in this turn (lets the phone replay pending taps). */
  actions: number
  /** Every card shown on the phone during this turn. */
  shown?: string[]
}

export interface TurnLog {
  playerId: string
  team: Team
  round: RoundKey
  cardIds: string[]
}

export interface State {
  code: string
  version: number
  createdAt: number
  tvId: string
  hostId: string | null
  settings: Settings
  phase: Phase
  players: Player[]
  cards: Card[]
  rounds: RoundKey[]
  roundIndex: number
  bowl: string[]
  scores: [number, number]
  playerScores: Record<string, number>
  turn: Turn | null
  nextIndexByTeam: [number, number]
  log: TurnLog[]
  game: number
  /** Cards everyone saw in the previous turn: kept away from the top of the bowl for the next player. */
  recent?: string[]
}

/** How many cards at the top of the bowl must be ones nobody saw in the previous turn. */
export const FRESH_ON_TOP = 3

export type Action =
  | { type: "join"; name: string; avatar: string }
  | { type: "updateSettings"; settings: Partial<Settings> }
  | { type: "startWriting" }
  | { type: "submitCards"; texts: string[] }
  | { type: "startTeams" }
  | { type: "shuffleTeams" }
  | { type: "movePlayer"; playerId: string }
  | { type: "startGame" }
  | { type: "startTurn" }
  | { type: "correct" }
  | { type: "skip" }
  | { type: "swap" }
  | { type: "timeUp" }
  | { type: "toggleReview"; cardId: string }
  | { type: "confirmReview" }
  | { type: "skipMyTurn" }
  | { type: "hostSkipPlayer" }
  | { type: "hostPassTurn" }
  | { type: "playAgain" }
  | { type: "kick"; playerId: string }

export interface Ctx {
  now: number
  rng: () => number
  newId: () => string
}

export class GameError extends Error {
  code: string
  constructor(code: string, message?: string) {
    super(message ?? code)
    this.code = code
  }
}

const fail = (code: string): never => {
  throw new GameError(code)
}

// ---------- helpers ----------

/** Cryptographic randomness (Web Crypto, available in Deno and browsers) for shuffling the bowl. */
export function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(n)))
}

export function normalizeWord(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}

function teamMembers(s: State, team: Team): Player[] {
  return s.players.filter((p) => p.team === team).sort((a, b) => a.seq - b.seq)
}

function isHost(s: State, actor: string) {
  return actor === s.hostId || actor === s.tvId
}

function requireHost(s: State, actor: string) {
  if (!isHost(s, actor)) fail("not_host")
}

function requirePhase(s: State, ...phases: Phase[]) {
  if (!phases.includes(s.phase)) fail("wrong_phase")
}

function requireActive(s: State, actor: string) {
  if (!s.turn || s.turn.playerId !== actor) fail("not_your_turn")
}

/**
 * Takes the next card from the front of the bowl. The bowl is shuffled when the
 * turn starts, so the draw order is fixed for the turn: the active phone gets it
 * in advance and can show the next card instantly.
 */
function draw(s: State): string | null {
  const id = s.bowl.shift() ?? null
  if (id && s.turn) (s.turn.shown ??= []).push(id)
  return id
}

/**
 * Shuffles the bowl for a new turn like a real bowl, except that the cards seen in
 * the previous turn can't come out first: they go to random spots below the first
 * few fresh cards, so the next player doesn't inherit the last player's clues.
 */
function shuffleForTurn(s: State, rng: () => number) {
  const recent = new Set(s.recent ?? [])
  const fresh = shuffle(s.bowl.filter((id) => !recent.has(id)), rng)
  const seen = shuffle(s.bowl.filter((id) => recent.has(id)), rng)
  const protectedTop = Math.min(FRESH_ON_TOP, fresh.length)
  const out = fresh.slice()
  for (const id of seen) {
    const pos = protectedTop + Math.floor(rng() * (out.length - protectedTop + 1))
    out.splice(pos, 0, id)
  }
  s.bowl = out
}

/** Picks the next player of `team` and advances that team's rotation pointer. */
function nextPlayerOf(s: State, team: Team): Player {
  const members = teamMembers(s, team)
  if (members.length === 0) fail("empty_team")
  const idx = s.nextIndexByTeam[team] % members.length
  s.nextIndexByTeam[team] = idx + 1
  return members[idx]
}

function newTurn(player: Player, durationMs: number, carriedOver = false): Turn {
  return {
    playerId: player.id,
    team: player.team as Team,
    durationMs,
    startedAt: null,
    endsAt: null,
    hand: [],
    guessed: [],
    review: {},
    endReason: null,
    remainingMs: 0,
    carriedOver,
    actions: 0,
  }
}

function assignTeams(s: State, rng: () => number) {
  const shuffled = shuffle(s.players, rng)
  const half = Math.ceil(shuffled.length / 2)
  shuffled.forEach((p, i) => {
    p.team = i < half ? 0 : 1
    p.seq = i < half ? i : i - half
  })
  s.players = shuffled
}

function resequence(s: State) {
  for (const team of [0, 1] as Team[]) {
    teamMembers(s, team).forEach((p, i) => (p.seq = i))
  }
}

function endTurn(s: State, reason: "time" | "bowlEmpty", now: number, rng: () => number) {
  const t = s.turn!
  // Cards still in hand go back to the bowl.
  s.bowl = shuffle(s.bowl.concat(t.hand), rng)
  t.hand = []
  t.endReason = reason
  t.remainingMs = reason === "bowlEmpty" && t.endsAt ? Math.max(0, t.endsAt - now) : 0
  t.review = Object.fromEntries(t.guessed.map((id) => [id, true]))
  s.phase = "review"
}

// ---------- public API ----------

export function createRoom(
  code: string,
  tvId: string,
  settings: Partial<Settings>,
  ctx: Ctx
): State {
  return {
    code,
    version: 1,
    createdAt: ctx.now,
    tvId,
    hostId: null,
    settings: sanitizeSettings({ ...DEFAULT_SETTINGS, ...settings }),
    phase: "lobby",
    players: [],
    cards: [],
    rounds: DEFAULT_ROUNDS.slice(),
    roundIndex: 0,
    bowl: [],
    scores: [0, 0],
    playerScores: {},
    turn: null,
    nextIndexByTeam: [0, 0],
    log: [],
    game: 1,
  }
}

function sanitizeSettings(x: Settings): Settings {
  return {
    cardsPerPlayer: clamp(x.cardsPerPlayer, LIMITS.cardsPerPlayer.min, LIMITS.cardsPerPlayer.max),
    secondsPerTurn: clamp(x.secondsPerTurn, LIMITS.secondsPerTurn.min, LIMITS.secondsPerTurn.max),
    lang: x.lang === "en" ? "en" : "pt",
  }
}

export function generateRoomCode(rng: () => number): string {
  // No I/O (look like 1/0) to keep codes easy to read off a TV.
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ"
  let c = ""
  for (let i = 0; i < 4; i++) c += letters[Math.floor(rng() * letters.length)]
  return c
}

/** Applies an action and returns the new state. Throws GameError when it is not allowed. */
export function apply(prev: State, actor: string, action: Action, ctx: Ctx): State {
  const s: State = structuredClone(prev)
  const { now, rng } = ctx

  switch (action.type) {
    case "join": {
      const name = (action.name ?? "").trim().slice(0, LIMITS.nameMax)
      if (!name) fail("name_required")
      const existing = s.players.find((p) => p.id === actor)
      if (existing) {
        existing.name = name
        existing.avatar = action.avatar
        break
      }
      if (actor === s.tvId) fail("tv_cannot_join")
      if (s.phase !== "lobby") fail("game_started")
      if (s.players.length >= LIMITS.maxPlayers) fail("room_full")
      if (s.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) fail("name_taken")
      s.players.push({ id: actor, name, avatar: action.avatar, team: null, seq: s.players.length })
      if (!s.hostId) s.hostId = actor
      break
    }

    case "kick": {
      requireHost(s, actor)
      requirePhase(s, "lobby", "writing")
      s.players = s.players.filter((p) => p.id !== action.playerId)
      s.cards = s.cards.filter((c) => c.authorId !== action.playerId)
      if (s.hostId === action.playerId) s.hostId = s.players[0]?.id ?? null
      break
    }

    case "updateSettings": {
      requireHost(s, actor)
      requirePhase(s, "lobby")
      s.settings = sanitizeSettings({ ...s.settings, ...action.settings })
      break
    }

    case "startWriting": {
      requireHost(s, actor)
      requirePhase(s, "lobby")
      if (s.players.length < LIMITS.minPlayers) fail("not_enough_players")
      s.phase = "writing"
      break
    }

    case "submitCards": {
      requirePhase(s, "writing")
      if (!s.players.some((p) => p.id === actor)) fail("not_a_player")
      const texts = (action.texts ?? []).map((t) => String(t).trim().slice(0, LIMITS.cardMax))
      if (texts.length !== s.settings.cardsPerPlayer || texts.some((t) => !t)) fail("cards_incomplete")
      s.cards = s.cards.filter((c) => c.authorId !== actor)
      for (const text of texts) s.cards.push({ id: ctx.newId(), text, authorId: actor })
      break
    }

    case "startTeams": {
      requireHost(s, actor)
      requirePhase(s, "writing")
      const missing = s.players.filter(
        (p) => s.cards.filter((c) => c.authorId === p.id).length !== s.settings.cardsPerPlayer
      )
      if (missing.length) fail("waiting_for_cards")
      assignTeams(s, rng)
      s.phase = "teams"
      break
    }

    case "shuffleTeams": {
      requireHost(s, actor)
      requirePhase(s, "teams")
      assignTeams(s, rng)
      break
    }

    case "movePlayer": {
      requireHost(s, actor)
      requirePhase(s, "teams")
      const p = s.players.find((x) => x.id === action.playerId)
      if (!p) fail("player_not_found")
      p!.team = p!.team === 0 ? 1 : 0
      p!.seq = 9999
      resequence(s)
      break
    }

    case "startGame": {
      requireHost(s, actor)
      requirePhase(s, "teams")
      if (teamMembers(s, 0).length < 2 || teamMembers(s, 1).length < 2) fail("teams_too_small")
      s.roundIndex = 0
      s.bowl = shuffle(s.cards.map((c) => c.id), rng)
      s.scores = [0, 0]
      s.playerScores = Object.fromEntries(s.players.map((p) => [p.id, 0]))
      s.nextIndexByTeam = [0, 0]
      s.log = []
      const first = nextPlayerOf(s, 0)
      s.turn = newTurn(first, s.settings.secondsPerTurn * 1000)
      s.phase = "turnReady"
      break
    }

    case "startTurn": {
      requirePhase(s, "turnReady")
      requireActive(s, actor)
      const t = s.turn!
      t.startedAt = now
      t.endsAt = now + t.durationMs
      shuffleForTurn(s, rng)
      const first = draw(s)
      if (first) t.hand = [first]
      s.phase = "turnActive"
      break
    }

    case "correct": {
      requirePhase(s, "turnActive")
      requireActive(s, actor)
      const t = s.turn!
      if (t.endsAt !== null && now > t.endsAt + LIMITS.timeUpToleranceMs) {
        endTurn(s, "time", now, rng)
        break
      }
      const current = t.hand.shift()
      if (!current) fail("no_card")
      t.guessed.push(current!)
      t.actions = (t.actions ?? 0) + 1
      // A parked card (if any) becomes the current one and the skip is available again.
      if (t.hand.length === 0) {
        const next = draw(s)
        if (next) t.hand.push(next)
      }
      if (t.hand.length === 0) endTurn(s, "bowlEmpty", now, rng)
      break
    }

    case "skip": {
      requirePhase(s, "turnActive")
      requireActive(s, actor)
      const t = s.turn!
      if (t.endsAt !== null && now > t.endsAt + LIMITS.timeUpToleranceMs) {
        endTurn(s, "time", now, rng)
        break
      }
      if (t.hand.length !== 1) fail("skip_used")
      const next = draw(s)
      if (!next) fail("bowl_empty")
      t.hand = [next!, t.hand[0]]
      t.actions = (t.actions ?? 0) + 1
      break
    }

    case "swap": {
      requirePhase(s, "turnActive")
      requireActive(s, actor)
      const t = s.turn!
      if (t.hand.length !== 2) fail("nothing_to_swap")
      t.hand = [t.hand[1], t.hand[0]]
      t.actions = (t.actions ?? 0) + 1
      break
    }

    case "timeUp": {
      if (s.phase !== "turnActive") break // idempotent: TV and phone both report it
      const t = s.turn!
      if (t.endsAt === null || now < t.endsAt - LIMITS.timeUpToleranceMs) fail("too_early")
      endTurn(s, "time", now, rng)
      break
    }

    case "toggleReview": {
      requirePhase(s, "review")
      requireActive(s, actor)
      const t = s.turn!
      if (!(action.cardId in t.review)) fail("card_not_in_turn")
      t.review[action.cardId] = !t.review[action.cardId]
      break
    }

    case "confirmReview": {
      requirePhase(s, "review")
      if (!isHost(s, actor)) requireActive(s, actor)
      const t = s.turn!
      const ok = t.guessed.filter((id) => t.review[id])
      const missed = t.guessed.filter((id) => !t.review[id])
      s.bowl = shuffle(s.bowl.concat(missed), rng)
      s.scores[t.team] += ok.length
      s.playerScores[t.playerId] = (s.playerScores[t.playerId] ?? 0) + ok.length
      s.log.push({ playerId: t.playerId, team: t.team, round: s.rounds[s.roundIndex], cardIds: ok })

      // Everything shown this turn counts as "seen" for the next player's draw.
      s.recent = t.shown ?? t.guessed.concat(t.hand)
      const roundDone = s.bowl.length === 0
      if (roundDone) {
        if (s.roundIndex >= s.rounds.length - 1) {
          s.turn = null
          s.phase = "ended"
          break
        }
        s.roundIndex += 1
        s.bowl = shuffle(s.cards.map((c) => c.id), rng)
        if (t.endReason === "bowlEmpty" && t.remainingMs >= LIMITS.minCarryOverMs) {
          // Same player keeps going in the next round with the time left over.
          const player = s.players.find((p) => p.id === t.playerId)!
          s.turn = newTurn(player, t.remainingMs, true)
          s.phase = "turnReady"
          break
        }
      }
      const nextTeam: Team = t.team === 0 ? 1 : 0
      s.turn = newTurn(nextPlayerOf(s, nextTeam), s.settings.secondsPerTurn * 1000)
      s.phase = "turnReady"
      break
    }

    case "skipMyTurn":
    case "hostSkipPlayer": {
      requirePhase(s, "turnReady")
      if (action.type === "skipMyTurn") requireActive(s, actor)
      else requireHost(s, actor)
      const t = s.turn!
      s.turn = newTurn(nextPlayerOf(s, t.team), s.settings.secondsPerTurn * 1000)
      break
    }

    case "hostPassTurn": {
      requireHost(s, actor)
      requirePhase(s, "turnReady")
      const t = s.turn!
      const nextTeam: Team = t.team === 0 ? 1 : 0
      s.turn = newTurn(nextPlayerOf(s, nextTeam), s.settings.secondsPerTurn * 1000)
      break
    }

    case "playAgain": {
      requireHost(s, actor)
      requirePhase(s, "ended")
      s.cards = []
      s.bowl = []
      s.turn = null
      s.roundIndex = 0
      s.scores = [0, 0]
      s.playerScores = {}
      s.log = []
      s.game += 1
      s.phase = "writing"
      break
    }

    default:
      fail("unknown_action")
  }

  s.version = prev.version + 1
  return s
}

// ---------- views (what each screen is allowed to see) ----------

export interface PublicView {
  code: string
  version: number
  hostId: string | null
  settings: Settings
  phase: Phase
  players: Player[]
  submitted: string[]
  rounds: RoundKey[]
  roundIndex: number
  bowlCount: number
  totalCards: number
  scores: [number, number]
  playerScores: Record<string, number>
  turn: null | {
    playerId: string
    team: Team
    durationMs: number
    startedAt: number | null
    endsAt: number | null
    guessedCount: number
    skipInUse: boolean
    endReason: Turn["endReason"]
    remainingMs: number
    carriedOver: boolean
    /** Revealed to everyone once the turn is over. */
    review: { id: string; text: string; ok: boolean }[] | null
  }
  /** All words, revealed at the end of the game. */
  allWords: { text: string; authorId: string }[] | null
  game: number
}

export interface PrivateView {
  playerId: string
  version: number
  myCards: string[]
  hand: { id: string; text: string }[]
  /** Active player only: the rest of the bowl in draw order, so the next card shows instantly. */
  upcoming: { id: string; text: string }[]
  /** Active player only: how many correct/skip/swap actions the server has applied this turn. */
  actions: number
}

export function publicView(s: State): PublicView {
  const text = (id: string) => s.cards.find((c) => c.id === id)?.text ?? ""
  const t = s.turn
  return {
    code: s.code,
    version: s.version,
    hostId: s.hostId,
    settings: s.settings,
    phase: s.phase,
    players: s.players,
    submitted: s.players
      .filter((p) => s.cards.filter((c) => c.authorId === p.id).length === s.settings.cardsPerPlayer)
      .map((p) => p.id),
    rounds: s.rounds,
    roundIndex: s.roundIndex,
    bowlCount: s.bowl.length,
    totalCards: s.cards.length,
    scores: s.scores,
    playerScores: s.playerScores,
    turn: t && {
      playerId: t.playerId,
      team: t.team,
      durationMs: t.durationMs,
      startedAt: t.startedAt,
      endsAt: t.endsAt,
      guessedCount: t.guessed.length,
      skipInUse: t.hand.length === 2,
      endReason: t.endReason,
      remainingMs: t.remainingMs,
      carriedOver: t.carriedOver,
      review:
        s.phase === "review"
          ? t.guessed.map((id) => ({ id, text: text(id), ok: !!t.review[id] }))
          : null,
    },
    allWords: s.phase === "ended" ? s.cards.map((c) => ({ text: c.text, authorId: c.authorId })) : null,
    game: s.game,
  }
}

export function privateView(s: State, playerId: string): PrivateView {
  const text = (id: string) => s.cards.find((c) => c.id === id)?.text ?? ""
  const mine = s.turn && s.turn.playerId === playerId && s.phase === "turnActive"
  const card = (id: string) => ({ id, text: text(id) })
  return {
    playerId,
    version: s.version,
    myCards: s.cards.filter((c) => c.authorId === playerId).map((c) => c.text),
    hand: mine ? s.turn!.hand.map(card) : [],
    upcoming: mine ? s.bowl.map(card) : [],
    actions: mine ? (s.turn!.actions ?? 0) : 0,
  }
}

// ---------- optimistic play on the active phone ----------

export type HandAction = "correct" | "skip" | "swap"

export interface LocalHand {
  hand: { id: string; text: string }[]
  upcoming: { id: string; text: string }[]
  guessed: number
}

/** Mirrors the server's correct/skip/swap rules so the phone can update before the server answers. */
export function applyHand(h: LocalHand, a: HandAction): LocalHand | null {
  const hand = h.hand.slice()
  const upcoming = h.upcoming.slice()
  if (a === "correct") {
    if (!hand.length) return null
    hand.shift()
    if (!hand.length && upcoming.length) hand.push(upcoming.shift()!)
    return { hand, upcoming, guessed: h.guessed + 1 }
  }
  if (a === "skip") {
    if (hand.length !== 1 || !upcoming.length) return null
    return { hand: [upcoming.shift()!, hand[0]], upcoming, guessed: h.guessed }
  }
  if (hand.length !== 2) return null
  return { hand: [hand[1], hand[0]], upcoming, guessed: h.guessed }
}
