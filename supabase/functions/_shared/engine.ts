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
  | "steal"
  | "review"
  | "voting"
  | "tiebreak"
  | "ended"

export type Team = 0 | 1
export type Lang = "pt" | "en"

export type Mode = "classic" | "letter" | "category"

/** Game extras ("Adicionais de jogo"): on/off rules that work with any mode. */
export interface Extras {
  /** Roubo: when time runs out on a papelito, the other team has 5 s to guess it and steal the point. */
  steal: boolean
  /** Papelito dourado: one secret papelito per round is worth GOLDEN_POINTS. */
  golden: boolean
  /** Maldição: once per round a purple papelito stops the clock and gives whoever drew it a forfeit. */
  curse: boolean
}

/** What plays when time runs out ("beep" is the original). To add one: here, app/src/ui/endSounds.ts and i18n. */
export const END_SOUNDS = ["beep", "horn", "whistle", "marimba", "bell"] as const
export type EndSound = (typeof END_SOUNDS)[number]

export interface Settings {
  cardsPerPlayer: number
  secondsPerTurn: number
  lang: Lang
  /** "letter": every papelito must start with `letter`. "category": every papelito is about one theme. */
  mode: Mode
  /** A–Z, or null. Send "?" to have the server draw one at random. */
  letter: string | null
  extras: Extras
  /** Sound of the end of the time. Rooms created before it existed have none: "beep". */
  sound?: EndSound
}

export const NO_EXTRAS: Extras = { steal: false, golden: false, curse: false }
export const DEFAULT_SETTINGS: Settings = { cardsPerPlayer: 4, secondsPerTurn: 60, lang: "pt", mode: "classic", letter: null, extras: NO_EXTRAS, sound: "beep" }

/** Extras of a room (rooms created before extras existed have none). */
export function extrasOf(s: { settings: Settings }): Extras {
  return { ...NO_EXTRAS, ...(s.settings.extras ?? {}) }
}

/**
 * Maldição: the forfeits. `rounds` says where each one can be done (no singing in the mime round),
 * and none of them stops the player from playing. To add one: a new key, its texts and its rounds.
 */
export const CURSES: { key: string; pt: string; en: string; rounds: RoundKey[] }[] = [
  { key: "oneFoot", pt: "Num pé só", en: "Standing on one foot", rounds: ["descrever", "mimica", "umaPalavra", "barulho"] },
  { key: "slowMotion", pt: "Em câmera lenta", en: "In slow motion", rounds: ["descrever", "mimica", "umaPalavra", "barulho"] },
  { key: "squat", pt: "Agachado", en: "Squatting", rounds: ["descrever", "mimica", "umaPalavra", "barulho"] },
  { key: "back", pt: "De costas pro seu time", en: "With your back to your team", rounds: ["descrever", "umaPalavra", "barulho"] },
  { key: "nose", pt: "Tampando o nariz", en: "Holding your nose", rounds: ["descrever", "umaPalavra", "barulho"] },
  { key: "whisper", pt: "Cochichando", en: "Whispering", rounds: ["descrever", "umaPalavra", "barulho"] },
  { key: "opera", pt: "Cantando ópera", en: "Singing opera", rounds: ["descrever", "umaPalavra"] },
  { key: "robot", pt: "Com voz de robô", en: "In a robot voice", rounds: ["descrever", "umaPalavra"] },
  { key: "baby", pt: "Com voz de bebê", en: "In a baby voice", rounds: ["descrever", "umaPalavra"] },
  { key: "tongue", pt: "Com a língua pra fora", en: "With your tongue out", rounds: ["descrever", "umaPalavra"] },
  { key: "singing", pt: "Cantando", en: "Singing", rounds: ["descrever", "umaPalavra"] },
  { key: "portugal", pt: "Com sotaque de Portugal", en: "In a British accent", rounds: ["descrever", "umaPalavra"] },
  { key: "commentator", pt: "Como narrador de futebol", en: "Like a football commentator", rounds: ["descrever"] },
  { key: "soap", pt: "Com drama de novela", en: "Like a soap opera", rounds: ["descrever"] },
  { key: "secret", pt: "Como se fosse fofoca", en: "Like it's gossip", rounds: ["descrever"] },
  { key: "oneHand", pt: "Com uma mão só", en: "With only one hand", rounds: ["mimica"] },
  { key: "sitting", pt: "Sentado no chão", en: "Sitting on the floor", rounds: ["mimica"] },
  { key: "dancing", pt: "Dançando sem parar", en: "Dancing non-stop", rounds: ["mimica"] },
  { key: "serious", pt: "Sem sorrir", en: "Without smiling", rounds: ["mimica", "barulho"] },
  { key: "mouthShut", pt: "De boca fechada", en: "With your mouth shut", rounds: ["barulho"] },
]
/** Maldição: with less than this on the clock, the cursed papelito waits for another turn. */
export const CURSE_MIN_MS = 3000

/** Roubo: how long the other team has to guess. */
export const STEAL_MS = 5000
/** Papelito dourado: what the golden papelito is worth. */
export const GOLDEN_POINTS = 3

// ---------- category mode ----------
// In the lobby anyone may send one category idea (or tap a ready-made one). When writing starts the
// server draws one of the ideas; if nobody sent any, it draws a ready-made category.

export interface CategoryPick {
  /** What the player typed (empty for a ready-made category). */
  text: string
  /** Ready-made category key (see PRESET_CATEGORIES), or null for a player's own idea. */
  key: string | null
}

/** Ready-made categories: the themes of the "Me dá uma ideia" list. */
export const PRESET_CATEGORIES: { key: string; pt: string; en: string }[] = [
  { key: "people", pt: "Pessoas famosas", en: "Famous people" },
  { key: "characters", pt: "Personagens", en: "Characters" },
  { key: "movies", pt: "Filmes e cultura pop", en: "Movies and pop culture" },
  { key: "objects", pt: "Objetos", en: "Objects" },
  { key: "animals", pt: "Bichos", en: "Animals" },
  { key: "jobs", pt: "Profissões", en: "Jobs" },
  { key: "actions", pt: "Ações e situações", en: "Actions and situations" },
  { key: "places", pt: "Lugares", en: "Places" },
  { key: "food", pt: "Comida e bebida", en: "Food and drink" },
  { key: "sports", pt: "Esportes e brincadeiras", en: "Sports and games" },
]

/** The name of a category in the room's language. */
export function categoryLabel(c: CategoryPick | null | undefined, lang: Lang): string {
  if (!c) return ""
  if (c.key) {
    const p = PRESET_CATEGORIES.find((x) => x.key === c.key)
    if (p) return p[lang]
  }
  return c.text
}
/** Letters the random draw uses: common starting letters in pt and en (no K, Q, W, X, Y, Z). */
export const RANDOM_LETTERS = "ABCDEFGHIJLMNOPRSTUV"

/** First letter of a papelito, uppercased and without accent ("Ébano" → "E"). Skips quotes/symbols. */
export function firstLetter(text: string): string {
  const m = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().match(/[A-Z]/)
  return m ? m[0] : ""
}
export const LIMITS = {
  cardsPerPlayer: { min: 1, max: 10 },
  secondsPerTurn: { min: 20, max: 180 },
  minPlayers: 4,
  maxPlayers: 20,
  nameMax: 20,
  cardMax: 60,
  categoryMax: 40,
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
  /** Roubo: the papelito that was open when time ran out, and whether the other team guessed it. */
  steal?: { cardId: string; endsAt: number; stolen: boolean | null } | null
  /** Maldição: this turn's forfeit. While `open` the clock is stopped at `leftMs`. */
  curse?: { key: string; open: boolean; leftMs: number } | null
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
  /** Points scored (more than cardIds.length when the golden papelito was among them). */
  points?: number
  /** Roubo: a papelito stolen by `team` (not a turn of anyone on that team). */
  steal?: boolean
}

/** Points of a log entry. */
const logPoints = (l: TurnLog) => l.points ?? l.cardIds.length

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
  /** Tie-break in progress (phase "tiebreak"). */
  tiebreak?: Tiebreak | null
  /** Team that won the tie-break, when the game ended in a tie. */
  tiebreakWinner?: Team | null
  /** Finished tie-break attempts, revealed to everyone. */
  tiebreakHistory?: TiebreakResult[]
  /** Best-papelito vote (phase "voting"). */
  voting?: Voting | null
  /** Result of the vote, once it's closed. */
  voteResult?: VoteResult | null
  /** Category mode: ideas sent in the lobby (playerId -> idea). */
  categoryIdeas?: Record<string, CategoryPick>
  /** Category mode: the category drawn for this game. */
  category?: CategoryPick | null
  /** Papelito dourado: this round's golden papelito (secret). */
  golden?: string | null
  /** Maldição: the papelito the purple one comes out before (secret), and whether this round's already came out. */
  curse?: { cardId: string | null; used: boolean } | null
  /** Maldição: forfeits already seen in this game, so they don't repeat. */
  cursesSeen?: string[]
}

// ---------- best-papelito vote ----------
// After round 4 everyone votes for their 3 favourite papelitos of the OTHER team: 1st, 2nd, 3rd.
// A 1st pick is worth 3, a 2nd 2 and a 3rd 1. A papelito's score is its vote points divided by
// how many people could vote for it (the size of the other team), so a bigger team doesn't
// tip the result. The top 3 scores (ties share the place) give 3 / 2 / 1 points to their
// author's team. Only then is the game checked for a tie.

export const VOTE_MS = 60_000
export const VOTE_PICKS = 3
const PLACE_BONUS = [3, 2, 1]

export interface Voting {
  endsAt: number
  /** playerId -> picked card ids, best first. */
  votes: Record<string, string[]>
}

export interface BestPapelito {
  place: 1 | 2 | 3
  cardId: string
  text: string
  authorId: string
  team: Team | null
  /** Vote points it received (3 per 1st pick, 2 per 2nd, 1 per 3rd). */
  votes: number
  /** Average: vote points ÷ people on the other team (rounded to 2 decimals). Decides the podium. */
  score: number
  /** Points it gave its author's team. */
  bonus: number
}

export interface VoteResult {
  podium: BestPapelito[]
  /** Points each team got from the vote. */
  points: [number, number]
}

type VoteInput = { cards: Card[]; players: Pick<Player, "id" | "team">[] }

/** The papelitos a player may vote for: those written by the other team. */
export function votableFor(s: VoteInput, playerId: string): Card[] {
  const team = s.players.find((p) => p.id === playerId)?.team ?? null
  const teamOfAuthor = (id: string) => s.players.find((p) => p.id === id)?.team ?? null
  return s.cards.filter((c) => {
    if (c.authorId === playerId) return false
    const t = teamOfAuthor(c.authorId)
    return team === null || t === null || t !== team
  })
}

/** How many picks a player has to make: 3, or fewer if the other team has fewer papelitos. */
export function votePicksFor(s: VoteInput, playerId: string) {
  return Math.min(VOTE_PICKS, votableFor(s, playerId).length)
}

function closeVoting(s: State, rng: () => number) {
  const tally: Record<string, number> = {}
  for (const picks of Object.values(s.voting?.votes ?? {})) {
    picks.forEach((id, i) => { tally[id] = (tally[id] ?? 0) + (VOTE_PICKS - i) })
  }
  const size = (t: Team) => s.players.filter((p) => p.team === t).length
  // Score in hundredths, as an integer, so equal averages compare equal.
  const score: Record<string, number> = {}
  for (const c of s.cards) {
    const v = tally[c.id] ?? 0
    if (v <= 0) continue
    const team = s.players.find((p) => p.id === c.authorId)?.team ?? null
    const voters = team === null ? s.players.length - 1 : size(team === 0 ? 1 : 0)
    score[c.id] = Math.round((v / Math.max(1, voters)) * 100)
  }
  const groups = [...new Set(Object.values(score))].sort((a, b) => b - a).slice(0, 3)
  const podium: BestPapelito[] = []
  const points: [number, number] = [0, 0]
  groups.forEach((v, g) => {
    for (const c of s.cards) {
      if (score[c.id] !== v) continue
      const team = s.players.find((p) => p.id === c.authorId)?.team ?? null
      const bonus = PLACE_BONUS[g]
      if (team !== null) points[team] += bonus
      podium.push({ place: (g + 1) as 1 | 2 | 3, cardId: c.id, text: c.text, authorId: c.authorId, team, votes: tally[c.id], score: v / 100, bonus })
    }
  })
  s.voteResult = { podium, points }
  s.scores = [s.scores[0] + points[0], s.scores[1] + points[1]]
  s.voting = null
  if (s.scores[0] === s.scores[1]) {
    s.phase = "tiebreak"
    s.tiebreak = newTiebreak(1, rng)
  } else {
    s.phase = "ended"
  }
}

// ---------- tie-break ----------
// Each team picks a mimer and a writer. Each writer secretly writes one papelito;
// the two are shuffled and dealt to the two mimers (nobody knows who gets which).
// Teams play one after the other; the fastest team to guess its word wins.

export const TIEBREAK_MS = 60_000
/** How long after "Got it!" the mimer can still undo an accidental tap. */
export const TIEBREAK_UNDO_MS = 10_000

export interface TiebreakRun {
  startedAt: number | null
  endsAt: number | null
  stoppedAt: number | null
  elapsedMs: number | null
  failed: boolean
}

export interface Tiebreak {
  attempt: number
  stage: "pick" | "write" | "play"
  mimer: [string | null, string | null]
  writer: [string | null, string | null]
  /** written[t] = papelito written by team t's writer. */
  written: [string | null, string | null]
  /** assign[t] = which team's papelito team t's mimer acts out. */
  assign: [Team, Team] | null
  /** Which team plays first. */
  order: [Team, Team]
  /** 0 or 1: index into order of the team playing; 2: both have played. */
  current: 0 | 1 | 2
  runs: [TiebreakRun, TiebreakRun]
}

export interface TiebreakResult {
  attempt: number
  runs: { team: Team; text: string; elapsedMs: number; failed: boolean }[]
  winner: Team | null
}

/**
 * When a turn starts the phone plays the bowl's intro ("Ok, ready? 3, 2, 1", throws the papelito,
 * it opens, "GO!"). The clock only starts once the word is on screen: startedAt is this far ahead,
 * and taps before it are refused.
 */
export const TURN_INTRO_MS = 5100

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
  /** Maldição: the player read the forfeit; the clock runs again. */
  | { type: "curseGo" }
  | { type: "toggleReview"; cardId: string }
  | { type: "confirmReview" }
  | { type: "skipMyTurn" }
  | { type: "hostSkipPlayer" }
  | { type: "hostPassTurn" }
  | { type: "playAgain" }
  | { type: "tbClaim"; role: "mimer" | "writer" | null }
  | { type: "tbRandomRoles" }
  | { type: "tbWrite"; text: string }
  | { type: "tbStart" }
  | { type: "tbGot" }
  | { type: "tbUndo" }
  | { type: "tbTimeUp" }
  | { type: "tbResult" }
  | { type: "kick"; playerId: string }
  /** A player leaves the room from the lobby (back to the main menu). */
  | { type: "leave" }
  | { type: "vote"; picks: string[] }
  | { type: "unvote" }
  | { type: "closeVoting" }
  | { type: "voteTimeUp" }
  /** Category mode, lobby: send (or change) my category idea; text "" and no key removes it. */
  | { type: "categoryIdea"; text?: string; key?: string | null }
  /** Category mode: the host draws another category (writing phase, before anyone sent papelitos). */
  | { type: "redrawCategory" }
  /** Roubo: the player whose time ran out says whether the other team guessed the papelito. */
  | { type: "stealResult"; stolen: boolean }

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
  // Roubo: the papelito that was open when time ran out stays out of the bowl until the
  // other team has had its chance to guess it.
  const steal = reason === "time" && extrasOf(s).steal && t.hand.length > 0 ? t.hand[0] : null
  // Cards still in hand go back to the bowl.
  s.bowl = shuffle(s.bowl.concat(t.hand.filter((id) => id !== steal)), rng)
  t.hand = []
  t.endReason = reason
  t.remainingMs = reason === "bowlEmpty" && t.endsAt ? Math.max(0, t.endsAt - now) : 0
  t.review = Object.fromEntries(t.guessed.map((id) => [id, true]))
  t.steal = steal ? { cardId: steal, endsAt: now + STEAL_MS, stolen: null } : null
  s.phase = steal ? "steal" : "review"
}

/** Points a papelito is worth right now (the golden one is worth more). */
function cardPoints(s: State, id: string) {
  return extrasOf(s).golden && s.golden === id ? GOLDEN_POINTS : 1
}

/** Papelito dourado: draws this round's golden papelito. */
function drawGolden(s: State, rng: () => number) {
  s.golden = extrasOf(s).golden && s.cards.length ? s.cards[Math.floor(rng() * s.cards.length)].id : null
}

/** Maldição: a new round puts a new purple papelito in the bowl. */
function newCurse(s: State) {
  s.curse = extrasOf(s).curse ? { cardId: null, used: false } : null
}

/**
 * Maldição: hides the purple papelito in the shuffled bowl at the start of a turn. Never first (the
 * bowl's intro is on) nor right after the golden one (the golden party would be cut short).
 */
function hideCurse(s: State, rng: () => number) {
  if (!s.curse || s.curse.used) return
  const spots = s.bowl.filter((_, i) => i > 0 && !(extrasOf(s).golden && s.bowl[i - 1] === s.golden))
  s.curse.cardId = spots.length ? spots[Math.floor(rng() * spots.length)] : null
}

/** Maldição: if `id` was just drawn from under the purple papelito, stops the clock and draws a forfeit. */
function openCurse(s: State, id: string | null, now: number, rng: () => number) {
  const t = s.turn!
  if (!id || !s.curse || s.curse.used || s.curse.cardId !== id || t.endsAt === null || t.endsAt - now < CURSE_MIN_MS) return
  const round = s.rounds[s.roundIndex]
  const all = CURSES.filter((c) => c.rounds.includes(round))
  const fresh = all.filter((c) => !(s.cursesSeen ?? []).includes(c.key))
  const pool = fresh.length ? fresh : all
  const key = pool[Math.floor(rng() * pool.length)].key
  s.curse.used = true
  s.cursesSeen = [...(s.cursesSeen ?? []), key]
  t.curse = { key, open: true, leftMs: t.endsAt - now }
  t.endsAt = null
}

/** Category mode: draws one of the players' ideas, or a ready-made category if there are none. */
function drawCategory(s: State, rng: () => number) {
  const lang = s.settings.lang
  const current = categoryLabel(s.category, lang)
  const seen = new Set<string>()
  const ideas = Object.values(s.categoryIdeas ?? {}).filter((c) => {
    const k = normalizeWord(categoryLabel(c, lang))
    if (!k || seen.has(k)) return false
    seen.add(k)
    return true
  })
  const others = ideas.filter((c) => categoryLabel(c, lang) !== current)
  const pool: CategoryPick[] = others.length
    ? others
    : PRESET_CATEGORIES.filter((p) => p[lang] !== current).map((p) => ({ text: "", key: p.key }))
  s.category = pool[Math.floor(rng() * pool.length)]
}

const emptyRun = (): TiebreakRun => ({ startedAt: null, endsAt: null, stoppedAt: null, elapsedMs: null, failed: false })

export function newTiebreak(attempt: number, rng: () => number): Tiebreak {
  const first: Team = rng() < 0.5 ? 0 : 1
  return {
    attempt,
    stage: "pick",
    mimer: [null, null],
    writer: [null, null],
    written: [null, null],
    assign: null,
    order: [first, first === 0 ? 1 : 0],
    current: 0,
    runs: [emptyRun(), emptyRun()],
  }
}

function teamOf(s: State, actor: string): Team {
  const p = s.players.find((x) => x.id === actor)
  if (!p || p.team === null) fail("not_a_player")
  return p!.team as Team
}

function tbRolesComplete(tb: Tiebreak) {
  return tb.mimer.every(Boolean) && tb.writer.every(Boolean)
}

function tbDeal(s: State, tb: Tiebreak, rng: () => number) {
  // With only 2 people a team has no one left to guess if it gets its own writer's
  // word, so small teams always swap words; otherwise it's a coin flip.
  const small = teamMembers(s, 0).length < 3 || teamMembers(s, 1).length < 3
  const swap = small || rng() < 0.5
  tb.assign = swap ? [1, 0] : [0, 1]
  tb.stage = "play"
  tb.current = 0
}

function tbCurrentTeam(tb: Tiebreak): Team | null {
  return tb.current === 2 ? null : tb.order[tb.current]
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
    settings: sanitizeSettings({ ...DEFAULT_SETTINGS, ...settings }, ctx.rng),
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

function sanitizeSettings(x: Settings, rng: () => number): Settings {
  const mode: Mode = x.mode === "letter" || x.mode === "category" ? x.mode : "classic"
  let letter: string | null = null
  if (mode === "letter") {
    const l = String(x.letter ?? "?").toUpperCase()
    letter = /^[A-Z]$/.test(l) ? l : RANDOM_LETTERS[Math.floor(rng() * RANDOM_LETTERS.length)]
  }
  return {
    cardsPerPlayer: clamp(x.cardsPerPlayer, LIMITS.cardsPerPlayer.min, LIMITS.cardsPerPlayer.max),
    secondsPerTurn: clamp(x.secondsPerTurn, LIMITS.secondsPerTurn.min, LIMITS.secondsPerTurn.max),
    lang: x.lang === "en" ? "en" : "pt",
    mode,
    letter,
    extras: { steal: !!x.extras?.steal, golden: !!x.extras?.golden, curse: !!x.extras?.curse },
    sound: END_SOUNDS.find((k) => k === x.sound) ?? "beep",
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
      // Each character only once per room: whoever joins with it first keeps it.
      if (s.players.some((p) => p.id !== actor && p.avatar === action.avatar)) fail("avatar_taken")
      const existing = s.players.find((p) => p.id === actor)
      if (existing) {
        if (s.players.some((p) => p.id !== actor && p.name.toLowerCase() === name.toLowerCase())) fail("name_taken")
        existing.name = name
        existing.avatar = action.avatar
        break
      }
      // The device that created the room (the TV) may also join as a player: e.g. testing on one phone,
      // or a laptop used as the TV in one tab and to play in another. Same browser = same identity.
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
      if (s.categoryIdeas) delete s.categoryIdeas[action.playerId]
      if (s.hostId === action.playerId) s.hostId = s.players[0]?.id ?? null
      // Too few people left to play: back to the lobby, where someone else can join (papelitos are kept).
      if (s.phase === "writing" && s.players.length < LIMITS.minPlayers) s.phase = "lobby"
      break
    }

    case "leave": {
      requirePhase(s, "lobby")
      if (!s.players.some((p) => p.id === actor)) break
      s.players = s.players.filter((p) => p.id !== actor)
      s.cards = s.cards.filter((c) => c.authorId !== actor)
      if (s.categoryIdeas) delete s.categoryIdeas[actor]
      if (s.hostId === actor) s.hostId = s.players[0]?.id ?? null
      break
    }

    case "updateSettings": {
      requireHost(s, actor)
      requirePhase(s, "lobby")
      const before = s.settings
      s.settings = sanitizeSettings({ ...s.settings, ...action.settings }, rng)
      // Papelitos already written (back in the lobby after a removal) may not fit the new rules.
      if (before.cardsPerPlayer !== s.settings.cardsPerPlayer || before.mode !== s.settings.mode || before.letter !== s.settings.letter) s.cards = []
      break
    }

    case "startWriting": {
      requireHost(s, actor)
      requirePhase(s, "lobby")
      if (s.players.length < LIMITS.minPlayers) fail("not_enough_players")
      s.category = null
      if (s.settings.mode === "category") drawCategory(s, rng)
      s.phase = "writing"
      break
    }

    case "categoryIdea": {
      requirePhase(s, "lobby")
      if (!s.players.some((p) => p.id === actor)) fail("not_a_player")
      if (s.settings.mode !== "category") fail("wrong_phase")
      const ideas = (s.categoryIdeas ??= {})
      const key = action.key && PRESET_CATEGORIES.some((p) => p.key === action.key) ? action.key : null
      const text = String(action.text ?? "").trim().slice(0, LIMITS.categoryMax)
      if (key) ideas[actor] = { text: "", key }
      else if (text) ideas[actor] = { text, key: null }
      else delete ideas[actor]
      break
    }

    case "redrawCategory": {
      requireHost(s, actor)
      requirePhase(s, "writing")
      if (s.settings.mode !== "category") fail("wrong_phase")
      if (s.cards.length) fail("cards_already_sent")
      drawCategory(s, rng)
      break
    }

    case "submitCards": {
      requirePhase(s, "writing")
      if (!s.players.some((p) => p.id === actor)) fail("not_a_player")
      const texts = (action.texts ?? []).map((t) => String(t).trim().slice(0, LIMITS.cardMax))
      if (texts.length !== s.settings.cardsPerPlayer || texts.some((t) => !t)) fail("cards_incomplete")
      if (s.settings.mode === "letter" && s.settings.letter && texts.some((t) => firstLetter(t) !== s.settings.letter)) fail("wrong_letter")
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
      drawGolden(s, rng)
      s.cursesSeen = []
      newCurse(s)
      const first = nextPlayerOf(s, 0)
      s.turn = newTurn(first, s.settings.secondsPerTurn * 1000)
      s.phase = "turnReady"
      break
    }

    case "startTurn": {
      requirePhase(s, "turnReady")
      requireActive(s, actor)
      const t = s.turn!
      t.startedAt = now + TURN_INTRO_MS
      t.endsAt = t.startedAt + t.durationMs
      shuffleForTurn(s, rng)
      hideCurse(s, rng)
      const first = draw(s)
      if (first) t.hand = [first]
      s.phase = "turnActive"
      break
    }

    case "correct": {
      requirePhase(s, "turnActive")
      requireActive(s, actor)
      const t = s.turn!
      if (t.curse?.open) fail("curse_open")
      if (t.startedAt !== null && now < t.startedAt - LIMITS.timeUpToleranceMs) fail("too_early")
      if (t.endsAt !== null && now > t.endsAt + LIMITS.timeUpToleranceMs) {
        endTurn(s, "time", now, rng)
        break
      }
      const current = t.hand.shift()
      if (!current) fail("no_card")
      t.guessed.push(current!)
      t.actions = (t.actions ?? 0) + 1
      // The next card always comes from the bowl. A parked (skipped) card stays parked behind it,
      // so the player doesn't get the card they just skipped straight back. Only when the bowl is
      // empty does the parked card become the current one.
      if (t.hand.length === 1) {
        const next = draw(s)
        if (next) {
          t.hand.unshift(next)
          openCurse(s, next, now, rng)
        }
      } else if (t.hand.length === 0) {
        const next = draw(s)
        if (next) t.hand.push(next)
        openCurse(s, next, now, rng)
      }
      if (t.hand.length === 0) endTurn(s, "bowlEmpty", now, rng)
      break
    }

    case "skip": {
      requirePhase(s, "turnActive")
      requireActive(s, actor)
      const t = s.turn!
      if (t.curse?.open) fail("curse_open")
      if (t.startedAt !== null && now < t.startedAt - LIMITS.timeUpToleranceMs) fail("too_early")
      if (t.endsAt !== null && now > t.endsAt + LIMITS.timeUpToleranceMs) {
        endTurn(s, "time", now, rng)
        break
      }
      if (t.hand.length !== 1) fail("skip_used")
      const next = draw(s)
      if (!next) fail("bowl_empty")
      t.hand = [next!, t.hand[0]]
      t.actions = (t.actions ?? 0) + 1
      openCurse(s, next, now, rng)
      break
    }

    case "swap": {
      requirePhase(s, "turnActive")
      requireActive(s, actor)
      const t = s.turn!
      if (t.curse?.open) fail("curse_open")
      if (t.startedAt !== null && now < t.startedAt - LIMITS.timeUpToleranceMs) fail("too_early")
      if (t.endsAt !== null && now > t.endsAt + LIMITS.timeUpToleranceMs) {
        endTurn(s, "time", now, rng)
        break
      }
      if (t.hand.length !== 2) fail("nothing_to_swap")
      t.hand = [t.hand[1], t.hand[0]]
      t.actions = (t.actions ?? 0) + 1
      break
    }

    case "curseGo": {
      if (s.phase !== "turnActive" || !s.turn?.curse?.open) break // idempotent: phone and TV can both send it
      if (!isHost(s, actor)) requireActive(s, actor)
      s.turn.curse.open = false
      s.turn.endsAt = now + s.turn.curse.leftMs
      break
    }

    case "timeUp": {
      if (s.phase !== "turnActive") break // idempotent: TV and phone both report it
      const t = s.turn!
      if (t.endsAt === null || now < t.endsAt - LIMITS.timeUpToleranceMs) fail("too_early")
      endTurn(s, "time", now, rng)
      break
    }

    case "stealResult": {
      requirePhase(s, "steal")
      if (!isHost(s, actor)) requireActive(s, actor)
      const t = s.turn!
      const st = t.steal!
      st.stolen = !!action.stolen
      if (!st.stolen) s.bowl = shuffle(s.bowl.concat(st.cardId), rng)
      s.phase = "review"
      break
    }

    case "toggleReview": {
      requirePhase(s, "review")
      requireActive(s, actor)
      const t = s.turn!
      // Roubo: the stolen papelito is in the review too, so a wrong tap can be fixed.
      if (t.steal && action.cardId === t.steal.cardId) {
        t.steal.stolen = !t.steal.stolen
        s.bowl = t.steal.stolen ? s.bowl.filter((id) => id !== t.steal!.cardId) : shuffle(s.bowl.concat(t.steal.cardId), rng)
        break
      }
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
      const pts = ok.reduce((n, id) => n + cardPoints(s, id), 0)
      s.scores[t.team] += pts
      s.playerScores[t.playerId] = (s.playerScores[t.playerId] ?? 0) + pts
      s.log.push({ playerId: t.playerId, team: t.team, round: s.rounds[s.roundIndex], cardIds: ok, points: pts })
      if (t.steal?.stolen) {
        // Roubo: the other team guessed the open papelito in time.
        const other: Team = t.team === 0 ? 1 : 0
        const sp = cardPoints(s, t.steal.cardId)
        s.scores[other] += sp
        s.log.push({ playerId: "", team: other, round: s.rounds[s.roundIndex], cardIds: [t.steal.cardId], points: sp, steal: true })
      }

      // Everything shown this turn counts as "seen" for the next player's draw.
      s.recent = t.shown ?? t.guessed.concat(t.hand)
      const roundDone = s.bowl.length === 0
      if (roundDone) {
        if (s.roundIndex >= s.rounds.length - 1) {
          // Last round done: vote for the best papelitos before showing the winner.
          s.turn = null
          s.phase = "voting"
          s.voting = { endsAt: now + VOTE_MS, votes: {} }
          s.voteResult = null
          break
        }
        s.roundIndex += 1
        s.bowl = shuffle(s.cards.map((c) => c.id), rng)
        drawGolden(s, rng)
        newCurse(s)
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
      s.tiebreak = null
      s.tiebreakWinner = null
      s.tiebreakHistory = []
      s.recent = []
      s.voting = null
      s.voteResult = null
      s.golden = null
      s.curse = null
      if (s.settings.mode === "category") drawCategory(s, rng)
      s.phase = "writing"
      break
    }

    case "tbClaim": {
      requirePhase(s, "tiebreak")
      const tb = s.tiebreak!
      if (tb.stage !== "pick") fail("wrong_phase")
      const team = teamOf(s, actor)
      if (tb.mimer[team] === actor) tb.mimer[team] = null
      if (tb.writer[team] === actor) tb.writer[team] = null
      if (action.role) {
        const slot = action.role === "mimer" ? tb.mimer : tb.writer
        if (slot[team] && slot[team] !== actor) fail("role_taken")
        slot[team] = actor
      }
      if (tbRolesComplete(tb)) tb.stage = "write"
      break
    }

    case "tbRandomRoles": {
      requireHost(s, actor)
      requirePhase(s, "tiebreak")
      const tb = s.tiebreak!
      if (tb.stage !== "pick") fail("wrong_phase")
      for (const team of [0, 1] as Team[]) {
        const free = shuffle(
          teamMembers(s, team).map((p) => p.id).filter((id) => id !== tb.mimer[team] && id !== tb.writer[team]),
          rng
        )
        if (!tb.mimer[team]) tb.mimer[team] = free.shift() ?? null
        if (!tb.writer[team]) tb.writer[team] = free.shift() ?? null
      }
      if (!tbRolesComplete(tb)) fail("teams_too_small")
      tb.stage = "write"
      break
    }

    case "tbWrite": {
      requirePhase(s, "tiebreak")
      const tb = s.tiebreak!
      if (tb.stage !== "write") fail("wrong_phase")
      const team = teamOf(s, actor)
      if (tb.writer[team] !== actor) fail("not_writer")
      const text = String(action.text ?? "").trim().slice(0, LIMITS.cardMax)
      if (!text) fail("cards_incomplete")
      tb.written[team] = text
      if (tb.written.every(Boolean)) tbDeal(s, tb, rng)
      break
    }

    case "tbStart": {
      requirePhase(s, "tiebreak")
      const tb = s.tiebreak!
      const team = tbCurrentTeam(tb)
      if (tb.stage !== "play" || team === null) fail("wrong_phase")
      if (tb.mimer[team!] !== actor) fail("not_your_turn")
      const run = tb.runs[team!]
      if (run.startedAt !== null) fail("wrong_phase")
      run.startedAt = now
      run.endsAt = now + TIEBREAK_MS
      break
    }

    case "tbGot":
    case "tbTimeUp": {
      requirePhase(s, "tiebreak")
      const tb = s.tiebreak!
      const team = tbCurrentTeam(tb)
      if (tb.stage !== "play" || team === null) {
        if (action.type === "tbTimeUp") break // idempotent
        fail("wrong_phase")
      }
      const run = tb.runs[team!]
      if (run.startedAt === null || run.endsAt === null) {
        if (action.type === "tbTimeUp") break
        fail("wrong_phase")
      }
      if (action.type === "tbGot") {
        if (tb.mimer[team!] !== actor) fail("not_your_turn")
        if (now > run.endsAt! + LIMITS.timeUpToleranceMs) {
          run.failed = true
          run.elapsedMs = TIEBREAK_MS
        } else {
          run.elapsedMs = Math.min(TIEBREAK_MS, now - run.startedAt!)
        }
      } else {
        if (now < run.endsAt! - LIMITS.timeUpToleranceMs) fail("too_early")
        run.failed = true
        run.elapsedMs = TIEBREAK_MS
      }
      run.stoppedAt = now
      tb.current = (tb.current + 1) as 1 | 2
      break
    }

    case "tbUndo": {
      requirePhase(s, "tiebreak")
      const tb = s.tiebreak!
      if (tb.stage !== "play" || tb.current === 0) fail("wrong_phase")
      const prevIdx = (tb.current - 1) as 0 | 1
      const team = tb.order[prevIdx]
      const run = tb.runs[team]
      if (tb.mimer[team] !== actor) fail("not_your_turn")
      if (run.failed || run.stoppedAt === null || now - run.stoppedAt > TIEBREAK_UNDO_MS) fail("too_late")
      // The next team must not have started yet.
      if (tb.current === 1 && tb.runs[tb.order[1]].startedAt !== null) fail("too_late")
      run.stoppedAt = null
      run.elapsedMs = null
      tb.current = prevIdx
      break
    }

    case "tbResult": {
      requirePhase(s, "tiebreak")
      const tb = s.tiebreak!
      if (tb.stage !== "play" || tb.current !== 2) fail("wrong_phase")
      if (!isHost(s, actor) && !s.players.some((p) => p.id === actor)) fail("not_a_player")
      const [a, b] = [tb.runs[0], tb.runs[1]]
      let winner: Team | null = null
      if (!(a.failed && b.failed) && a.elapsedMs !== b.elapsedMs) {
        winner = (a.elapsedMs ?? TIEBREAK_MS) < (b.elapsedMs ?? TIEBREAK_MS) ? 0 : 1
      }
      s.tiebreakHistory = (s.tiebreakHistory ?? []).concat({
        attempt: tb.attempt,
        winner,
        runs: tb.order.map((team) => ({
          team,
          text: tb.written[tb.assign![team]] ?? "",
          elapsedMs: tb.runs[team].elapsedMs ?? TIEBREAK_MS,
          failed: tb.runs[team].failed,
        })),
      })
      if (winner === null) {
        s.tiebreak = newTiebreak(tb.attempt + 1, rng)
      } else {
        s.tiebreakWinner = winner
        s.tiebreak = null
        s.phase = "ended"
      }
      break
    }

    case "vote": {
      requirePhase(s, "voting")
      if (!s.players.some((p) => p.id === actor)) fail("not_a_player")
      const picks = Array.isArray(action.picks) ? action.picks.map(String) : []
      if (picks.length !== votePicksFor(s, actor) || new Set(picks).size !== picks.length) fail("bad_vote")
      const allowed = new Set(votableFor(s, actor).map((c) => c.id))
      for (const id of picks) {
        const c = s.cards.find((x) => x.id === id)
        if (!c) fail("bad_vote")
        if (c!.authorId === actor) fail("own_papelito")
        if (!allowed.has(id)) fail("own_team")
      }
      s.voting!.votes[actor] = picks
      if (s.players.every((p) => s.voting!.votes[p.id])) closeVoting(s, rng)
      break
    }

    case "unvote": {
      requirePhase(s, "voting")
      delete s.voting!.votes[actor]
      break
    }

    case "closeVoting": {
      requireHost(s, actor)
      requirePhase(s, "voting")
      closeVoting(s, rng)
      break
    }

    case "voteTimeUp": {
      if (s.phase !== "voting") break // idempotent: TV and phones may all report it
      if (now < s.voting!.endsAt - LIMITS.timeUpToleranceMs) fail("too_early")
      closeVoting(s, rng)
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
    /** The papelito guessed last in this turn (the TV pops it out of the bowl). Only the last one:
     *  players must remember what's gone, so the full list is never sent. */
    lastGuessed: string | null
    skipInUse: boolean
    endReason: Turn["endReason"]
    remainingMs: number
    carriedOver: boolean
    /** Revealed to everyone once the turn is over. */
    review: { id: string; text: string; ok: boolean; golden: boolean }[] | null
    /** Papelito dourado: true once this turn's player got the golden papelito (and it still counts). */
    goldenGuessed: boolean
    /** Papelito dourado: its text, once it's been guessed (shown on the TV). */
    goldenText: string | null
    /** Maldição: this turn's forfeit (a key of CURSES). While `open` the clock is stopped at `leftMs`. */
    curse: null | { key: string; open: boolean; leftMs: number }
    /** Roubo: the other team's chance at the open papelito. The text shows once it's decided. */
    steal: null | { endsAt: number; durationMs: number; stolen: boolean | null; cardId: string | null; text: string | null; golden: boolean }
  }
  /** Category mode: the category of this game (from the writing phase on). */
  category: CategoryPick | null
  /** Category mode, lobby: the ideas sent so far. */
  categoryIdeas: { playerId: string; text: string; key: string | null }[]
  /** All words, revealed at the end of the game. */
  allWords: { text: string; authorId: string }[] | null
  /** End of game: the turn(s) with the most points ("Turno mais quente"). Ties are all listed. */
  hotTurns: { playerId: string; points: number; round: RoundKey }[] | null
  /** End of game: who scored the most in each round (ties listed; rounds with no points left out). */
  roundStars: { round: RoundKey; playerIds: string[]; points: number }[] | null
  /** Points each team scored in each round played so far (index = round index). */
  roundScores: [number, number][]
  /** Turns already finished in the current round (0 = the round is just starting). */
  turnsThisRound: number
  game: number
  tiebreak: null | {
    attempt: number
    stage: Tiebreak["stage"]
    mimer: Tiebreak["mimer"]
    writer: Tiebreak["writer"]
    written: [boolean, boolean]
    order: Tiebreak["order"]
    current: Tiebreak["current"]
    runs: Tiebreak["runs"]
    durationMs: number
  }
  tiebreakWinner: Team | null
  tiebreakHistory: TiebreakResult[]
  /** Best-papelito vote in progress: every papelito (with author) and who has voted. */
  voting: null | {
    endsAt: number
    durationMs: number
    papelitos: { id: string; text: string; authorId: string }[]
    voted: string[]
  }
  /** Result of the vote (from the end of the vote on). */
  voteResult: VoteResult | null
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
  /** Tie-break: the word this player is acting out right now (mimer only, once started). */
  tbWord: string | null
  /** Best-papelito vote: this player's picks, best first (null = not voted yet). */
  myVote: string[] | null
  /** Tie-break: what this player wrote (writer only). */
  tbWritten: string | null
  /** Tie-break: true when the word being acted out right now is the one this player wrote. */
  tbDontGuess: boolean
  /** Roubo: the open papelito, for the player whose time ran out (so they can judge the guesses). */
  stealCard: string | null
  /**
   * Maldição, active player only: the papelito the purple one comes out before, until the player has read
   * the forfeit. The phone draws the next card by itself, so it has to know not to show this one yet.
   */
  cursed: string | null
}

export function publicView(s: State): PublicView {
  const text = (id: string) => s.cards.find((c) => c.id === id)?.text ?? ""
  const isGolden = (id: string) => extrasOf(s).golden && s.golden === id
  const goldenHit = !!s.turn && !!s.golden && isGolden(s.golden) && s.turn.guessed.includes(s.golden) && (s.phase !== "review" || !!s.turn.review[s.golden])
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
      lastGuessed: t.guessed.length ? text(t.guessed[t.guessed.length - 1]) : null,
      skipInUse: t.hand.length === 2,
      endReason: t.endReason,
      remainingMs: t.remainingMs,
      carriedOver: t.carriedOver,
      review:
        s.phase === "review"
          ? t.guessed.map((id) => ({ id, text: text(id), ok: !!t.review[id], golden: isGolden(id) }))
          : null,
      goldenGuessed: goldenHit,
      goldenText: goldenHit ? text(s.golden!) : null,
      curse: t.curse ?? null,
      steal: t.steal
        ? {
            endsAt: t.steal.endsAt,
            durationMs: STEAL_MS,
            stolen: t.steal.stolen,
            cardId: t.steal.stolen === null ? null : t.steal.cardId,
            text: t.steal.stolen === null ? null : text(t.steal.cardId),
            golden: t.steal.stolen === null ? false : isGolden(t.steal.cardId),
          }
        : null,
    },
    category: s.category ?? null,
    categoryIdeas: s.phase === "lobby"
      ? Object.entries(s.categoryIdeas ?? {}).map(([playerId, c]) => ({ playerId, text: c.text, key: c.key }))
      : [],
    allWords: s.phase === "ended" ? s.cards.map((c) => ({ text: c.text, authorId: c.authorId })) : null,
    hotTurns: s.phase === "ended" ? hotTurns(s) : null,
    roundStars: s.phase === "ended" ? roundStars(s) : null,
    roundScores: s.rounds.slice(0, s.roundIndex + 1).map((r) => {
      const t: [number, number] = [0, 0]
      for (const l of s.log) if (l.round === r) t[l.team] += logPoints(l)
      return t
    }),
    turnsThisRound: s.log.filter((l) => l.round === s.rounds[s.roundIndex] && !l.steal).length,
    game: s.game,
    tiebreak: s.tiebreak
      ? {
          attempt: s.tiebreak.attempt,
          stage: s.tiebreak.stage,
          mimer: s.tiebreak.mimer,
          writer: s.tiebreak.writer,
          written: [!!s.tiebreak.written[0], !!s.tiebreak.written[1]],
          order: s.tiebreak.order,
          current: s.tiebreak.current,
          runs: s.tiebreak.runs,
          durationMs: TIEBREAK_MS,
        }
      : null,
    tiebreakWinner: s.tiebreakWinner ?? null,
    tiebreakHistory: s.tiebreakHistory ?? [],
    voting:
      s.phase === "voting" && s.voting
        ? {
            endsAt: s.voting.endsAt,
            durationMs: VOTE_MS,
            papelitos: s.cards.map((c) => ({ id: c.id, text: c.text, authorId: c.authorId })),
            voted: Object.keys(s.voting.votes),
          }
        : null,
    voteResult: s.voteResult ?? null,
  }
}

function hotTurns(s: State): { playerId: string; points: number; round: RoundKey }[] {
  const turns = s.log.filter((l) => !l.steal)
  const best = Math.max(0, ...turns.map(logPoints))
  if (best === 0) return []
  return turns
    .filter((l) => logPoints(l) === best)
    .map((l) => ({ playerId: l.playerId, points: best, round: l.round }))
}

function roundStars(s: State): { round: RoundKey; playerIds: string[]; points: number }[] {
  const out: { round: RoundKey; playerIds: string[]; points: number }[] = []
  for (const round of s.rounds) {
    const byPlayer: Record<string, number> = {}
    for (const l of s.log) if (l.round === round && !l.steal) byPlayer[l.playerId] = (byPlayer[l.playerId] ?? 0) + logPoints(l)
    const best = Math.max(0, ...Object.values(byPlayer))
    if (best > 0) out.push({ round, points: best, playerIds: Object.keys(byPlayer).filter((id) => byPlayer[id] === best) })
  }
  return out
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
    myVote: s.phase === "voting" ? (s.voting?.votes[playerId] ?? null) : null,
    stealCard: s.phase === "steal" && s.turn?.playerId === playerId && s.turn.steal ? text(s.turn.steal.cardId) : null,
    // Once drawn without opening (time nearly over), it is just a normal papelito.
    cursed: mine && (s.turn!.curse?.open || (s.curse && !s.curse.used && s.bowl.includes(s.curse.cardId ?? ""))) ? (s.curse?.cardId ?? null) : null,
    ...tiebreakPrivate(s, playerId),
  }
}

function tiebreakPrivate(s: State, playerId: string) {
  const tb = s.phase === "tiebreak" ? s.tiebreak : null
  if (!tb) return { tbWord: null, tbWritten: null, tbDontGuess: false }
  const myTeam = s.players.find((p) => p.id === playerId)?.team ?? null
  const writerTeam = tb.writer[0] === playerId ? 0 : tb.writer[1] === playerId ? 1 : null
  const team = tbCurrentTeam(tb)
  let tbWord: string | null = null
  let tbDontGuess = false
  if (tb.stage === "play" && team !== null && tb.assign) {
    const run = tb.runs[team]
    const live = run.startedAt !== null && run.stoppedAt === null
    if (live && tb.mimer[team] === playerId) tbWord = tb.written[tb.assign[team]]
    // A writer whose own word is being acted out by their own team must stay quiet.
    if (live && writerTeam !== null && myTeam === team && tb.assign[team] === writerTeam) tbDontGuess = true
  }
  return { tbWord, tbWritten: writerTeam !== null ? tb.written[writerTeam] : null, tbDontGuess }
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
    // Same rule as the server: a new card from the bowl comes first, a parked card stays parked.
    if (upcoming.length) hand.unshift(upcoming.shift()!)
    return { hand, upcoming, guessed: h.guessed + 1 }
  }
  if (a === "skip") {
    if (hand.length !== 1 || !upcoming.length) return null
    return { hand: [upcoming.shift()!, hand[0]], upcoming, guessed: h.guessed }
  }
  if (hand.length !== 2) return null
  return { hand: [hand[1], hand[0]], upcoming, guessed: h.guessed }
}
