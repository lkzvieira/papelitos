import { useEffect, useRef, useState } from "react"
import type { PublicView, RoundKey, Team } from "../../../supabase/functions/_shared/engine"
import type { GameConn, Snapshot } from "../net/client"
import { ClientError } from "../net/client"
import { errorMessage, ROUND_TEXT, TEAM_NAMES, useLang } from "../i18n"

const ROUND_STYLE: Record<RoundKey, { color: string; icon: string }> = {
  descrever: { color: "#7f77dd", icon: "💬" },
  umaPalavra: { color: "#378add", icon: "☝️" },
  mimica: { color: "#ef9f27", icon: "🙌" },
  barulho: { color: "#d4537e", icon: "🔊" },
}

/** Round names and rules in the room's language, plus their colour and icon. */
export function useRounds() {
  const lang = useLang()
  const out = {} as Record<RoundKey, { name: string; rule: string; color: string; icon: string }>
  for (const k of Object.keys(ROUND_STYLE) as RoundKey[]) out[k] = { ...ROUND_STYLE[k], ...ROUND_TEXT[lang][k] }
  return out
}

const TEAM_STYLE: Record<Team, { color: string; dark: string }> = {
  0: { color: "#ff5a5f", dark: "#5c1013" },
  1: { color: "#2ec4a0", dark: "#063b2e" },
}

export function useTeams(): Record<Team, { name: string; color: string; dark: string }> {
  const names = TEAM_NAMES[useLang()]
  return { 0: { ...TEAM_STYLE[0], name: names[0] }, 1: { ...TEAM_STYLE[1], name: names[1] } }
}

/** Error code to show in a toast; the toast translates it. */
export function errorCode(e: unknown) {
  return e instanceof ClientError ? e.code : "unknown"
}

export function useRoom(conn: GameConn | null): Snapshot {
  const [snap, setSnap] = useState<Snapshot>({ pub: null, priv: null })
  useEffect(() => (conn ? conn.subscribe(setSnap) : undefined), [conn])
  return snap
}

/** Wraps conn.send with a busy flag and a toast-able error. */
export function useSend(conn: GameConn | null) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 3500)
    return () => clearTimeout(t)
  }, [error])
  /** Sends an action; resolves to false (and shows a toast) if it was refused. */
  const send = async (action: Parameters<GameConn["send"]>[0], opts: { quiet?: boolean } = {}) => {
    if (!conn) return false
    if (!opts.quiet) setBusy(true)
    try {
      await conn.send(action)
      return true
    } catch (e) {
      setError(errorCode(e))
      return false
    } finally {
      if (!opts.quiet) setBusy(false)
    }
  }
  return { send, error, busy }
}

/** Milliseconds left in the active turn, synced with the server clock. */
export function useTimeLeft(pub: PublicView | null, conn: GameConn | null) {
  const [, force] = useState(0)
  const active = pub?.phase === "turnActive"
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => force((n) => n + 1), 100)
    return () => clearInterval(id)
  }, [active])
  const t = pub?.turn
  if (!t) return 0
  // During the bowl's intro (before startedAt) the clock stays full.
  if (pub!.phase === "turnActive" && t.endsAt) return Math.min(t.durationMs, Math.max(0, t.endsAt - (Date.now() + (conn?.offset() ?? 0))))
  if (pub!.phase === "turnReady") return t.durationMs
  return t.remainingMs
}

/** Reports timeUp once when the local timer hits zero. */
export function useTimeUpReporter(pub: PublicView | null, conn: GameConn | null, msLeft: number, enabled: boolean) {
  const reported = useRef<number | null>(null)
  useEffect(() => {
    if (!enabled || !conn || pub?.phase !== "turnActive" || !pub.turn?.endsAt) return
    if (msLeft > 0 || reported.current === pub.turn.endsAt) return
    reported.current = pub.turn.endsAt
    conn.send({ type: "timeUp" }).catch(() => {
      reported.current = null
    })
  }, [msLeft, enabled, conn, pub])
}

let audio: AudioContext | null = null
export function ding(times = 3) {
  try {
    audio ??= new AudioContext()
    for (let i = 0; i < times; i++) {
      const o = audio.createOscillator()
      const g = audio.createGain()
      o.type = "triangle"
      o.frequency.value = 880
      const t = audio.currentTime + i * 0.22
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      o.connect(g).connect(audio.destination)
      o.start(t)
      o.stop(t + 0.21)
    }
  } catch {
    /* audio not available */
  }
}

/** Plays the bell when a turn ends because the time ran out. */
export function useBellOnTimeUp(pub: PublicView | null) {
  const last = useRef<string | null>(null)
  useEffect(() => {
    if (pub?.phase !== "review" || pub.turn?.endReason !== "time") return
    const key = `${pub.version}`
    if (last.current === key) return
    last.current = key
    ding()
    navigator.vibrate?.([200, 100, 200])
  }, [pub])
}

export function Timer({ ms, total, big = false }: { ms: number; total: number; big?: boolean }) {
  const s = Math.ceil(ms / 1000)
  const pct = total > 0 ? ms / total : 0
  const danger = s <= 10
  return (
    <div className={`timer ${big ? "big" : ""} ${danger && ms > 0 ? "danger" : ""}`} style={{ ["--pct" as any]: pct }}>
      <span>
        {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
      </span>
    </div>
  )
}

/** Shows an error code from useSend, translated to the current language. */
export function Toast({ text }: { text: string | null }) {
  const lang = useLang()
  return text ? <div className="toast">{errorMessage(lang, text)}</div> : null
}

export function Scoreboard({ pub, compact = false }: { pub: PublicView; compact?: boolean }) {
  const TEAMS = useTeams()
  return (
    <div className={`scoreboard ${compact ? "compact" : ""}`}>
      {([0, 1] as Team[]).map((t) => (
        <div key={t} className="score clay" style={{ background: TEAMS[t].color, color: TEAMS[t].dark }}>
          <div className="score-name">{TEAMS[t].name}</div>
          <div className="score-num">{pub.scores[t]}</div>
        </div>
      ))}
    </div>
  )
}

export function playerName(pub: PublicView, id: string | null | undefined) {
  return pub.players.find((p) => p.id === id)?.name ?? "?"
}
