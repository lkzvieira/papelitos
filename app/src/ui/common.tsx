import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { EndSound, PublicView, RoundKey, Team } from "../../../supabase/functions/_shared/engine"
import type { GameConn, Snapshot } from "../net/client"
import { ClientError } from "../net/client"
import { errorMessage, ROUND_TEXT, TEAM_NAMES, useLang } from "../i18n"
import { PLAY_END_SOUND } from "./endSounds"
import { RoundIcon } from "./roundIcons"

// Each round's colour stands clearly apart from the brand purple (#5b4bc4) and from the others.
const ROUND_STYLE: Record<RoundKey, { color: string }> = {
  descrever: { color: "#3fa7f0" },
  umaPalavra: { color: "#5fae3b" },
  mimica: { color: "#ef9f27" },
  barulho: { color: "#d4537e" },
}

/** Round names and rules in the room's language, plus their colour and icon (SVG, see ui/roundIcons.tsx). */
export function useRounds() {
  const lang = useLang()
  const out = {} as Record<RoundKey, { name: string; rule: string; color: string; icon: ReactNode }>
  for (const k of Object.keys(ROUND_STYLE) as RoundKey[]) {
    out[k] = { ...ROUND_STYLE[k], ...ROUND_TEXT[lang][k], icon: <RoundIcon round={k} color={ROUND_STYLE[k].color} /> }
  }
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
  const [blocked, setBlocked] = useState<string[]>([])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), error === "word_blocked" ? 7000 : 3500)
    return () => clearTimeout(t)
  }, [error])
  /** Sends an action; resolves to false (and shows a toast) if it was refused. */
  const send = async (action: Parameters<GameConn["send"]>[0], opts: { quiet?: boolean } = {}) => {
    if (!conn) return false
    if (!opts.quiet) setBusy(true)
    try {
      await conn.send(action)
      setBlocked([])
      return true
    } catch (e) {
      setError(errorCode(e))
      if (e instanceof ClientError && e.words.length) setBlocked(e.words)
      return false
    } finally {
      if (!opts.quiet) setBusy(false)
    }
  }
  return { send, error, busy, blocked }
}

/**
 * Milliseconds left in the active turn, synced with the server clock.
 * The ring of the Timer animates on its own, so this only re-renders when something
 * on screen changes: every 100 ms during the bowl's intro (its scenes are timed), then
 * once per second, right when the shown number changes.
 */
export function useTimeLeft(pub: PublicView | null, conn: GameConn | null) {
  const [, force] = useState(0)
  const t = pub?.turn
  const active = pub?.phase === "turnActive" && !!t?.endsAt
  const offset = useRef(conn)
  offset.current = conn
  useEffect(() => {
    if (!active || !t?.endsAt) return
    const endsAt = t.endsAt
    const duration = t.durationMs
    let id = 0
    const schedule = () => {
      const rem = endsAt - (Date.now() + (offset.current?.offset() ?? 0))
      if (rem <= 0) return
      const wait = rem > duration ? Math.min(100, rem - duration) : rem % 1000 || 1000
      id = window.setTimeout(() => {
        force((n) => n + 1)
        schedule()
      }, wait + 10)
    }
    schedule()
    return () => window.clearTimeout(id)
  }, [active, t?.endsAt, t?.durationMs])
  if (!t) return 0
  // During the bowl's intro (before startedAt) the clock stays full.
  if (pub!.phase === "turnActive" && t.endsAt) return Math.min(t.durationMs, Math.max(0, t.endsAt - (Date.now() + (conn?.offset() ?? 0))))
  if (pub!.phase === "turnReady") return t.durationMs
  // Maldição: the clock is stopped where it was.
  if (pub!.phase === "turnActive" && t.curse?.open) return t.curse.leftMs
  return t.remainingMs
}

/**
 * Tells the server that a clock hit zero, and keeps telling it until the game moves on: one lost
 * message (or a "too early" from a clock slightly ahead) must not leave the game stuck at 0:00.
 */
export function useReportUntilDone(due: boolean, key: number | null | undefined, report: () => Promise<void>) {
  const fn = useRef(report)
  fn.current = report
  useEffect(() => {
    if (!due || !key) return
    let timer = 0
    let off = false
    const go = () => {
      fn.current().catch(() => {}).then(() => { if (!off) timer = window.setTimeout(go, 1500) })
    }
    go()
    return () => { off = true; window.clearTimeout(timer) }
  }, [due, key])
}

/** Reports timeUp when the local timer hits zero. */
export function useTimeUpReporter(pub: PublicView | null, conn: GameConn | null, msLeft: number, enabled: boolean) {
  const endsAt = pub?.phase === "turnActive" ? pub.turn?.endsAt : null
  useReportUntilDone(enabled && !!conn && !!endsAt && msLeft <= 0, endsAt, () => conn!.send({ type: "timeUp" }))
}

/** Keeps the phone's screen on while `active` (it's your turn), so it doesn't lock halfway through a mime. */
export function useScreenOn(active: boolean) {
  useEffect(() => {
    const nav = navigator as any
    if (!active || !nav.wakeLock?.request) return
    let lock: any = null
    let off = false
    const get = async () => {
      if (off || document.visibilityState !== "visible" || (lock && !lock.released)) return
      try {
        lock = await nav.wakeLock.request("screen")
        if (off) lock.release()
      } catch { /* refused (e.g. low battery): the phone just behaves as usual */ }
    }
    get()
    document.addEventListener("visibilitychange", get)
    return () => { off = true; document.removeEventListener("visibilitychange", get); lock?.release?.().catch?.(() => {}) }
  }, [active])
}

let audio: AudioContext | null = null
// iPhone: by default Safari treats Web Audio as "ambient", so the ring/silent switch mutes it.
// "playback" (Safari 16.4+) makes our sounds play like a video does. Other browsers ignore it.
try {
  const nav = navigator as Navigator & { audioSession?: { type: string } }
  if (nav.audioSession) nav.audioSession.type = "playback"
} catch { /* not supported */ }
// Browsers only allow sound after a tap or key press. On a touch screen a press only counts when the
// finger lifts (pointerup / touchend / click), not on pointerdown, so all of them turn it on.
const unlock = () => {
  try {
    audio ??= new AudioContext()
    if (audio.state === "suspended") void audio.resume()
  } catch { /* audio not available */ }
}
if (typeof document !== "undefined") for (const e of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) document.addEventListener(e, unlock, true)
/** Runs `play` once the audio is really running (right after a tap it may still be waking up). */
function whenRunning(play: (a: AudioContext) => void) {
  unlock()
  const a = audio
  if (!a) return
  if (a.state === "running") play(a)
  else a.resume().then(() => play(a)).catch(() => { /* still blocked: no sound */ })
}
/** Volume of all the time's up sounds (Lucas asked for 6% less than the original level). */
const END_SOUND_VOLUME = 0.94

/** Time's up: plays the sound the host picked for the room. */
export function timeUpSound(kind: EndSound = "beep") {
  try {
    whenRunning((a) => {
      const out = a.createGain()
      out.gain.value = END_SOUND_VOLUME
      out.connect(a.destination)
      ;(PLAY_END_SOUND[kind] ?? PLAY_END_SOUND.beep)(a, out, a.currentTime + 0.02)
    })
  } catch {
    /* audio not available */
  }
}

/**
 * Papelito dourado: a short "you found treasure" sound (about 1.6 s), made with Web Audio:
 * a coin ding (two quick notes), a sparkly run up the scale and a warm chord underneath.
 */
export function goldenChime() {
  try {
    unlock()
    if (!audio) return
    const a = audio
    const t0 = a.currentTime + 0.02
    const master = a.createGain()
    master.gain.value = 1.1
    master.connect(a.destination)
    const note = (freq: number, at: number, dur: number, type: OscillatorType, peak: number, detune = 0) => {
      const o = a.createOscillator()
      const g = a.createGain()
      o.type = type
      o.frequency.value = freq
      o.detune.value = detune
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(peak, at + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      o.connect(g).connect(master)
      o.start(at)
      o.stop(at + dur + 0.05)
    }
    // Coin: B5 → E6.
    note(988, t0, 0.09, "square", 0.12)
    note(1319, t0 + 0.08, 0.45, "square", 0.12)
    // Sparkles up the scale, each with a slightly detuned twin for shimmer.
    ;[1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => {
      const at = t0 + 0.22 + i * 0.065
      note(f, at, 0.5, "sine", 0.16)
      note(f, at + 0.01, 0.5, "sine", 0.07, 9)
    })
    // Warm C major chord under it.
    ;[523, 659, 784].forEach((f) => note(f, t0 + 0.2, 1.4, "triangle", 0.09))
  } catch {
    /* audio not available */
  }
}

/**
 * Maldição, made with Web Audio. "drop": a whistle falling, a thud when the papelito lands and a low
 * wobble. "reveal": two low bells a tritone apart over a dark drone.
 */
export function curseSound(kind: "drop" | "reveal") {
  try {
    unlock()
    if (!audio) return
    const a = audio
    const t0 = a.currentTime + 0.02
    const note = (from: number, to: number, at: number, dur: number, type: OscillatorType, peak: number) => {
      const o = a.createOscillator()
      const g = a.createGain()
      o.type = type
      o.frequency.setValueAtTime(from, at)
      o.frequency.exponentialRampToValueAtTime(to, at + dur)
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(peak, at + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      o.connect(g).connect(a.destination)
      o.start(at)
      o.stop(at + dur + 0.05)
    }
    if (kind === "drop") {
      note(1100, 220, t0 + 1.45, 0.6, "sine", 0.16)
      note(150, 48, t0 + 2.05, 0.35, "triangle", 0.5)
      ;[0, 1, 2, 3].forEach((i) => note(175, 156, t0 + 2.4 + i * 0.16, 0.18, "triangle", 0.14))
    } else {
      ;[[392, 0], [277, 0.32], [196, 0.64]].forEach(([f, d]) => { note(f, f, t0 + d, 1.5, "triangle", 0.26); note(f * 2.01, f * 2.01, t0 + d, 0.7, "sine", 0.08) })
      note(98, 65, t0 + 0.6, 1.8, "sawtooth", 0.07)
    }
  } catch {
    /* audio not available */
  }
}

/** Roubo: milliseconds left for the other team to steal, synced with the server clock (4 updates a second). */
export function useStealLeft(pub: PublicView | null, conn: GameConn | null) {
  const [, force] = useState(0)
  const st = pub?.phase === "steal" ? pub.turn?.steal ?? null : null
  useEffect(() => {
    if (!st) return
    const id = setInterval(() => force((n) => n + 1), 250)
    return () => clearInterval(id)
  }, [st?.endsAt]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!st) return 0
  return Math.max(0, st.endsAt - (Date.now() + (conn?.offset() ?? 0)))
}

/** Plays the bell when a turn ends because the time ran out (once per turn, also with Roubo). */
export function useBellOnTimeUp(pub: PublicView | null) {
  const last = useRef<string | null>(null)
  useEffect(() => {
    if ((pub?.phase !== "review" && pub?.phase !== "steal") || pub.turn?.endReason !== "time") return
    const key = `${pub.game}-${pub.turn.playerId}-${pub.turn.startedAt}`
    if (last.current === key) return
    last.current = key
    timeUpSound(pub.settings.sound)
    navigator.vibrate?.([200, 100, 200])
  }, [pub])
}

/** Turn of each half of the ring when `p` (0..1) of the time is left: the left half empties first, then the right. */
export const ringTurn = (p: number) => {
  const gone = (1 - p) * 360
  return { left: -Math.min(180, gone), right: -Math.min(180, Math.max(0, gone - 180)) }
}

/**
 * Round clock: a ring that empties and the seconds in the middle.
 * The ring is two half discs, each behind its own half window, that only rotate: the graphics chip
 * does it alone, so a TV doesn't repaint the clock 60 times a second.
 * With runKey (the turn's end time), one animation per half runs from now until zero.
 * Without it, the ring just shows ms / total.
 */
export function Timer({ ms, total, big = false, runKey }: { ms: number; total: number; big?: boolean; runKey?: number | null }) {
  const s = Math.ceil(ms / 1000)
  const pct = total > 0 ? Math.min(1, ms / total) : 0
  const danger = s <= 10
  const running = runKey != null && ms > 0 && ms < total
  const left = useRef<HTMLElement>(null)
  const right = useRef<HTMLElement>(null)
  // Where the ring starts and how long it runs, fixed when the clock starts running.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useMemo(() => (running ? { from: pct, ms } : null), [running, runKey])
  useLayoutEffect(() => {
    if (!run || !left.current?.animate || !right.current?.animate) return
    const start = ringTurn(run.from)
    // The moment half the clock is left: the left half is empty and the right one starts.
    const half = Math.max(0, (run.from - 0.5) / run.from)
    const deg = (d: number) => `rotate(${d}deg)`
    const time: KeyframeAnimationOptions = { duration: run.ms, easing: "linear", fill: "forwards" }
    const anims = [
      // Once empty the left half disappears, or a hairline of it would show along the middle.
      left.current.animate([
        { transform: deg(start.left), opacity: half > 0 ? 1 : 0 },
        { transform: deg(-180), opacity: half > 0 ? 1 : 0, offset: half },
        { transform: deg(-180), opacity: 0, offset: half },
        { transform: deg(-180), opacity: 0 },
      ], time),
      right.current.animate([{ transform: deg(start.right) }, { transform: deg(start.right), offset: half }, { transform: deg(-180) }], time),
    ]
    return () => anims.forEach((a) => a.cancel())
  }, [run])
  const at = ringTurn(pct)
  return (
    <div className={`timer ${big ? "big" : ""} ${danger && ms > 0 ? "danger" : ""}`}>
      <div className="timer-ring" aria-hidden="true">
        <div><i ref={left} style={{ transform: `rotate(${at.left}deg)`, opacity: at.left > -180 ? 1 : 0 }} /></div>
        <div><i ref={right} style={{ transform: `rotate(${at.right}deg)` }} /></div>
      </div>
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
