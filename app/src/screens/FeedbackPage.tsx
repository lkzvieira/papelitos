import { useState } from "react"
import type { Lang } from "../../../supabase/functions/_shared/engine"
import { useT } from "../i18n"
import { type FeedbackKind, sendFeedback } from "../net/feedback"
import { Bowl } from "../ui/avatars"

/** #/feedback: the form people open by scanning the QR code on the home screen. */
export function FeedbackPage({ lang }: { lang: Lang }) {
  const L = useT()
  const [name, setName] = useState("")
  const [kind, setKind] = useState<FeedbackKind | "">("")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [stars, setStars] = useState(0)
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle")
  const isFeedback = kind === "feedback"
  const ok = kind !== "" && body.trim() !== "" && (isFeedback ? stars > 0 : title.trim() !== "")

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ok || state === "sending") return
    setState("sending")
    try {
      await sendFeedback({ kind: kind as FeedbackKind, name, title: isFeedback ? "" : title, body, stars: isFeedback ? stars : null, lang })
      setState("sent")
    } catch {
      setState("error")
    }
  }

  if (state === "sent") {
    return (
      <div className="fb-page">
        <div className="fb-done clay">
          <Bowl size={110} mood="happy" />
          <h1>{L.fbThanks}</h1>
          <p>{L.fbThanksText}</p>
          <button className="btn clay" onClick={() => { setTitle(""); setBody(""); setKind(""); setStars(0); setState("idle") }}>{L.fbAnother}</button>
          <a className="btn small" href="#/">‹ {L.backToMenu}</a>
        </div>
      </div>
    )
  }

  return (
    <div className="fb-page">
      <div className="fb-head">
        <Bowl size={64} />
        <h1>{L.fbTitle}</h1>
      </div>
      <form className="fb-form clay" onSubmit={submit}>
        <label>
          <span>{L.fbName} <i>({L.fbOptional})</i></span>
          <input className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
        <label>
          <span>{L.fbKind}</span>
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as FeedbackKind)} required>
            <option value="" disabled>{L.fbPick}</option>
            <option value="bug">🐞 {L.fbBug}</option>
            <option value="suggestion">💡 {L.fbSuggestion}</option>
            <option value="feedback">💬 {L.fbFeedback}</option>
          </select>
        </label>
        {kind !== "" && <p className="fb-hint">{kind === "bug" ? L.fbHintBug : kind === "suggestion" ? L.fbHintSuggestion : L.fbHintFeedback}</p>}
        {isFeedback ? (
          <div className="fb-stars-field">
            <span>{L.fbStars}</span>
            <div className="fb-stars" role="radiogroup" aria-label={L.fbStars}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} role="radio" aria-checked={stars === n} aria-label={`${n}`}
                  className={n <= stars ? "on" : ""} onClick={() => setStars(n)}>★</button>
              ))}
            </div>
          </div>
        ) : (
          <label>
            <span>{L.fbSubject}</span>
            <input className="input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} required
              placeholder={kind === "bug" ? L.fbSubjectBug : L.fbSubjectOther} />
          </label>
        )}
        <label>
          <span>{isFeedback ? L.fbBodyFeedback : L.fbBody}</span>
          <textarea className="input" maxLength={4000} rows={6} value={body} onChange={(e) => setBody(e.target.value)} required
            placeholder={kind === "bug" ? L.fbBodyBug : kind === "suggestion" ? L.fbBodySuggestion : L.fbBodyOther} />
        </label>
        {state === "error" && <p className="fb-error">{L.fbError}</p>}
        <button className="btn clay primary huge" disabled={!ok || state === "sending"}>
          {state === "sending" ? L.fbSending : L.fbSend}
        </button>
      </form>
      <a className="btn small fb-back" href="#/">‹ {L.backToMenu}</a>
    </div>
  )
}
