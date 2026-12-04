import { useCallback, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { DEFAULT_ROUNDS } from "../../../supabase/functions/_shared/engine"
import { useT } from "../i18n"
import { Bowl } from "./avatars"
import { useRounds } from "./common"

const ORDER = DEFAULT_ROUNDS

/** "How to play" button that opens a short tutorial. */
export function HowToPlayButton({ variant = "small" }: { variant?: "small" | "icon" }) {
  const L = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      {variant === "icon" ? (
        <button className="help-btn" aria-label={L.howTo} title={L.howTo} onClick={() => setOpen(true)}>?</button>
      ) : (
        <button className="btn small" onClick={() => setOpen(true)}>❓ {L.howTo}</button>
      )}
      {open && createPortal(<HowToPlay onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function HowToPlay({ onClose: done }: { onClose: () => void }) {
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
                {i === 0 && <p className="how-alert">{L.tvSleepAlert}</p>}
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
        <button className="btn clay primary huge" onClick={onClose}>{L.gotItClose}</button>
        </div>
        </div>
      </div>
    </div>
  )
}
