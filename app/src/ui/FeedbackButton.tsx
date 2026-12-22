import { rich } from "./icons"
import { useEffect, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import { useT } from "../i18n"
import { feedbackUrl } from "../net/feedback"

/** Home: "🐞 Bug / feedback" opens a QR code that leads to the feedback form (#/feedback). */
export function FeedbackButton() {
  const L = useT()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [open])
  const url = feedbackUrl()
  return (
    <>
      <button className="btn small" onClick={() => setOpen(true)}>{rich(L.fbButton)}</button>
      {open && (
        <div className="modal-back" onClick={() => setOpen(false)}>
          <div className="modal clay fb-modal" role="dialog" aria-modal="true" aria-label={L.fbButton} onClick={(e) => e.stopPropagation()}>
            <button className="modal-x" aria-label={L.close} onClick={() => setOpen(false)}>✕</button>
            <h2>{rich(L.fbButton)}</h2>
            <p>{L.fbScan}</p>
            <div className="fb-qr"><QRCodeSVG value={url} size={220} bgColor="#fff8e7" fgColor="#2b1d3a" /></div>
            <a className="btn small" href="#/feedback">{L.fbOpenHere}</a>
          </div>
        </div>
      )}
    </>
  )
}
