import { QRCodeSVG } from "qrcode.react"
import { useEffect } from "react"
import { LIMITS, type PublicView, type Team } from "../../../supabase/functions/_shared/engine"
import type { GameConn } from "../net/client"
import { Avatar, Bowl } from "../ui/avatars"
import {
  playerName,
  ROUNDS,
  Scoreboard,
  TEAMS,
  Timer,
  Toast,
  useBellOnTimeUp,
  useRoom,
  useSend,
  useTimeLeft,
  useTimeUpReporter,
} from "../ui/common"

function useWakeLock() {
  useEffect(() => {
    let lock: any = null
    const req = async () => {
      try {
        lock = await (navigator as any).wakeLock?.request("screen")
      } catch {
        /* not supported */
      }
    }
    req()
    const onVis = () => document.visibilityState === "visible" && req()
    document.addEventListener("visibilitychange", onVis)
    return () => {
      document.removeEventListener("visibilitychange", onVis)
      lock?.release?.()
    }
  }, [])
}

export function TvScreen({ conn, joinUrl }: { conn: GameConn; joinUrl: string }) {
  const { pub } = useRoom(conn)
  const { send, error, busy } = useSend(conn)
  const msLeft = useTimeLeft(pub, conn)
  useTimeUpReporter(pub, conn, msLeft, true)
  useBellOnTimeUp(pub)
  useWakeLock()

  if (!pub) return <div className="tv center"><Bowl mood="sleepy" /><p>Conectando…</p></div>

  const round = ROUNDS[pub.rounds[pub.roundIndex]]
  const inGame = ["turnReady", "turnActive", "review"].includes(pub.phase)
  const bg = inGame ? round.color : "#5b4bc4"

  return (
    <div className="tv" style={{ ["--round" as any]: bg }}>
      <header className="tv-top">
        <div className="pill clay">
          Sala <b>{pub.code}</b>
        </div>
        {inGame && (
          <div className="pill clay round-pill">
            Round {pub.roundIndex + 1}/{pub.rounds.length} · {round.name}
          </div>
        )}
        {(inGame || pub.phase === "ended") && <Scoreboard pub={pub} compact />}
      </header>
      <main className="tv-main">
        {pub.phase === "lobby" && <Lobby pub={pub} joinUrl={joinUrl} send={send} busy={busy} />}
        {pub.phase === "writing" && <Writing pub={pub} send={send} busy={busy} />}
        {pub.phase === "teams" && <Teams pub={pub} send={send} busy={busy} />}
        {pub.phase === "turnReady" && <TurnReady pub={pub} send={send} />}
        {pub.phase === "turnActive" && <TurnActive pub={pub} msLeft={msLeft} />}
        {pub.phase === "review" && <Review pub={pub} send={send} />}
        {pub.phase === "ended" && <Ended pub={pub} send={send} />}
      </main>
      {pub.phase !== "lobby" && joinUrl && (
        <footer className="tv-foot">
          Entre em <b>{joinUrl.replace(/^https?:\/\//, "").replace(/#.*$/, "")}</b> com o código <b>{pub.code}</b>
        </footer>
      )}
      <Toast text={error} />
    </div>
  )
}

type Send = ReturnType<typeof useSend>["send"]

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
  const s = pub.settings
  const enough = pub.players.length >= LIMITS.minPlayers
  return (
    <div className="lobby">
      {!joinUrl ? (
        <div className="join-box clay">
          <div>
            <div className="code">DEMO</div>
            <div className="muted">Na partida de verdade aqui aparecem o QR code e o código da sala.<br />Na demo, troque de jogador na barra de cima.</div>
          </div>
        </div>
      ) : (
      <div className="join-box clay">
        <QRCodeSVG value={joinUrl} size={180} bgColor="#fff8e7" fgColor="#2b1d3a" />
        <div>
          <div className="muted">Entre pelo celular</div>
          <div className="url">{joinUrl.replace(/^https?:\/\//, "").replace(/#.*$/, "")}</div>
          <div className="muted">código</div>
          <div className="code">{pub.code}</div>
        </div>
      </div>
      )}
      <div className="lobby-side">
        <h1 className="title">Papelitos</h1>
        {pub.players.length === 0 ? (
          <p className="big-hint">Esperando a galera entrar…</p>
        ) : (
          <PlayerCloud pub={pub} />
        )}
        <div className="settings-row">
          <Stepper label="Papelitos por pessoa" value={s.cardsPerPlayer} min={LIMITS.cardsPerPlayer.min} max={LIMITS.cardsPerPlayer.max}
            onChange={(v) => send({ type: "updateSettings", settings: { cardsPerPlayer: v } })} />
          <Stepper label="Segundos por turno" value={s.secondsPerTurn} step={10} min={LIMITS.secondsPerTurn.min} max={LIMITS.secondsPerTurn.max}
            onChange={(v) => send({ type: "updateSettings", settings: { secondsPerTurn: v } })} />
        </div>
        <button className="btn clay primary huge" disabled={busy || !enough} onClick={() => send({ type: "startWriting" })}>
          {enough ? "Começar" : `Faltam ${LIMITS.minPlayers - pub.players.length} jogadores`}
        </button>
      </div>
    </div>
  )
}

export function Stepper({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void
}) {
  return (
    <div className="stepper clay">
      <div className="muted">{label}</div>
      <div className="stepper-row">
        <button className="btn round" aria-label="Diminuir" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
        <b>{value}</b>
        <button className="btn round" aria-label="Aumentar" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
      </div>
    </div>
  )
}

function Writing({ pub, send, busy }: { pub: PublicView; send: Send; busy: boolean }) {
  const done = pub.submitted.length === pub.players.length
  return (
    <div className="center stack">
      <Bowl size={200} mood={done ? "wow" : "happy"} />
      <h1 className="title">Escrevam seus papelitos!</h1>
      <p className="big-hint">
        {pub.settings.cardsPerPlayer} por pessoa · {pub.submitted.length}/{pub.players.length} prontos
      </p>
      <PlayerCloud pub={pub} dim={(id) => !pub.submitted.includes(id)} />
      <button className="btn clay primary huge" disabled={!done || busy} onClick={() => send({ type: "startTeams" })}>
        {done ? "Sortear os times" : "Esperando todo mundo…"}
      </button>
    </div>
  )
}

function Teams({ pub, send, busy }: { pub: PublicView; send: Send; busy: boolean }) {
  return (
    <div className="center stack">
      <h1 className="title">Os times</h1>
      <div className="teams">
        {([0, 1] as Team[]).map((t) => (
          <div key={t} className="team-col clay" style={{ background: TEAMS[t].color, color: TEAMS[t].dark }}>
            <h2>{TEAMS[t].name}</h2>
            {pub.players.filter((p) => p.team === t).sort((a, b) => a.seq - b.seq).map((p) => (
              <button key={p.id} className="team-player" title="Trocar de time" onClick={() => send({ type: "movePlayer", playerId: p.id })}>
                <Avatar id={p.avatar} size={48} /> {p.name}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className="muted">Toque num jogador pra trocar de time.</p>
      <div className="row">
        <button className="btn clay" disabled={busy} onClick={() => send({ type: "shuffleTeams" })}>Sortear de novo</button>
        <button className="btn clay primary huge" disabled={busy} onClick={() => send({ type: "startGame" })}>Bora jogar!</button>
      </div>
    </div>
  )
}

function RoundCard({ pub }: { pub: PublicView }) {
  const r = ROUNDS[pub.rounds[pub.roundIndex]]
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

function TurnReady({ pub, send }: { pub: PublicView; send: Send }) {
  const t = pub.turn!
  const p = pub.players.find((x) => x.id === t.playerId)!
  return (
    <div className="center stack">
      <RoundCard pub={pub} />
      <div className="up-next">
        <Avatar id={p.avatar} size={120} bounce />
        <div>
          <div className="muted">Vez de</div>
          <div className="player-big">{p.name}</div>
          <div className="team-tag" style={{ background: TEAMS[t.team].color, color: TEAMS[t.team].dark }}>{TEAMS[t.team].name}</div>
        </div>
      </div>
      {t.carriedOver ? (
        <p className="big-hint">A tigela esvaziou! {p.name} continua com {Math.round(t.durationMs / 1000)}s que sobraram.</p>
      ) : (
        <p className="big-hint">Pega o celular e aperta Começar.</p>
      )}
      <div className="row host-row">
        <button className="btn small" onClick={() => send({ type: "hostSkipPlayer" })}>Pular jogador</button>
        <button className="btn small" onClick={() => send({ type: "hostPassTurn" })}>Passar a vez pro outro time</button>
      </div>
    </div>
  )
}

function TurnActive({ pub, msLeft }: { pub: PublicView; msLeft: number }) {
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
            {TEAMS[t.team].name} adivinha!
          </div>
        </div>
      </div>
      <RoundCard pub={pub} />
      <div className="row stats">
        <div className="stat clay"><b>{t.guessedCount}</b> acertos</div>
        <div className="stat clay"><b>{pub.bowlCount}</b> na tigela</div>
      </div>
    </div>
  )
}

function Review({ pub, send }: { pub: PublicView; send: Send }) {
  const t = pub.turn!
  const name = playerName(pub, t.playerId)
  const words = t.review ?? []
  return (
    <div className="center stack">
      <h1 className="title">{t.endReason === "time" ? "Acabou o tempo!" : "A tigela esvaziou!"}</h1>
      <p className="big-hint">{name} está conferindo os acertos.</p>
      <div className="words">
        {words.length === 0 && <p className="muted">Nenhum acerto dessa vez.</p>}
        {words.map((w) => (
          <span key={w.id} className={`word clay ${w.ok ? "" : "off"}`}>{w.text}</span>
        ))}
      </div>
      <button className="btn small" onClick={() => send({ type: "confirmReview" })}>Confirmar pelo host</button>
    </div>
  )
}

function Ended({ pub, send }: { pub: PublicView; send: Send }) {
  const [a, b] = pub.scores
  const winner: Team | null = a === b ? null : a > b ? 0 : 1
  const best = Math.max(0, ...Object.values(pub.playerScores))
  const mvps = pub.players.filter((p) => best > 0 && pub.playerScores[p.id] === best)
  return (
    <div className="center stack">
      <Bowl size={180} mood="wow" />
      <h1 className="title">
        {winner === null ? "Empate! Joguem de novo pra desempatar." : `${TEAMS[winner].name} venceu!`}
      </h1>
      {mvps.length > 0 && (
        <div className="up-next">
          {mvps.map((p) => <Avatar key={p.id} id={p.avatar} size={80} bounce />)}
          <div>
            <div className="muted">Craque da partida</div>
            <div className="player-big">{mvps.map((p) => p.name).join(" e ")} · {best} pontos</div>
          </div>
        </div>
      )}
      <div className="words">
        {(pub.allWords ?? []).map((w, i) => <span key={i} className="word clay">{w.text}</span>)}
      </div>
      <button className="btn clay primary huge" onClick={() => send({ type: "playAgain" })}>Jogar de novo</button>
    </div>
  )
}
