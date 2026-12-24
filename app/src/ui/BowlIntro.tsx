import { useLayoutEffect, useRef } from "react"
import { BowlBody } from "./clay"
import { useT } from "../i18n"

/** When the bowl's scene ends and the papelito it threw starts opening (ms from the turn's start). */
export const BOWL_SCENE_MS = 4700

/**
 * The bowl's intro on the active phone, before the first papelito of a turn: it comes in, says
 * "Ok, ready?" and counts 3, 2, 1 (excited, mouth moving), shakes with a happy shout and throws
 * a papelito at the player; the papelito covers it while it fades away. Timings live in the CSS
 * (.bi-*); the papelito then opens (FoldedPaper fromBowl) with <BowlGo />.
 */
export function BowlIntro({ elapsedMs = 0 }: { elapsedMs?: number }) {
  const L = useT()
  // The turn reaches the phone a moment after it started (network). Jump every animation of the
  // scene forward by that much, so it stays in step with the clock instead of being skipped.
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (elapsedMs <= 0 || !root.current?.getAnimations) return
    for (const a of root.current.getAnimations({ subtree: true })) {
      a.currentTime = (Number(a.currentTime) || 0) + elapsedMs
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={root} className="bi-scene" aria-hidden="true">
      <div className="bi-bowl">
        <div className="bi-fade">
          <div className="bi-shake">
            <svg viewBox="0 0 160 124" width="220" height="170">
              <g transform="translate(0 10)"><BowlBody /></g>
              {/* coming in: normal face */}
              <g className="bi-win" style={{ animationDuration: ".5s", animationDelay: "0s" }}>
                <circle cx="64" cy="74" r="5.5" fill="#2b1d3a" /><circle cx="96" cy="74" r="5.5" fill="#2b1d3a" />
                <circle cx="66" cy="72" r="1.8" fill="#fff" /><circle cx="98" cy="72" r="1.8" fill="#fff" />
                <path d="M70 90 Q80 99 90 90" stroke="#2b1d3a" strokeWidth="4" fill="none" strokeLinecap="round" />
              </g>
              {/* talking and counting: excited */}
              <g className="bi-win" style={{ animationDuration: "3.1s", animationDelay: ".5s" }}>
                <path d="M55 64 Q63 59 71 63" stroke="#2b1d3a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                <path d="M89 63 Q97 59 105 64" stroke="#2b1d3a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                <circle cx="64" cy="74" r="6" fill="#2b1d3a" /><circle cx="96" cy="74" r="6" fill="#2b1d3a" />
                <circle cx="66" cy="72" r="2.2" fill="#fff" /><circle cx="98" cy="72" r="2.2" fill="#fff" />
                <g className="bi-talk">
                  <path d="M68 87 Q80 89 92 87 Q90 101 80 101 Q70 101 68 87 Z" fill="#2b1d3a" />
                  <ellipse cx="80" cy="97" rx="5" ry="2.5" fill="#d4537e" />
                </g>
              </g>
              {/* throwing: happy shout */}
              <g className="bi-win keep" style={{ animationDuration: "99s", animationDelay: "3.6s" }}>
                <path d="M56 76 Q64 66 72 76" stroke="#2b1d3a" strokeWidth="4" fill="none" strokeLinecap="round" />
                <path d="M88 76 Q96 66 104 76" stroke="#2b1d3a" strokeWidth="4" fill="none" strokeLinecap="round" />
                <circle cx="52" cy="86" r="6" fill="#ff8fa3" opacity=".7" /><circle cx="108" cy="86" r="6" fill="#ff8fa3" opacity=".7" />
                <path d="M64 84 Q80 87 96 84 Q94 108 80 108 Q66 108 64 84 Z" fill="#2b1d3a" />
                <path d="M72 101 Q80 96 88 101 Q86 106 80 106 Q74 106 72 101 Z" fill="#d4537e" />
              </g>
            </svg>
          </div>
        </div>
      </div>
      <div className="bi-bubble">
        <div className="bi-in">
          <div className="bi-box">
            <span className="bi-say long" style={{ animationDelay: ".55s" }}>{L.introReady}</span>
            <span className="bi-say" style={{ animationDelay: "1.75s" }}>3</span>
            <span className="bi-say" style={{ animationDelay: "2.35s" }}>2</span>
            <span className="bi-say" style={{ animationDelay: "2.95s" }}>1</span>
          </div>
        </div>
      </div>
      <div className="bi-flyer" />
    </div>
  )
}

/** "GO!" coming out from behind the papelito as it opens (the bowl shouting it). */
export function BowlGo() {
  const L = useT()
  return (
    <div className="bi-go" aria-hidden="true">
      <div><div className="bi-box"><span>{L.introGo}</span></div></div>
    </div>
  )
}
