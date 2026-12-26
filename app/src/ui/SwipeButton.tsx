import { useRef, useState } from "react"

/**
 * "Slide to confirm": a wide bar you press and drag to the right.
 * Fires once the knob passes 55% of the way; then it slides home again, ready for the next card.
 * A plain tap does nothing but nudge the knob, so a mis-tap can't count as a correct guess.
 */
export function SwipeButton({ label, hint, disabled, onDone }: { label: string; hint: string; disabled?: boolean; onDone: () => void }) {
  const track = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; max: number; scale: number } | null>(null)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [nudge, setNudge] = useState(0)

  const maxOf = () => {
    const t = track.current
    if (!t) return 1
    const knob = t.querySelector<HTMLElement>(".sw-knob")
    return Math.max(1, t.clientWidth - (knob?.offsetWidth ?? 78))
  }
  const down = (e: React.PointerEvent) => {
    if (disabled) return
    e.currentTarget.setPointerCapture(e.pointerId)
    // When the page is scaled (the demo's phone frame), finger pixels and layout pixels differ.
    const t = track.current
    const scale = t && t.offsetWidth ? t.getBoundingClientRect().width / t.offsetWidth : 1
    start.current = { x: e.clientX, max: maxOf(), scale: scale || 1 }
    setDragging(true)
  }
  const move = (e: React.PointerEvent) => {
    if (!start.current) return
    setDx(Math.min(start.current.max, Math.max(0, (e.clientX - start.current.x) / start.current.scale)))
  }
  const up = () => {
    const s = start.current
    start.current = null
    setDragging(false)
    if (!s) return
    if (dx >= s.max * 0.55) {
      setDx(s.max)
      try { navigator.vibrate?.(15) } catch { /* not supported */ }
      onDone()
      setTimeout(() => setDx(0), 160)
    } else {
      if (dx < 6) setNudge((n) => n + 1) // a tap: show that it has to be dragged
      setDx(0)
    }
  }
  const knobHalf = () => (track.current?.querySelector<HTMLElement>(".sw-knob")?.offsetWidth ?? 78) / 2
  const fillTo = (x: number) => {
    const t = track.current
    if (!t) return 0
    const k = t.querySelector<HTMLElement>(".sw-knob")?.offsetWidth ?? 78
    return Math.min(1, (x + k / 2) / Math.max(1, t.clientWidth))
  }
  return (
    <div
      ref={track}
      className={`sw-track clay ${disabled ? "off" : ""} ${dragging ? "dragging" : ""}`}
      role="button"
      aria-label={`${label}: ${hint}`}
      aria-disabled={disabled}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {/* The light fill ends under the middle of the knob, so its edge is always hidden behind it. */}
      <div className="sw-fill" style={{ transform: `scaleX(${fillTo(dx)})` }} />
      {/* Label and hint as one block, centred on the whole bar (so on the screen). */}
      {/* The knob covers the text as it passes: everything left of the knob's middle is cut away (no fading). */}
      <span className="sw-text" style={{ clipPath: dx > 0 ? `inset(0 0 0 ${dx + knobHalf()}px)` : undefined }}>
        <span className="sw-label">{label} <span className="sw-arrows">›››</span></span>
        <span className="sw-hint">{hint}</span>
      </span>
      <div key={nudge} className={`sw-knob ${nudge ? "nudge" : ""}`} style={{ transform: `translateX(${dx}px)` }}>✓</div>
    </div>
  )
}
