import { describe, expect, it } from "vitest"
import {
  apply,
  applyHand,
  type LocalHand,
  createRoom,
  firstLetter,
  RANDOM_LETTERS,
  GameError,
  privateView,
  publicView,
  type Action,
  type Ctx,
  type State,
  type Team,
  TURN_INTRO_MS,
  votableFor,
  GOLDEN_POINTS,
  CURSES,
  PRESET_CATEGORIES,
  categoryLabel,
} from "../../supabase/functions/_shared/engine"

function seeded(seed = 42) {
  let x = seed
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296
    return x / 4294967296
  }
}

function makeCtx() {
  let n = 0
  const ctx: Ctx = { now: 1_000_000, rng: seeded(), newId: () => `c${++n}` }
  return ctx
}

const TV = "tv"
const P = ["ana", "bia", "caio", "duda"]

function setup(cardsPerPlayer = 2, secondsPerTurn = 60, players = P, extra: Partial<State["settings"]> = {}) {
  const ctx = makeCtx()
  let s = createRoom("ABCD", TV, { cardsPerPlayer, secondsPerTurn, ...extra }, ctx)
  const act = (actor: string, a: Action) => {
    s = apply(s, actor, a, ctx)
    // Skip the bowl's intro: the clock starts TURN_INTRO_MS after "start".
    if (a.type === "startTurn") ctx.now += TURN_INTRO_MS
    return s
  }
  for (const p of players) act(p, { type: "join", name: p, avatar: `av-${p}` })
  act(TV, { type: "startWriting" })
  players.forEach((p, i) =>
    act(p, { type: "submitCards", texts: Array.from({ length: cardsPerPlayer }, (_, j) => `w${i}-${j}`) })
  )
  act(P[0], { type: "startTeams" })
  act(P[0], { type: "startGame" })
  return { ctx, get s() { return s }, act }
}

function err(fn: () => unknown): string {
  try {
    fn()
  } catch (e) {
    if (e instanceof GameError) return e.code
    throw e
  }
  return "no_error"
}

describe("lobby", () => {
  it("first player becomes host and needs 4 players", () => {
    const ctx = makeCtx()
    let s = createRoom("ABCD", TV, {}, ctx)
    s = apply(s, "ana", { type: "join", name: "Ana", avatar: "x" }, ctx)
    expect(s.hostId).toBe("ana")
    expect(s.settings).toMatchObject({ cardsPerPlayer: 4, secondsPerTurn: 60, lang: "pt" })
    expect(err(() => apply(s, "ana", { type: "startWriting" }, ctx))).toBe("not_enough_players")
    expect(err(() => apply(s, "bia", { type: "join", name: "ana", avatar: "y" }, ctx))).toBe("name_taken")
    // Each character once per room: first one in keeps it, also when someone changes theirs later.
    expect(err(() => apply(s, "bia", { type: "join", name: "Bia", avatar: "x" }, ctx))).toBe("avatar_taken")
    const s2 = apply(s, "bia", { type: "join", name: "Bia", avatar: "y" }, ctx)
    expect(err(() => apply(s2, "bia", { type: "join", name: "Bia", avatar: "x" }, ctx))).toBe("avatar_taken")
    // Leaving from the lobby frees the spot and the character; the host passes on.
    const s3 = apply(s2, "ana", { type: "leave" }, ctx)
    expect(s3.players.map((p) => p.id)).toEqual(["bia"])
    expect(s3.hostId).toBe("bia")
    expect(apply(s3, "cai", { type: "join", name: "Caio", avatar: "x" }, ctx).players).toHaveLength(2)
    // The TV's own device can join as a player too (one browser used for the TV and to play).
    expect(apply(s3, s3.tvId, { type: "join", name: "Tela", avatar: "z" }, ctx).players.some((p) => p.id === s3.tvId)).toBe(true)
    expect(apply(s2, "ana", { type: "join", name: "Ana", avatar: "x" }, ctx).players[0].avatar).toBe("x")
    expect(err(() => apply(s, "bia", { type: "updateSettings", settings: { cardsPerPlayer: 3 } }, ctx))).toBe(
      "not_host"
    )
  })

  it("clamps settings", () => {
    const ctx = makeCtx()
    const s = createRoom("ABCD", TV, { cardsPerPlayer: 99, secondsPerTurn: 1 }, ctx)
    expect(s.settings.cardsPerPlayer).toBe(10)
    expect(s.settings.secondsPerTurn).toBe(20)
  })
})

describe("teams and turns", () => {
  it("splits teams evenly and starts with team 0", () => {
    const g = setup()
    const t0 = g.s.players.filter((p) => p.team === 0)
    expect(t0.length).toBe(2)
    expect(g.s.phase).toBe("turnReady")
    expect(g.s.turn!.team).toBe(0)
    expect(g.s.bowl.length).toBe(8)
  })

  it("alternates teams and rotates players inside a team", () => {
    const g = setup()
    const order: string[] = []
    for (let i = 0; i < 4; i++) {
      const p = g.s.turn!.playerId
      order.push(p)
      g.act(p, { type: "startTurn" })
      g.ctx.now += 61_000
      g.act(TV, { type: "timeUp" })
      g.act(p, { type: "confirmReview" })
    }
    const team = (id: string) => g.s.players.find((p) => p.id === id)!.team
    expect(order.map(team)).toEqual([0, 1, 0, 1])
    expect(new Set(order).size).toBe(4)
  })
})

describe("skip rule", () => {
  it("allows one parked card and swapping; after a correct the next card comes from the bowl, the parked one stays parked", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    const cat = privateView(g.s, p).hand[0].id
    g.act(p, { type: "skip" })
    let hand = privateView(g.s, p).hand
    const dog = hand[0].id
    expect(hand.length).toBe(2)
    expect(hand[1].id).toBe(cat)
    expect(publicView(g.s).turn!.skipInUse).toBe(true)
    expect(err(() => g.act(p, { type: "skip" }))).toBe("skip_used")

    // Guessing the new card (dog): the next one is a fresh card from the bowl, cat stays parked behind it.
    const fish = g.s.bowl[0]
    g.act(p, { type: "correct" })
    hand = privateView(g.s, p).hand
    expect(hand.map((c) => c.id)).toEqual([fish, cat])
    expect(g.s.turn!.guessed).toEqual([dog])

    // Swapping still brings the parked card forward.
    g.act(p, { type: "swap" })
    expect(privateView(g.s, p).hand[0].id).toBe(cat)
    g.act(p, { type: "correct" }) // guesses cat
    expect(g.s.turn!.guessed).toEqual([dog, cat])
    expect(privateView(g.s, p).hand.length).toBe(2)
  })

  it("the parked card comes back only when the bowl is empty", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    const parked = privateView(g.s, p).hand[0].id
    g.act(p, { type: "skip" })
    while (g.s.bowl.length) g.act(p, { type: "correct" })
    g.act(p, { type: "correct" }) // last card from the bowl
    expect(privateView(g.s, p).hand.map((c) => c.id)).toEqual([parked])
    expect(err(() => g.act(p, { type: "skip" }))).toBe("bowl_empty")
  })

  it("returns hand cards to the bowl when time runs out", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    g.act(p, { type: "skip" })
    expect(g.s.bowl.length).toBe(6)
    g.ctx.now += 60_000
    g.act(p, { type: "timeUp" })
    expect(g.s.phase).toBe("review")
    expect(g.s.bowl.length).toBe(8)
  })

  it("rejects an early timeUp and other players' actions", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    expect(err(() => g.act(TV, { type: "timeUp" }))).toBe("too_early")
    const other = P.find((x) => x !== p)!
    expect(err(() => g.act(other, { type: "correct" }))).toBe("not_your_turn")
  })
})

describe("review and scoring", () => {
  it("unchecked cards go back to the bowl and only checked ones score", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    g.act(p, { type: "correct" })
    g.act(p, { type: "correct" })
    g.act(p, { type: "correct" })
    g.ctx.now += 60_000
    g.act(p, { type: "timeUp" })
    const review = publicView(g.s).turn!.review!
    expect(review.length).toBe(3)
    g.act(p, { type: "toggleReview", cardId: review[0].id })
    g.act(p, { type: "confirmReview" })
    expect(g.s.scores[0]).toBe(2)
    expect(g.s.playerScores[p]).toBe(2)
    expect(g.s.bowl.length).toBe(6)
  })
})

describe("rounds", () => {
  function emptyBowl(g: ReturnType<typeof setup>, msPerCard: number) {
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    while (g.s.phase === "turnActive") {
      g.ctx.now += msPerCard
      g.act(p, { type: "correct" })
    }
    return p
  }

  it("carries leftover time into the next round for the same player", () => {
    const g = setup()
    const p = emptyBowl(g, 1000) // 8 cards in 8s, 52s left
    expect(g.s.turn!.endReason).toBe("bowlEmpty")
    expect(g.s.turn!.remainingMs).toBe(52_000)
    g.act(p, { type: "confirmReview" })
    expect(g.s.roundIndex).toBe(1)
    expect(g.s.turn!.playerId).toBe(p)
    expect(g.s.turn!.durationMs).toBe(52_000)
    expect(g.s.turn!.carriedOver).toBe(true)
    expect(g.s.bowl.length).toBe(8)
  })

  it("reports points per round and whether the round is just starting", () => {
    const g = setup()
    expect(publicView(g.s).turnsThisRound).toBe(0)
    expect(publicView(g.s).roundScores).toEqual([[0, 0]])
    // Team 0 gets 3 cards, then time runs out.
    let p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    for (let i = 0; i < 3; i++) g.act(p, { type: "correct" })
    g.ctx.now += 61_000
    g.act(p, { type: "timeUp" })
    g.act(p, { type: "confirmReview" })
    expect(publicView(g.s).turnsThisRound).toBe(1)
    expect(publicView(g.s).roundScores).toEqual([[3, 0]])
    // Team 1 empties the bowl: round 2 starts fresh.
    p = emptyBowl(g, 60_000 / 6)
    g.act(p, { type: "confirmReview" })
    const v = publicView(g.s)
    expect(v.roundIndex).toBe(1)
    expect(v.turnsThisRound).toBe(0)
    expect(v.roundScores).toEqual([[3, 5], [0, 0]])
  })

  it("plays all 4 rounds (including barulho) and ends", () => {
    const g = setup()
    const seen: string[] = []
    let guard = 0
    while (g.s.phase !== "ended" && guard++ < 50) {
      if (g.s.phase === "voting") { g.act(TV, { type: "closeVoting" }); continue }
      seen.push(g.s.rounds[g.s.roundIndex])
      const p = emptyBowl(g, 100)
      g.act(p, { type: "confirmReview" })
    }
    expect(g.s.phase).toBe("ended")
    expect([...new Set(seen)]).toEqual(["descrever", "mimica", "umaPalavra", "barulho"])
    expect(g.s.scores[0] + g.s.scores[1]).toBe(32)
    expect(publicView(g.s).allWords!.length).toBe(8)
    // Every turn emptied the bowl (8 cards), so all of them tie for the hottest turn.
    const hot = publicView(g.s).hotTurns!
    expect(hot.every((h) => h.points === 8)).toBe(true)
    expect(hot.map((h) => h.round)).toEqual(["descrever", "mimica", "umaPalavra", "barulho"])
    const stars = publicView(g.s).roundStars!
    expect(stars.map((r) => r.round)).toEqual(["descrever", "mimica", "umaPalavra", "barulho"])
    expect(stars.every((r) => r.points === 8 && r.playerIds.length === 1)).toBe(true)
  })

  it("play again keeps players and asks for new cards", () => {
    const g = setup()
    while (g.s.phase !== "ended") {
      if (g.s.phase === "voting") { g.act(TV, { type: "closeVoting" }); continue }
      const p = emptyBowl(g, 100)
      g.act(p, { type: "confirmReview" })
    }
    g.act(TV, { type: "playAgain" })
    expect(g.s.phase).toBe("writing")
    expect(g.s.players.length).toBe(4)
    expect(g.s.cards.length).toBe(0)
  })
})

describe("turn intro", () => {
  it("the clock starts after the bowl's intro, and taps before it are refused", () => {
    const ctx = makeCtx()
    let s = createRoom("ABCD", TV, { cardsPerPlayer: 2 }, ctx)
    const act = (actor: string, a: Action) => (s = apply(s, actor, a, ctx))
    for (const p of P) act(p, { type: "join", name: p, avatar: `av-${p}` })
    act(TV, { type: "startWriting" })
    P.forEach((p, i) => act(p, { type: "submitCards", texts: [`a${i}`, `b${i}`] }))
    act(TV, { type: "startTeams" })
    act(TV, { type: "startGame" })
    const p = s.turn!.playerId
    const t0 = ctx.now
    act(p, { type: "startTurn" })
    expect(s.turn!.startedAt).toBe(t0 + TURN_INTRO_MS)
    expect(s.turn!.endsAt).toBe(t0 + TURN_INTRO_MS + 60_000)
    expect(err(() => act(p, { type: "correct" }))).toBe("too_early")
    expect(err(() => act(p, { type: "skip" }))).toBe("too_early")
    ctx.now = t0 + TURN_INTRO_MS
    act(p, { type: "correct" })
    expect(s.turn!.guessed.length).toBe(1)
  })
})

describe("best-papelito vote", () => {
  /** Plays the 4 rounds; team 0 ends up 1 point ahead unless `tie`. Stops at the vote. */
  function toVote(tie = false, players = P) {
    const g = setup(2, 60, players)
    while (g.s.phase !== "voting") {
      const p = g.s.turn!.playerId
      g.act(p, { type: "startTurn" })
      while (g.s.phase === "turnActive") { g.ctx.now += 100; g.act(p, { type: "correct" }) }
      g.act(p, { type: "confirmReview" })
    }
    g.s.scores = tie ? [16, 16] : [17, 16]
    return g
  }
  const cardsBy = (g: ReturnType<typeof setup>, who: string) => g.s.cards.filter((c) => c.authorId === who).map((c) => c.id)
  const teamOf = (g: ReturnType<typeof setup>, who: string) => g.s.players.find((p) => p.id === who)!.team!
  const members = (g: ReturnType<typeof setup>, t: Team) => g.s.players.filter((p) => p.team === t).map((p) => p.id)
  const cardsOfTeam = (g: ReturnType<typeof setup>, t: Team) => members(g, t).flatMap((id) => cardsBy(g, id))

  it("starts after round 4; each player votes only for the other team's papelitos", () => {
    const g = toVote()
    const v = publicView(g.s).voting!
    expect(v.papelitos.length).toBe(8)
    expect(v.durationMs).toBe(60_000)
    const me = "ana"
    const mine = teamOf(g, me)
    const [own] = cardsBy(g, me)
    const mate = members(g, mine).find((id) => id !== me)!
    const [mateCard] = cardsBy(g, mate)
    const theirs = cardsOfTeam(g, mine === 0 ? 1 : 0)
    expect(votableFor(g.s, me).map((c) => c.id).sort()).toEqual(theirs.slice().sort())
    expect(err(() => g.act(me, { type: "vote", picks: [own, theirs[0], theirs[1]] }))).toBe("own_papelito")
    expect(err(() => g.act(me, { type: "vote", picks: [mateCard, theirs[0], theirs[1]] }))).toBe("own_team")
    expect(err(() => g.act(me, { type: "vote", picks: [theirs[0], theirs[1]] }))).toBe("bad_vote")
    expect(err(() => g.act(me, { type: "vote", picks: [theirs[0], theirs[0], theirs[1]] }))).toBe("bad_vote")
    g.act(me, { type: "vote", picks: theirs.slice(0, 3) })
    expect(publicView(g.s).voting!.voted).toEqual([me])
    expect(privateView(g.s, me).myVote).toEqual(theirs.slice(0, 3))
    g.act(me, { type: "unvote" })
    expect(publicView(g.s).voting!.voted).toEqual([])
  })

  it("scores are averages over the other team; top 3 give 3/2/1, ties share the place", () => {
    const g = toVote()
    const [x0, x1] = members(g, 0), [y0, y1] = members(g, 1)
    const t0 = cardsOfTeam(g, 0), t1 = cardsOfTeam(g, 1)
    // Team 0 votes team 1's papelitos, team 1 votes team 0's.
    g.act(x0, { type: "vote", picks: [t1[0], t1[1], t1[2]] })
    g.act(x1, { type: "vote", picks: [t1[0], t1[2], t1[1]] })
    g.act(y0, { type: "vote", picks: [t0[0], t0[1], t0[2]] })
    expect(g.s.phase).toBe("voting")
    g.act(y1, { type: "vote", picks: [t0[1], t0[0], t0[3]] })
    // tallies ÷ 2 voters: t1[0] 6→3, t0[0] 5→2.5, t0[1] 5→2.5, t1[1] 3→1.5, t1[2] 3→1.5, t0[2] 1, t0[3] 1
    const r = publicView(g.s).voteResult!
    expect(r.podium.map((p) => [p.cardId, p.place, p.votes, p.score, p.bonus])).toEqual(
      expect.arrayContaining([[t1[0], 1, 6, 3, 3], [t0[0], 2, 5, 2.5, 2], [t0[1], 2, 5, 2.5, 2], [t1[1], 3, 3, 1.5, 1], [t1[2], 3, 3, 1.5, 1]]),
    )
    expect(r.podium.length).toBe(5)
    expect(r.points).toEqual([4, 5])
    expect(g.s.scores).toEqual([21, 21])
    expect(g.s.phase).toBe("tiebreak")
  })

  it("a bigger team doesn't win just by having more voters", () => {
    const g = toVote(false, ["ana", "bia", "caio", "duda", "edu"])
    const big = members(g, 0), small = members(g, 1)
    expect([big.length, small.length]).toEqual([3, 2])
    const fromBig = cardsOfTeam(g, 1), fromSmall = cardsOfTeam(g, 0)
    // 3 voters all put the same small-team papelito 1st: 9 ÷ 3 = 3. 2 voters do the same: 6 ÷ 2 = 3.
    for (const v of big) g.act(v, { type: "vote", picks: [fromBig[0], fromBig[1], fromBig[2]] })
    for (const v of small) g.act(v, { type: "vote", picks: [fromSmall[0], fromSmall[1], fromSmall[2]] })
    const first = publicView(g.s).voteResult!.podium.filter((p) => p.place === 1).map((p) => p.cardId).sort()
    expect(first).toEqual([fromBig[0], fromSmall[0]].sort())
  })

  it("the tie check happens after the vote", () => {
    const g = toVote(true)
    const t1cards = cardsOfTeam(g, 1)
    // Only team 0 votes, for team 1's papelitos → team 1 gets 3+2+1 and wins.
    for (const v of members(g, 0)) g.act(v, { type: "vote", picks: t1cards.slice(0, 3) })
    g.act(TV, { type: "closeVoting" })
    expect(g.s.phase).toBe("ended")
    expect(g.s.scores[1]).toBeGreaterThan(g.s.scores[0])
  })

  it("a tie that the vote doesn't break goes to the tie-break; time-up closes the vote", () => {
    const g = toVote(true)
    expect(err(() => g.act(TV, { type: "voteTimeUp" }))).toBe("too_early")
    g.ctx.now += 60_000
    g.act(TV, { type: "voteTimeUp" })
    expect(g.s.phase).toBe("tiebreak")
    expect(publicView(g.s).voteResult).toEqual({ podium: [], points: [0, 0] })
  })
})

describe("category mode", () => {
  function lobby() {
    const ctx = makeCtx()
    let s = createRoom("ABCD", TV, { mode: "category" }, ctx)
    const act = (actor: string, a: Action) => (s = apply(s, actor, a, ctx))
    for (const p of P) act(p, { type: "join", name: p, avatar: `av-${p}` })
    return { ctx, get s() { return s }, act }
  }

  it("anyone sends one idea; one of them is drawn when writing starts", () => {
    const g = lobby()
    g.act("ana", { type: "categoryIdea", text: "Coisas da praia" })
    g.act("bia", { type: "categoryIdea", text: "Novelas" })
    g.act("bia", { type: "categoryIdea", text: "Séries" }) // changes her idea
    g.act("caio", { type: "categoryIdea", key: "food" })
    expect(publicView(g.s).categoryIdeas).toHaveLength(3)
    g.act("caio", { type: "categoryIdea", text: "" }) // takes it back
    expect(publicView(g.s).categoryIdeas.map((c) => c.text).sort()).toEqual(["Coisas da praia", "Séries"])
    g.act(TV, { type: "startWriting" })
    expect(["Coisas da praia", "Séries"]).toContain(categoryLabel(publicView(g.s).category, "pt"))
    expect(publicView(g.s).categoryIdeas).toEqual([])
    // The host can draw another one before anyone sends papelitos.
    const before = categoryLabel(g.s.category, "pt")
    g.act(TV, { type: "redrawCategory" })
    expect(categoryLabel(g.s.category, "pt")).not.toBe(before)
    g.act("ana", { type: "submitCards", texts: ["a", "b", "c", "d"] })
    expect(err(() => g.act(TV, { type: "redrawCategory" }))).toBe("cards_already_sent")
  })

  it("with no ideas it draws a ready-made category", () => {
    const g = lobby()
    g.act(TV, { type: "startWriting" })
    const c = g.s.category!
    expect(c.key).not.toBeNull()
    expect(PRESET_CATEGORIES.map((p) => p.key)).toContain(c.key)
  })

  it("ideas only in category mode", () => {
    const g = setup()
    expect(err(() => g.act("ana", { type: "categoryIdea", text: "x" }))).toBe("wrong_phase")
  })
})

describe("extras", () => {
  /** Plays until the first turn of `actor` is running. */
  function running(extras: { steal?: boolean; golden?: boolean; curse?: boolean }) {
    const g = setup(2, 60, P, { extras: { steal: !!extras.steal, golden: !!extras.golden, curse: !!extras.curse } })
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    return { g, p }
  }

  it("roubo: time runs out on an open papelito, the other team steals it", () => {
    const { g, p } = running({ steal: true })
    g.ctx.now += 100
    g.act(p, { type: "correct" })
    const open = g.s.turn!.hand[0]
    const team = g.s.turn!.team
    g.ctx.now += 60_000
    g.act(TV, { type: "timeUp" })
    expect(g.s.phase).toBe("steal")
    expect(g.s.bowl).not.toContain(open)
    // Nobody but the player sees the word yet.
    expect(publicView(g.s).turn!.steal).toMatchObject({ stolen: null, text: null })
    expect(privateView(g.s, p).stealCard).toBe(g.s.cards.find((c) => c.id === open)!.text)
    expect(privateView(g.s, P.find((x) => x !== p)!).stealCard).toBeNull()
    const bystander = P.find((x) => x !== p && x !== g.s.hostId)!
    expect(err(() => g.act(bystander, { type: "stealResult", stolen: true }))).toBe("not_your_turn")
    g.act(p, { type: "stealResult", stolen: true })
    expect(g.s.phase).toBe("review")
    // A wrong tap can be fixed in the review.
    g.act(p, { type: "toggleReview", cardId: open })
    expect(g.s.bowl).toContain(open)
    g.act(p, { type: "toggleReview", cardId: open })
    expect(g.s.bowl).not.toContain(open)
    g.act(p, { type: "confirmReview" })
    const other = team === 0 ? 1 : 0
    expect(g.s.scores[team]).toBe(1)
    expect(g.s.scores[other]).toBe(1)
    expect(publicView(g.s).roundScores[0][other]).toBe(1)
    // A steal isn't anyone's turn.
    expect(publicView(g.s).turnsThisRound).toBe(1)
  })

  it("roubo: nobody guessed → the papelito goes back to the bowl", () => {
    const { g, p } = running({ steal: true })
    const open = g.s.turn!.hand[0]
    g.ctx.now += 60_000
    g.act(p, { type: "timeUp" })
    g.act(p, { type: "stealResult", stolen: false })
    expect(g.s.bowl).toContain(open)
    g.act(p, { type: "confirmReview" })
    expect(g.s.scores).toEqual([0, 0])
  })

  it("without roubo, time-up goes straight to the review", () => {
    const { g, p } = running({})
    g.ctx.now += 60_000
    g.act(p, { type: "timeUp" })
    expect(g.s.phase).toBe("review")
  })

  it("papelito dourado: one secret papelito per round is worth 3", () => {
    const { g, p } = running({ golden: true })
    const gold = g.s.golden!
    expect(gold).toBeTruthy()
    expect(JSON.stringify(publicView(g.s))).not.toContain(gold)
    expect(publicView(g.s).turn!.goldenText).toBeNull()
    // Play the whole first round in one turn.
    while (g.s.phase === "turnActive") { g.ctx.now += 10; g.act(p, { type: "correct" }) }
    expect(publicView(g.s).turn!.goldenGuessed).toBe(true)
    expect(publicView(g.s).turn!.goldenText).toBe(g.s.cards.find((c) => c.id === gold)!.text)
    expect(publicView(g.s).turn!.review!.filter((r) => r.golden).map((r) => r.id)).toEqual([gold])
    g.act(p, { type: "confirmReview" })
    expect(g.s.scores[g.s.log[0].team]).toBe(8 - 1 + GOLDEN_POINTS)
    expect(g.s.roundIndex).toBe(1)
    expect(g.s.golden).toBeTruthy()
  })
})

describe("time's up sound", () => {
  it("keeps the host's pick and falls back to the original", () => {
    const made = (sound?: unknown) => createRoom("ABCD", TV, { sound } as never, makeCtx()).settings.sound
    expect(made("bell")).toBe("bell")
    expect(made("nope")).toBe("beep")
    expect(made()).toBe("beep")
  })
})

describe("maldição", () => {
  const start = (extras = {}) => {
    const g = setup(2, 60, P, { extras: { steal: false, golden: false, curse: true, ...extras } })
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    return { g, p }
  }

  it("stops the clock once per round, gives a forfeit for that round and goes on", () => {
    const { g, p } = start()
    const other = P.find((x) => x !== p)!
    const cursed = g.s.curse!.cardId!
    expect(cursed).not.toBe(g.s.turn!.hand[0])
    // Only the active player's phone knows where it is.
    expect(JSON.stringify(publicView(g.s))).not.toContain(cursed)
    expect(privateView(g.s, p).cursed).toBe(cursed)
    expect(privateView(g.s, other).cursed).toBeNull()
    while (!g.s.turn!.curse) { g.ctx.now += 1000; g.act(p, { type: "correct" }) }
    const t = g.s.turn!
    const left = t.curse!.leftMs
    expect(t.hand[0]).toBe(cursed)
    expect(t.endsAt).toBeNull()
    expect(CURSES.find((c) => c.key === t.curse!.key)!.rounds).toContain("descrever")
    expect(privateView(g.s, p).cursed).toBe(cursed)
    // Stopped: no taps, no time up, however long they take to read it.
    g.ctx.now += 120_000
    for (const a of ["correct", "skip", "swap"] as const) expect(err(() => g.act(p, { type: a }))).toBe("curse_open")
    expect(err(() => g.act(p, { type: "timeUp" }))).toBe("too_early")
    expect(err(() => g.act(other === g.s.hostId ? P.find((x) => x !== p && x !== other)! : other, { type: "curseGo" }))).toBe("not_your_turn")
    g.act(p, { type: "curseGo" })
    expect(g.s.turn!.endsAt).toBe(g.ctx.now + left)
    expect(privateView(g.s, p).cursed).toBeNull()
    const endsAt = g.s.turn!.endsAt
    g.ctx.now += 500
    g.act(TV, { type: "curseGo" }) // a second tap changes nothing
    expect(g.s.turn!.endsAt).toBe(endsAt)
    // No second one in the same round; the forfeit stays on screen until the turn ends.
    while (g.s.phase === "turnActive") { g.ctx.now += 10; g.act(p, { type: "correct" }) }
    expect(publicView(g.s).turn!.curse).toMatchObject({ open: false })
    g.act(p, { type: "confirmReview" })
    expect(g.s.roundIndex).toBe(1)
    expect(g.s.turn!.curse ?? null).toBeNull()
    expect(g.s.curse).toEqual({ cardId: null, used: false })
  })

  it("also comes out on a skip, and never right after the golden papelito", () => {
    const { g, p } = start()
    g.s.curse!.cardId = g.s.bowl[0]
    g.act(p, { type: "skip" })
    expect(g.s.turn!.curse!.open).toBe(true)
    for (let i = 0; i < 40; i++) {
      const x = start({ golden: true }).g.s
      const all = [x.turn!.hand[0], ...x.bowl]
      expect(all[all.indexOf(x.curse!.cardId!) - 1]).not.toBe(x.golden)
    }
  })

  it("waits for another turn when the time is nearly over, and is off by default", () => {
    const { g, p } = start()
    g.s.curse!.cardId = g.s.bowl[0]
    g.ctx.now += 58_500
    g.act(p, { type: "correct" })
    expect(g.s.turn!.curse ?? null).toBeNull()
    expect(g.s.curse!.used).toBe(false)
    expect(setup().s.curse ?? null).toBeNull()
  })

  it("has enough forfeits for every round", () => {
    for (const r of ["descrever", "mimica", "umaPalavra", "barulho"] as const) expect(CURSES.filter((c) => c.rounds.includes(r)).length).toBeGreaterThan(5)
  })
})

describe("removing a player", () => {
  it("lets the rest go on, or goes back to the lobby when too few are left", () => {
    const ctx = makeCtx()
    let s = createRoom("ABCD", TV, { cardsPerPlayer: 1 }, ctx)
    const act = (a: string, x: Action) => (s = apply(s, a, x, ctx))
    const five = [...P, "edu"]
    for (const p of five) act(p, { type: "join", name: p, avatar: `av-${p}` })
    act(TV, { type: "startWriting" })
    for (const p of P) act(p, { type: "submitCards", texts: [`w-${p}`] })
    expect(err(() => act(TV, { type: "startTeams" }))).toBe("waiting_for_cards")
    act(TV, { type: "kick", playerId: "edu" })
    act(TV, { type: "startTeams" })
    expect(s.phase).toBe("teams")
  })
  it("back in the lobby the papelitos are kept, unless the rules change", () => {
    const g = createRoom("ABCD", TV, { cardsPerPlayer: 1 }, makeCtx())
    const ctx = makeCtx()
    let s = g
    const act = (a: string, x: Action) => (s = apply(s, a, x, ctx))
    for (const p of P) act(p, { type: "join", name: p, avatar: `av-${p}` })
    act(TV, { type: "startWriting" })
    act("ana", { type: "submitCards", texts: ["x"] })
    act(TV, { type: "kick", playerId: "duda" })
    expect(s.phase).toBe("lobby")
    expect(s.cards).toHaveLength(1)
    act(TV, { type: "updateSettings", settings: { mode: "letter", letter: "B" } })
    expect(s.cards).toHaveLength(0)
  })
})

describe("server clock", () => {
  it("ignores slow replies, which would throw the clock off", async () => {
    const { sampleClock, clockOffset } = await import("./net/client")
    sampleClock(10_050, 0, 100) // fast: offset 10000
    sampleClock(13_100, 100, 3100) // a server waking up: would say 11500
    expect(clockOffset()).toBe(10_000)
  })
})

describe("views", () => {
  it("never leaks card text to the public or to non-active players", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    const pub = JSON.stringify(publicView(g.s))
    for (const c of g.s.cards) expect(pub).not.toContain(c.text)
    const other = P.find((x) => x !== p)!
    expect(privateView(g.s, other).hand).toEqual([])
    expect(privateView(g.s, p).hand.length).toBe(1)
  })

  it("host can skip the active player before the turn starts", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    const team = g.s.turn!.team
    g.act(TV, { type: "hostSkipPlayer" })
    expect(g.s.turn!.playerId).not.toBe(p)
    expect(g.s.turn!.team).toBe(team)
    g.act(TV, { type: "hostPassTurn" })
    expect(g.s.turn!.team).not.toBe(team)
  })
})

describe("instant next card (optimistic play)", () => {
  it("the phone's local replay always matches the server", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = setup(4)
      const p = g.s.turn!.playerId
      g.act(p, { type: "startTurn" })
      const pv = privateView(g.s, p)
      let local: LocalHand = { hand: pv.hand, upcoming: pv.upcoming, guessed: 0 }
      const rnd = seeded(seed)
      let count = 0
      for (let i = 0; i < 30 && g.s.phase === "turnActive"; i++) {
        const opts: ("correct" | "skip" | "swap")[] = ["correct", "correct", "skip", "swap"]
        const a = opts[Math.floor(rnd() * opts.length)]
        const next = applyHand(local, a)
        let serverOk = true
        try {
          g.act(p, { type: a })
        } catch {
          serverOk = false
        }
        expect(serverOk).toBe(next !== null)
        if (!next) continue
        local = next
        count++
        if (g.s.phase !== "turnActive") break
        const sv = privateView(g.s, p)
        expect(local.hand.map((c) => c.id)).toEqual(sv.hand.map((c) => c.id))
        expect(local.upcoming.map((c) => c.id)).toEqual(sv.upcoming.map((c) => c.id))
        expect(sv.actions).toBe(count)
      }
    }
  })

  it("only the active player gets the upcoming queue", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    expect(privateView(g.s, p).upcoming.length).toBe(7)
    const other = P.find((x) => x !== p)!
    expect(privateView(g.s, other).upcoming).toEqual([])
    expect(JSON.stringify(publicView(g.s))).not.toContain(privateView(g.s, p).upcoming[0].text)
  })
})

describe("bowl randomness", () => {
  it("the next player never starts with a card seen in the previous turn (when there are others)", () => {
    let checked = 0
    for (let seed = 1; seed <= 60; seed++) {
      const g = setup(4)
      g.ctx.rng = seeded(seed * 7919)
      for (let turn = 0; turn < 6 && g.s.phase !== "ended"; turn++) {
        const p = g.s.turn!.playerId
        const bowlBefore = new Set(g.s.bowl)
        g.act(p, { type: "startTurn" })
        const first = privateView(g.s, p).hand[0]?.id
        const recent = g.s.recent ?? []
        const freshAvailable = [...bowlBefore].some((id) => !recent.includes(id))
        if (first && freshAvailable) {
          expect(recent).not.toContain(first)
          checked++
        }
        // guess one, skip one, then let the time run out: the skipped/held cards go back
        g.act(p, { type: "correct" })
        if (privateView(g.s, p).upcoming.length) g.act(p, { type: "skip" })
        g.ctx.now += 61_000
        g.act(p, { type: "timeUp" })
        g.act(p, { type: "confirmReview" })
      }
    }
    expect(checked).toBeGreaterThan(200)
  })

  it("still deals every card and keeps the order unpredictable", () => {
    const firsts = new Set<string>()
    for (let seed = 1; seed <= 30; seed++) {
      const g = setup(4)
      g.ctx.rng = seeded(seed * 104729)
      const p = g.s.turn!.playerId
      g.act(p, { type: "startTurn" })
      const pv = privateView(g.s, p)
      expect(pv.hand.length + pv.upcoming.length).toBe(16)
      firsts.add(pv.hand[0].text)
    }
    expect(firsts.size).toBeGreaterThan(8)
  })
})

describe("tie-break", () => {
  function tiedGame(players: string[]) {
    const ctx = makeCtx()
    let s = createRoom("ABCD", TV, { cardsPerPlayer: 1 }, ctx)
    const act = (actor: string, a: Action) => { s = apply(s, actor, a, ctx); if (a.type === "startTurn") ctx.now += TURN_INTRO_MS; return s }
    for (const p of players) act(p, { type: "join", name: p, avatar: `av-${p}` })
    act(TV, { type: "startWriting" })
    players.forEach((p, i) => act(p, { type: "submitCards", texts: [`w${i}`] }))
    act(TV, { type: "startTeams" })
    act(TV, { type: "startGame" })
    while (s.phase !== "tiebreak" && s.phase !== "ended") {
      if (s.phase === "voting") { act(TV, { type: "closeVoting" }); continue }
      const p = s.turn!.playerId
      act(p, { type: "startTurn" })
      while (s.phase === "turnActive") act(p, { type: "correct" })
      if (s.roundIndex === s.rounds.length - 1 && s.bowl.length === 0) {
        // Last confirm of the game: make it a tie.
        const gained = s.turn!.guessed.length
        s.scores = s.turn!.team === 0 ? [10 - gained, 10] : [10, 10 - gained]
      }
      act(p, { type: "confirmReview" })
    }
    const team = (t: Team) => s.players.filter((p) => p.team === t).map((p) => p.id)
    return { ctx, act, get s() { return s }, team }
  }

  it("a tie at the end starts the tie-break instead of ending", () => {
    const g = tiedGame(P)
    expect(g.s.phase).toBe("tiebreak")
    expect(publicView(g.s).tiebreak!.stage).toBe("pick")
  })

  it("full flow: roles, writing, dealing, timing and the faster team wins", () => {
    const g = tiedGame(["a", "b", "c", "d", "e", "f"])
    const t0 = g.team(0)
    g.act(t0[0], { type: "tbClaim", role: "mimer" })
    expect(err(() => g.act(t0[1], { type: "tbClaim", role: "mimer" }))).toBe("role_taken")
    g.act(t0[1], { type: "tbClaim", role: "writer" })
    g.act(TV, { type: "tbRandomRoles" })
    const tb = () => g.s.tiebreak!
    expect(tb().stage).toBe("write")
    g.act(tb().writer[0]!, { type: "tbWrite", text: "Pelé" })
    g.act(tb().writer[1]!, { type: "tbWrite", text: "Titanic" })
    expect(tb().stage).toBe("play")
    // nobody sees a word before the run starts, and the public view never has the words
    for (const p of g.s.players) expect(privateView(g.s, p.id).tbWord).toBeNull()
    expect(JSON.stringify(publicView(g.s))).not.toMatch(/Pelé|Titanic/)

    const first = tb().order[0]
    const second = tb().order[1]
    const m1 = tb().mimer[first]!
    g.act(m1, { type: "tbStart" })
    const word1 = privateView(g.s, m1).tbWord
    expect(word1).toBe(tb().written[tb().assign![first]])
    // the writer of that word, if on the same team, is told not to guess
    const w = tb().writer[tb().assign![first]]!
    expect(privateView(g.s, w).tbDontGuess).toBe(tb().assign![first] === first)
    g.ctx.now += 20_000
    g.act(m1, { type: "tbGot" })
    // accidental tap: undo, then the real one
    g.act(m1, { type: "tbUndo" })
    g.ctx.now += 5_000
    g.act(m1, { type: "tbGot" })
    expect(tb().runs[first].elapsedMs).toBe(25_000)

    const m2 = tb().mimer[second]!
    g.act(m2, { type: "tbStart" })
    expect(err(() => g.act(m1, { type: "tbUndo" }))).toBe("too_late")
    g.ctx.now += 30_000
    g.act(m2, { type: "tbGot" })
    g.act(TV, { type: "tbResult" })
    expect(g.s.phase).toBe("ended")
    expect(publicView(g.s).tiebreakWinner).toBe(first)
    expect(publicView(g.s).tiebreakHistory[0].runs.map((r) => r.text).sort()).toEqual(["Pelé", "Titanic"])
  })

  it("teams of 2 always get the other team's word", () => {
    for (let i = 0; i < 10; i++) {
      const g = tiedGame(P)
      g.act(TV, { type: "tbRandomRoles" })
      g.act(g.s.tiebreak!.writer[0]!, { type: "tbWrite", text: "x" })
      g.act(g.s.tiebreak!.writer[1]!, { type: "tbWrite", text: "y" })
      expect(g.s.tiebreak!.assign).toEqual([1, 0])
    }
  })

  it("if both teams run out of time, a new attempt starts with new roles", () => {
    const g = tiedGame(P)
    g.act(TV, { type: "tbRandomRoles" })
    g.act(g.s.tiebreak!.writer[0]!, { type: "tbWrite", text: "x" })
    g.act(g.s.tiebreak!.writer[1]!, { type: "tbWrite", text: "y" })
    for (const i of [0, 1]) {
      const team = g.s.tiebreak!.order[i]
      g.act(g.s.tiebreak!.mimer[team]!, { type: "tbStart" })
      expect(err(() => g.act(TV, { type: "tbTimeUp" }))).toBe("too_early")
      g.ctx.now += 61_000
      g.act(TV, { type: "tbTimeUp" })
    }
    g.act(TV, { type: "tbResult" })
    expect(g.s.phase).toBe("tiebreak")
    expect(g.s.tiebreak!.attempt).toBe(2)
    expect(g.s.tiebreak!.stage).toBe("pick")
    expect(g.s.tiebreakHistory!.length).toBe(1)
  })
})

export type { State }

describe("letter mode", () => {
  function room(settings: Record<string, unknown>) {
    const ctx = makeCtx()
    let s = createRoom("ABCD", TV, settings, ctx)
    const act = (actor: string, a: Action) => { s = apply(s, actor, a, ctx); if (a.type === "startTurn") ctx.now += TURN_INTRO_MS; return s }
    for (const p of P) act(p, { type: "join", name: p, avatar: `av-${p}` })
    return { get s() { return s }, act }
  }

  it("keeps a chosen letter and draws one for '?'", () => {
    expect(room({ mode: "letter", letter: "m" }).s.settings.letter).toBe("M")
    const l = room({ mode: "letter", letter: "?" }).s.settings.letter!
    expect(RANDOM_LETTERS).toContain(l)
    expect(room({}).s.settings).toMatchObject({ mode: "classic", letter: null })
  })

  it("only accepts papelitos that start with the letter (accents and case ignored)", () => {
    const r = room({ mode: "letter", letter: "E", cardsPerPlayer: 2 })
    r.act(TV, { type: "startWriting" })
    expect(err(() => r.act(P[0], { type: "submitCards", texts: ["Elefante", "Avião"] }))).toBe("wrong_letter")
    r.act(P[0], { type: "submitCards", texts: ["élvis", "\"Ébano\""] })
    expect(r.s.cards.length).toBe(2)
  })

  it("host can draw another letter in the lobby, and classic mode ignores letters", () => {
    const r = room({ mode: "letter", letter: "Z" })
    r.act(TV, { type: "updateSettings", settings: { letter: "?" } })
    expect(RANDOM_LETTERS).toContain(r.s.settings.letter!)
    r.act(TV, { type: "updateSettings", settings: { mode: "classic" } })
    expect(r.s.settings.letter).toBeNull()
  })

  it("firstLetter handles cedilla and leading symbols", () => {
    expect(firstLetter("Çaçula")).toBe("C")
    expect(firstLetter("  ¿Ñandu")).toBe("N")
    expect(firstLetter("123")).toBe("")
  })
})
