import { useT } from "../i18n"

const INK = "#2b1d3a"

/**
 * Loading screen while we connect to a room: the bowl juggles papelitos (they hop out of it
 * one after another and fall back in), its eyes follow them, and "Connecting to ABCD…" with
 * animated dots.
 */
export function Connecting({ code }: { code: string }) {
  const L = useT()
  return (
    <div className="connecting" role="status" aria-live="polite">
      <div className="cn-stage" aria-hidden="true">
        <span className="cn-paper" style={{ animationDelay: "0s" }} />
        <span className="cn-paper" style={{ animationDelay: ".4s" }} />
        <span className="cn-paper" style={{ animationDelay: ".8s" }} />
        <svg className="cn-bowl" viewBox="0 0 160 110" width="160" height="110">
          <path d="M8 36 H152 Q146 104 80 104 Q14 104 8 36Z" fill="#4cc9f0" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <path d="M8 36 H152" stroke={INK} strokeWidth="6" />
          <ellipse cx="38" cy="58" rx="12" ry="7" fill="#fff" opacity=".45" transform="rotate(-25 38 58)" />
          <g className="cn-eyes">
            <circle cx="64" cy="64" r="6" fill={INK} /><circle cx="96" cy="64" r="6" fill={INK} />
            <circle cx="66" cy="62" r="2" fill="#fff" /><circle cx="98" cy="62" r="2" fill="#fff" />
          </g>
          <path d="M72 82 Q80 88 88 82" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
        </svg>
      </div>
      <p className="cn-text">
        {L.connectingTo(code)}
        <span className="cn-dots"><i>.</i><i>.</i><i>.</i></span>
      </p>
    </div>
  )
}
