import { useEffect, useRef, useState } from "react"
import { votableFor, votePicksFor, type PrivateView, type PublicView } from "../../../supabase/functions/_shared/engine"
import { useT } from "../i18n"
import type { GameConn } from "../net/client"
import { Avatar } from "../ui/avatars"
import { Timer, useSend } from "../ui/common"
import { crowdScale } from "./Tv"

type Send = ReturnType<typeof useSend>["send"]
const MEDALS = ["🥇", "🥈", "🥉"]

/** Milliseconds left in the best-papelito vote, synced with the server clock. */
export function useVoteTime(pub: PublicView | null, conn: GameConn | null) {
  const [, force] = useState(0)
  const v = pub?.phase === "voting" ? pub.voting : null
  useEffect(() => {
    if (!v) return
    const id = setInterval(() => force((n) => n + 1), 250)
    return () => clearInterval(id)
  }, [v])
  if (!v) return { msLeft: 0, total: 60_000, endsAt: null as number | null }
  return { msLeft: Math.max(0, v.endsAt - (Date.now() + (conn?.offset() ?? 0))), total: v.durationMs, endsAt: v.endsAt }
}

/** The TV closes the vote when time runs out (the server ignores repeats). */
export function useVoteTimeUp(conn: GameConn | null, time: ReturnType<typeof useVoteTime>, enabled: boolean) {
  const reported = useRef<number | null>(null)
  useEffect(() => {
    if (!enabled || !conn || !time.endsAt || time.msLeft > 0 || reported.current === time.endsAt) return
    reported.current = time.endsAt
    conn.send({ type: "voteTimeUp" }).catch(() => (reported.current = null))
  }, [enabled, conn, time.endsAt, time.msLeft])
}

export function TvVoting({ pub, send, time }: { pub: PublicView; send: Send; time: ReturnType<typeof useVoteTime> }) {
  const L = useT()
  const v = pub.voting!
  return (
    <div className="vote-tv">
      <div className="vote-head">
        <div className="vote-kicker">{L.voteKicker}</div>
        <h1 className="vote-title">{L.voteTitle}</h1>
        <div className="vote-hint">{L.voteTvHint}</div>
      </div>
      <div className="vote-cloud" style={{ fontSize: crowdScale(v.papelitos.length, [[60, 0.56], [44, 0.7], [30, 0.85]]) }}>
        {v.papelitos.map((w, i) => (
          <span key={w.id} className="vote-word clay" style={{ transform: `rotate(${((i * 37) % 7) - 3}deg)` }}>{w.text}</span>
        ))}
      </div>
      <div className="vote-foot">
        <div className="vote-count-row">
          <Timer ms={time.msLeft} total={time.total} />
          <div className="vote-count">{L.votedCount(v.voted.length, pub.players.length)}</div>
        </div>
        <div className="vote-people" style={{ fontSize: crowdScale(pub.players.length, [[14, 0.58], [10, 0.75]]) }}>
          {pub.players.map((p) => (
            <div key={p.id} className={`vote-person ${v.voted.includes(p.id) ? "done" : ""}`}>
              <Avatar id={p.avatar} size={64} />
              {v.voted.includes(p.id) && <span className="vote-check">✓</span>}
              <span>{p.name}</span>
            </div>
          ))}
        </div>
        <button className="btn small" onClick={() => send({ type: "closeVoting" })}>{L.closeVote}</button>
      </div>
    </div>
  )
}

export function PhoneVoting({ pub, priv, meId, isHost, send, busy, time }: {
  pub: PublicView; priv: PrivateView | null; meId: string; isHost: boolean; send: Send; busy: boolean
  time: ReturnType<typeof useVoteTime>
}) {
  const L = useT()
  const v = pub.voting!
  const input = { cards: v.papelitos.map((p) => ({ ...p })), players: pub.players }
  const need = votePicksFor(input, meId)
  const allowed = new Set(votableFor(input, meId).map((c) => c.id))
  const myTeam = pub.players.find((p) => p.id === meId)?.team ?? null
  // Only the other team's papelitos are shown.
  const list = v.papelitos.filter((w) => allowed.has(w.id))
  const [picks, setPicks] = useState<string[]>([])
  const sent = priv?.myVote ?? null
  const toggle = (id: string) =>
    setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < need ? [...p, id] : p))
  const text = (id: string) => v.papelitos.find((p) => p.id === id)?.text ?? ""
  const close = isHost && <button className="btn small" onClick={() => send({ type: "closeVoting" })}>{L.closeVote}</button>

  if (sent) {
    return (
      <div className="stack center vote-sent">
        <div className="vote-big">🗳️</div>
        <h2 className="title">{L.votesSent}</h2>
        <p className="muted">{L.votesSentHint}</p>
        <div className="vote-slots">
          {sent.map((id, i) => <div key={id} className="vote-slot clay"><span>{MEDALS[i]}</span><b>{text(id)}</b></div>)}
        </div>
        <button className="btn clay" disabled={busy} onClick={() => { setPicks(sent); send({ type: "unvote" }) }}>{L.changeVotes}</button>
        {close}
      </div>
    )
  }
  return (
    <div className="stack vote-phone">
      <div className="vote-phone-top">
        <div>
          <h2 className="vote-phone-title">{L.votePhoneTitle}</h2>
          <p className="muted">{myTeam !== null ? L.votePhoneHintTeam(myTeam === 0 ? 1 : 0) : L.votePhoneHint}</p>
        </div>
        <Timer ms={time.msLeft} total={time.total} />
      </div>
      <div className="vote-list">
        {list.map((w) => {
          const i = picks.indexOf(w.id)
          return (
            <button key={w.id} className={`vote-chip ${i >= 0 ? "on" : ""}`} onClick={() => toggle(w.id)}>
              {i >= 0 && <span className="vote-badge">{MEDALS[i]}</span>}
              {w.text}
            </button>
          )
        })}
      </div>
      <div className="vote-slots">
        {MEDALS.slice(0, need).map((m, i) => (
          <div key={m} className="vote-slot clay"><span>{m}</span><b>{picks[i] ? text(picks[i]) : "…"}</b></div>
        ))}
      </div>
      <button className="btn clay primary huge" disabled={busy || picks.length !== need} onClick={() => send({ type: "vote", picks })}>
        {L.sendVotes}
      </button>
      {close}
    </div>
  )
}
