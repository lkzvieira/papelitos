import { useEffect, useRef, useState } from "react"
import { CURSES, type Lang, type PublicView } from "../../../supabase/functions/_shared/engine"
import { useLang, useT } from "../i18n"
import { BowlBody, INK } from "./clay"
import { curseSound, playerName } from "./common"
import { FoldedPaper } from "./FoldedPaper"
import { rich } from "./icons"

/** The forfeit's text in the room's language. */
export function curseLabel(key: string, lang: Lang) {
  const c = CURSES.find((x) => x.key === key)
  return c ? c[lang] : ""
}

/** The purple papelito, folded, drawn around 0,0 (same shape as the ones in the bowl). */
function PurpleSlip() {
  return (
    <>
      <rect x="-16" y="-13" width="32" height="26" rx="2.5" fill="#8b4fe0" stroke={INK} strokeWidth="3.6" />
      <path d="M-14 -11 H14 L-14 11Z" fill="#b184ff" />
      <path d="M0 -11 V11 M-14 0 H14" stroke={INK} strokeOpacity=".28" strokeWidth="1.4" />
      <rect x="-16" y="-13" width="32" height="26" rx="2.5" fill="none" stroke={INK} strokeWidth="3.6" />
    </>
  )
}

/** How long the TV shows the purple papelito falling into the bowl. */
export const CURSE_DROP_MS = 4200

/** Start of a round, on the TV: the purple papelito shows up, falls into the bowl and the bowl shivers. */
export function CurseDrop({ onDone }: { onDone: () => void }) {
  const L = useT()
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    curseSound("drop")
    const id = setTimeout(() => done.current(), CURSE_DROP_MS)
    return () => clearTimeout(id)
  }, [])
  return (
    <div className="curse-drop" aria-live="polite">
      <svg className="cd-art" viewBox="-20 -110 200 226" aria-hidden="true">
        <g className="cd-bowl">
          {/* The papelito falls between the bowl's back and its front, so it really goes in. */}
          <BowlBody inside={<g className="cd-fall"><g className="cd-spin"><g transform="scale(1.7)"><PurpleSlip /></g></g></g>} />
          <g className="cd-calm">
            <circle cx="64" cy="70" r="6" fill={INK} /><circle cx="96" cy="70" r="6" fill={INK} />
            <circle cx="65" cy="67.5" r="2.2" fill="#fff" /><circle cx="97" cy="67.5" r="2.2" fill="#fff" />
            <ellipse cx="80" cy="86" rx="5" ry="5.500" fill={INK} />
          </g>
          <g className="cd-scared">
            <circle cx="62" cy="71" r="9" fill="#fff" stroke={INK} strokeWidth="3.500" /><circle cx="98" cy="71" r="9" fill="#fff" stroke={INK} strokeWidth="3.500" />
            <circle cx="62" cy="71" r="3" fill={INK} /><circle cx="98" cy="71" r="3" fill={INK} />
            <path d="M67 90 Q70 85 73.500 90 T80 90 T86.500 90 T93 90" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      </svg>
      <div className="cd-text">{L.curseDrop}</div>
    </div>
  )
}

/**
 * The purple papelito came out: the clock is stopped and the forfeit opens on the TV and on the
 * player's phone (`small`), until the player taps to go on. `waiting`: the phone already knows it
 * drew it, but the server hasn't sent the forfeit yet.
 */
export function CurseReveal({ pub, small, onGo, waiting }: { pub: PublicView; small?: boolean; onGo: () => void; waiting?: boolean }) {
  const L = useT()
  const lang = useLang()
  const t = pub.turn
  const curse = pub.phase === "turnActive" && t?.curse?.open ? t.curse : null
  const show = !!curse || !!waiting
  const [sent, setSent] = useState(false)
  useEffect(() => {
    if (!show) return
    setSent(false)
    if (small) navigator.vibrate?.([200, 80, 200])
    else curseSound("reveal")
  }, [show, small])
  // The button frees itself if the message got lost.
  useEffect(() => {
    if (!sent) return
    const id = setTimeout(() => setSent(false), 2500)
    return () => clearTimeout(id)
  }, [sent])
  if (!show || !t) return null
  return (
    <div className={`curse-reveal ${small ? "small" : ""}`} aria-live="assertive">
      <div className="cr-title">{L.curseTitle}</div>
      <div className="cr-who">{small ? L.curseYou : L.curseWho(playerName(pub, t.playerId))}</div>
      <div className="cr-paper">{curse && <FoldedPaper text={curseLabel(curse.key, lang)} cursed seconds={0.9} />}</div>
      <div className="cr-note">{L.curseUntil}</div>
      {small
        ? <button className="btn clay primary huge" disabled={!curse || sent} onClick={() => { setSent(true); onGo() }}>{L.curseGo}</button>
        : <button className="btn small" onClick={onGo}>{L.curseGoHost}</button>}
    </div>
  )
}

/** The reminder while the player goes on with the forfeit. */
export function CurseNote({ pub }: { pub: PublicView }) {
  const lang = useLang()
  const c = pub.turn?.curse
  if (!c || c.open) return null
  return <div className="curse-note clay">{rich("💀")} {curseLabel(c.key, lang)}</div>
}
