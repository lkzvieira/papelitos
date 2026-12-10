import { useEffect, useRef, useState } from "react"
import { TIEBREAK_UNDO_MS, type PrivateView, type PublicView, type Team } from "../../../supabase/functions/_shared/engine"
import { useT } from "../i18n"
import type { GameConn } from "../net/client"
import { Avatar, Bowl } from "../ui/avatars"
import { ding, playerName, Timer, useSend, useTeams } from "../ui/common"
import { FoldedPaper } from "../ui/FoldedPaper"
import { SwipeButton } from "../ui/SwipeButton"

type Send = ReturnType<typeof useSend>["send"]

/** Milliseconds left in the tie-break run being played, synced with the server clock. */
export function useTiebreakTime(pub: PublicView | null, conn: GameConn | null) {
  const [, force] = useState(0)
  const tb = pub?.phase === "tiebreak" ? pub.tiebreak : null
  const team: Team | null = tb && tb.current !== 2 ? tb.order[tb.current] : null
  const run = tb && team !== null ? tb.runs[team] : null
  const live = !!run?.endsAt && run.stoppedAt === null
  useEffect(() => {
    if (!live) return
    const id = setInterval(() => force((n) => n + 1), 100)
    return () => clearInterval(id)
  }, [live])
  if (!tb || !run) return { msLeft: 0, total: tb?.durationMs ?? 60_000, live: false }
  const msLeft = run.endsAt ? Math.max(0, run.endsAt - (Date.now() + (conn?.offset() ?? 0))) : tb.durationMs
  return { msLeft, total: tb.durationMs, live, endsAt: run.endsAt }
}

/** Reports the tie-break timeout once (TV and the mimer both do it; the server ignores repeats). */
export function useTiebreakTimeUp(conn: GameConn | null, time: ReturnType<typeof useTiebreakTime>, enabled: boolean) {
  const reported = useRef<number | null>(null)
  useEffect(() => {
    if (!enabled || !conn || !time.live || !time.endsAt || time.msLeft > 0) return
    if (reported.current === time.endsAt) return
    reported.current = time.endsAt
    ding()
    conn.send({ type: "tbTimeUp" }).catch(() => (reported.current = null))
  }, [enabled, conn, time.live, time.endsAt, time.msLeft])
}

function RunTimes({ pub }: { pub: PublicView }) {
  const L = useT()
  const TEAMS = useTeams()
  const tb = pub.tiebreak!
  const done = tb.order.filter((team) => tb.runs[team].elapsedMs !== null)
  if (!done.length) return null
  return (
    <div className="row stats">
      {done.map((team) => (
        <div key={team} className="stat clay" style={{ background: TEAMS[team].color, color: TEAMS[team].dark }}>
          {L.tbDone(TEAMS[team].name, tb.runs[team].failed ? L.tbTimeOut : L.seconds(tb.runs[team].elapsedMs!))}
        </div>
      ))}
    </div>
  )
}

function History({ pub }: { pub: PublicView }) {
  const L = useT()
  const TEAMS = useTeams()
  if (!pub.tiebreakHistory.length) return null
  return (
    <div className="tb-history">
      <div className="muted">{L.tbWords}</div>
      {pub.tiebreakHistory.map((h) => (
        <div key={h.attempt} className="words">
          {h.runs.map((r) => (
            <span key={r.team} className="word clay" style={{ background: TEAMS[r.team].color, color: TEAMS[r.team].dark }}>
              {r.text} · {r.failed ? L.tbTimeOut : L.seconds(r.elapsedMs)}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

// ---------------- TV ----------------

/** How long the tie-break opening stays on the TV before the role picking shows by itself. */
const TB_INTRO_MS = 10000

export function TvTiebreak({ pub, send, time }: { pub: PublicView; send: Send; time: ReturnType<typeof useTiebreakTime> }) {
  const L = useT()
  const TEAMS = useTeams()
  const tb = pub.tiebreak!
  const name = (id: string | null) => (id ? playerName(pub, id) : "?")
  // Opening of the first tie-break: title + 3 steps, then the role picking (auto after a few seconds or "Bora!").
  const [introDone, setIntroDone] = useState(false)
  const showIntro = tb.attempt === 1 && tb.stage === "pick" && !introDone
  useEffect(() => {
    if (!showIntro) return
    const t = setTimeout(() => setIntroDone(true), TB_INTRO_MS)
    return () => clearTimeout(t)
  }, [showIntro])

  if (showIntro) {
    return (
      <div className="round-intro tb-intro">
        <div className="round-disc" aria-hidden="true"><span style={{ background: "var(--primary)" }} /></div>
        <div className="ri-label pop-in">{L.tbIntroLabel}</div>
        <h1 className="ri-name pop-in">{L.tbIntroTitle}</h1>
        <ol className="tb-steps">
          {L.tbIntroSteps.map(([icon, text], i) => (
            <li key={i} className="clay pop-in" style={{ animationDelay: `${0.35 + i * 0.35}s` }}>
              <span className="tb-step-icon">{icon}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <button className="btn clay primary tb-go" autoFocus onClick={() => setIntroDone(true)}>{L.tbIntroGo}</button>
      </div>
    )
  }

  if (tb.stage === "pick" || tb.stage === "write") {
    return (
      <div className="center stack">
        <h1 className="title">{tb.attempt === 1 ? L.tbTitle : L.tbAgain}</h1>
        {tb.attempt === 1 && <p className="big-hint tb-how">{L.tbHow}</p>}
        <div className="teams">
          {([0, 1] as Team[]).map((t) => (
            <div key={t} className="team-col clay" style={{ background: TEAMS[t].color, color: TEAMS[t].dark }}>
              <h2>{TEAMS[t].name}</h2>
              <div className="tb-role">🙌 {L.tbMimer}: <b>{name(tb.mimer[t])}</b></div>
              <div className="tb-role">
                ✍️ {L.tbWriter}: <b>{name(tb.writer[t])}</b> {tb.stage === "write" && (tb.written[t] ? "✓" : "…")}
              </div>
            </div>
          ))}
        </div>
        {tb.stage === "pick" ? (
          <>
            <p className="big-hint">{L.tbWaitRoles}</p>
            <button className="btn small" onClick={() => send({ type: "tbRandomRoles" })}>{L.tbRandom}</button>
          </>
        ) : (
          <p className="big-hint">{L.tbWritingTitle}</p>
        )}
        <History pub={pub} />
      </div>
    )
  }

  if (tb.current === 2) {
    return (
      <div className="center stack">
        <Bowl size={160} mood="wow" />
        <h1 className="title">{L.tbBothPlayed}</h1>
        <RunTimes pub={pub} />
        <button className="btn clay primary huge" onClick={() => send({ type: "tbResult" })}>{L.tbSeeResult}</button>
      </div>
    )
  }

  const team = tb.order[tb.current]
  const mimer = pub.players.find((p) => p.id === tb.mimer[team])
  const started = tb.runs[team].startedAt !== null
  return (
    <div className="center stack">
      <div className="muted big-hint">{L.tbAttempt(tb.attempt)}</div>
      <Timer ms={time.msLeft} total={time.total} big />
      <div className="up-next">
        {mimer && <Avatar id={mimer.avatar} size={96} bounce={!started} />}
        <div>
          <div className="player-big">{L.tbUpNow(TEAMS[team].name)}</div>
          <div className="team-tag" style={{ background: TEAMS[team].color, color: TEAMS[team].dark }}>
            {L.tbMimerIs(mimer?.name ?? "?")}
          </div>
        </div>
      </div>
      {!started && <p className="big-hint">{L.tbPressStart}</p>}
      <RunTimes pub={pub} />
    </div>
  )
}

// ---------------- Phone ----------------

export function PhoneTiebreak({ pub, priv, meId, isHost, send, busy, time }: {
  pub: PublicView; priv: PrivateView | null; meId: string; isHost: boolean; send: Send; busy: boolean
  time: ReturnType<typeof useTiebreakTime>
}) {
  const L = useT()
  const TEAMS = useTeams()
  const tb = pub.tiebreak!
  const me = pub.players.find((p) => p.id === meId)!
  const myTeam = me.team as Team
  const amMimer = tb.mimer[myTeam] === meId
  const amWriter = tb.writer[myTeam] === meId
  const [text, setText] = useState("")

  if (tb.stage === "pick") {
    const taken = (id: string | null) => (id && id !== meId ? playerName(pub, id) : null)
    return (
      <div className="stack center">
        <h1 className="title small">{L.tbPickTitle}</h1>
        <p className="muted">{L.tbHow}</p>
        <div className="team-banner clay" style={{ background: TEAMS[myTeam].color, color: TEAMS[myTeam].dark }}>
          <b>{TEAMS[myTeam].name}</b>
        </div>
        <button className={`btn clay ${amMimer ? "primary" : ""}`} disabled={busy || (!!taken(tb.mimer[myTeam]) && !amMimer)}
          onClick={() => send({ type: "tbClaim", role: amMimer ? null : "mimer" })}>
          🙌 {amMimer ? L.tbYouMime : taken(tb.mimer[myTeam]) ? `${L.tbMimer}: ${taken(tb.mimer[myTeam])}` : L.tbIMime}
        </button>
        <button className={`btn clay ${amWriter ? "primary" : ""}`} disabled={busy || (!!taken(tb.writer[myTeam]) && !amWriter)}
          onClick={() => send({ type: "tbClaim", role: amWriter ? null : "writer" })}>
          ✍️ {amWriter ? L.tbYouWrite : taken(tb.writer[myTeam]) ? `${L.tbWriter}: ${taken(tb.writer[myTeam])}` : L.tbIWrite}
        </button>
        {(amMimer || amWriter) && <p className="muted">{L.tbRelease}</p>}
        {isHost && <button className="btn small" onClick={() => send({ type: "tbRandomRoles" })}>{L.tbRandom}</button>}
      </div>
    )
  }

  if (tb.stage === "write") {
    if (amWriter && !priv?.tbWritten) {
      return (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send({ type: "tbWrite", text }) }}>
          <h1 className="title small">{L.tbWriteTitle}</h1>
          <p className="muted">{L.tbWriteHint}</p>
          <input className="input clay paper" value={text} maxLength={60} autoFocus onChange={(e) => setText(e.target.value)} />
          <button className="btn clay primary huge" disabled={busy || !text.trim()}>{L.tbSend}</button>
        </form>
      )
    }
    return (
      <div className="stack center">
        <Bowl size={130} />
        <h1 className="title small">{amWriter ? L.tbSent : L.tbWritingTitle}</h1>
        {amMimer && <p className="big-hint">{L.tbYouMime}</p>}
      </div>
    )
  }

  if (tb.current === 2) {
    const lastTeam = tb.order[1]
    return (
      <div className="stack center">
        <h1 className="title small">{L.tbBothPlayed}</h1>
        <RunTimes pub={pub} />
        {tb.mimer[lastTeam] === meId && <UndoButton pub={pub} team={lastTeam} send={send} />}
        {isHost && <button className="btn clay primary huge" onClick={() => send({ type: "tbResult" })}>{L.tbSeeResult}</button>}
      </div>
    )
  }

  const team = tb.order[tb.current]
  const run = tb.runs[team]
  const myRun = tb.mimer[team] === meId
  const prevTeam = tb.current === 1 ? tb.order[0] : null

  if (myRun) {
    if (run.startedAt === null) {
      return (
        <div className="stack center">
          <h1 className="title small">{L.tbYourTurn}</h1>
          <p className="muted">{L.tbStartHint}</p>
          <button className="btn clay primary giant" disabled={busy} onClick={() => send({ type: "tbStart" })}>{L.start}</button>
        </div>
      )
    }
    return (
      <div className="stack center play">
        <Timer ms={time.msLeft} total={time.total} />
        {priv?.tbWord ? <FoldedPaper key={priv.tbWord} text={priv.tbWord} /> : <div className="paper-card clay">…</div>}
        {/* Same slide-to-confirm as in the normal game, so it works the same everywhere. */}
        <div className="turn-actions"><SwipeButton label={L.gotIt} hint={L.swipeHint} disabled={busy} onDone={() => send({ type: "tbGot" })} /></div>
      </div>
    )
  }

  return (
    <div className="stack center">
      <Timer ms={time.msLeft} total={time.total} big />
      <h1 className="title small">{myTeam === team ? L.tbGuess : L.tbWatch}</h1>
      {myTeam === team && run.startedAt !== null && amWriter && (
        <p className={`big-hint tb-writer-note ${priv?.tbDontGuess ? "stop" : ""}`}>
          {priv?.tbDontGuess ? L.tbDontGuess : L.tbCanGuess}
        </p>
      )}
      {prevTeam !== null && tb.mimer[prevTeam] === meId && <UndoButton pub={pub} team={prevTeam} send={send} />}
      <RunTimes pub={pub} />
    </div>
  )
}

function UndoButton({ pub, team, send }: { pub: PublicView; team: Team; send: Send }) {
  const L = useT()
  const run = pub.tiebreak!.runs[team]
  const [, force] = useState(0)
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 500)
    return () => clearInterval(id)
  }, [])
  const nextStarted = pub.tiebreak!.current === 1 && pub.tiebreak!.runs[pub.tiebreak!.order[1]].startedAt !== null
  if (run.failed || !run.stoppedAt || nextStarted || Date.now() - run.stoppedAt > TIEBREAK_UNDO_MS) return null
  return <button className="btn small" onClick={() => send({ type: "tbUndo" })}>{L.tbUndo}</button>
}
