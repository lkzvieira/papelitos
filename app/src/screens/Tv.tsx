import { useEffect, useRef, useState, type ReactNode } from "react"
import { useAppSettings } from "../net/settings"
import { backToSetup } from "./Home"
import { QRCodeSVG } from "qrcode.react"
import { categoryLabel, extrasOf, LIMITS, type PublicView, type Team } from "../../../supabase/functions/_shared/engine"
import { dict, LangContext, LangPicker, useT } from "../i18n"
import type { GameConn } from "../net/client"
import { Avatar, Bowl } from "../ui/avatars"
import { useKeepAwake } from "../ui/keepAwake"
import { HowToPlayButton } from "../ui/HowToPlay"
import { CurseDrop, CurseNote, CurseReveal } from "../ui/Curse"
import { TvTiebreak, useTiebreakTime, useTiebreakTimeUp } from "./Tiebreak"
import { TvVoting, useVoteTime, useVoteTimeUp } from "./Vote"
import { FinalScore } from "./FinalScore"
import { RankList, useRanking } from "../ui/Ranking"
import { FoldedPaper } from "../ui/FoldedPaper"
import { rich } from "../ui/icons"
import {
  playerName,
  Scoreboard,
  Timer,
  Toast,
  useBellOnTimeUp,
  useRoom,
  useRounds,
  useSend,
  useTeams,
  useTimeLeft,
  goldenChime,
  useStealLeft,
  useTimeUpReporter,
} from "../ui/common"

const shortUrl = (u: string) => u.replace(/^https?:\/\//, "").replace(/#.*$/, "")

export function TvScreen({ conn, joinUrl, fallbackLang = "pt" }: { conn: GameConn; joinUrl: string; fallbackLang?: "pt" | "en" }) {
  const { pub } = useRoom(conn)
  const { send, error, busy } = useSend(conn)
  const msLeft = useTimeLeft(pub, conn)
  useTimeUpReporter(pub, conn, msLeft, true)
  useBellOnTimeUp(pub)
  // Keeps the TV awake in the background (wake lock + silent video); no button on screen.
  useKeepAwake()
  const tbTime = useTiebreakTime(pub, conn)
  useTiebreakTimeUp(conn, tbTime, true, pub?.settings.sound)
  const voteTime = useVoteTime(pub, conn)
  useVoteTimeUp(conn, voteTime, true)
  const stealLeft = useStealLeft(pub, conn)

  if (!pub) return <div className="tv center"><Bowl mood="sleepy" /><p>{dict(fallbackLang).connecting}</p></div>

  return (
    <LangContext.Provider value={pub.settings.lang}>
      <TvBody pub={pub} send={send} busy={busy} msLeft={msLeft} joinUrl={joinUrl} error={error} tbTime={tbTime} voteTime={voteTime} ranking={conn.ranking} stealLeft={stealLeft} />
    </LangContext.Provider>
  )
}

type Send = ReturnType<typeof useSend>["send"]

function TvBody({ pub, send, busy, msLeft, joinUrl, error, tbTime, voteTime, ranking, stealLeft }: {
  pub: PublicView; send: Send; busy: boolean; msLeft: number; joinUrl: string; error: string | null
  tbTime: ReturnType<typeof useTiebreakTime>; voteTime: ReturnType<typeof useVoteTime>
  ranking: GameConn["ranking"]; stealLeft: number
}) {
  const L = useT()
  const ROUNDS = useRounds()
  const round = ROUNDS[pub.rounds[pub.roundIndex]]
  const inGame = ["turnReady", "turnActive", "steal", "review"].includes(pub.phase)
  // A round is starting: first the scoreboard of the round that just ended (from round 2 on),
  // then the intro of the new round, which stays until the player taps Start.
  const startKey = pub.phase === "turnReady" && pub.turnsThisRound === 0 ? `${pub.game}-${pub.roundIndex}` : null
  const [scoreSeen, setScoreSeen] = useState<string | null>(null)
  const showScore = !!startKey && pub.roundIndex > 0 && scoreSeen !== startKey
  const showIntro = !!startKey && !showScore
  // End of game: the animated final score plays once, then the awards.
  const [finalSeen, setFinalSeen] = useState<number | null>(null)
  const [sa, sb] = pub.scores
  const winner: Team | null = sa === sb ? pub.tiebreakWinner : sa > sb ? 0 : 1
  const showFinal = pub.phase === "ended" && winner !== null && finalSeen !== pub.game
  const bg = showScore ? "#5b4bc4" : inGame ? round.color : pub.phase === "tiebreak" ? "#e8505b" : "#5b4bc4"
  return (
    <div className="tv" style={{ ["--round" as any]: bg }}>
      {(showScore || showIntro) && (
        <div key={`${startKey}-${showScore ? "s" : "i"}`} className="round-disc" aria-hidden="true">
          <span />
        </div>
      )}
      <header className="tv-top">
        <div className="pill clay">
          {L.room} <b>{pub.code}</b>
        </div>
        {inGame && (
          <div className="pill clay round-pill">
            Round {pub.roundIndex + 1}/{pub.rounds.length} · {round.name}
          </div>
        )}
        <HowToPlayButton settings={pub.settings} />
        {(pub.phase === "ended" || pub.phase === "tiebreak") && <Scoreboard pub={pub} compact />}
      </header>
      <main className="tv-main">
        {pub.phase === "lobby" && <Lobby pub={pub} joinUrl={joinUrl} send={send} busy={busy} />}
        {pub.phase === "writing" && <Writing pub={pub} send={send} busy={busy} />}
        {pub.phase === "teams" && <Teams pub={pub} send={send} busy={busy} />}
        {showScore && <RoundScore key={startKey} pub={pub} onDone={() => setScoreSeen(startKey)} />}
        {showIntro && <RoundIntro key={startKey} pub={pub} send={send} />}
        {pub.phase === "turnReady" && !startKey && <TurnReady pub={pub} send={send} />}
        {pub.phase === "turnActive" && <TurnActive pub={pub} msLeft={msLeft} />}
        {pub.phase === "steal" && <StealTv pub={pub} send={send} msLeft={stealLeft} />}
        {pub.phase === "review" && <Review pub={pub} send={send} />}
        {pub.phase === "voting" && pub.voting && <TvVoting pub={pub} send={send} time={voteTime} />}
        {pub.phase === "tiebreak" && <TvTiebreak pub={pub} send={send} time={tbTime} />}
        {pub.phase === "ended" && !showFinal && <Ended pub={pub} send={send} ranking={ranking} />}
      </main>
      {pub.phase !== "lobby" && joinUrl && <footer className="tv-foot">{L.footer(shortUrl(joinUrl), pub.code)}</footer>}
      <GoldenFlash pub={pub} sound />
      <CurseReveal pub={pub} onGo={() => send({ type: "curseGo" })} />
      {showFinal && <FinalScore key={pub.game} pub={pub} winner={winner!} onDone={() => setFinalSeen(pub.game)} />}
      <Toast text={error} />
    </div>
  )
}

/** Shrinks a block as the room fills up, so up to 20 players fit the TV without scrolling. */
export function crowdScale(n: number, steps: [number, number][]): string | undefined {
  for (const [over, em] of steps) if (n > over) return `${em}em`
  return undefined
}

function PlayerCloud({ pub, dim, send }: { pub: PublicView; dim?: (id: string) => boolean; send: Send }) {
  const L = useT()
  // Click a player to remove them (someone left, or joined twice); a second click confirms.
  const [armed, setArmed] = useState<string | null>(null)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(null), 3500)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <div className={`cloud ${pub.players.length <= 10 ? "roomy" : ""}`} style={{ fontSize: crowdScale(pub.players.length, [[14, 0.66], [10, 0.78]]) }}>
      {pub.players.map((p) => (
        <button key={p.id} title={L.removePlayer} className={`cloud-item ${armed === p.id ? "armed" : dim?.(p.id) ? "dim" : ""}`}
          onClick={() => { if (armed === p.id) { setArmed(null); send({ type: "kick", playerId: p.id }) } else setArmed(p.id) }}>
          <Avatar id={p.avatar} size={72} bounce />
          <span>
            {armed === p.id ? L.removeAsk : p.name}
            {p.id === pub.hostId && <> {rich("👑")}</>}
          </span>
        </button>
      ))}
    </div>
  )
}

function Lobby({ pub, joinUrl, send, busy }: { pub: PublicView; joinUrl: string; send: Send; busy: boolean }) {
  const L = useT()
  const s = pub.settings
  const enough = pub.players.length >= LIMITS.minPlayers
  // Back to the previous screen (room setup), with the room's current choices.
  const [confirmBack, setConfirmBack] = useState(false)
  useEffect(() => {
    if (!confirmBack) return
    const t = setTimeout(() => setConfirmBack(false), 4000)
    return () => clearTimeout(t)
  }, [confirmBack])
  const back = () => {
    if (pub.players.length > 0 && !confirmBack) return setConfirmBack(true)
    backToSetup({ cardsPerPlayer: s.cardsPerPlayer, secondsPerTurn: s.secondsPerTurn, mode: s.mode, letter: s.mode === "letter" ? s.letter ?? null : null, extras: extrasOf(pub), sound: s.sound })
  }
  return (
    <div className="lobby">
      {joinUrl && (
        <button className={`btn small tv-back ${confirmBack ? "warn" : ""}`} onClick={back}>
          {confirmBack ? L.backConfirm : `‹ ${L.backPrev}`}
        </button>
      )}
      {!joinUrl ? (
        <div className="join-box clay">
          <div>
            <div className="code">DEMO</div>
            <div className="muted">{L.demoBox}<br />{L.demoBox2}</div>
          </div>
        </div>
      ) : (
        <div className="join-box clay">
          <QRCodeSVG value={joinUrl} size={180} bgColor="#fff8e7" fgColor="#2b1d3a" />
          <div>
            <div className="muted">{L.joinByPhone}</div>
            <div className="url">{shortUrl(joinUrl)}</div>
            <div className="muted">{L.codeLabel}</div>
            <div className="code">{pub.code}</div>
          </div>
        </div>
      )}
      <div className="lobby-side">
        <h1 className="title">Papelitos</h1>
        {pub.players.length === 0 ? <p className="big-hint">{L.waitingPeople}</p> : <PlayerCloud pub={pub} send={send} />}
        <LangPicker value={s.lang} disabled={busy} onChange={(lang) => send({ type: "updateSettings", settings: { lang } })} />
        <ModeTags pub={pub} />
        {s.mode === "letter" && s.letter && <LetterBanner letter={s.letter} onReroll={() => send({ type: "updateSettings", settings: { letter: "?" } })} busy={busy} />}
        {s.mode === "category" && <CategoryIdeasTv pub={pub} />}
        <button className="btn clay primary huge" disabled={busy || !enough} onClick={() => send({ type: "startWriting" })}>
          {enough ? L.start : L.missingPlayers(LIMITS.minPlayers - pub.players.length)}
        </button>
      </div>
    </div>
  )
}

export function Stepper({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void
}) {
  const L = useT()
  return (
    <div className="stepper clay">
      <div className="muted">{label}</div>
      <div className="stepper-row">
        <button className="btn round" aria-label={L.decrease} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}><svg viewBox="0 0 24 24" width="0.9em" height="0.9em" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" /></svg></button>
        <b>{value}</b>
        <button className="btn round" aria-label={L.increase} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}><svg viewBox="0 0 24 24" width="0.9em" height="0.9em" aria-hidden="true"><path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" /></svg></button>
      </div>
    </div>
  )
}

function Writing({ pub, send, busy }: { pub: PublicView; send: Send; busy: boolean }) {
  const L = useT()
  const done = pub.submitted.length === pub.players.length
  return (
    <div className="center stack">
      <Bowl size={200} mood={done ? "cheer" : "happy"} />
      <h1 className="title">{L.writeYours}</h1>
      {pub.settings.mode === "letter" && pub.settings.letter && <LetterBanner letter={pub.settings.letter} />}
      {pub.settings.mode === "category" && pub.category && (
        <CategoryBanner name={categoryLabel(pub.category, pub.settings.lang)} busy={busy}
          onReroll={pub.submitted.length === 0 ? () => send({ type: "redrawCategory" }) : undefined} />
      )}
      <p className="big-hint">{L.perPersonReady(pub.settings.cardsPerPlayer, pub.submitted.length, pub.players.length)}</p>
      <PlayerCloud pub={pub} send={send} dim={(id) => !pub.submitted.includes(id)} />
      <button className="btn clay primary huge" disabled={!done || busy} onClick={() => send({ type: "startTeams" })}>
        {done ? L.drawTeams : L.waitingAll}
      </button>
    </div>
  )
}

function Teams({ pub, send, busy }: { pub: PublicView; send: Send; busy: boolean }) {
  const L = useT()
  const TEAMS = useTeams()
  return (
    <div className="center stack">
      <h1 className="title">{L.theTeams}</h1>
      <div className="teams" style={{ fontSize: crowdScale(pub.players.length, [[14, 0.8], [10, 0.9]]) }}>
        {([0, 1] as Team[]).map((t) => (
          // With more than 5 per team, the names go in two columns.
          <div key={t} className={`team-col clay ${pub.players.filter((p) => p.team === t).length > 5 ? "two" : ""}`} style={{ background: TEAMS[t].color, color: TEAMS[t].dark }}>
            <h2>{TEAMS[t].name}</h2>
            {pub.players.filter((p) => p.team === t).sort((a, b) => a.seq - b.seq).map((p) => (
              <button key={p.id} className="team-player" title={L.switchTeam} onClick={() => send({ type: "movePlayer", playerId: p.id })}>
                <Avatar id={p.avatar} size={48} /> {p.name}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className="muted">{L.tapToSwitch}</p>
      <div className="row">
        <button className="btn clay" disabled={busy} onClick={() => send({ type: "shuffleTeams" })}>{L.reshuffle}</button>
        <button className="btn clay primary huge" disabled={busy} onClick={() => send({ type: "startGame" })}>{L.letsPlay}</button>
      </div>
    </div>
  )
}

function RoundCard({ pub }: { pub: PublicView }) {
  const r = useRounds()[pub.rounds[pub.roundIndex]]
  return (
    <div className="round-card clay">
      <div className="round-icon">{r.icon}</div>
      <div>
        <div className="muted">Round {pub.roundIndex + 1}</div>
        <div className="round-name">{r.name}</div>
        <div className="round-rule">{r.rule}</div>
      </div>
    </div>
  )
}

/** Full-screen intro of a round: its icon, name and rule, and who starts. Stays until Start. */
function RoundIntro({ pub, send }: { pub: PublicView; send: Send }) {
  const L = useT()
  const r = useRounds()[pub.rounds[pub.roundIndex]]
  const t = pub.turn!
  const p = pub.players.find((x) => x.id === t.playerId)!
  // Maldição: after the round's name, the purple papelito falls into the bowl.
  const [drop, setDrop] = useState<"wait" | "on" | "done">(extrasOf(pub).curse ? "wait" : "done")
  useEffect(() => {
    if (drop !== "wait") return
    const id = setTimeout(() => setDrop("on"), 2200)
    return () => clearTimeout(id)
  }, [drop])
  return (
    <div className="round-intro">
      {drop === "on" && <CurseDrop onDone={() => setDrop("done")} />}
      <div className="ri-label pop-in">{L.roundOf(pub.roundIndex + 1, pub.rounds.length)}</div>
      <div className="ri-icon pop-in"><span className="wiggle">{r.icon}</span></div>
      <h1 className="ri-name pop-in">{r.name}</h1>
      <div className="ri-rule clay pop-in">{r.rule}</div>
      <div className="ri-who">
        {t.carriedOver ? L.carried(p.name, Math.round(t.durationMs / 1000)) : <>{L.whoStarts} <b>{p.name}</b> · {L.tapStart}</>}
      </div>
      <div className="row host-row">
        <button className="btn small" onClick={() => send({ type: "hostSkipPlayer" })}>{L.skipPlayer}</button>
        <button className="btn small" onClick={() => send({ type: "hostPassTurn" })}>{L.passTurn}</button>
      </div>
    </div>
  )
}

/** Between rounds: the scoreboard counts up the points of the round that just ended. */
function RoundScore({ pub, onDone }: { pub: PublicView; onDone: () => void }) {
  const L = useT()
  const TEAMS = useTeams()
  const ended = pub.roundIndex - 1
  const r = useRounds()[pub.rounds[ended]]
  const gains = pub.roundScores?.[ended] ?? [0, 0]
  const before: [number, number] = [0, 0]
  for (const x of (pub.roundScores ?? []).slice(0, ended)) { before[0] += x[0]; before[1] += x[1] }
  const target: [number, number] = [before[0] + gains[0], before[1] + gains[1]]
  const [shown, setShown] = useState(before)
  const [beat, setBeat] = useState(false)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    let cur = before.slice() as [number, number]
    let timer = window.setTimeout(function step() {
      const next: [number, number] = [Math.min(cur[0] + 1, target[0]), Math.min(cur[1] + 1, target[1])]
      if (next[0] === cur[0] && next[1] === cur[1]) {
        timer = window.setTimeout(() => done.current(), 2200)
        return
      }
      cur = next
      setShown(next)
      setBeat((b) => !b)
      timer = window.setTimeout(step, 110)
    }, 1100)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [a, b] = shown
  const lead = a === b ? L.allTied : L.ahead(TEAMS[a > b ? 0 : 1].name, Math.abs(a - b))
  return (
    <div className="round-score">
      <div className="rs-head clay pop-in"><span>{r.icon}</span> {L.roundOver(ended + 1)}</div>
      <div className="rs-teams rise-in">
        {([0, 1] as Team[]).map((k) => (
          <div key={k} className="rs-team clay" style={{ background: TEAMS[k].color, color: TEAMS[k].dark }}>
            <div className="rs-name">{TEAMS[k].name}</div>
            <div key={beat ? "a" : "b"} className="rs-num tick">{shown[k]}</div>
            <div className="rs-gain">+{gains[k]} {L.thisRound}</div>
          </div>
        ))}
      </div>
      <div className="rs-lead">{lead}</div>
    </div>
  )
}

function TurnReady({ pub, send }: { pub: PublicView; send: Send }) {
  const L = useT()
  const TEAMS = useTeams()
  const t = pub.turn!
  const p = pub.players.find((x) => x.id === t.playerId)!
  return (
    <div className="center stack">
      <RoundCard pub={pub} />
      <div className="up-next">
        <Avatar id={p.avatar} size={120} bounce />
        <div>
          <div className="muted">{L.turnOf}</div>
          <div className="player-big">{p.name}</div>
          <div className="team-tag" style={{ background: TEAMS[t.team].color, color: TEAMS[t.team].dark }}>{TEAMS[t.team].name}</div>
        </div>
      </div>
      <p className="big-hint">{t.carriedOver ? L.carried(p.name, Math.round(t.durationMs / 1000)) : L.grabPhone}</p>
      <div className="row host-row">
        <button className="btn small" onClick={() => send({ type: "hostSkipPlayer" })}>{L.skipPlayer}</button>
        <button className="btn small" onClick={() => send({ type: "hostPassTurn" })}>{L.passTurn}</button>
      </div>
    </div>
  )
}

function TurnActive({ pub, msLeft }: { pub: PublicView; msLeft: number }) {
  const L = useT()
  const TEAMS = useTeams()
  const t = pub.turn!
  const p = pub.players.find((x) => x.id === t.playerId)!
  // The player cheers for a moment on every hit.
  const [cheer, setCheer] = useState(false)
  useEffect(() => {
    if (!t.guessedCount) return
    setCheer(true)
    const id = setTimeout(() => setCheer(false), 1400)
    return () => clearTimeout(id)
  }, [t.guessedCount])
  return (
    <div className="turn-tv">
      {/* With the list of guessed papelitos, the clock gets a little smaller so everything fits the TV. */}
      <div className={`turn-left ${t.guessedTexts?.length ? "with-list" : ""}`}>
      <Timer ms={msLeft} total={t.durationMs} big runKey={pub.phase === "turnActive" ? t.endsAt : null} />
      <div className="up-next">
        <span key={cheer ? t.guessedCount : 0} className={cheer ? "hop" : ""}><Avatar id={p.avatar} size={96} mood={cheer ? "h" : "n"} /></span>
        <div>
          <div className="player-big">{p.name}</div>
          <div className="team-tag" style={{ background: TEAMS[t.team].color, color: TEAMS[t.team].dark }}>
            {L.guesses(TEAMS[t.team].name)}
          </div>
        </div>
      </div>
      <CurseNote pub={pub} />
      <GuessedStrip texts={t.guessedTexts ?? []} />
      </div>
      <div className="turn-right">
        <div className="turn-bowl">
          <div key={`bowl-${t.guessedCount}`} className={t.guessedCount ? "hop" : ""}><Bowl size={320} mood={cheer ? "cheer" : "happy"} /></div>
          {/* Each hit: the guessed papelito jumps out of the bowl showing the word, then drops into the hit count. */}
          {t.guessedCount > 0 && t.guessedTexts?.length ? (
            <div key={`pop-${t.guessedCount}`} className="pop-paper" aria-live="polite">
              <span>{t.guessedTexts[t.guessedTexts.length - 1]}</span>
            </div>
          ) : null}
        </div>
        <div className="turn-counts">
          <div className="turn-count hit clay"><b>{t.guessedCount}</b> {L.hits(t.guessedCount)}</div>
          <div className="turn-count clay"><b>{pub.bowlCount}</b> {L.inBowl}</div>
        </div>
        <RoundCard pub={pub} />
      </div>
    </div>
  )
}

/** TV, during a turn: the papelitos already guessed in this turn, newest first (so everyone knows what's gone). */
function GuessedStrip({ texts }: { texts: string[] }) {
  const L = useT()
  if (!texts.length) return null
  const MAX = 6
  const shown = texts.slice(-MAX).reverse()
  const more = texts.length - shown.length
  return (
    <div className="guessed-strip">
      <div className="guessed-label">{L.guessedSoFar}</div>
      <div className="guessed-chips">
        {shown.map((w, i) => <span key={texts.length - i} className={`guessed-chip ${i === 0 ? "new" : ""}`}>{w}</span>)}
        {more > 0 && <span className="guessed-chip more">+{more}</span>}
      </div>
    </div>
  )
}

function Review({ pub, send }: { pub: PublicView; send: Send }) {
  const L = useT()
  const TEAMS = useTeams()
  const t = pub.turn!
  const words = t.review ?? []
  return (
    <div className="center stack">
      <h1 className="title">{t.endReason === "time" ? L.timeUp : L.bowlEmpty}</h1>
      <p className="big-hint">{L.checking(playerName(pub, t.playerId))}</p>
      {/* Up to 80 papelitos with 20 players: the words shrink so the list still fits the TV. */}
      <div className="words" style={{ fontSize: crowdScale(words.length, [[60, 0.6], [40, 0.72], [24, 0.86]]) }}>
        {words.length === 0 && <p className="muted">{L.noHits}</p>}
        {words.map((w) => (
          <span key={w.id} className={`word clay ${w.ok ? "" : "off"} ${w.golden ? "golden" : ""}`}>{w.text}</span>
        ))}
      </div>
      {t.steal?.stolen && (
        <div className="steal-result clay" style={{ background: TEAMS[t.team === 0 ? 1 : 0].color, color: TEAMS[t.team === 0 ? 1 : 0].dark }}>
          {rich(L.stolenTv(TEAMS[t.team === 0 ? 1 : 0].name))} <span className={`word clay ${t.steal.golden ? "golden" : ""}`}>{t.steal.text}</span>
        </div>
      )}
      <button className="btn small" onClick={() => send({ type: "confirmReview" })}>{L.hostConfirm}</button>
    </div>
  )
}

type Slide =
  | { kind: "award"; key: string; label: ReactNode; players: PublicView["players"]; detail: string; bg: string; ink: string }
  | { kind: "podium"; key: string }
  | { kind: "words"; key: string }
  | { kind: "ranking"; key: string }

/** End of game: the awards go by one at a time (carousel); the best papelitos, then all of them. */
function Ended({ pub, send, ranking }: { pub: PublicView; send: Send; ranking: GameConn["ranking"] }) {
  // The ranking slide only shows when the admin turned it on (Admin > Área de teste).
  const settings = useAppSettings()
  const L = useT()
  const TEAMS = useTeams()
  const ROUNDS = useRounds()
  const [a, b] = pub.scores
  const winner: Team | null = a === b ? pub.tiebreakWinner : a > b ? 0 : 1
  const best = Math.max(0, ...Object.values(pub.playerScores))
  const mvps = pub.players.filter((p) => best > 0 && pub.playerScores[p.id] === best)
  const hot = pub.hotTurns ?? []
  const slides: Slide[] = []
  if (mvps.length) slides.push({ kind: "award", key: "mvp", label: rich(`🏆 ${L.mvp}`), players: mvps, detail: `${best} ${L.points}`, bg: "#fff8e7", ink: "#2b1d3a" })
  if (hot.length) {
    slides.push({
      kind: "award", key: "hot", label: rich(L.hotTurn), players: pub.players.filter((p) => hot.some((h) => h.playerId === p.id)),
      detail: hot.length === 1 ? L.hotTurnDetail(hot[0].points, ROUNDS[hot[0].round].name) : L.hotTurnTimes(hot[0].points, hot.length),
      bg: "#ff8a3d", ink: "#2b1d3a",
    })
  }
  for (const r of pub.roundStars ?? []) {
    slides.push({
      kind: "award", key: `r-${r.round}`, label: <>{ROUNDS[r.round].icon} {L.roundStar[r.round]}</>,
      players: pub.players.filter((p) => r.playerIds.includes(p.id)), detail: L.inRound(r.points), bg: ROUNDS[r.round].color, ink: "#fff",
    })
  }
  if (pub.voteResult?.podium.length) slides.push({ kind: "podium", key: "podium" })
  slides.push({ kind: "words", key: "words" })
  if (settings?.rankingEnabled) slides.push({ kind: "ranking", key: "ranking" })
  const texts = (pub.allWords ?? []).map((w) => w.text)
  const rankRows = useRanking(ranking, { lang: pub.settings.lang, limit: 6, texts })

  const [i, setI] = useState(0)
  const go = (n: number) => setI((n + slides.length) % slides.length)
  useEffect(() => {
    const t = setTimeout(() => go(i + 1), slides[i]?.kind === "words" || slides[i]?.kind === "ranking" ? 9000 : 4500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, slides.length])
  const cur = slides[Math.min(i, slides.length - 1)]

  return (
    <div className="center stack ended">
      <div className="end-head">
        {winner !== null && <TeamFaces pub={pub} team={winner} mood="h" />}
        <h1 className="title">
          {winner === null ? L.tie : a === b ? L.tbWonBy(TEAMS[winner].name) : L.won(TEAMS[winner].name)}
        </h1>
        {winner !== null && <TeamFaces pub={pub} team={winner === 0 ? 1 : 0} mood="s" />}
      </div>
      <div className="carousel">
        <button className="car-arrow clay" aria-label={L.prevAward} onClick={() => go(i - 1)}>‹</button>
        <div key={cur.key + i} className="car-slide pop-in">
          {cur.kind === "award" && (
            <div className={`car-award clay ${cur.players.length > 3 ? "crowd" : cur.players.length > 1 ? "duo" : ""}`} style={{ background: cur.bg, color: cur.ink }}>
              <div className="car-avatars">{cur.players.map((p) => <Avatar key={p.id} id={p.avatar} size={160} bounce mood="h" />)}</div>
              <div className="car-text">
                <div className="car-label">{cur.label}</div>
                <div className="car-name">{cur.players.length > 2 ? cur.players.slice(0, -1).map((p) => p.name).join(", ") + L.and + cur.players.at(-1)!.name : cur.players.map((p) => p.name).join(L.and)}</div>
                <div className="car-detail">{cur.detail}</div>
              </div>
            </div>
          )}
          {cur.kind === "podium" && <Podium pub={pub} />}
          {cur.kind === "ranking" && <RankingSlide rows={rankRows} texts={texts} demo={pub.code === "DEMO"} />}
          {cur.kind === "words" && (
            <div className="car-words clay">
              <div className="car-words-title">{rich(L.allPapelitos)}</div>
              <div className="words">
                {(pub.allWords ?? []).map((w, k) => <span key={k} className="word clay" style={{ transform: `rotate(${k % 2 ? 2 : -2}deg)` }}>{w.text}</span>)}
                {pub.tiebreakHistory.flatMap((h) => h.runs).map((r, k) => (
                  <span key={`tb${k}`} className="word clay" style={{ background: TEAMS[r.team].color, color: TEAMS[r.team].dark }}>
                    {r.text} · {r.failed ? L.tbTimeOut : L.seconds(r.elapsedMs)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        <button className="car-arrow clay" aria-label={L.nextAward} onClick={() => go(i + 1)}>›</button>
      </div>
      <div className="car-dots">
        {slides.map((s, k) => (
          <button key={s.key} className={`car-dot ${k < i ? "past" : ""}`} aria-label={s.kind} onClick={() => go(k)}>
            {k === i && <span key={i} className="car-bar" style={{ animationDuration: s.kind === "words" || s.kind === "ranking" ? "9s" : "4.5s" }} />}
          </button>
        ))}
      </div>
      <button className="btn clay primary" onClick={() => send({ type: "playAgain" })}>{L.playAgain}</button>
    </div>
  )
}

/** End of game: the winners cheer on one side of the title, the others sulk on the other. */
function TeamFaces({ pub, team, mood }: { pub: PublicView; team: Team; mood: "h" | "s" }) {
  const people = pub.players.filter((p) => p.team === team)
  return (
    <div className={`end-faces ${people.length > 5 ? "many" : ""}`}>
      {people.map((p) => <Avatar key={p.id} id={p.avatar} bounce={mood === "h"} mood={mood} />)}
    </div>
  )
}

/** Last slide: the global word ranking, with this game's papelitos highlighted and where they stand. */
function RankingSlide({ rows, texts, demo }: { rows: ReturnType<typeof useRanking>; texts: string[]; demo: boolean }) {
  const L = useT()
  const top = rows && rows !== "error" ? rows.filter((r) => r.inTop) : []
  const outside = rows && rows !== "error" ? rows.filter((r) => !r.inTop).slice(0, 3) : []
  return (
    <div className="car-rank clay">
      <div className="car-words-title">{rich(L.rankingTitle)}</div>
      <div className="car-rank-sub">{L.rankingSub}{demo ? ` ${L.rankingDemo}` : ""}</div>
      {rows === null && <p>{L.loadingDots}</p>}
      {rows === "error" && <p>{L.rankingError}</p>}
      {rows && rows !== "error" && (top.length ? <RankList rows={top} mark={texts} /> : <p>{L.rankingEmpty}</p>)}
      {outside.length > 0 && (
        <div className="car-rank-more">
          {L.fromThisGame} {outside.map((r) => `${r.display} #${r.rank}`).join(" · ")}
        </div>
      )}
    </div>
  )
}

/** The best papelitos of the vote on a podium (2nd, 1st, 3rd), with who wrote them. */
function Podium({ pub }: { pub: PublicView }) {
  const L = useT()
  const TEAMS = useTeams()
  const podium = pub.voteResult?.podium ?? []
  const order = [2, 1, 3].filter((pl) => podium.some((p) => p.place === pl))
  const heights: Record<number, string> = { 1: "6.6em", 2: "5.2em", 3: "4.3em" }
  const medal: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" }
  return (
    <div className="podium">
      <div className="podium-title clay">{rich(L.bestPapelitos)}</div>
      <div className="podium-cols">
        {order.map((pl) => {
          const these = podium.filter((p) => p.place === pl)
          return (
            <div key={pl} className="podium-col">
              {these.map((p, k) => {
                const author = pub.players.find((x) => x.id === p.authorId)
                return (
                  <div key={p.cardId} className="podium-entry">
                    <div className="podium-paper clay" style={{ transform: `rotate(${(pl + k) % 2 ? -2 : 2}deg)` }}>{p.text}</div>
                    <div className="podium-author">
                      {author && <Avatar id={author.avatar} size={40} />}
                      {L.writtenBy(author?.name ?? "?", p.team !== null ? TEAMS[p.team].name : "?")}
                    </div>
                  </div>
                )
              })}
              <div className="podium-step" style={{ height: heights[pl], background: pl === 1 ? "#ffd23f" : pl === 2 ? "#dfe3ea" : "#e8a86b" }}>
                <div className="podium-medal">{rich(medal[pl])}</div>
                <div className="podium-pts">{L.votePts(these[0].score ?? these[0].votes)}</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Big "every papelito starts with M" banner for letter mode. */
export function LetterBanner({ letter, onReroll, busy }: { letter: string; onReroll?: () => void; busy?: boolean }) {
  const L = useT()
  return (
    <div className="letter-banner clay">
      <span className="letter-big">{letter}</span>
      <span className="letter-text">{L.letterRule(letter)}</span>
      {onReroll && <button className="btn small" disabled={busy} onClick={onReroll}>{rich(L.newLetter)}</button>}
    </div>
  )
}

/** Lobby: the game's mode and extras as small tags ("🔤 Letra R · 🕵️ Roubo · ✨ Dourado"). */
export function ModeTags({ pub }: { pub: PublicView }) {
  const L = useT()
  const s = pub.settings
  const x = extrasOf(pub)
  const tags = [
    s.mode === "letter" ? L.tagLetter(s.letter) : s.mode === "category" ? L.tagCategory : null,
    x.steal ? L.tagSteal : null,
    x.golden ? L.tagGolden : null,
    x.curse ? L.tagCurse : null,
  ].filter(Boolean) as string[]
  if (!tags.length) return null
  return (
    <div className="mode-tags">
      {tags.map((t) => <span key={t} className="mode-tag clay">{rich(t)}</span>)}
    </div>
  )
}

/** Category mode, TV lobby: the ideas sent from the phones. */
function CategoryIdeasTv({ pub }: { pub: PublicView }) {
  const L = useT()
  const ideas = pub.categoryIdeas
  return (
    <div className="cat-ideas clay">
      <b>{rich(L.catIdeasTvTitle)}</b>
      {ideas.length === 0 ? (
        <span className="muted">{L.catIdeasTvNone}</span>
      ) : (
        <>
          <div className="cat-idea-list">
            {ideas.map((c) => <span key={c.playerId} className="cat-idea">{categoryLabel(c, pub.settings.lang)}</span>)}
          </div>
          <span className="muted">{L.catIdeasTvHint}</span>
        </>
      )}
    </div>
  )
}

/** Category mode: the drawn category, big (writing screen on the TV and the phone). */
export function CategoryBanner({ name, onReroll, busy }: { name: string; onReroll?: () => void; busy?: boolean }) {
  const L = useT()
  return (
    <div className="letter-banner cat-banner clay">
      <span className="cat-icon">{rich("🏷️")}</span>
      <span className="letter-text">{L.categoryRule} <b className="cat-name">{name}</b></span>
      {onReroll && <button className="btn small" disabled={busy} onClick={onReroll}>{rich(L.newCategory)}</button>}
    </div>
  )
}

/** Roubo: time ran out with a papelito open; the other team has 5 seconds to guess it. */
function StealTv({ pub, send, msLeft }: { pub: PublicView; send: Send; msLeft: number }) {
  const L = useT()
  const TEAMS = useTeams()
  const t = pub.turn!
  const thief = TEAMS[t.team === 0 ? 1 : 0]
  return (
    <div className="center stack steal-tv">
      <div className="steal-title pop-in" style={{ background: thief.color, color: thief.dark }}>{rich("🕵️")} {L.stealTitle}</div>
      <Timer ms={msLeft} total={t.steal?.durationMs ?? 5000} big />
      <p className="big-hint">{L.stealTv(thief.name)}</p>
      <p className="muted">{L.stealTvWait(playerName(pub, t.playerId))}</p>
      <div className="row host-row">
        <button className="btn small" onClick={() => send({ type: "stealResult", stolen: true })}>{rich(L.stealYes)}</button>
        <button className="btn small" onClick={() => send({ type: "stealResult", stolen: false })}>{L.stealNo}</button>
      </div>
    </div>
  )
}

/** Papelito dourado: a full-screen flash when the golden papelito is guessed (once per turn). */
export function GoldenFlash({ pub, small, sound }: { pub: PublicView; small?: boolean; sound?: boolean }) {
  const L = useT()
  const t = pub.turn
  const inTurn = pub.phase === "turnActive" || pub.phase === "steal" || pub.phase === "review"
  const id = t && inTurn ? `${pub.game}-${pub.roundIndex}-${t.playerId}-${t.startedAt}` : null
  // Got by the player, or stolen by the other team (Roubo).
  const text = !id ? null : t!.goldenGuessed ? t!.goldenText : pub.phase === "review" && t!.steal?.stolen && t!.steal.golden ? t!.steal.text : null
  const key = text ? id : null
  const seen = useRef<string | null>(null)
  const [flash, setFlash] = useState<{ id: string; text: string } | null>(null)
  useEffect(() => {
    if (!key || seen.current === key) return
    seen.current = key
    setFlash({ id: key, text: text! })
    if (sound) goldenChime()
    if (small) navigator.vibrate?.([60, 40, 60, 40, 160])
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => setFlash(null), 4200)
    return () => clearTimeout(timer)
  }, [flash])
  // Never over the next screen: it goes away with the turn it belongs to.
  if (!flash || flash.id !== id) return null
  return (
    <div key={flash.id} className={`golden-flash ${small ? "small" : ""}`} aria-live="polite">
      <div className="golden-card">
        <FoldedPaper text={flash.text} golden seconds={0.9} />
        <div className="golden-title">{L.goldenTitle}</div>
        <div className="golden-pts">{L.goldenPts}</div>
      </div>
    </div>
  )
}
