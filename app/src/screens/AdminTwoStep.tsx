import { useCallback, useEffect, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import { supabase } from "../net/client"
import { rich } from "../ui/icons"

/*
  Two-step sign-in for admins: password + a 6-digit code from an authenticator app.
  The server enforces it (is_admin() in the database and the admin Edge Function).
*/

const WRONG = "Código errado ou vencido. Tente o código que aparece agora no app."

function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input className="input clay code-input" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
      placeholder="000000" aria-label="Código de 6 números" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} />
  )
}

/** Sign-in, second step. */
export function CodeStep({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [code, setCode] = useState("")
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { mfa } = supabase().auth
    const { data } = await mfa.listFactors()
    const factorId = data?.totp[0]?.id
    const { error } = factorId ? await mfa.challengeAndVerify({ factorId, code }) : { error: true }
    setBusy(false)
    setCode("")
    if (error) return setMsg(WRONG)
    onDone()
  }
  return (
    <form className="admin-card clay stack" onSubmit={submit}>
      <h2>{rich("🔑 Código de segurança")}</h2>
      <p className="admin-sub">Abra o app autenticador no celular e digite o código do Papelitos.</p>
      <CodeInput value={code} onChange={setCode} />
      <button className="btn clay primary" disabled={busy || code.length !== 6}>Entrar</button>
      <button type="button" className="btn small" onClick={onCancel}>Voltar</button>
      {msg && <p className="admin-msg">{msg}</p>}
    </form>
  )
}

/** Admins tab: turn it on or off for my own account. */
export function TwoStepCard() {
  const [factorId, setFactorId] = useState<string | null | undefined>(undefined)
  const [setup, setSetup] = useState<{ id: string; uri: string; secret: string } | null>(null)
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const { data } = await supabase().auth.mfa.listFactors()
    setFactorId(data?.totp[0]?.id ?? null)
  }, [])
  useEffect(() => { load() }, [load])

  const start = async () => {
    setBusy(true)
    setMsg(null)
    const { mfa } = supabase().auth
    // A setup left halfway would block a new one.
    const { data: old } = await mfa.listFactors()
    for (const f of old?.all ?? []) if (f.status !== "verified") await mfa.unenroll({ factorId: f.id })
    const { data, error } = await mfa.enroll({ factorType: "totp", friendlyName: "Papelitos admin", issuer: "Papelitos" })
    setBusy(false)
    if (error || !data) return setMsg({ ok: false, text: "Não deu pra começar. Tente de novo." })
    setSetup({ id: data.id, uri: data.totp.uri, secret: data.totp.secret })
  }

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!setup) return
    setBusy(true)
    const { error } = await supabase().auth.mfa.challengeAndVerify({ factorId: setup.id, code })
    setBusy(false)
    setCode("")
    if (error) return setMsg({ ok: false, text: WRONG })
    setSetup(null)
    setMsg({ ok: true, text: "Ligada. No próximo login, além da senha, você digita o código do app." })
    load()
  }

  const turnOff = async () => {
    if (!factorId) return
    if (!sure) return setSure(true)
    setSure(false)
    const { error } = await supabase().auth.mfa.unenroll({ factorId })
    if (error) return setMsg({ ok: false, text: "Não deu pra desligar. Saia, entre de novo com o código e tente outra vez." })
    setMsg({ ok: true, text: "Desligada. Agora só a senha protege a sua conta." })
    load()
  }

  return (
    <section className="admin-card clay">
      <h2>{rich("🛡️ Verificação em duas etapas")}</h2>
      {msg && <p className={msg.ok ? "admin-ok" : "admin-msg"}>{msg.text}</p>}
      {setup ? (
        <form className="stack" onSubmit={confirm}>
          <p className="admin-sub">1. Leia este QR code com um app autenticador (Google Authenticator, Authy, 1Password ou o Senhas do iPhone).</p>
          <div className="code-qr"><QRCodeSVG value={setup.uri} size={170} /></div>
          <details><summary>Não consigo ler o QR code</summary><p className="admin-sub">Digite esta chave no app: <code className="code-secret">{setup.secret}</code></p></details>
          <p className="admin-sub">2. Digite o código que aparecer no app.</p>
          <CodeInput value={code} onChange={setCode} />
          <button className="btn clay primary" disabled={busy || code.length !== 6}>Confirmar</button>
          <button type="button" className="btn small" onClick={() => setSetup(null)}>Cancelar</button>
        </form>
      ) : factorId ? (
        <>
          <p className="admin-ok">Ligada. A senha sozinha não abre o admin.</p>
          <button className={`btn small ${sure ? "armed" : ""}`} onClick={turnOff}>{sure ? "Toque de novo para desligar" : "Desligar"}</button>
        </>
      ) : (
        <>
          <p className="admin-sub">Além da senha, o login pede um código que muda a cada 30 segundos no seu celular. Mesmo que descubram a senha, não entram.</p>
          <button className="btn clay primary" disabled={busy || factorId === undefined} onClick={start}>Ligar</button>
        </>
      )}
    </section>
  )
}
