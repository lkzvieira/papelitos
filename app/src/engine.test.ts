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

function setup(cardsPerPlayer = 2, secondsPerTurn = 60) {
  const ctx = makeCtx()
  let s = createRoom("ABCD", TV, { cardsPerPlayer, secondsPerTurn }, ctx)
  const act = (actor: string, a: Action) => {
    s = apply(s, actor, a, ctx)
    // Skip the bowl's intro: the clock starts TURN_INTRO_MS after "start".
    if (a.type === "startTurn") ctx.now += TURN_INTRO_MS
    return s
  }
  for (const p of P) act(p, { type: "join", name: p, avatar: `av-${p}` })
  act(TV, { type: "startWriting" })
  P.forEach((p, i) =>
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
  it("allows one parked card, swapping, and re-enables skip after a correct", () => {
    const g = setup()
    const p = g.s.turn!.playerId
    g.act(p, { type: "startTurn" })
    const first = privateView(g.s, p).hand[0].id
    g.act(p, { type: "skip" })
    let hand = privateView(g.s, p).hand
    expect(hand.length).toBe(2)
    expect(hand[1].id).toBe(first)
    expect(publicView(g.s).turn!.skipInUse).toBe(true)
    expect(err(() => g.act(p, { type: "skip" }))).toBe("skip_used")

    g.act(p, { type: "swap" })
    expect(privateView(g.s, p).hand[0].id).toBe(first)

    g.act(p, { type: "correct" }) // guesses `first`, parked one becomes current
    hand = privateView(g.s, p).hand
    expect(hand.length).toBe(1)
    expect(g.s.turn!.guessed).toEqual([first])
    g.act(p, { type: "skip" }) // allowed again
    expect(privateView(g.s, p).hand.length).toBe(2)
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
  function toVote(tie = false) {
    const g = setup()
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

  it("starts after round 4, shows every papelito and checks the picks", () => {
    const g = toVote()
    const v = publicView(g.s).voting!
    expect(v.papelitos.length).toBe(8)
    expect(v.durationMs).toBe(60_000)
    const [own] = cardsBy(g, "ana")
    const others = g.s.cards.filter((c) => c.authorId !== "ana").map((c) => c.id)
    expect(err(() => g.act("ana", { type: "vote", picks: [own, others[0], others[1]] }))).toBe("own_papelito")
    expect(err(() => g.act("ana", { type: "vote", picks: [others[0], others[1]] }))).toBe("bad_vote")
    expect(err(() => g.act("ana", { type: "vote", picks: [others[0], others[0], others[1]] }))).toBe("bad_vote")
    g.act("ana", { type: "vote", picks: others.slice(0, 3) })
    expect(publicView(g.s).voting!.voted).toEqual(["ana"])
    expect(privateView(g.s, "ana").myVote).toEqual(others.slice(0, 3))
    g.act("ana", { type: "unvote" })
    expect(publicView(g.s).voting!.voted).toEqual([])
  })

  it("closes when everyone voted: 3/2/1 to the authors' teams, ties share the place", () => {
    const g = toVote()
    const [d0] = cardsBy(g, "duda"), [c0] = cardsBy(g, "caio"), [b0] = cardsBy(g, "bia"), [a0] = cardsBy(g, "ana")
    // duda's card: 3+3+3 = 9 → 1st. caio's and bia's: tie for 2nd. ana's: 3rd.
    g.act("ana", { type: "vote", picks: [d0, c0, b0] })
    g.act("bia", { type: "vote", picks: [d0, c0, a0] })
    g.act("caio", { type: "vote", picks: [d0, b0, a0] })
    expect(g.s.phase).toBe("voting")
    g.act("duda", { type: "vote", picks: [b0, c0, a0] })
    // tally: d0 9, c0 2+2+2=6, b0 1+2+3=6, a0 1+1+1=3
    const r = publicView(g.s).voteResult!
    expect(r.podium.map((x) => [x.cardId, x.place, x.votes, x.bonus])).toEqual(
      expect.arrayContaining([[d0, 1, 9, 3], [c0, 2, 6, 2], [b0, 2, 6, 2], [a0, 3, 3, 1]]),
    )
    expect(r.podium.length).toBe(4)
    const pts: [number, number] = [0, 0]
    pts[teamOf(g, "duda")] += 3; pts[teamOf(g, "caio")] += 2; pts[teamOf(g, "bia")] += 2; pts[teamOf(g, "ana")] += 1
    expect(r.points).toEqual(pts)
    expect(g.s.scores).toEqual([17 + pts[0], 16 + pts[1]])
    expect(g.s.phase).toBe(g.s.scores[0] === g.s.scores[1] ? "tiebreak" : "ended")
  })

  it("the tie check happens after the vote", () => {
    const g = toVote(true)
    const t1 = g.s.players.filter((p) => p.team === 1).map((p) => p.id)
    const t0 = g.s.players.filter((p) => p.team === 0).map((p) => p.id)
    // Only team 0's voters vote, for a team 1 papelito → team 1 gets 3 and wins.
    const target = cardsBy(g, t1[0])[0]
    for (const v of t0) {
      const rest = g.s.cards.filter((c) => c.authorId !== v && c.id !== target).map((c) => c.id)
      g.act(v, { type: "vote", picks: [target, rest[0], rest[1]] })
    }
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
