import { useEffect, useRef, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import { LIMITS, type PublicView, type Team } from "../../../supabase/functions/_shared/engine"
import { dict, LangContext, LangPicker, useT } from "../i18n"
import type { GameConn } from "../net/client"
import { Avatar, Bowl } from "../ui/avatars"
import { useKeepAwake } from "../ui/keepAwake"
import { HowToPlayButton } from "../ui/HowToPlay"
import { TvTiebreak, useTiebreakTime, useTiebreakTimeUp } from "./Tiebreak"
import { TvVoting, useVoteTime, useVoteTimeUp } from "./Vote"
import { FinalScore } from "./FinalScore"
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
  useTimeUpReporter,
} from "../ui/common"

const shortUrl = (u: string) => u.replace(/^https?:\/\//, "").replace(/#.*$/, "")

export function TvScreen({ conn, joinUrl, fallbackLang = "pt" }: { conn: GameConn; joinUrl: string; fallbackLang?: "pt" | "en" }) {
  const { pub } = useRoom(conn)
  const { send, error, busy } = useSend(conn)
  const msLeft = useTimeLeft(pub, conn)
  useTimeUpReporter(pub, conn, msLeft, true)
  useBellOnTimeUp(pub)
  const awake = useKeepAwake()
  const tbTime = useTiebreakTime(pub, conn)
  useTiebreakTimeUp(conn, tbTime, true)
  const voteTime = useVoteTime(pub, conn)
  useVoteTimeUp(conn, voteTime, true)

  if (!pub) return <div className="tv center"><Bowl mood="sleepy" /><p>{dict(fallbackLang).connecting}</p></div>

  return (
    <LangContext.Provider value={pub.settings.lang}>
      <TvBody pub={pub} send={send} busy={busy} msLeft={msLeft} joinUrl={joinUrl} error={error} awake={awake} tbTime={tbTime} voteTime={voteTime} />
    </LangContext.Provider>
  )
}

type Send = ReturnType<typeof useSend>["send"]

function TvBody({ pub, send, busy, msLeft, joinUrl, error, awake, tbTime, voteTime }: {
  pub: PublicView; send: Send; busy: boolean; msLeft: number; joinUrl: string; error: string | null
  awake: ReturnType<typeof useKeepAwake>; tbTime: ReturnType<typeof useTiebreakTime>; voteTime: ReturnType<typeof useVoteTime>
}) {
  const L = useT()
  const ROUNDS = useRounds()
  const round = ROUNDS[pub.rounds[pub.roundIndex]]
  const inGame = ["turnReady", "turnActive", "review"].includes(pub.phase)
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
      <header className="tv-top">
        <div className="pill clay">
          {L.room} <b>{pub.code}</b>
        </div>
        {inGame && (
          <div className="pill clay round-pill">
            Round {pub.roundIndex + 1}/{pub.rounds.length} · {round.name}
          </div>
        )}
        <HowToPlayButton />
        {awake.status === "on" ? (
          <span className="awake-chip" title={L.screenOnHint}>🔆 {L.screenOn}</span>
        ) : (
          <button className="awake-chip off" autoFocus onClick={awake.retry}>💤 {L.tapKeepAwake}</button>
        )}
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
        {pub.phase === "review" && <Review pub={pub} send={send} />}
        {pub.phase === "voting" && pub.voting && <TvVoting pub={pub} send={send} time={voteTime} />}
        {pub.phase === "tiebreak" && <TvTiebreak pub={pub} send={send} time={tbTime} />}
        {pub.phase === "ended" && <Ended pub={pub} send={send} />}
      </main>
      {pub.phase !== "lobby" && joinUrl && <footer className="tv-foot">{L.footer(shortUrl(joinUrl), pub.code)}</footer>}
      {showFinal && <FinalScore key={pub.game} pub={pub} winner={winner!} onDone={() => setFinalSeen(pub.game)} />}
      <Toast text={error} />
    </div>
  )
}

function PlayerCloud({ pub, dim }: { pub: PublicView; dim?: (id: string) => boolean }) {
  return (
    <div className="cloud">
      {pub.players.map((p) => (
        <div key={p.id} className={`cloud-item ${dim?.(p.id) ? "dim" : ""}`}>
          <Avatar id={p.avatar} size={72} bounce />
          <span>
            {p.name}
            {p.id === pub.hostId ? " 👑" : ""}
          </span>
        </div>
      ))}
    </div>
  )
}

function Lobby({ pub, joinUrl, send, busy }: { pub: PublicView; joinUrl: string; send: Send; busy: boolean }) {
  const L = useT()
  const s = pub.settings
  const enough = pub.players.length >= LIMITS.minPlayers
  return (
    <div className="lobby">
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
        {pub.players.length === 0 ? <p className="big-hint">{L.waitingPeople}</p> : <PlayerCloud pub={pub} />}
        <LangPicker value={s.lang} disabled={busy} onChange={(lang) => send({ type: "updateSettings", settings: { lang } })} />
        {s.mode === "letter" && s.letter && <LetterBanner letter={s.letter} onReroll={() => send({ type: "updateSettings", settings: { letter: "?" } })} busy={busy} />}
        <div className="settings-row">
          <Stepper label={L.cardsPerPlayer} value={s.cardsPerPlayer} min={LIMITS.cardsPerPlayer.min} max={LIMITS.cardsPerPlayer.max}
            onChange={(v) => send({ type: "updateSettings", settings: { cardsPerPlayer: v } })} />
          <Stepper label={L.secondsPerTurn} value={s.secondsPerTurn} step={10} min={LIMITS.secondsPerTurn.min} max={LIMITS.secondsPerTurn.max}
            onChange={(v) => send({ type: "updateSettings", settings: { secondsPerTurn: v } })} />
        </div>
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
      <Bowl size={200} mood={done ? "wow" : "happy"} />
      <h1 className="title">{L.writeYours}</h1>
      {pub.settings.mode === "letter" && pub.settings.letter && <LetterBanner letter={pub.settings.letter} />}
      <p className="big-hint">{L.perPersonReady(pub.settings.cardsPerPlayer, pub.submitted.length, pub.players.length)}</p>
      <PlayerCloud pub={pub} dim={(id) => !pub.submitted.includes(id)} />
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
      <div className="teams">
        {([0, 1] as Team[]).map((t) => (
          <div key={t} className="team-col clay" style={{ background: TEAMS[t].color, color: TEAMS[t].dark }}>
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
  return (
    <div className="round-intro">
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
  return (
    <div className="center stack">
      <Timer ms={msLeft} total={t.durationMs} big />
      <div className="up-next">
        <Avatar id={p.avatar} size={96} />
        <div>
          <div className="player-big">{p.name}</div>
          <div className="team-tag" style={{ background: TEAMS[t.team].color, color: TEAMS[t.team].dark }}>
            {L.guesses(TEAMS[t.team].name)}
          </div>
        </div>
      </div>
      <RoundCard pub={pub} />
      <div className="row stats">
        <div className="stat clay"><b>{t.guessedCount}</b> {L.correctCount}</div>
        <div className="stat clay"><b>{pub.bowlCount}</b> {L.inBowl}</div>
      </div>
    </div>
  )
}

function Review({ pub, send }: { pub: PublicView; send: Send }) {
  const L = useT()
  const t = pub.turn!
  const words = t.review ?? []
  return (
    <div className="center stack">
      <h1 className="title">{t.endReason === "time" ? L.timeUp : L.bowlEmpty}</h1>
      <p className="big-hint">{L.checking(playerName(pub, t.playerId))}</p>
      <div className="words">
        {words.length === 0 && <p className="muted">{L.noHits}</p>}
        {words.map((w) => (
          <span key={w.id} className={`word clay ${w.ok ? "" : "off"}`}>{w.text}</span>
        ))}
      </div>
      <button className="btn small" onClick={() => send({ type: "confirmReview" })}>{L.hostConfirm}</button>
    </div>
  )
}

function Ended({ pub, send }: { pub: PublicView; send: Send }) {
  const L = useT()
  const TEAMS = useTeams()
  const [a, b] = pub.scores
  const winner: Team | null = a === b ? pub.tiebreakWinner : a > b ? 0 : 1
  const best = Math.max(0, ...Object.values(pub.playerScores))
  const mvps = pub.players.filter((p) => best > 0 && pub.playerScores[p.id] === best)
  const ROUNDS = useRounds()
  const hot = pub.hotTurns ?? []
  const hotPlayers = pub.players.filter((p) => hot.some((h) => h.playerId === p.id))
  return (
    <div className="center stack ended">
      <Bowl size={110} mood="wow" />
      <h1 className="title">
        {winner === null ? L.tie : a === b ? L.tbWonBy(TEAMS[winner].name) : L.won(TEAMS[winner].name)}
      </h1>
      <div className="awards">
        {mvps.length > 0 && (
          <Award label={`🏆 ${L.mvp}`} players={mvps} detail={`${best} ${L.points}`} />
        )}
        {hot.length > 0 && (
          <Award
            label={L.hotTurn}
            players={hotPlayers}
            detail={hot.length === 1 ? L.hotTurnDetail(hot[0].points, ROUNDS[hot[0].round].name) : L.hotTurnTimes(hot[0].points, hot.length)}
          />
        )}
      </div>
      {(pub.roundStars ?? []).length > 0 && (
        <div className="awards small">
          {pub.roundStars!.map((r) => (
            <Award
              key={r.round}
              small
              color={ROUNDS[r.round].color}
              label={`${ROUNDS[r.round].icon} ${L.roundStar[r.round]}`}
              players={pub.players.filter((p) => r.playerIds.includes(p.id))}
              detail={L.inRound(r.points)}
            />
          ))}
        </div>
      )}
      <div className="words">
        {(pub.allWords ?? []).map((w, i) => <span key={i} className="word clay">{w.text}</span>)}
      </div>
      {pub.tiebreakHistory.length > 0 && (
        <div className="words">
          {pub.tiebreakHistory.flatMap((h) => h.runs).map((r, i) => (
            <span key={`tb${i}`} className="word clay" style={{ background: TEAMS[r.team].color, color: TEAMS[r.team].dark }}>
              {r.text} · {r.failed ? L.tbTimeOut : L.seconds(r.elapsedMs)}
            </span>
          ))}
        </div>
      )}
      <button className="btn clay primary huge" onClick={() => send({ type: "playAgain" })}>{L.playAgain}</button>
    </div>
  )
}

function Award({ label, players, detail, small, color }: {
  label: string; players: PublicView["players"]; detail: string; small?: boolean; color?: string
}) {
  const L = useT()
  return (
    <div className={`award clay ${small ? "small" : ""}`} style={color ? { background: color, color: "#fff" } : undefined}>
      <div className="award-avatars">{players.map((p) => <Avatar key={p.id} id={p.avatar} size={small ? 48 : 72} bounce={!small} />)}</div>
      <div>
        <div className="award-label">{label}</div>
        <div className="award-name">{players.map((p) => p.name).join(L.and)}</div>
        <div className="award-detail">{detail}</div>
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
      {onReroll && <button className="btn small" disabled={busy} onClick={onReroll}>{L.newLetter}</button>}
    </div>
  )
}
