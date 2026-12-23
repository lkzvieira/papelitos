import { rich } from "./icons"
import { useCallback, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { DEFAULT_ROUNDS, extrasOf, type Settings } from "../../../supabase/functions/_shared/engine"
import { useT } from "../i18n"
import { Bowl } from "./avatars"
import { useRounds } from "./common"

const ORDER = DEFAULT_ROUNDS

/** "How to play" button that opens a short tutorial. */
export function HowToPlayButton({ variant = "small", settings }: { variant?: "small" | "icon"; settings?: Settings }) {
  const L = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      {variant === "icon" ? (
        <button className="help-btn" aria-label={L.howTo} title={L.howTo} onClick={() => setOpen(true)}>?</button>
      ) : (
        <button className="btn small" onClick={() => setOpen(true)}>{rich("❓")} <span>{L.howTo}</span></button>
      )}
      {open && createPortal(<HowToPlay settings={settings} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function HowToPlay({ onClose: done, settings }: { onClose: () => void; settings?: Settings }) {
  const L = useT()
  const [closing, setClosing] = useState(false)
  const onClose = useCallback(() => setClosing(true), [])
  // Fallback in case the animation doesn't run (e.g. reduced motion).
  useEffect(() => {
    if (!closing) return
    const t = setTimeout(done, 400)
    return () => clearTimeout(t)
  }, [closing, done])
  const ROUNDS = useRounds()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [onClose])
  return (
    <div className={`modal-back ${closing ? "closing" : ""}`} onClick={onClose}>
      <div className="modal clay" onAnimationEnd={(e) => { if (closing && e.target === e.currentTarget) done() }} role="dialog" aria-modal="true" aria-label={L.howTo} onClick={(e) => e.stopPropagation()}>
        <button className="modal-x" aria-label={L.close} onClick={onClose}>✕</button>
        <div className="modal-head">
          <Bowl size={90} />
          <h2>{L.howTo}</h2>
        </div>
        <div className="how-body">
        <ol className="how-steps">
          {L.howSteps.map(([title, text], i) => (
            <li key={i}>
              <span className="how-num">{i + 1}</span>
              <div>
                <b>{title}</b>
                <p>{text}</p>
                {i === 0 && <p className="how-alert">{rich(L.tvSleepAlert)}</p>}
              </div>
            </li>
          ))}
        </ol>
        <div className="how-side">
        <h3>{L.roundsTitle}</h3>
        <div className="how-rounds">
          {ORDER.map((k, i) => (
            <div key={k} className="how-round" style={{ background: ROUNDS[k].color }}>
              <div className="how-round-name">{ROUNDS[k].icon} {i + 1}. {ROUNDS[k].name}</div>
              <div className="how-round-rule">{ROUNDS[k].rule}</div>
            </div>
          ))}
        </div>
        <p className="how-note">{L.roundsHint}</p>
        <p className="how-note"><b>{L.winRule}</b></p>
        {/* Only the mode and extras this room is using. */}
        {settings?.mode === "letter" && <p className="how-note how-extra">{rich("🔤")} <b>{L.modeLetter}:</b> {L.modeLetterDesc}</p>}
        {settings?.mode === "category" && <p className="how-note how-extra">{rich("🏷️")} <b>{L.modeCategory}:</b> {L.modeCategoryDesc}</p>}
        {settings && extrasOf({ settings }).steal && <p className="how-note how-extra">{rich("🕵️")} <b>{L.extraSteal}:</b> {L.extraStealDesc}</p>}
        {settings && extrasOf({ settings }).golden && <p className="how-note how-extra">{rich("✨")} <b>{L.extraGolden}:</b> {L.extraGoldenDesc}</p>}
        {settings && extrasOf({ settings }).curse && <p className="how-note how-extra">{rich("💀")} <b>{L.extraCurse}:</b> {L.extraCurseDesc}</p>}
        <button className="btn clay primary huge" onClick={onClose}>{L.gotItClose}</button>
        </div>
        </div>
      </div>
    </div>
  )
}
