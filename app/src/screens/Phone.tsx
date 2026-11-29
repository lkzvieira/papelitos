import { useEffect, useState } from "react"
import { LIMITS, type PrivateView, type PublicView } from "../../../supabase/functions/_shared/engine"
import type { GameConn } from "../net/client"
import { Avatar, AVATAR_KEYS, AVATARS, Bowl } from "../ui/avatars"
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
import { Stepper } from "./Tv"

type Send = ReturnType<typeof useSend>["send"]

/** Two-tap confirmation instead of a blocking browser dialog. */
function ConfirmButton({ label, confirmLabel, onConfirm, disabled }: {
  label: string; confirmLabel: string; onConfirm: () => void; disabled?: boolean
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button className={`btn small ${armed ? "armed" : ""}`} disabled={disabled}
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>
      {armed ? confirmLabel : label}
    </button>
  )
}

export function PhoneScreen({ conn }: { conn: GameConn }) {
  const { pub, priv } = useRoom(conn)
  const { send, error, busy } = useSend(conn)
  const msLeft = useTimeLeft(pub, conn)
  const myTurn = pub?.turn?.playerId === conn.me
  useTimeUpReporter(pub, conn, msLeft, myTurn)
  useBellOnTimeUp(myTurn ? pub : null)

  if (!pub) return <div className="phone center"><Bowl mood="sleepy" size={120} /><p>Conectando…</p></div>

  const me = pub.players.find((p) => p.id === conn.me)
  const isHost = pub.hostId === conn.me
  const color = me?.team != null ? TEAMS[me.team].color : "#5b4bc4"

  let body: React.ReactNode
  if (!me) body = <Join pub={pub} send={send} busy={busy} />
  else if (pub.phase === "lobby") body = <LobbyPhone pub={pub} isHost={isHost} send={send} busy={busy} />
  else if (pub.phase === "writing") body = <WritePhone pub={pub} priv={priv} send={send} busy={busy} meId={me.id} isHost={isHost} />
  else if (pub.phase === "teams") body = <TeamsPhone pub={pub} isHost={isHost} send={send} busy={busy} meTeam={me.team} />
  else if (pub.phase === "ended") body = <EndedPhone pub={pub} meId={me.id} isHost={isHost} send={send} />
  else body = <PlayPhone pub={pub} priv={priv} meId={me.id} isHost={isHost} send={send} busy={busy} msLeft={msLeft} />

  return (
    <div className="phone" style={{ ["--team" as any]: color }}>
      <header className="phone-top">
        {me ? (
          <>
            <Avatar id={me.avatar} size={36} />
            <b>{me.name}</b>
            {isHost && <span className="crown">👑 host</span>}
          </>
        ) : (
          <b>Papelitos</b>
        )}
        <span className="spacer" />
        <span className="muted">Sala {pub.code}</span>
      </header>
      <main className="phone-main">{body}</main>
      <Toast text={error} />
    </div>
  )
}

function Join({ pub, send, busy }: { pub: PublicView; send: Send; busy: boolean }) {
  const [name, setName] = useState(() => localStorage.getItem("papelitos.name") ?? "")
  const taken = new Set(pub.players.map((p) => p.avatar))
  const [avatar, setAvatar] = useState(() => AVATAR_KEYS.find((k) => !taken.has(k)) ?? AVATAR_KEYS[0])
  if (pub.phase !== "lobby") return <p className="big-hint">Essa partida já começou. Espere a próxima!</p>
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        localStorage.setItem("papelitos.name", name.trim())
        send({ type: "join", name, avatar })
      }}
    >
      <h1 className="title small">Quem é você?</h1>
      <input className="input clay" placeholder="Seu nome" value={name} maxLength={LIMITS.nameMax} onChange={(e) => setName(e.target.value)} autoFocus />
      <div className="avatar-grid">
        {AVATAR_KEYS.map((k) => (
          <button type="button" key={k} className={`avatar-pick ${k === avatar ? "on" : ""}`} onClick={() => setAvatar(k)} aria-label={AVATARS[k].label}>
            <Avatar id={k} size={60} />
          </button>
        ))}
      </div>
      <button className="btn clay primary huge" disabled={busy || !name.trim()}>Entrar</button>
    </form>
  )
}

function LobbyPhone({ pub, isHost, send, busy }: { pub: PublicView; isHost: boolean; send: Send; busy: boolean }) {
  const enough = pub.players.length >= LIMITS.minPlayers
  return (
    <div className="stack center">
      <Bowl size={140} />
      <h1 className="title small">Você está dentro!</h1>
      <p className="muted">{pub.players.length} na sala. Olhe pra TV.</p>
      {isHost && (
        <>
          <Stepper label="Papelitos por pessoa" value={pub.settings.cardsPerPlayer} min={LIMITS.cardsPerPlayer.min} max={LIMITS.cardsPerPlayer.max}
            onChange={(v) => send({ type: "updateSettings", settings: { cardsPerPlayer: v } })} />
          <Stepper label="Segundos por turno" value={pub.settings.secondsPerTurn} step={10} min={LIMITS.secondsPerTurn.min} max={LIMITS.secondsPerTurn.max}
            onChange={(v) => send({ type: "updateSettings", settings: { secondsPerTurn: v } })} />
          <button className="btn clay primary huge" disabled={busy || !enough} onClick={() => send({ type: "startWriting" })}>
            {enough ? "Todo mundo entrou, começar" : `Faltam ${LIMITS.minPlayers - pub.players.length} jogadores`}
          </button>
        </>
      )}
    </div>
  )
}

function WritePhone({ pub, priv, send, busy, meId, isHost }: {
  pub: PublicView; priv: PrivateView | null; send: Send; busy: boolean; meId: string; isHost: boolean
}) {
  const n = pub.settings.cardsPerPlayer
  const submitted = pub.submitted.includes(meId)
  const [editing, setEditing] = useState(!submitted)
  const [texts, setTexts] = useState<string[]>(() => Array.from({ length: n }, (_, i) => priv?.myCards[i] ?? ""))
  useEffect(() => {
    if (priv?.myCards.length && texts.every((t) => !t)) setTexts(Array.from({ length: n }, (_, i) => priv.myCards[i] ?? ""))
  }, [priv?.myCards.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (submitted && !editing) {
    const done = pub.submitted.length === pub.players.length
    return (
      <div className="stack center">
        <Bowl size={140} mood="wow" />
        <h1 className="title small">Papelitos na tigela!</h1>
        <p className="muted">{pub.submitted.length}/{pub.players.length} prontos</p>
        <button className="btn clay" onClick={() => setEditing(true)}>Editar os meus</button>
        {isHost && (
          <button className="btn clay primary huge" disabled={!done || busy} onClick={() => send({ type: "startTeams" })}>
            {done ? "Sortear os times" : "Esperando todo mundo…"}
          </button>
        )}
      </div>
    )
  }
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        await send({ type: "submitCards", texts })
        setEditing(false)
      }}
    >
      <h1 className="title small">Escreva {n} papelito{n > 1 ? "s" : ""}</h1>
      <p className="muted">Pessoas, filmes, coisas, frases… Ninguém vai ver até a hora do jogo.</p>
      {texts.map((t, i) => (
        <input key={i} className="input clay paper" placeholder={`Papelito ${i + 1}`} value={t} maxLength={LIMITS.cardMax}
          onChange={(e) => setTexts(texts.map((x, j) => (j === i ? e.target.value : x)))} />
      ))}
      <button className="btn clay primary huge" disabled={busy || texts.some((t) => !t.trim())}>Jogar na tigela</button>
    </form>
  )
}

function TeamsPhone({ pub, isHost, send, busy, meTeam }: { pub: PublicView; isHost: boolean; send: Send; busy: boolean; meTeam: 0 | 1 | null }) {
  const team = meTeam != null ? TEAMS[meTeam] : null
  return (
    <div className="stack center">
      {team && (
        <div className="team-banner clay" style={{ background: team.color, color: team.dark }}>
          Você é do <b>{team.name}</b>
        </div>
      )}
      <p className="muted">
        Com você: {pub.players.filter((p) => p.team === meTeam).map((p) => p.name).join(", ")}
      </p>
      {isHost && (
        <>
          <button className="btn clay" disabled={busy} onClick={() => send({ type: "shuffleTeams" })}>Sortear de novo</button>
          <button className="btn clay primary huge" disabled={busy} onClick={() => send({ type: "startGame" })}>Bora jogar!</button>
        </>
      )}
    </div>
  )
}

function PlayPhone({ pub, priv, meId, isHost, send, busy, msLeft }: {
  pub: PublicView; priv: PrivateView | null; meId: string; isHost: boolean; send: Send; busy: boolean; msLeft: number
}) {
  const t = pub.turn!
  const round = ROUNDS[pub.rounds[pub.roundIndex]]
  const mine = t.playerId === meId
  const me = pub.players.find((p) => p.id === meId)!
  const guessing = !mine && me.team === t.team
  const activeName = playerName(pub, t.playerId)

  if (pub.phase === "turnReady") {
    return (
      <div className="stack center">
        <div className="round-mini clay" style={{ background: round.color }}>
          {round.icon} Round {pub.roundIndex + 1}: <b>{round.name}</b>
          <div className="small-rule">{round.rule}</div>
        </div>
        {mine ? (
          <>
            <h1 className="title small">{t.carriedOver ? `Continua com você! ${Math.round(t.durationMs / 1000)}s` : "Sua vez!"}</h1>
            <p className="muted">Quando estiver pronto, aperte começar. O tempo corre na hora.</p>
            <button className="btn clay primary giant" disabled={busy} onClick={() => send({ type: "startTurn" })}>Começar</button>
            <ConfirmButton label="Pular minha vez" confirmLabel="Toque de novo pra pular" disabled={busy} onConfirm={() => send({ type: "skipMyTurn" })} />
          </>
        ) : (
          <>
            <h1 className="title small">Vez de {activeName}</h1>
            <p className="big-hint">{guessing ? "Seu time vai adivinhar. Atenção!" : "O outro time joga agora. Fica de olho."}</p>
          </>
        )}
        {isHost && !mine && (
          <div className="row host-row">
            <button className="btn small" onClick={() => send({ type: "hostSkipPlayer" })}>Pular jogador</button>
            <button className="btn small" onClick={() => send({ type: "hostPassTurn" })}>Passar a vez</button>
          </div>
        )}
        <Scoreboard pub={pub} compact />
      </div>
    )
  }

  if (pub.phase === "turnActive") {
    if (!mine) {
      return (
        <div className="stack center">
          <Timer ms={msLeft} total={t.durationMs} big />
          <h1 className="title small">{guessing ? "Adivinha!" : "Relaxa, é a vez do outro time"}</h1>
          <p className="muted">{activeName} está jogando · {round.name}</p>
        </div>
      )
    }
    const hand = priv?.hand ?? []
    const current = hand[0]
    const parked = hand[1]
    return (
      <div className="stack center play">
        <Timer ms={msLeft} total={t.durationMs} />
        <div className="round-mini clay" style={{ background: round.color }}>{round.icon} {round.name}</div>
        <div className="paper-card clay" key={current?.id}>{current?.text ?? "…"}</div>
        {parked && (
          <button className="parked clay" disabled={busy} onClick={() => send({ type: "swap" })}>
            Trocar pro pulado: <b>{parked.text}</b>
          </button>
        )}
        <div className="row actions">
          <button className="btn clay" disabled={busy || !!parked || pub.bowlCount === 0} onClick={() => send({ type: "skip" })}>
            Pular
          </button>
          <button className="btn clay primary giant" disabled={busy || !current} onClick={() => send({ type: "correct" })}>
            Acertou!
          </button>
        </div>
        <p className="muted">{t.guessedCount} acertos · {pub.bowlCount} na tigela</p>
      </div>
    )
  }

  // review
  const words = t.review ?? []
  if (!mine) {
    return (
      <div className="stack center">
        <Bowl size={120} />
        <h1 className="title small">{activeName} está conferindo</h1>
        <p className="muted">{words.filter((w) => w.ok).length} acertos nesse turno</p>
        {isHost && <button className="btn small" onClick={() => send({ type: "confirmReview" })}>Confirmar pelo host</button>}
      </div>
    )
  }
  return (
    <div className="stack">
      <h1 className="title small">{t.endReason === "time" ? "Acabou o tempo!" : "A tigela esvaziou!"}</h1>
      <p className="muted">Desmarque o que não valeu.</p>
      {words.length === 0 && <p className="big-hint">Nenhum acerto dessa vez.</p>}
      {words.map((w) => (
        <button key={w.id} className={`review-item clay ${w.ok ? "ok" : "off"}`} onClick={() => send({ type: "toggleReview", cardId: w.id })}>
          <span className="check">{w.ok ? "✓" : "✕"}</span> {w.text}
        </button>
      ))}
      {t.endReason === "bowlEmpty" && t.remainingMs >= LIMITS.minCarryOverMs && (
        <p className="muted">Se estiver tudo certo, você começa o próximo round com {Math.round(t.remainingMs / 1000)}s.</p>
      )}
      <button className="btn clay primary huge" disabled={busy} onClick={() => send({ type: "confirmReview" })}>Confirmar</button>
    </div>
  )
}

function EndedPhone({ pub, meId, isHost, send }: { pub: PublicView; meId: string; isHost: boolean; send: Send }) {
  const me = pub.players.find((p) => p.id === meId)!
  const [a, b] = pub.scores
  const won = a !== b && me.team === (a > b ? 0 : 1)
  return (
    <div className="stack center">
      <Bowl size={140} mood="wow" />
      <h1 className="title small">{a === b ? "Empate!" : won ? "Vocês venceram!" : "Não foi dessa vez"}</h1>
      <p className="big-hint">Você fez {pub.playerScores[meId] ?? 0} pontos.</p>
      <Scoreboard pub={pub} compact />
      {isHost && <button className="btn clay primary huge" onClick={() => send({ type: "playAgain" })}>Jogar de novo</button>}
    </div>
  )
}
