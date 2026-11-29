import { useEffect, useRef, useState } from "react"
import type { PublicView, RoundKey, Team } from "../../../supabase/functions/_shared/engine"
import type { GameConn, Snapshot } from "../net/client"
import { ClientError } from "../net/client"

export const ROUNDS: Record<RoundKey, { name: string; rule: string; color: string; icon: string }> = {
  descrever: { name: "Descrever", rule: "Fale à vontade, mas não diga a palavra.", color: "#7f77dd", icon: "💬" },
  umaPalavra: { name: "Uma palavra", rule: "Só uma palavra como dica.", color: "#378add", icon: "☝️" },
  mimica: { name: "Mímica", rule: "Só gestos. Nada de som.", color: "#ef9f27", icon: "🙌" },
  barulho: {
    name: "Barulho",
    rule: "Só sons! Sem palavras e sem mímica. Cantarolar vale, cantar a letra não.",
    color: "#d4537e",
    icon: "🔊",
  },
}

export const TEAMS: Record<Team, { name: string; color: string; dark: string }> = {
  0: { name: "Time Vermelho", color: "#ff5a5f", dark: "#5c1013" },
  1: { name: "Time Verde", color: "#2ec4a0", dark: "#063b2e" },
}

const ERRORS: Record<string, string> = {
  not_host: "Só o host pode fazer isso.",
  not_enough_players: "Precisa de pelo menos 4 jogadores.",
  name_taken: "Esse nome já está na sala.",
  name_required: "Escolha um nome.",
  game_started: "A partida já começou.",
  room_full: "A sala está cheia.",
  cards_incomplete: "Preencha todos os papelitos.",
  waiting_for_cards: "Ainda tem gente escrevendo.",
  teams_too_small: "Cada time precisa de pelo menos 2 pessoas.",
  skip_used: "Você já está segurando um papelito pulado.",
  bowl_empty: "Não tem mais papelito na tigela pra pular.",
  not_your_turn: "Não é a sua vez.",
  room_not_found: "Sala não encontrada. Confira o código.",
  network: "Sem conexão. Tente de novo.",
  auth_failed: "Não deu pra conectar. Tente de novo.",
}

export function errorText(e: unknown) {
  if (e instanceof ClientError) return ERRORS[e.code] ?? `Ops (${e.code})`
  return "Algo deu errado."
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
  const send = async (action: Parameters<GameConn["send"]>[0]) => {
    if (!conn) return
    setBusy(true)
    try {
      await conn.send(action)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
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
  if (pub!.phase === "turnActive" && t.endsAt) return Math.max(0, t.endsAt - (Date.now() + (conn?.offset() ?? 0)))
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

export function Toast({ text }: { text: string | null }) {
  return text ? <div className="toast">{text}</div> : null
}

export function Scoreboard({ pub, compact = false }: { pub: PublicView; compact?: boolean }) {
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
