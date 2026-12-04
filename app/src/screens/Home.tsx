import { primeKeepAwake } from "../ui/keepAwake"
import { useState } from "react"
import { DEFAULT_SETTINGS, LIMITS, type Lang, type Mode } from "../../../supabase/functions/_shared/engine"
import { LangPicker, useT } from "../i18n"
import { createOnlineRoom, onlineAvailable } from "../net/client"
import { Bowl } from "../ui/avatars"
import { HowToPlayButton } from "../ui/HowToPlay"
import { errorCode, Toast } from "../ui/common"
import { Stepper } from "./Tv"
import { useAppSettings } from "../net/settings"

export function Home({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  // Demo and ranking buttons only show when the admin turned them on (Admin > Área de teste).
  const settings = useAppSettings()
  const L = useT()
  const [mode, setMode] = useState<"menu" | "create" | "modes" | "letter">("menu")
  const [gameMode, setGameMode] = useState<Mode>("classic")
  // null = draw at random when the room is created
  const [letter, setLetter] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [cards, setCards] = useState(DEFAULT_SETTINGS.cardsPerPlayer)
  const [secs, setSecs] = useState(DEFAULT_SETTINGS.secondsPerTurn)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async () => {
    primeKeepAwake() // this click is the gesture TV browsers need to keep the screen on
    setBusy(true)
    try {
      const c = await createOnlineRoom({ cardsPerPlayer: cards, secondsPerTurn: secs, lang, mode: gameMode, letter: gameMode === "letter" ? letter ?? "?" : null })
      location.hash = `#/tv/${c}`
    } catch (e) {
      setError(errorCode(e))
      setBusy(false)
    }
  }

  return (
    <div className="home">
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
              <button className="btn clay" onClick={() => { setGameMode("classic"); setMode("create") }}>{L.createTv}</button>
              <button className="btn clay" onClick={() => setMode("modes")}>{L.modesBtn}</button>
            </>
          ) : (
            <p className="note clay">{L.onlineMissing}</p>
          )}
          <div className="home-row">
            <HowToPlayButton />
            {settings?.demoEnabled && <a className="btn small" href="#/demo">{L.tryDemoShort}</a>}
            {settings?.rankingEnabled && <a className="btn small" href="#/ranking">{L.rankingButton}</a>}
          </div>
        </div>
      )}

      {mode === "create" && (
        <div className="stack home-box">
          <p className="muted">{L.tvExplain}</p>
          {gameMode === "letter" && (
            <button className="mode-chip" onClick={() => setMode("letter")}>{L.modeChip(letter)}</button>
          )}
          <div className="stepper-pair">
          <Stepper label={L.cardsPerPlayer} value={cards} min={LIMITS.cardsPerPlayer.min} max={LIMITS.cardsPerPlayer.max} onChange={setCards} />
          <Stepper label={L.secondsPerTurn} value={secs} step={10} min={LIMITS.secondsPerTurn.min} max={LIMITS.secondsPerTurn.max} onChange={setSecs} />
          </div>
          <button className="btn clay primary huge" disabled={busy} onClick={create}>{L.createRoom}</button>
          <button className="btn small" onClick={() => setMode(gameMode === "letter" ? "letter" : "menu")}>{L.back}</button>
        </div>
      )}

      {mode === "modes" && (
        <div className="stack home-box">
          <h2 className="home-h2">{L.modesTitle}</h2>
          <button className="mode-card clay" onClick={() => { setGameMode("classic"); setMode("create") }}>
            <span className="mode-icon">📝</span>
            <span><b>{L.modeClassic}</b><span className="mode-desc">{L.modeClassicDesc}</span></span>
          </button>
          <button className="mode-card clay" onClick={() => { setGameMode("letter"); setMode("letter") }}>
            <span className="mode-icon">🔤</span>
            <span><b>{L.modeLetter}</b><span className="mode-desc">{L.modeLetterDesc}</span></span>
          </button>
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
