import { primeKeepAwake } from "../ui/keepAwake"
import { useState } from "react"
import { DEFAULT_SETTINGS, END_SOUNDS, LIMITS, NO_EXTRAS, type EndSound, type Extras, type Lang, type Mode } from "../../../supabase/functions/_shared/engine"
import { LangPicker, useT } from "../i18n"
import { createOnlineRoom, onlineAvailable } from "../net/client"
import { Bowl } from "../ui/avatars"
import { HowToPlayButton } from "../ui/HowToPlay"
import { errorCode, timeUpSound, Toast } from "../ui/common"
import { Stepper } from "./Tv"
import { useAppSettings } from "../net/settings"
import { rich } from "../ui/icons"
import { FeedbackButton } from "../ui/FeedbackButton"

export interface SetupChoices { cardsPerPlayer: number; secondsPerTurn: number; mode: Mode; letter: string | null; extras?: Extras; sound?: EndSound }
const SETUP_KEY = "papelitos.backToSetup"

/** Called by the TV's "‹ Tela anterior": go back to the room setup with these choices filled in. */
export function backToSetup(c: SetupChoices) {
  try { sessionStorage.setItem(SETUP_KEY, JSON.stringify(c)) } catch { /* storage blocked: setup opens with defaults */ }
  location.hash = "#/criar"
}

function takeBackToSetup(): SetupChoices | null {
  if (!location.hash.startsWith("#/criar")) return null
  history.replaceState(null, "", "#/")
  let c: SetupChoices | null = null
  try {
    c = JSON.parse(sessionStorage.getItem(SETUP_KEY) ?? "null")
    sessionStorage.removeItem(SETUP_KEY)
  } catch { /* ignore */ }
  return c ?? { ...DEFAULT_SETTINGS, mode: "classic", letter: null }
}

function Chevron({ left }: { left?: boolean }) {
  return <svg viewBox="0 0 24 24" width="0.9em" height="0.9em" aria-hidden="true"><path d={left ? "M15 5 L8 12 L15 19" : "M9 5 L16 12 L9 19"} stroke="currentColor" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

export function Home({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  // Demo and ranking buttons only show when the admin turned them on (Admin > Área de teste).
  const settings = useAppSettings()
  const L = useT()
  // "‹ Tela anterior" on the TV's QR screen comes back here (#/criar), to the room setup with the same choices.
  const [back] = useState(() => takeBackToSetup())
  const [mode, setMode] = useState<"menu" | "create" | "modes" | "letter">(back ? "create" : "menu")
  const [gameMode, setGameMode] = useState<Mode>(back?.mode ?? "classic")
  const [extras, setExtras] = useState<Extras>({ ...NO_EXTRAS, ...(back?.extras ?? {}) })
  // null = draw at random when the room is created
  const [letter, setLetter] = useState<string | null>(back?.letter ?? null)
  const [code, setCode] = useState("")
  const [cards, setCards] = useState(back?.cardsPerPlayer ?? DEFAULT_SETTINGS.cardsPerPlayer)
  const [secs, setSecs] = useState(back?.secondsPerTurn ?? DEFAULT_SETTINGS.secondsPerTurn)
  const [sound, setSound] = useState<EndSound>(back?.sound ?? "beep")
  const pickSound = (step: number) => {
    const next = END_SOUNDS[(END_SOUNDS.indexOf(sound) + step + END_SOUNDS.length) % END_SOUNDS.length]
    setSound(next)
    timeUpSound(next)
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async () => {
    primeKeepAwake() // this click is the gesture TV browsers need to keep the screen on
    setBusy(true)
    try {
      const c = await createOnlineRoom({ cardsPerPlayer: cards, secondsPerTurn: secs, lang, mode: gameMode, letter: gameMode === "letter" ? letter ?? "?" : null, extras, sound })
      location.hash = `#/tv/${c}`
    } catch (e) {
      setError(errorCode(e))
      setBusy(false)
    }
  }

  return (
    <div className={`home ${mode === "modes" ? "home-modes" : ""}`}>
      <div className="home-brand">
        <LangPicker value={lang} onChange={setLang} />
        <Bowl size={180} />
        <h1 className="title logo">Papelitos</h1>
        <p className="muted">{L.tagline}</p>
      </div>

      {mode === "menu" && (
        <div className="stack home-box">
          {onlineAvailable ? (
            <>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (code.length === 4) location.hash = `#/play/${code.toUpperCase()}`
                }}
              >
                <input className="input clay code-input" placeholder={L.codePlaceholder} maxLength={4} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, "").toUpperCase())} />
                <button className="btn clay primary huge" disabled={code.length !== 4}>{L.joinRoom}</button>
              </form>
              <button className="btn clay" onClick={() => { setGameMode("classic"); setExtras(NO_EXTRAS); setMode("create") }}>{L.createTv}</button>
              <button className="btn clay" onClick={() => setMode("modes")}>{rich(L.modesBtn)}</button>
            </>
          ) : (
            <p className="note clay">{L.onlineMissing}</p>
          )}
          <div className="home-row">
            <HowToPlayButton />
            {settings?.demoEnabled && <a className="btn small" href="#/demo">{rich(L.tryDemoShort)}</a>}
            {settings?.rankingEnabled && <a className="btn small" href="#/ranking">{rich(L.rankingButton)}</a>}
            <FeedbackButton />
          </div>
        </div>
      )}

      {mode === "create" && (
        <div className="stack home-box">
          <p className="muted">{L.tvExplain}</p>
          {(gameMode !== "classic" || extras.steal || extras.golden || extras.curse) && (
            <button className="mode-chip" onClick={() => setMode("modes")}>
              {[
                gameMode === "letter" ? L.tagLetter(letter) : gameMode === "category" ? L.tagCategory : null,
                extras.steal ? L.tagSteal : null,
                extras.golden ? L.tagGolden : null,
                extras.curse ? L.tagCurse : null,
              ].filter(Boolean).map((t, i) => <span key={i}>{i > 0 && " · "}{rich(t as string)}</span>)}
            </button>
          )}
          <div className="stepper-pair">
          <Stepper label={L.cardsPerPlayer} value={cards} min={LIMITS.cardsPerPlayer.min} max={LIMITS.cardsPerPlayer.max} onChange={setCards} />
          <Stepper label={L.secondsPerTurn} value={secs} step={10} min={LIMITS.secondsPerTurn.min} max={LIMITS.secondsPerTurn.max} onChange={setSecs} />
          </div>
          {/* Changing it plays it, and so does tapping its name. */}
          <div className="stepper clay sound-pick">
            <div className="muted">{L.endSound}</div>
            <div className="stepper-row">
              <button className="btn round" aria-label={L.prevSound} onClick={() => pickSound(-1)}><Chevron left /></button>
              <button className="sound-name" aria-label={`${L.hearSound}: ${L.endSounds[sound]}`} onClick={() => timeUpSound(sound)}>
                <svg viewBox="0 0 24 24" width="1.1em" height="1.1em" aria-hidden="true"><path d="M3.5 9.5 H7.5 L13 5 V19 L7.5 14.5 H3.5Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M16.5 9 Q18.5 12 16.5 15 M19.5 6.5 Q23 12 19.5 17.5" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg>
                <b aria-live="polite">{L.endSounds[sound]}</b>
              </button>
              <button className="btn round" aria-label={L.nextSound} onClick={() => pickSound(1)}><Chevron /></button>
            </div>
          </div>
          <button className="btn clay primary huge" disabled={busy} onClick={create}>{L.createRoom}</button>
          <button className="btn small home-back" onClick={() => setMode("menu")}>‹ {L.backToMenu}</button>
        </div>
      )}

      {mode === "modes" && (
        <div className="stack home-box modes-box">
          <h2 className="home-h2">{L.modesTitle}</h2>
          <div className="modes-label">{L.modesMode} <span>· {L.modesModeHint}</span></div>
          <div className="mode-pick">
            {([
              ["classic", "📝", L.modeClassic],
              ["letter", "🔤", L.modeLetter],
              ["category", "🏷️", L.modeCategory],
            ] as [Mode, string, string][]).map(([m, icon, name]) => (
              <button key={m} className={`mode-opt clay ${gameMode === m ? "on" : ""}`} aria-pressed={gameMode === m} onClick={() => setGameMode(m)}>
                <span className="mode-icon">{rich(icon)}</span>
                <b>{name}</b>
              </button>
            ))}
          </div>
          <p className="mode-desc-line">
            {gameMode === "letter" ? L.modeLetterDesc : gameMode === "category" ? L.modeCategoryDesc : L.modeClassicDesc}
          </p>
          <div className="modes-label">{L.extrasTitle} <span>· {L.extrasHint}</span></div>
          {([
            ["steal", "🕵️", L.extraSteal, L.extraStealDesc],
            ["golden", "✨", L.extraGolden, L.extraGoldenDesc],
            ["curse", "💀", L.extraCurse, L.extraCurseDesc],
          ] as [keyof Extras, string, string, string][]).map(([k, icon, name, desc]) => (
            <div key={k} className="extra-row clay">
              <span className="mode-icon">{rich(icon)}</span>
              <span className="extra-text"><b>{name}</b><span className="mode-desc">{desc}</span></span>
              <button type="button" role="switch" aria-checked={extras[k]} aria-label={name}
                className={`switch ${extras[k] ? "on" : ""}`} onClick={() => setExtras({ ...extras, [k]: !extras[k] })}>
                <span className="knob" />
              </button>
            </div>
          ))}
          <button className="btn clay primary huge" onClick={() => setMode(gameMode === "letter" ? "letter" : "create")}>{L.modesContinue}</button>
          <button className="btn small" onClick={() => setMode("menu")}>{L.back}</button>
        </div>
      )}

      {mode === "letter" && (
        <div className="stack home-box">
          <h2 className="home-h2">{L.pickLetter}</h2>
          <div className="letter-grid">
            {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => (
              <button key={l} className={`letter-btn ${letter === l ? "on" : ""}`} onClick={() => { setLetter(l); setMode("create") }}>{l}</button>
            ))}
          </div>
          <button className="btn clay primary" onClick={() => { setLetter(null); setMode("create") }}>{L.randomLetter}</button>
          <button className="btn small" onClick={() => setMode("modes")}>{L.back}</button>
        </div>
      )}
      <Toast text={error} />
    </div>
  )
}
