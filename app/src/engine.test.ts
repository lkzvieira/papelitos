import { describe, expect, it } from "vitest"
import {
  apply,
  applyHand,
  type LocalHand,
  createRoom,
  GameError,
  privateView,
  publicView,
  type Action,
  type Ctx,
  type State,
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
  const act = (actor: string, a: Action) => (s = apply(s, actor, a, ctx))
  for (const p of P) act(p, { type: "join", name: p, avatar: "coxinha" })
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
    expect(s.settings).toEqual({ cardsPerPlayer: 4, secondsPerTurn: 60, lang: "pt" })
    expect(err(() => apply(s, "ana", { type: "startWriting" }, ctx))).toBe("not_enough_players")
    expect(err(() => apply(s, "bia", { type: "join", name: "ana", avatar: "x" }, ctx))).toBe("name_taken")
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

  it("plays all 4 rounds (including barulho) and ends", () => {
    const g = setup()
    const seen: string[] = []
    let guard = 0
    while (g.s.phase !== "ended" && guard++ < 50) {
      seen.push(g.s.rounds[g.s.roundIndex])
      const p = emptyBowl(g, 100)
      g.act(p, { type: "confirmReview" })
    }
    expect(g.s.phase).toBe("ended")
    expect(new Set(seen)).toEqual(new Set(["descrever", "umaPalavra", "mimica", "barulho"]))
    expect(g.s.scores[0] + g.s.scores[1]).toBe(32)
    expect(publicView(g.s).allWords!.length).toBe(8)
  })

  it("play again keeps players and asks for new cards", () => {
    const g = setup()
    while (g.s.phase !== "ended") {
      const p = emptyBowl(g, 100)
      g.act(p, { type: "confirmReview" })
    }
    g.act(TV, { type: "playAgain" })
    expect(g.s.phase).toBe("writing")
    expect(g.s.players.length).toBe(4)
    expect(g.s.cards.length).toBe(0)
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

export type { State }
