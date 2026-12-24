import { goFullscreen } from "../ui/appShell"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { applyHand, categoryLabel, firstLetter, LIMITS, PRESET_CATEGORIES, TURN_INTRO_MS, type HandAction, type Lang, type LocalHand, type PrivateView, type PublicView } from "../../../supabase/functions/_shared/engine"
import { dict, LangContext, LangPicker, useT } from "../i18n"
import type { GameConn } from "../net/client"
import { Avatar, AVATAR_KEYS, AVATARS, Bowl } from "../ui/avatars"
import { CurseNote, CurseReveal } from "../ui/Curse"
import { HowToPlayButton } from "../ui/HowToPlay"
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
  useScreenOn,
  useStealLeft,
  useTimeUpReporter,
} from "../ui/common"
import { CategoryBanner, GoldenFlash, LetterBanner, ModeTags } from "./Tv"
import { PhoneTiebreak, useTiebreakTime, useTiebreakTimeUp } from "./Tiebreak"
import { FoldedPaper } from "../ui/FoldedPaper"
import { BOWL_SCENE_MS, BowlGo, BowlIntro } from "../ui/BowlIntro"
import { PhoneVoting, useVoteTime } from "./Vote"
import { rich } from "../ui/icons"
import { SwipeButton } from "../ui/SwipeButton"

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

export function PhoneScreen({ conn, fallbackLang = "pt" }: { conn: GameConn; fallbackLang?: Lang }) {
  const { pub, priv } = useRoom(conn)
  const { send, error, busy, blocked } = useSend(conn)
  const msLeft = useTimeLeft(pub, conn)
  const myTurn = pub?.turn?.playerId === conn.me
  useTimeUpReporter(pub, conn, msLeft, myTurn)
  useBellOnTimeUp(myTurn ? pub : null)
  useScreenOn(!!myTurn && ["turnReady", "turnActive", "steal"].includes(pub?.phase ?? ""))
  const tbTime = useTiebreakTime(pub, conn)
  const tb = pub?.phase === "tiebreak" ? pub.tiebreak : null
  const tbMimerNow = !!tb && tb.current < 2 && tb.mimer[tb.order[tb.current as 0 | 1]] === conn.me
  useTiebreakTimeUp(conn, tbTime, tbMimerNow, pub?.settings.sound)
  const voteTime = useVoteTime(pub, conn)

  if (!pub) return <div className="phone center"><Bowl mood="sleepy" size={120} /><p>{dict(fallbackLang).connecting}</p></div>

  return (
    <LangContext.Provider value={pub.settings.lang}>
      <PhoneBody blocked={blocked} pub={pub} priv={priv} meId={conn.me} send={send} busy={busy} msLeft={msLeft} serverNow={Date.now() + conn.offset()} error={error} tbTime={tbTime} voteTime={voteTime} suggest={conn.suggest} />
    </LangContext.Provider>
  )
}

function PhoneBody({ blocked, pub, priv, meId, send, busy, msLeft, serverNow, error, tbTime, voteTime, suggest }: {
  blocked: string[]
  pub: PublicView; priv: PrivateView | null; meId: string; send: Send; busy: boolean; msLeft: number; serverNow: number; error: string | null
  tbTime: ReturnType<typeof useTiebreakTime>
  voteTime: ReturnType<typeof useVoteTime>
  suggest: GameConn["suggest"]
}) {
  const L = useT()
  const TEAMS = useTeams()
  const me = pub.players.find((p) => p.id === meId)
  const isHost = pub.hostId === meId
  const color = me?.team != null ? TEAMS[me.team].color : "#5b4bc4"

  // "‹ Tela anterior" in the lobby: back to the join screen to fix the name or the character.
  const [editing, setEditing] = useState(false)
  useEffect(() => { if (pub.phase !== "lobby") setEditing(false) }, [pub.phase])

  let body: React.ReactNode
  if (!me) body = <Join pub={pub} send={send} busy={busy} />
  else if (pub.phase === "lobby" && editing) body = <Join pub={pub} send={send} busy={busy} me={me} onDone={() => setEditing(false)} />
  else if (pub.phase === "lobby") body = <LobbyPhone pub={pub} isHost={isHost} send={send} busy={busy} onEdit={() => setEditing(true)} meId={me.id} />
  else if (pub.phase === "writing") body = <WritePhone blocked={blocked} pub={pub} priv={priv} send={send} busy={busy} meId={me.id} isHost={isHost} suggest={suggest} />
  else if (pub.phase === "teams") body = <TeamsPhone pub={pub} isHost={isHost} send={send} busy={busy} meTeam={me.team} />
  else if (pub.phase === "ended") body = <EndedPhone pub={pub} meId={me.id} isHost={isHost} send={send} />
  else if (pub.phase === "voting" && pub.voting)
    body = <PhoneVoting pub={pub} priv={priv} meId={me.id} isHost={isHost} send={send} busy={busy} time={voteTime} />
  else if (pub.phase === "tiebreak")
    body = <PhoneTiebreak pub={pub} priv={priv} meId={me.id} isHost={isHost} send={send} busy={busy} time={tbTime} />
  else body = <PlayPhone pub={pub} priv={priv} meId={me.id} isHost={isHost} send={send} busy={busy} msLeft={msLeft} serverNow={serverNow} />

  return (
    <div className={`phone ${me?.team != null ? "on-team" : ""}`} style={{ ["--team" as any]: color }}>
      <header className="phone-top">
        {me ? (
          <>
            <Avatar id={me.avatar} size={36} />
            <b>{me.name}</b>
            {isHost && <span className="crown">{rich("👑")} host</span>}
          </>
        ) : (
          <b>Papelitos</b>
        )}
        <span className="spacer" />
        <span className="muted">{L.room} {pub.code}</span>
        <HowToPlayButton variant="icon" settings={pub.settings} />
      </header>
      <main className="phone-main">{body}</main>
      {me && pub.turn?.playerId === me.id && <GoldenFlash pub={pub} small />}
      <Toast text={error} />
    </div>
  )
}

/** Name + character. Also used from the lobby to change them (`me` set): then it saves and goes back. */
function Join({ pub, send, busy, me, onDone }: { pub: PublicView; send: Send; busy: boolean; me?: PublicView["players"][number]; onDone?: () => void }) {
  const L = useT()
  const [name, setName] = useState(() => me?.name ?? localStorage.getItem("papelitos.name") ?? "")
  // Characters already picked by someone else in the room can't be picked again (first come, first served).
  const taken = new Set(pub.players.filter((p) => p.id !== me?.id).map((p) => p.avatar))
  const [avatar, setAvatar] = useState(() => (me && !taken.has(me.avatar) ? me.avatar : AVATAR_KEYS.find((k) => !taken.has(k)) ?? AVATAR_KEYS[0]))
  // If someone else enters with the one I had selected, move me to a free one.
  useEffect(() => {
    if (taken.has(avatar)) {
      const free = AVATAR_KEYS.find((k) => !taken.has(k))
      if (free) setAvatar(free)
    }
  }, [pub.players]) // eslint-disable-line react-hooks/exhaustive-deps
  if (pub.phase !== "lobby") return <p className="big-hint">{L.gameStarted}</p>
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        localStorage.setItem("papelitos.name", name.trim())
        goFullscreen()
        const ok = await send({ type: "join", name, avatar })
        if (ok) onDone?.()
      }}
    >
      <h1 className="title small">{L.whoAreYou}</h1>
      <input className="input clay" placeholder={L.yourName} value={name} maxLength={LIMITS.nameMax} onChange={(e) => setName(e.target.value)} autoFocus />
      <div className="avatar-grid">
        {AVATAR_KEYS.map((k) => (
          <button type="button" key={k} className={`avatar-pick ${k === avatar ? "on" : ""} ${taken.has(k) ? "taken" : ""}`}
            disabled={taken.has(k)} onClick={() => setAvatar(k)}
            aria-label={taken.has(k) ? `${AVATARS[k].label} (${L.avatarTaken})` : AVATARS[k].label}>
            <Avatar id={k} size={60} />
          </button>
        ))}
      </div>
      <button className="btn clay primary huge" disabled={busy || !name.trim() || taken.has(avatar)}>{me ? L.save : L.enter}</button>
      {/* Back goes up one level: from the character screen that's the main menu (leaving the room), not the lobby. */}
      <button type="button" className="btn small corner-back" disabled={busy} onClick={async () => {
        if (me) await send({ type: "leave" })
        // In the demo the phone stays on the demo (it just shows the join screen again).
        if (!location.hash.startsWith("#/demo")) location.hash = "#/"
      }}>‹ {L.backToMenu}</button>
    </form>
  )
}

/** Category mode, lobby: send one category idea (typed or a ready-made one). */
function CategoryIdeaPhone({ pub, send, busy, meId }: { pub: PublicView; send: Send; busy: boolean; meId: string }) {
  const L = useT()
  const lang = pub.settings.lang
  const mine = pub.categoryIdeas.find((c) => c.playerId === meId)
  const [text, setText] = useState("")
  if (mine) {
    return (
      <div className="cat-phone clay">
        <span className="muted">{L.catIdeaMine}</span>
        <b className="cat-name">{categoryLabel(mine, lang)}</b>
        <button className="btn small" disabled={busy} onClick={() => send({ type: "categoryIdea", text: "" })}>{L.catIdeaRemove}</button>
      </div>
    )
  }
  return (
    <div className="cat-phone clay">
      <b>{L.catIdeaTitle}</b>
      <span className="muted">{L.catIdeaHint}</span>
      <form className="cat-form" onSubmit={async (e) => {
        e.preventDefault()
        if (text.trim() && (await send({ type: "categoryIdea", text }))) setText("")
      }}>
        <input className="input clay" placeholder={L.catIdeaPlaceholder} value={text} maxLength={LIMITS.categoryMax} onChange={(e) => setText(e.target.value)} />
        <button className="btn clay primary" disabled={busy || !text.trim()}>{L.catIdeaSend}</button>
      </form>
      <select className="input clay cat-select" value="" disabled={busy} aria-label={L.catReadyTitle}
        onChange={(e) => e.target.value && send({ type: "categoryIdea", key: e.target.value })}>
        <option value="">{L.catReadyTitle}</option>
        {PRESET_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c[lang]}</option>)}
      </select>
    </div>
  )
}

/** Host: remove someone who left (or joined twice), so the game can go on. Two taps. */
function RemovePlayers({ pub, meId, send, busy }: { pub: PublicView; meId: string; send: Send; busy: boolean }) {
  const L = useT()
  const [open, setOpen] = useState(false)
  const others = pub.players.filter((p) => p.id !== meId)
  if (!others.length) return null
  if (!open) return <button className="link-btn" onClick={() => setOpen(true)}>{L.removePlayer}</button>
  return (
    <div className="remove-list">
      {others.map((p) => (
        <ConfirmButton key={p.id} label={p.name} confirmLabel={L.removeAsk} disabled={busy} onConfirm={() => send({ type: "kick", playerId: p.id })} />
      ))}
      <button className="link-btn" onClick={() => setOpen(false)}>{L.close}</button>
    </div>
  )
}

function LobbyPhone({ pub, isHost, send, busy, onEdit, meId }: { pub: PublicView; isHost: boolean; send: Send; busy: boolean; onEdit: () => void; meId: string }) {
  const L = useT()
  const enough = pub.players.length >= LIMITS.minPlayers
  return (
    <div className={`stack center ${pub.settings.mode === "category" ? "lobby-cat" : ""}`}>
      <Bowl size={140} />
      <h1 className="title small">{L.youreIn}</h1>
      <p className="muted">{L.inRoomLook(pub.players.length)}</p>
      <button className="btn small corner-back" onClick={onEdit}>‹ {L.backPrev}</button>
      <ModeTags pub={pub} />
      {pub.settings.mode === "category" && <CategoryIdeaPhone pub={pub} send={send} busy={busy} meId={meId} />}
      {isHost && (
        <>
          <LangPicker value={pub.settings.lang} disabled={busy} onChange={(lang) => send({ type: "updateSettings", settings: { lang } })} />
          {pub.settings.mode === "letter" && pub.settings.letter && (
            <LetterBanner letter={pub.settings.letter} busy={busy} onReroll={() => send({ type: "updateSettings", settings: { letter: "?" } })} />
          )}
          <button className="btn clay primary huge" disabled={busy || !enough} onClick={() => send({ type: "startWriting" })}>
            {enough ? L.everyoneIn : L.missingPlayers(LIMITS.minPlayers - pub.players.length)}
          </button>
          <RemovePlayers pub={pub} meId={meId} send={send} busy={busy} />
        </>
      )}
    </div>
  )
}

/** "Me dá uma ideia": shows a few suggestions; tapping one fills the next empty papelito. */
function IdeaBox({ suggest, texts, onPick, noneText }: {
  suggest: (count: number, exclude: string[]) => Promise<string[]>
  texts: string[]
  onPick: (word: string) => void
  noneText?: string
}) {
  const L = useT()
  const [ideas, setIdeas] = useState<string[] | null>(null)
  const [seen, setSeen] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const full = texts.every((t) => t.trim())

  const load = async () => {
    setLoading(true)
    const exclude = seen.concat(texts.filter((t) => t.trim()))
    const got = await suggest(3, exclude).catch(() => [])
    setSeen((s) => s.concat(got))
    setIdeas(got)
    setLoading(false)
  }

  if (!ideas)
    return (
      <button type="button" className="btn clay idea-btn" disabled={loading || full} onClick={load}>{rich(L.ideaBtn)}</button>
    )
  return (
    <div className="idea-box">
      {ideas.length === 0 ? (
        <span className="idea-empty">{noneText ?? L.ideaNone}</span>
      ) : (
        ideas.map((w) => (
          <button type="button" key={w} className="idea-chip" disabled={full || texts.includes(w)}
            onClick={() => { onPick(w); setIdeas(ideas.filter((x) => x !== w)) }}>
            {w}
          </button>
        ))
      )}
      <button type="button" className="idea-chip more" disabled={loading} onClick={load} aria-label={L.ideaMore}>{rich("🔄")}</button>
    </div>
  )
}

function WritePhone({ pub, priv, send, busy, meId, isHost, suggest, blocked }: {
  /** Texts the word filter refused; marked until the player changes them. */
  blocked: string[]
  pub: PublicView; priv: PrivateView | null; send: Send; busy: boolean; meId: string; isHost: boolean
  suggest: GameConn["suggest"]
}) {
  const L = useT()
  const n = pub.settings.cardsPerPlayer
  const letter = pub.settings.mode === "letter" ? pub.settings.letter : null
  const category = pub.settings.mode === "category" ? pub.category : null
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
        <Bowl size={140} mood="cheer" />
        <h1 className="title small">{L.inBowlTitle}</h1>
        <p className="muted">{L.ready(pub.submitted.length, pub.players.length)}</p>
        <button className="btn clay" onClick={() => setEditing(true)}>{L.editMine}</button>
        {isHost && (
          <>
            <button className="btn clay primary huge" disabled={!done || busy} onClick={() => send({ type: "startTeams" })}>
              {done ? L.drawTeams : L.waitingAll}
            </button>
            <RemovePlayers pub={pub} meId={meId} send={send} busy={busy} />
          </>
        )}
      </div>
    )
  }
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        if (await send({ type: "submitCards", texts })) setEditing(false)
      }}
    >
      <h1 className="title small">{L.writeN(n)}</h1>
      {letter ? <LetterBanner letter={letter} />
        : category ? (
          <CategoryBanner name={categoryLabel(category, pub.settings.lang)} busy={busy}
            onReroll={isHost && pub.submitted.length === 0 ? () => send({ type: "redrawCategory" }) : undefined} />
        ) : <p className="muted">{L.writeHint}</p>}
      {texts.map((t, i) => {
        const refused = blocked.includes(t.trim())
        const bad = refused || (!!letter && !!t.trim() && firstLetter(t) !== letter)
        return (
          <div key={i} className="paper-wrap">
            <input className={`input clay paper ${bad ? "bad" : ""}`} placeholder={letter ? `${letter}…` : L.paperN(i + 1)} value={t} maxLength={LIMITS.cardMax}
              onChange={(e) => setTexts(texts.map((x, j) => (j === i ? e.target.value : x)))} />
            {bad && <span className="bad-hint">{refused ? L.blockedHint : L.wrongLetterHint(letter!)}</span>}
          </div>
        )
      })}
      {category && !category.key ? (
        <p className="muted idea-empty-note">{L.ideaNoneCategory}</p>
      ) : (
      <IdeaBox
        key={category?.key ?? "all"}
        noneText={category ? L.ideaNoneCategory : undefined}
        suggest={(count, exclude) => suggest({ lang: pub.settings.lang, letter, category: category?.key ?? null, count, exclude })}
        texts={texts}
        onPick={(w) => {
          const i = texts.findIndex((t) => !t.trim() || (!!letter && firstLetter(t) !== letter))
          if (i >= 0) setTexts(texts.map((x, j) => (j === i ? w : x)))
        }}
      />
      )}
      <button className="btn clay primary huge" disabled={busy || texts.some((t) => !t.trim() || blocked.includes(t.trim()) || (!!letter && firstLetter(t) !== letter))}>{L.toBowl}</button>
    </form>
  )
}

function TeamsPhone({ pub, isHost, send, busy, meTeam }: { pub: PublicView; isHost: boolean; send: Send; busy: boolean; meTeam: 0 | 1 | null }) {
  const L = useT()
  const TEAMS = useTeams()
  const team = meTeam != null ? TEAMS[meTeam] : null
  return (
    <div className="stack center">
      {team && (
        <div className="team-banner clay" style={{ background: team.color, color: team.dark }}>
          {L.youAreIn} <b>{team.name}</b>
        </div>
      )}
      <p className="muted">
        {L.withYou} {pub.players.filter((p) => p.team === meTeam).map((p) => p.name).join(", ")}
      </p>
      {isHost && (
        <>
          <button className="btn clay" disabled={busy} onClick={() => send({ type: "shuffleTeams" })}>{L.reshuffle}</button>
          <button className="btn clay primary huge" disabled={busy} onClick={() => send({ type: "startGame" })}>{L.letsPlay}</button>
        </>
      )}
    </div>
  )
}

function PlayPhone({ pub, priv, meId, isHost, send, busy, msLeft, serverNow }: {
  pub: PublicView; priv: PrivateView | null; meId: string; isHost: boolean; send: Send; busy: boolean; msLeft: number; serverNow: number
}) {
  const L = useT()
  const round = useRounds()[pub.rounds[pub.roundIndex]]
  const t = pub.turn!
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
            <h1 className="title small">{t.carriedOver ? L.stillYou(Math.round(t.durationMs / 1000)) : L.yourTurn}</h1>
            <p className="muted">{L.readyHint}</p>
            <button className="btn clay primary giant" disabled={busy} onClick={() => send({ type: "startTurn" })}>{L.start}</button>
            <ConfirmButton label={L.skipMyTurn} confirmLabel={L.tapAgainSkip} disabled={busy} onConfirm={() => send({ type: "skipMyTurn" })} />
          </>
        ) : (
          <>
            <h1 className="title small">{L.turnOfName(activeName)}</h1>
            <p className="big-hint">{guessing ? L.yourTeamGuesses : L.otherTeamPlays}</p>
          </>
        )}
        {isHost && !mine && (
          <div className="row host-row">
            <button className="btn small" onClick={() => send({ type: "hostSkipPlayer" })}>{L.skipPlayer}</button>
            <button className="btn small" onClick={() => send({ type: "hostPassTurn" })}>{L.passTurnShort}</button>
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
          <Timer ms={msLeft} total={t.durationMs} big runKey={pub.phase === "turnActive" ? t.endsAt : null} />
          <h1 className="title small">{guessing ? L.guess : L.relax}</h1>
          <p className="muted">{L.isPlaying(activeName)} · {round.name}</p>
        </div>
      )
    }
    return <ActiveHand key={t.startedAt ?? 0} pub={pub} priv={priv} send={send} msLeft={msLeft} serverNow={serverNow} />
  }

  if (pub.phase === "steal") return <StealPhone pub={pub} priv={priv} meId={meId} isHost={isHost} send={send} busy={busy} offset={serverNow - Date.now()} />

  // review
  const words = t.review ?? []
  if (!mine) {
    return (
      <div className="stack center">
        <Bowl size={120} />
        <h1 className="title small">{L.checkingShort(activeName)}</h1>
        <p className="muted">{L.hitsThisTurn(words.filter((w) => w.ok).length)}</p>
        {isHost && <button className="btn small" onClick={() => send({ type: "confirmReview" })}>{L.hostConfirm}</button>}
      </div>
    )
  }
  return (
    <div className="stack">
      <h1 className="title small">{t.endReason === "time" ? L.timeUp : L.bowlEmpty}</h1>
      <p className="muted">{L.uncheck}</p>
      <div className="review-list">
      {words.length === 0 && <p className="big-hint">{L.noHits}</p>}
      {words.map((w) => (
        <button key={w.id} className={`review-item clay ${w.ok ? "ok" : "off"} ${w.golden ? "golden" : ""}`} onClick={() => send({ type: "toggleReview", cardId: w.id })}>
          <span className="check">{w.ok ? "✓" : "✕"}</span> {w.text}{w.golden && <span className="golden-tag">{L.goldenTag}</span>}
        </button>
      ))}
      {t.steal && t.steal.cardId && (
        // Roubo: fix a wrong answer here (tap to switch between stolen and not stolen).
        <button className={`review-item clay steal-item ${t.steal.stolen ? "ok" : "off"}`} onClick={() => send({ type: "toggleReview", cardId: t.steal!.cardId! })}>
          <span className="check">{t.steal.stolen ? "✓" : "✕"}</span>
          <span>{rich(t.steal.stolen ? L.stolenItem : L.notStolenItem)}: <b>{t.steal.text}</b></span>
        </button>
      )}
      </div>
      {t.endReason === "bowlEmpty" && t.remainingMs >= LIMITS.minCarryOverMs && (
        <p className="muted">{L.nextRoundWith(Math.round(t.remainingMs / 1000))}</p>
      )}
      <button className="btn clay primary huge" disabled={busy} onClick={() => send({ type: "confirmReview" })}>{L.confirm}</button>
    </div>
  )
}

function EndedPhone({ pub, meId, isHost, send }: { pub: PublicView; meId: string; isHost: boolean; send: Send }) {
  const L = useT()
  // Don't spoil the TV show: the result shows here after a while, or when you ask for it.
  const [revealed, setRevealed] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), 45_000)
    return () => clearTimeout(t)
  }, [])
  const me = pub.players.find((p) => p.id === meId)!
  const [a, b] = pub.scores
  const winner = a === b ? pub.tiebreakWinner : a > b ? 0 : 1
  const won = winner !== null && me.team === winner
  const ROUNDS = useRounds()
  const best = Math.max(0, ...Object.values(pub.playerScores))
  const myAwards: { key: string; label: ReactNode }[] = [
    ...(best > 0 && pub.playerScores[meId] === best ? [{ key: "mvp", label: rich(`🏆 ${L.mvp}`) }] : []),
    ...(pub.hotTurns?.some((h) => h.playerId === meId) ? [{ key: "hot", label: rich(L.hotTurn) }] : []),
    ...(pub.roundStars ?? []).filter((r) => r.playerIds.includes(meId)).map((r) => ({ key: r.round, label: <>{ROUNDS[r.round].icon} {L.roundStar[r.round]}</> })),
  ]
  if (!revealed) {
    return (
      <div className="stack center">
        <Bowl size={120} mood="cheer" />
        <h2 className="title small">{rich(L.lookAtTv)}</h2>
        <button className="btn clay" onClick={() => setRevealed(true)}>{L.seeMyResult}</button>
      </div>
    )
  }
  return (
    <div className="stack center">
      <Avatar id={me.avatar} size={132} bounce={won} mood={won ? "h" : winner === null ? "n" : "s"} />
      <h1 className="title small">{winner === null ? L.tieShort : won ? L.youWon : L.youLost}</h1>
      <p className="big-hint">{L.yourPoints(pub.playerScores[meId] ?? 0)}</p>
      {myAwards.length > 0 && (
        <div className="my-awards">
          <span className="my-awards-title">{L.yourAwards}</span>
          {myAwards.map((a) => <span key={a.key} className="my-award">{a.label}</span>)}
        </div>
      )}
      <Scoreboard pub={pub} compact />
      {isHost && <button className="btn clay primary huge" onClick={() => send({ type: "playAgain" })}>{L.playAgain}</button>}
    </div>
  )
}

/**
 * The active player's card. The phone knows the whole draw order for the turn, so
 * each tap updates the card immediately; the taps are sent to the server in order
 * in the background, and the server stays the referee.
 */
function ActiveHand({ pub, priv, send, msLeft, serverNow }: { pub: PublicView; priv: PrivateView | null; send: Send; msLeft: number; serverNow: number }) {
  const L = useT()
  const round = useRounds()[pub.rounds[pub.roundIndex]]
  const t = pub.turn!
  const [log, setLog] = useState<HandAction[]>([])
  const chain = useRef<Promise<unknown>>(Promise.resolve())
  const serverActions = useRef(0)
  const startHits = useRef(0)
  if (log.length === 0) startHits.current = t.guessedCount
  serverActions.current = priv?.actions ?? 0

  const base: LocalHand = { hand: priv?.hand ?? [], upcoming: priv?.upcoming ?? [], guessed: 0 }
  // Replay the taps the server hasn't applied yet on top of its latest view.
  // `from`: how many taps the server had when this screen opened. After a reload mid-turn the log
  // starts empty but the server's count doesn't, so the two are compared from that point.
  const from = useRef(0)
  if (log.length === 0) from.current = priv?.actions ?? 0
  const applied = Math.max(0, (priv?.actions ?? 0) - from.current)
  let shown = base
  for (const a of log.slice(applied)) shown = applyHand(shown, a) ?? shown
  const guessed = Math.max(t.guessedCount, startHits.current + log.filter((a) => a === "correct").length)

  // The bowl's intro runs before the clock starts (startedAt); taps only count from then.
  const since = serverNow - ((t.startedAt ?? 0) - TURN_INTRO_MS)
  const live = since >= TURN_INTRO_MS
  const revealed = since >= BOWL_SCENE_MS
  // The turn usually reaches this phone a little after it started (network): the scene then starts
  // that far in, in step with the clock. Only when it's almost over (e.g. a reload) is it skipped.
  const [skipScene] = useState(() => since > BOWL_SCENE_MS - 300)
  const [sceneOffset] = useState(() => Math.max(0, since))

  // Maldição: the next card is under the purple papelito. It stays hidden until the player reads the forfeit.
  const cursed = !!t.curse?.open || (!!priv?.cursed && shown.hand[0]?.id === priv.cursed)

  const tap = (a: HandAction) => {
    if (!live || !priv || cursed || !applyHand(shown, a)) return
    navigator.vibrate?.(15)
    setLog((l) => [...l, a])
    chain.current = chain.current.then(async () => {
      const ok = await send({ type: a }, { quiet: true })
      // Refused (e.g. time ran out): drop the taps the server didn't take.
      if (!ok) setLog((l) => l.slice(0, Math.max(0, serverActions.current - from.current)))
    })
  }

  const current = shown.hand[0]
  const parked = shown.hand[1]
  return (
    <div className="stack center play">
      <CurseReveal pub={pub} small waiting={cursed} onGo={() => send({ type: "curseGo" }, { quiet: true })} />
      <Timer ms={msLeft} total={t.durationMs} runKey={pub.phase === "turnActive" ? t.endsAt : null} />
      <div className="round-mini clay" style={{ background: round.color }}>{round.icon} {round.name}</div>
      <CurseNote pub={pub} />
      <div className="bi-stage">
        {!revealed && !skipScene && <BowlIntro elapsedMs={sceneOffset} />}
        {revealed && !skipScene && since < BOWL_SCENE_MS + 1300 && <BowlGo />}
        {revealed && (
          <div className="bi-card">
            {current && !cursed ? (
              <FoldedPaper key={current.id} text={current.text} fromBowl={!skipScene && log.length === 0} />
            ) : (
              <div className="paper-card clay">…</div>
            )}
          </div>
        )}
      </div>
      {/* Skip and Got it look different and sit apart, so nobody hits one for the other.
          With a card already skipped, Skip is off anyway: the swap button takes its place. */}
      <div className="turn-actions">
        {parked ? (
          <button className="parked clay" onClick={() => tap("swap")}>
            {L.swapTo} <b>{parked.text}</b>
          </button>
        ) : (
          <button className="btn clay btn-skip" disabled={!live || shown.upcoming.length === 0} onClick={() => tap("skip")}>
            ↷ {L.skip}
          </button>
        )}
        {/* Got it is a swipe (not a tap), so it can't be hit by mistake when you meant Skip. */}
        <SwipeButton label={L.gotIt} hint={L.swipeHint} disabled={!live || !current} onDone={() => tap("correct")} />
      </div>
      <p className="muted">{guessed} {L.hits(guessed)} · {shown.upcoming.length} {L.inBowl}</p>
    </div>
  )
}

/** Roubo on the phones: the player whose time ran out says if the other team guessed it. */
function StealPhone({ pub, priv, meId, isHost, send, busy, offset }: {
  pub: PublicView; priv: PrivateView | null; meId: string; isHost: boolean; send: Send; busy: boolean; offset: number
}) {
  const L = useT()
  const TEAMS = useTeams()
  const t = pub.turn!
  const mine = t.playerId === meId
  const me = pub.players.find((p) => p.id === meId)!
  const thief = TEAMS[t.team === 0 ? 1 : 0]
  const buttons = (
    <div className="steal-buttons">
      <button className="btn clay primary huge" disabled={busy} onClick={() => send({ type: "stealResult", stolen: true })}>{rich(L.stealYes)}</button>
      <button className="btn clay" disabled={busy} onClick={() => send({ type: "stealResult", stolen: false })}>{L.stealNo}</button>
    </div>
  )
  if (mine) {
    return (
      <div className="stack center">
        <div className="steal-title small" style={{ background: thief.color, color: thief.dark }}>{rich("🕵️")} {L.stealTitle}</div>
        {priv?.stealCard && <div className="paper-card clay">{priv.stealCard}</div>}
        <h2 className="title small">{L.stealAsk}</h2>
        {buttons}
      </div>
    )
  }
  return (
    <div className="stack center">
      <div className="steal-title" style={{ background: thief.color, color: thief.dark }}>{rich("🕵️")} {L.stealTitle}</div>
      <h1 className="title small">{me.team !== t.team ? L.stealPhoneThief : L.stealPhoneVictim(thief.name)}</h1>
      <StealClock pub={pub} offset={offset} />
      {isHost && <div className="row host-row"><button className="btn small" onClick={() => send({ type: "stealResult", stolen: true })}>{rich(L.stealYes)}</button><button className="btn small" onClick={() => send({ type: "stealResult", stolen: false })}>{L.stealNo}</button></div>}
    </div>
  )
}

function StealClock({ pub, offset }: { pub: PublicView; offset: number }) {
  const ms = useStealLeft(pub, { offset: () => offset } as unknown as GameConn)
  return <Timer ms={ms} total={pub.turn?.steal?.durationMs ?? 5000} big />
}
