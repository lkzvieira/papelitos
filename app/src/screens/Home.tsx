import { useState } from "react"
import { DEFAULT_SETTINGS, LIMITS } from "../../../supabase/functions/_shared/engine"
import { createOnlineRoom, onlineAvailable } from "../net/client"
import { Bowl } from "../ui/avatars"
import { errorText, Toast } from "../ui/common"
import { Stepper } from "./Tv"

export function Home() {
  const [mode, setMode] = useState<"menu" | "create">("menu")
  const [code, setCode] = useState("")
  const [cards, setCards] = useState(DEFAULT_SETTINGS.cardsPerPlayer)
  const [secs, setSecs] = useState(DEFAULT_SETTINGS.secondsPerTurn)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async () => {
    setBusy(true)
    try {
      const c = await createOnlineRoom({ cardsPerPlayer: cards, secondsPerTurn: secs, lang: "pt" })
      location.hash = `#/tv/${c}`
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <div className="home">
      <Bowl size={180} />
      <h1 className="title logo">Papelitos</h1>
      <p className="muted">Descrever, uma palavra, mímica e barulho.</p>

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
                <input className="input clay code-input" placeholder="CÓDIGO" maxLength={4} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, "").toUpperCase())} />
                <button className="btn clay primary huge" disabled={code.length !== 4}>Entrar na sala</button>
              </form>
              <button className="btn clay" onClick={() => setMode("create")}>Criar sala nesta tela (TV)</button>
            </>
          ) : (
            <p className="note clay">O modo online ainda não está configurado neste endereço. Use a demo pra testar.</p>
          )}
          <a className="btn small" href="#/demo">Testar a demo (tudo nesta tela)</a>
        </div>
      )}

      {mode === "create" && (
        <div className="stack home-box">
          <p className="muted">Esta tela vira a TV do jogo. Os jogadores entram pelo celular.</p>
          <Stepper label="Papelitos por pessoa" value={cards} min={LIMITS.cardsPerPlayer.min} max={LIMITS.cardsPerPlayer.max} onChange={setCards} />
          <Stepper label="Segundos por turno" value={secs} step={10} min={LIMITS.secondsPerTurn.min} max={LIMITS.secondsPerTurn.max} onChange={setSecs} />
          <button className="btn clay primary huge" disabled={busy} onClick={create}>Criar sala</button>
          <button className="btn small" onClick={() => setMode("menu")}>Voltar</button>
        </div>
      )}
      <Toast text={error} />
    </div>
  )
}
